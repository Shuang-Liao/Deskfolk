const { check } = require('./common.cjs')
const { setTimeout: delay } = require('node:timers/promises')

function decode(text) {
  try {
    return JSON.parse(text)
  } catch {
    throw Error('响应格式无效，请检查地址、协议或代理')
  }
}

// SSE separates events with a blank line, not with transport chunk boundaries.
async function* events(res) {
  if (!res.headers.get('content-type')?.toLowerCase().includes('text/event-stream')) {
    yield decode(await res.text())
    return
  }
  const decoder = new TextDecoder()
  let line = '',
    parts = [],
    length = 0,
    cr = false
  function* feed(text) {
    for (const ch of text) {
      if (cr && ch === '\n') {
        cr = false
        continue
      }
      cr = ch === '\r'
      if (!cr && ch !== '\n') {
        check(++length <= 4_000_000, '响应事件超出限制')
        line += ch
        continue
      }
      if (!line) {
        length = 0
        const data = parts.join('\n').trim()
        parts = []
        if (data) yield data
      } else if (line === 'data' || line.startsWith('data:'))
        parts.push(line.slice(5).replace(/^ /, ''))
      line = ''
    }
  }
  for await (const chunk of res.body) {
    for (const data of feed(decoder.decode(chunk, { stream: true }))) {
      if (data === '[DONE]') return
      yield decode(data)
    }
  }
  for (const data of feed(decoder.decode() + '\n\n')) {
    if (data === '[DONE]') return
    yield decode(data)
  }
}

async function post(url, options, { retry, progress }) {
  for (let attempt = 0; ; attempt++) {
    options.signal.throwIfAborted()
    let response
    try {
      response = await fetch(url, options)
    } catch {
      options.signal.throwIfAborted()
      if (!retry || attempt) throw Error('模型服务连接失败，请检查网络和接口地址')
    }
    if (response?.ok) return response
    const status = response?.status
    await response?.body?.cancel()
    const wait = response?.headers.get('retry-after')
    const ms = wait
      ? /^\d+$/.test(wait)
        ? Number(wait) * 1000
        : Date.parse(wait) - Date.now()
      : 700
    if (
      retry &&
      !attempt &&
      (!status || [429, 502, 503, 504].includes(status)) &&
      Number.isFinite(ms) &&
      ms <= 5000
    ) {
      progress?.('连接暂时不可用，正在重试一次')
      await delay(Math.max(100, ms), undefined, { signal: options.signal })
      continue
    }
    const hint =
      {
        400: '检查模型、协议或工具参数',
        401: '密钥无效',
        403: '无权限',
        404: '检查接口地址与模型名',
        408: '服务端等待超时',
        429: '额度不足或请求过多',
      }[status] || '服务请求失败'
    throw Error('HTTP ' + status + ' · ' + hint)
  }
}
module.exports = { events, post }
