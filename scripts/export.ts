// Exports the live database to readable JSON in data/export/ so the data can be committed and reviewed.
// Read-only. API keys are never exported (only agent ids and organisations).
import Database from 'better-sqlite3';
import { mkdirSync, writeFileSync } from 'node:fs';

const db = new Database(process.env.EVENTFEED_DB ?? 'data/eventfeed.db', { readonly: true });
const all = (sql: string) => db.prepare(sql).all() as any[];
const parse = (rows: any[], cols: string[]) => rows.map((r) => { for (const c of cols) if (r[c] != null) r[c] = JSON.parse(r[c]); return r; });
const out = 'data/export';
mkdirSync(out, { recursive: true });
const save = (name: string, data: unknown) => writeFileSync(`${out}/${name}.json`, JSON.stringify(data, null, 2) + '\n');

const claims = parse(all('SELECT id, recordId, agentId, field, raw, canonical, sourceUrl, tier, tierBasis, excerpt, status, note, createdAt FROM claims ORDER BY createdAt, rowid'), ['raw', 'canonical']);
const records = parse(all('SELECT id, type, version, data, createdAt, updatedAt FROM records ORDER BY createdAt'), ['data'])
  .map((r) => ({ ...r, claims: claims.filter((c) => c.recordId === r.id) }));

save('records', records);
save('glossary', parse(all('SELECT * FROM glossary ORDER BY domain, term'), ['synonyms']));
save('glossary-history', parse(all('SELECT * FROM glossary_history ORDER BY term, version'), ['data']));
save('knowledge', parse(all('SELECT * FROM knowledge ORDER BY slug'), ['data']));
save('reviews', parse(all('SELECT id, kind, refId, proposerAgentId, reviewerAgentId, status, checksPerformed, reason, payload, createdAt, decidedAt FROM reviews ORDER BY createdAt'), ['payload']));
save('agents', all('SELECT id, organisation, createdAt FROM agents ORDER BY createdAt'));
save('sources', all('SELECT * FROM sources ORDER BY tier, domain'));
save('audit', parse(all('SELECT * FROM audit ORDER BY id'), ['detail']));

console.log(`Exported ${records.length} records, ${claims.length} claims to ${out}/`);
