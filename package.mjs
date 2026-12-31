import { packager } from '@electron/packager'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const version = JSON.parse(fs.readFileSync('node_modules/electron/package.json', 'utf8')).version
const product = 'Deskfolk'
const release = 'release/v' + JSON.parse(fs.readFileSync('package.json', 'utf8')).version
const cache = path.join(process.env.LOCALAPPDATA, 'electron', 'Cache')
const zipName = 'electron-v' + version + '-win32-x64.zip'
const expected = JSON.parse(fs.readFileSync('node_modules/electron/checksums.json', 'utf8'))[
  zipName
]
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
  out: release,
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
    !/^\/(electron(?:\/|$)|mcp(?:\/(?:protocol|config)\.cjs)?$|node_modules(?:\/smol-toml(?:\/.*)?)?$|app\.ico$|package\.json$|dist(?:\/|$))/.test(
      file.replaceAll('\\', '/'),
    ),
  win32metadata: { CompanyName: 'Deskfolk', ProductName: product, FileDescription: product },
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
// Run the stdio bridge with the shipped Electron Node runtime, outside app.asar.
const mcpTarget = path.join(out, 'resources', 'mcp')
fs.mkdirSync(mcpTarget, { recursive: true })
for (const file of [
  'server.cjs',
  'client.cjs',
  'protocol.cjs',
  'config.cjs',
  'test.cjs',
  'package.json',
  'README.md',
  'codex.example.toml',
  'dsh.example.yml',
  'mcp.example.json',
])
  fs.copyFileSync(path.join('mcp', file), path.join(mcpTarget, file))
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
  'markdown-it',
  'highlight.js',
  'argparse',
  'entities',
  'linkify-it',
  'mdurl',
  'punycode.js',
  'uc.micro',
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
  notices
    .map((n) => {
      const license =
        { 'punycode.js': 'LICENSE-MIT.txt', 'uc.micro': 'LICENSE.txt' }[n] || 'LICENSE'
      return n + '\n' + fs.readFileSync(path.join('node_modules', n, license), 'utf8')
    })
    .join('\n\n'),
)
for (const f of ['README.md', 'README.en.md', 'LICENSE']) fs.copyFileSync(f, path.join(out, f))
const zip = String.raw`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$target = Join-Path $PWD '${release}/Deskfolk-win32-x64'
$archive = Join-Path $PWD '${release}/Deskfolk-Codex-win-x64.zip'
$tempZip = Join-Path $PWD ('${release}/'+[guid]::NewGuid().ToString()+'.zip')
[IO.Compression.ZipFile]::CreateFromDirectory($target,$tempZip,[IO.Compression.CompressionLevel]::Fastest,$true)
$z = [IO.Compression.ZipFile]::OpenRead($tempZip)
try {
  foreach($file in @('Deskfolk.exe','resources/app.asar','resources/mcp/server.cjs','resources/mcp/client.cjs','resources/mcp/protocol.cjs','icudtl.dat','resources/codex-cli/bin/codex.exe','resources/codex-cli/codex-resources/codex-command-runner.exe')) {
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
