// usage: node fetchmany.mjs name=url=find ...
import fs from 'node:fs';
const dir = new URL('.', import.meta.url);
const key = fs.readFileSync(new URL('key.txt', dir), 'utf8').trim();
for (const arg of process.argv.slice(2)) {
  const [n, u, f] = arg.split('|');
  const r = await fetch('http://127.0.0.1:3000/api/sources/fetch', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
    body: JSON.stringify(f ? { url: u, find: f } : { url: u }),
  });
  const j = await r.json();
  fs.writeFileSync(new URL('fr-' + n + '.json', dir), JSON.stringify(j, null, 2));
  console.log(n, r.status, '|', j.summary, '|', j.result?.title, '|', JSON.stringify(j.error?.problems ?? ''), '|', JSON.stringify(j.warnings));
}
console.log('DONE');
