// usage: node tmp2/call.mjs METHOD /path [bodyFile] [outFile] [maxChars]
import fs from 'node:fs';
const [method, path, bodyFile, outFile = 'out.json', max = '3000'] = process.argv.slice(2);
const dir = new URL('.', import.meta.url);
const headers = { 'content-type': 'application/json' };
const keyFile = new URL('key.txt', dir);
if (fs.existsSync(keyFile)) headers.authorization = 'Bearer ' + fs.readFileSync(keyFile, 'utf8').trim();
const opts = { method, headers };
if (bodyFile && bodyFile !== '-') opts.body = fs.readFileSync(new URL(bodyFile, dir), 'utf8');
const r = await fetch('http://127.0.0.1:3000' + path, opts);
const t = await r.text();
let pretty = t;
try { pretty = JSON.stringify(JSON.parse(t), null, 2); } catch {}
fs.writeFileSync(new URL(outFile, dir), pretty);
console.log('HTTP', r.status, '\n' + pretty.slice(0, Number(max)));
console.log('DONE');
