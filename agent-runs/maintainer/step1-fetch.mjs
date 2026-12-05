// Step 1: register and snapshot the two sources the reviewer pointed to for the whale records.
import { existsSync } from 'node:fs';
import { call } from './api.mjs';
if (!existsSync('agent-runs/maintainer/key.txt')) await call('register_agent', { agentId: 'feed-maintainer-1', organisation: 'Magic Safari Research' });
const w = await call('fetch_source', { url: 'https://www.whalehermanus.com/', find: 'late November' }, 'whale');
console.log((w.result?.matches ?? []).slice(0, 3).join('\n---\n'));
const f = await call('fetch_source', { url: 'https://hermanuswhalefestival.co.za/', find: 'October' }, 'fest');
console.log((f.result?.matches ?? []).slice(0, 3).join('\n---\n'));
