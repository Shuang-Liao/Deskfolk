const fs = require('node:fs')
const path = require('node:path')
function check(value, message = '无效的请求') {
  if (!value) throw Error(message)
  return value
}
function field(value, label = '内容', max = 200) {
  check(
    typeof value === 'string' && value.trim() && value.length <= max && !value.includes('\0'),
    label + '不能为空或超出长度限制',
  )
  return value.trim()
}
function endpoint(value) {
  const url = new URL(field(value, '地址', 2048))
  check(
    !url.username && !url.password && !url.search && !url.hash,
    '请将凭据单独填写，地址不可包含查询参数或身份信息',
  )
  check(
    url.protocol === 'https:' ||
      (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)),
    '请使用 HTTPS 或本机地址',
  )
  return url.href.replace(/\/+$/, '')
}
function within(root, relative) {
  check(
    !path.isAbsolute(relative) && !relative.includes(':') && !relative.includes('\0'),
    '仅允许相对路径',
  )
  const real = fs.realpathSync(root)
  let target = real
  for (const part of relative.split(/[\\/]/)) {
    if (!part || part === '.') continue
    check(
      part !== '..' &&
        !/[. ]$/.test(part) &&
        !/^(?:con|nul|aux|prn|com\d|lpt\d)(?:\.|$)/i.test(part),
      '路径无效',
    )
    target = path.join(target, part)
    if (fs.existsSync(target))
      check(
        !fs.lstatSync(target).isSymbolicLink() && fs.realpathSync(target) === target,
        '禁止访问链接或别名',
      )
  }
  return target
}
function bounded(text, n = 32000) {
  return text.length > n ? text.slice(0, n) + '\n[已截断]' : text
}
function safeFile(file, max = 262144) {
  const stat = fs.statSync(file)
  check(stat.isFile() && stat.size <= max && stat.nlink === 1, '仅支持大小限制内的普通文件')
  return fs.readFileSync(file)
}
function vault(storage) {
  return {
    seal(value) {
      if (!value) return null
      check(storage.isEncryptionAvailable(), '系统加密不可用，未保存凭据')
      return storage.encryptString(field(value, '密钥', 16384))
    },
    reveal(buffer) {
      if (!buffer) return ''
      try {
        return storage.decryptString(Buffer.from(buffer))
      } catch {
        throw Error('凭据无法解密，请重新配置')
      }
    },
  }
}
module.exports = { check, field, endpoint, within, bounded, safeFile, vault }
