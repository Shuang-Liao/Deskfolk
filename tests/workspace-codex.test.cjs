const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const http = require('node:http')
const path = require('node:path')
const { codex } = require('../electron/workspace/providers.cjs')

// Local Codex, with a temporary configuration and a loopback-only model endpoint.
// No personal login or external inference required.
test(
  'native Codex exposes only the employee tool and returns the tool result',
  { skip: process.env.DESKFOLK_TEST_MXC !== '1' },
  async (t) => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'deskfolk-native-'))
    const requests = [],
      invocations = []
    const server = http.createServer(async (req, res) => {
      let input = ''
      for await (const chunk of req) input += chunk
      if (req.method !== 'POST') {
        res.writeHead(404)
        res.end()
        return
      }
      const body = JSON.parse(input)
      requests.push(body)
      const done = input.includes('tool-reply')
      const item = done
        ? {
            type: 'message',
            id: 'msg_1',
            role: 'assistant',
            content: [{ type: 'output_text', text: 'abc' }],
          }
        : { id: 'fc_1', call_id: 'call_1', type: 'function_call', name: 'probe', arguments: '{}' }
      res.writeHead(200, { 'content-type': 'text/event-stream' })
      const events = [
        { type: 'response.created', response: { id: 'resp_1' } },
        { type: 'response.output_item.added', item: { ...item, content: [] } },
      ]
      if (done)
        events.push({
          type: 'response.output_text.delta',
          item_id: 'msg_1',
          delta: 'abc',
          output_index: 0,
          content_index: 0,
        })
      events.push(
        { type: 'response.output_item.done', item },
        {
          type: 'response.completed',
          response: { id: 'resp_1', status: 'completed', output: [item] },
        },
      )
      for (const event of events) res.write('data: ' + JSON.stringify(event) + '\n\n')
      res.end()
    })
    const original = process.env.CODEX_HOME
    process.env.CODEX_HOME = home
    t.after(async () => {
      if (original) process.env.CODEX_HOME = original
      else delete process.env.CODEX_HOME
      server.close()
      await fs.promises.rm(home, { recursive: true, force: true, maxRetries: 12 })
    })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    fs.writeFileSync(
      path.join(home, 'config.toml'),
      'model_provider="fixture"\nmodel="gpt-5.4"\n[model_providers.fixture]\nname="fixture"\nbase_url="http://127.0.0.1:' +
        server.address().port +
        '/v1"\nwire_api="responses"\nrequires_openai_auth=false\n[mcp_servers.unrelated]\nenabled=true\ncommand="not-a-program"\n',
    )
    const available = await codex({
      cwd: path.join(home, 'empty'),
      listOnly: true,
      signal: AbortSignal.timeout(35000),
    })
    assert.ok(available.length)
    assert.equal(requests.length, 0)
    let answer = ''
    await codex({
      cwd: path.join(home, 'empty'),
      model: 'default',
      effort: 'high',
      system: 'test',
      messages: [{ role: 'user', content: 'test' }],
      tools: [
        { name: 'probe', description: 'test', inputSchema: { type: 'object', properties: {} } },
      ],
      delta: (s) => (answer += s),
      invoke: async (name) => {
        invocations.push(name)
        return 'tool-reply'
      },
      signal: AbortSignal.timeout(35000),
    })
    assert.deepEqual(invocations, ['probe'])
    assert.equal(answer, 'abc')
    assert.equal(requests.length, 2)
    assert.ok(requests.every((r) => r.reasoning?.effort === 'high'))
    for (const r of requests)
      assert.deepEqual(
        r.tools.map((t) => t.name).filter((n) => n !== 'request_user_input'),
        ['probe'],
      )
  },
)
