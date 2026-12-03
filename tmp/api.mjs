// usage: node tmp/api.mjs METHOD PATH [bodyFile] [outFile]
import fs from 'node:fs';
const [method, path, bodyFile, outFile] = process.argv.slice(2);
const keyFile = new URL('./key.txt', import.meta.url);
const headers = { 'content-type': 'application/json' };
if (fs.existsSync(keyFile)) headers.authorization = 'Bearer ' + fs.readFileSync(keyFile, 'utf8').trim();
const body = bodyFile && bodyFile !== '-' ? fs.readFileSync(bodyFile, 'utf8') : undefined;
const res = await fetch('http://127.0.0.1:3000' + path, { method, headers, body });
const text = await res.text();
let out;
try { out = JSON.stringify(JSON.parse(text), null, 2); } catch { out = text; }
if (outFile) fs.writeFileSync(outFile, out);
console.log('HTTP ' + res.status);
console.log(outFile ? out.slice(0, 3000) : out);
