// usage: node post.mjs /api/path body.json [dry]  -> writes res-<body>, prints compact summary
import fs from 'node:fs';
const dir = new URL('.', import.meta.url);
const key = fs.readFileSync(new URL('key.txt', dir), 'utf8').trim();
const [path, file, dry] = process.argv.slice(2);
const body = JSON.parse(fs.readFileSync(new URL(file, dir), 'utf8'));
if (dry === 'dry') body.dryRun = true;
if (dry === 'save') delete body.dryRun;
const r = await fetch('http://127.0.0.1:3000' + path, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
  body: JSON.stringify(body),
});
const j = await r.json();
const out = 'res-' + (dry || 'x') + '-' + file;
fs.writeFileSync(new URL(out, dir), JSON.stringify(j, null, 2));
const lines = [`HTTP ${r.status} ${j.summary}`, 'warnings: ' + JSON.stringify(j.warnings)];
if (j.error) lines.push('error: ' + JSON.stringify(j.error));
const res = j.result || {};
for (const c of res.claims || res.claimResults || []) lines.push(`  ${c.field}: ${c.status} ${c.code ?? ''} ${c.message ?? ''} ${JSON.stringify(c.normalized ?? c.interpreted ?? c.value ?? '')}`);
for (const k of ['recordId', 'id', 'reviewId', 'unmappedTags', 'duplicateOf', 'possibleDuplicates']) if (res[k] !== undefined) lines.push(`${k}: ${JSON.stringify(res[k])}`);
fs.writeFileSync(new URL('sum-' + out.replace('.json', '.txt'), dir), lines.join('\n'));
console.log('DONE ' + out);
