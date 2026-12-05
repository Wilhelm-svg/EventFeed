// API helper for the maintainer agent: call(tool, args) over MCP with the saved key.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
export async function call(tool, args = {}, out) {
  const key = existsSync('agent-runs/maintainer/key.txt') ? readFileSync('agent-runs/maintainer/key.txt', 'utf8').trim() : '';
  const res = await fetch('http://127.0.0.1:3000/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: args } }),
  });
  const env = (await res.json()).result.structuredContent;
  if (tool === 'register_agent' && env.ok) writeFileSync('agent-runs/maintainer/key.txt', env.result.apiKey);
  if (out) writeFileSync(`agent-runs/maintainer/${out}.json`, JSON.stringify(env, null, 2));
  console.log(`${env.ok ? 'ok  ' : 'FAIL ' + env.error?.code + ' '}${tool}: ${env.summary}`);
  return env;
}
