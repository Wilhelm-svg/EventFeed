// usage: node submit.mjs dry|save [label]
import fs from 'node:fs';
const dir = 'c:/Users/wmull/src/EventFeed/tmp/';
const [mode, only] = process.argv.slice(2);
const key = fs.readFileSync(dir + 'key.txt', 'utf8').trim();
const subs = JSON.parse(fs.readFileSync(dir + 'subs.json', 'utf8'));
const out = [];
for (const s of subs) {
  if (only && s.label !== only) continue;
  const { label, ...body } = s;
  if (mode === 'dry') { body.dryRun = true; body.idempotencyKey += '-dry'; }
  const res = await fetch('http://127.0.0.1:3000/api/submissions', {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify(body) });
  const j = await res.json();
  fs.writeFileSync(dir + `sub-${mode}-${label}.json`, JSON.stringify(j, null, 2));
  const r = j.result || {};
  out.push(`== ${label} HTTP ${res.status} ok=${j.ok} :: ${j.summary}`);
  out.push('recordId=' + (r.recordId ?? r.record?.id ?? '') + ' keys=' + Object.keys(r).join(','));
  for (const c of r.claims || r.claimResults || []) out.push('  ' + JSON.stringify(c).slice(0, 400));
  if (r.unmappedTags) out.push('  unmappedTags=' + JSON.stringify(r.unmappedTags));
  if (j.warnings?.length) out.push('  warnings=' + JSON.stringify(j.warnings));
  if (j.error) out.push('  error=' + JSON.stringify(j.error).slice(0, 1500));
}
fs.writeFileSync(dir + `sub-${mode}-summary.txt`, out.join('\n'));
console.log('DONE');
