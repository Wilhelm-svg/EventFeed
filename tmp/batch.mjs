// usage: node batch.mjs <file.json>  where file is [{label, method, path, body?}]
import fs from 'node:fs';
const dir = 'c:/Users/wmull/src/EventFeed/tmp/';
const key = fs.readFileSync(dir + 'key.txt', 'utf8').trim();
const calls = JSON.parse(fs.readFileSync(dir + process.argv[2], 'utf8'));
const out = [];
for (const c of calls) {
  const res = await fetch('http://127.0.0.1:3000' + c.path, { method: c.method, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: c.body ? JSON.stringify(c.body) : undefined });
  const j = await res.json();
  fs.writeFileSync(dir + `b-${c.label}.json`, JSON.stringify(j, null, 2));
  out.push(`== ${c.label} HTTP ${res.status} ok=${j.ok} :: ${j.summary}`);
  if (j.error) out.push('  error=' + JSON.stringify(j.error).slice(0, 1200));
  if (j.warnings?.length) out.push('  warnings=' + JSON.stringify(j.warnings).slice(0, 600));
  out.push('  result=' + JSON.stringify(j.result).slice(0, c.max || 700));
}
fs.writeFileSync(dir + 'batch-out.txt', out.join('\n'));
console.log('DONE');
