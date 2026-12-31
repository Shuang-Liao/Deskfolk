// JSON-quoted strings are safe for Windows paths in both TOML and YAML.
function formats({ command, args, env }) {
  const quote = JSON.stringify
  const codex = [
    '[mcp_servers.studio]',
    'command = ' + quote(command),
    'args = ' + quote(args),
    'startup_timeout_sec = 30',
    'tool_timeout_sec = 90',
    '',
    '[mcp_servers.studio.env]',
    ...Object.entries(env).map(([key, value]) => key + ' = ' + quote(value)),
  ].join('\n')
  const dsh = [
    '- id: mcp-studio',
    "  name: '@deepseek-ai/dsh-mcp-client'",
    '  config:',
    '    serverName: studio',
    '    transport: stdio',
    '    command: ' + quote(command),
    '    args: ' + quote(args),
    '    env: ' + quote(env),
    '    startupTimeoutMs: 30000',
    '    toolCallTimeoutMs: 90000',
  ].join('\n')
  return { json: quote({ mcpServers: { studio: { command, args, env } } }, null, 2), codex, dsh }
}
module.exports = { formats }
