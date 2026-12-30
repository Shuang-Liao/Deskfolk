import { packager } from '@electron/packager'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const version = JSON.parse(fs.readFileSync('node_modules/electron/package.json', 'utf8')).version
const product = 'PHM AI Studio'
const cache = path.join(process.env.LOCALAPPDATA, 'electron', 'Cache')
const zipName = 'electron-v' + version + '-win32-x64.zip'
const expected = JSON.parse(fs.readFileSync('node_modules/electron/checksums.json', 'utf8'))[zipName]
const electronZipDir = (fs.existsSync(cache) ? fs.readdirSync(cache) : [])
  .map((dir) => path.join(cache, dir))
  .find((dir) => {
    const file = path.join(dir, zipName)
    return (
      fs.existsSync(file) &&
      createHash('sha256').update(fs.readFileSync(file)).digest('hex') === expected
    )
  })
// The renderer is already bundled. Ship only its local assets and the sandboxed Electron entry.
const [out] = await packager({
  dir: '.',
  out: 'release/v0.2.4',
  platform: 'win32',
  arch: 'x64',
  name: product,
  executableName: product,
  electronVersion: version,
  electronZipDir,
  icon: 'app.ico',
  overwrite: true,
  asar: true,
  prune: false,
  ignore: (file) =>
    !!file &&
    file !== '/' &&
    !/^\/(main\.cjs$|preload\.cjs$|codex(?:\/|$)|node_modules(?:\/smol-toml(?:\/.*)?)?$|app\.ico$|package\.json$|dist(?:\/|$))/.test(
      file.replaceAll('\\', '/'),
    ),
  win32metadata: { CompanyName: 'PHM', ProductName: product, FileDescription: product },
})
const cli = path.join(
  'tools',
  'node_modules',
  '@openai',
  'codex-win32-x64',
  'vendor',
  'x86_64-pc-windows-msvc',
)
const cliTarget = path.join(out, 'resources', 'codex-cli')
const manifest = JSON.parse(fs.readFileSync(path.join(cli, 'codex-package.json'), 'utf8'))
if (manifest.version !== '0.180.0') throw Error('Run npm ci --prefix tools first')
fs.cpSync(cli, cliTarget, { recursive: true })
fs.writeFileSync(
  path.join(cliTarget, 'LICENSE.txt'),
  'OpenAI Codex CLI ' +
    manifest.version +
    ' · https://github.com/openai/codex\n' +
    fs.readFileSync('node_modules/sumchecker/LICENSE', 'utf8'),
)
const notices = [
  'smol-toml',
  'vue',
  'three',
  'lucide-vue-next',
  '@fontsource-variable/inter',
  '@vue/reactivity',
  '@vue/runtime-dom',
  '@vue/runtime-core',
  '@vue/shared',
]
fs.writeFileSync(
  path.join(out, 'Studio-Licenses.txt'),
  notices.map((n) => n + '\n' + fs.readFileSync('node_modules/' + n + '/LICENSE', 'utf8')).join('\n\n'),
)
for (const f of ['README.md', 'README.en.md', 'LICENSE']) fs.copyFileSync(f, path.join(out, f))
const zip = String.raw`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$target = Join-Path $PWD 'release\v0.2.4\PHM AI Studio-win32-x64'
$archive = Join-Path $PWD 'release\v0.2.4\PHM-AI-Studio-Codex-win-x64.zip'
$tempZip = Join-Path $PWD ('release\v0.2.4\'+[guid]::NewGuid().ToString()+'.zip')
[IO.Compression.ZipFile]::CreateFromDirectory($target,$tempZip,[IO.Compression.CompressionLevel]::Fastest,$true)
$z = [IO.Compression.ZipFile]::OpenRead($tempZip)
try {
  foreach($file in @('PHM AI Studio.exe','resources/app.asar','icudtl.dat','resources/codex-cli/bin/codex.exe','resources/codex-cli/codex-resources/codex-command-runner.exe')) {
    if (-not ($z.Entries | Where-Object { $_.FullName.Replace('\','/').EndsWith('/'+$file) -and $_.Length -gt 0 })) { throw "Missing $file" }
  }
  Write-Output "Verified $($z.Entries.Count) entries"
} finally { $z.Dispose() }
Move-Item -LiteralPath $tempZip -Destination $archive -Force
`
execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', zip], {
  stdio: 'inherit',
  windowsHide: true,
})
console.log(out)
