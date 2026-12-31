const fs = require('node:fs')
const path = require('node:path')
const net = require('node:net')
const { setTimeout: delay } = require('node:timers/promises')
const address = (name) => '\\\\.\\pipe\\' + name
const marker = (root) => path.join(root, 'studio-mcp.endpoint')
function exchange(name, message) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(address(name))
    let received = ''
    socket.setEncoding('utf8')
    socket.setTimeout(30000, () => socket.destroy(Error('Studio 响应超时，请按原请求编号重试')))
    socket.on('connect', () => socket.write(message))
    socket.on('error', reject)
    socket.on('close', () => reject(Error('Studio 连接已关闭，请查询原任务')))
    socket.on('data', (chunk) => {
      received += chunk
      if (received.length > 8 * 1024 * 1024) return socket.destroy(Error('Studio 响应过大'))
      if (!received.includes('\n')) return
      socket.destroy()
      try {
        const r = JSON.parse(received)
        if (r.error) reject(Error(r.error))
        else resolve(r.output)
      } catch (e) {
        reject(e)
      }
    })
  })
}
function client({ root, token, launch }) {
  let starting
  return async (name, args) => {
    if (!token) throw Error('请在 Studio 的团队任务中创建 MCP 客户端')
    const message = JSON.stringify({ token, name, args }) + '\n'
    if (Buffer.byteLength(message) > 1048576) throw Error('请求超过 1 MB')
    const deadline = Date.now() + 18000
    let attempted = false,
      missing = 0
    while (Date.now() < deadline) {
      let busy = false
      try {
        const id = fs.readFileSync(marker(root), 'utf8')
        if (!/^deskfolk-[\da-f-]{36}$/.test(id)) throw Error('Studio 连接标记无效')
        return await exchange(id, message)
      } catch (e) {
        if (!['ENOENT', 'ECONNREFUSED', 'EBUSY'].includes(e.code)) throw e
        busy = e.code === 'EBUSY'
      }
      // An existing pipe briefly disappears between two requests.
      if (!busy && !attempted && ++missing >= 3) {
        attempted = true
        starting ??= launch().finally(() => {
          starting = undefined
        })
        await starting
      }
      await delay(150)
    }
    throw Error('未能连接 Studio，请检查托盘及「团队任务」中的接入状态')
  }
}
module.exports = { client }
