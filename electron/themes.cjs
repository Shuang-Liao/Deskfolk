// The renderer selects a folder ID. It cannot pass a path, URL or executable template.
const fs = require('node:fs/promises')
const path = require('node:path')
const slots = ['street', 'lake', 'ridge', 'grove', 'rooms', 'cabin', 'harvest', 'player']
const png = Buffer.from('89504e470d0a1a0a', 'hex')
const idPattern = /^[a-z0-9][a-z0-9_-]{0,47}$/
function validId(id) {
  return typeof id === 'string' && idPattern.test(id) && !['pine', 'harbor'].includes(id)
}
function verifyImage(data, slot) {
  if (
    data.length < 33 ||
    !data.subarray(0, 8).equals(png) ||
    data.toString('ascii', 12, 16) !== 'IHDR'
  )
    throw Error(slot + '.png')
  const w = data.readUInt32BE(16),
    h = data.readUInt32BE(20)
  if (
    slot === 'player'
      ? w !== 128 || h !== 160
      : slot === 'harvest'
        ? w !== h || w < 128 || w > 2048 || w % 2 !== 0
        : w < 320 || w > 4096 || h > 2304 || Math.abs(w / h - 16 / 9) > 0.02
  )
    throw Error(slot + '.png')
}
function themeRepository(folder, builtins) {
  async function checkRoot(create = false) {
    if (create) await fs.mkdir(folder, { recursive: true })
    const stat = await fs.lstat(folder)
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error('themes')
  }
  async function dir(id) {
    if (!validId(id)) throw Error('Invalid theme ID')
    const full = path.join(folder, id)
    const s = await fs.lstat(full)
    if (!s.isDirectory() || s.isSymbolicLink()) throw Error('Invalid theme folder')
    return full
  }
  async function read(root, file, limit) {
    const full = path.join(root, file)
    const stat = await fs.lstat(full)
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > limit) throw Error(file)
    return fs.readFile(full)
  }
  async function list() {
    try {
      await checkRoot()
    } catch (e) {
      if (e.code === 'ENOENT') return []
      throw e
    }
    const folders = (await fs.readdir(folder, { withFileTypes: true }))
      .filter((d) => d.isDirectory() && validId(d.name))
      .slice(0, 50)
    return Promise.all(
      folders.map(async ({ name: id }) => {
        try {
          const manifest = JSON.parse(
            (await read(await dir(id), 'theme.json', 16384))
              .toString('utf8')
              .replace(/^\uFEFF/, ''),
          )
          return { id, manifest }
        } catch {
          return { id, manifest: null }
        }
      }),
    )
  }
  async function images(id) {
    await checkRoot()
    const root = await dir(id)
    const result = {}
    for (const slot of slots) {
      try {
        const data = await read(
          root,
          slot + '.png',
          slot === 'player' ? 256 * 1024 : 8 * 1024 * 1024,
        )
        verifyImage(data, slot)
        result[slot] = data
      } catch (e) {
        if (e.code !== 'ENOENT') throw e
      }
    }
    return result
  }
  async function create(base, player) {
    if (
      !['pine', 'harbor'].includes(base) ||
      !(player instanceof Uint8Array) ||
      player.length > 256 * 1024
    )
      throw Error('Invalid theme')
    const bytes = Buffer.from(player)
    verifyImage(bytes, 'player')
    await checkRoot(true)
    const id = 'my-' + base + '-' + Date.now()
    const root = path.join(folder, id)
    await fs.mkdir(root)
    for (const slot of slots.filter((s) => s !== 'player')) {
      const file = slot + '.png'
      const data = await fs.readFile(path.join(builtins, base, file))
      await fs.writeFile(path.join(root, file), data, { flag: 'wx' })
    }
    const template = {
      version: 1,
      name: '枫糖小径',
      nameEn: 'Maple Walk',
      base,
      colors: {
        board: '#59314a',
        trim: '#ffcc78',
        accent: '#974356',
        coat: '#bb495a',
        hat: '#da8741',
      },
    }
    await fs.writeFile(path.join(root, 'player.png'), bytes, { flag: 'wx' })
    await fs.writeFile(path.join(root, 'theme.json'), JSON.stringify(template, null, 2) + '\n', {
      flag: 'wx',
    })
    await fs.writeFile(
      path.join(root, 'README.txt'),
      [
        'Deskfolk · 主题 / Theme v1',
        '复制文件夹并修改 theme.json，回到设置刷新即可。 Duplicate this folder, edit theme.json and refresh in Settings.',
        'street.png / lake.png / ridge.png / grove.png / rooms.png / cabin.png — 16:9 PNG, 320–4096 px, max 8 MiB each. 缺图沿用基础主题。',
        'harvest.png — 2 × 2 sprites. Even square, 128–2048 px. 树、松树、矿石、草丛。',
        'player.png — 128 × 160 PNG, 4 × 4 frames. 每行依次朝下、左、右、上。 Rows face down, left, right, up.',
        '删除 player.png 可改用 coat 和 hat 配色。 Remove player.png to use the coat and hat colors.',
        'board / trim / accent = 面板 / 描边 / 强调色 · panel / outline / selection. Use #RRGGBB.',
      ].join('\r\n'),
      { flag: 'wx' },
    )
    return id
  }
  return {
    list,
    images,
    create,
    async open() {
      await checkRoot(true)
      return folder
    },
  }
}
module.exports = { themeRepository }
