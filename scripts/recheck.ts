// Weekly re-check, deterministic and LLM-free: re-fetch each cited source page once and confirm every live claim's
// quoted excerpt is still on it. Only claims that fail need an agent (and tokens). Writes data/recheck-latest.json.
// Run with the server stopped or running (SQLite WAL allows both). Uses the real network.
import { writeFileSync } from 'node:fs';
import { createDb } from '../src/db.js';
import { fetchSource, realNet } from '../src/fetch.js';
import { excerptKey } from '../src/normalize.js';

const db = createDb(process.env.EVENTFEED_DB ?? 'data/eventfeed.db');
const now = new Date();
const claims = db.sql.prepare(`SELECT c.id, c.recordId, c.field, c.excerpt, s.url, json_extract(r.data, '$.name') AS name
  FROM claims c JOIN snapshots s ON s.id = c.snapshotId JOIN records r ON r.id = c.recordId
  WHERE c.status IN ('accepted', 'provisional') AND c.excerpt IS NOT NULL`).all() as any[];

const byUrl = new Map<string, any[]>();
for (const c of claims) byUrl.set(c.url, [...(byUrl.get(c.url) ?? []), c]);

const pages: any[] = [];
for (const [url, cs] of byUrl) {
  try {
    const { snapshot } = await fetchSource(db, realNet, url, now, true);
    const text = excerptKey(snapshot.text);
    const missing = cs.filter((c) => !text.includes(excerptKey(c.excerpt)));
    pages.push({ url, status: missing.length ? 'changed' : 'ok', claims: cs.length, newSnapshotId: snapshot.id,
      needsAgent: missing.map((c) => ({ recordId: c.recordId, name: c.name, field: c.field, excerpt: c.excerpt })) });
  } catch (e: any) {
    pages.push({ url, status: 'unreachable', claims: cs.length, error: e.code ?? e.message,
      needsAgent: cs.map((c) => ({ recordId: c.recordId, name: c.name, field: c.field, excerpt: c.excerpt })) });
  }
}
const needsAgent = pages.flatMap((p) => p.needsAgent);
const report = { checkedAt: now.toISOString(), pages: pages.length, claims: claims.length,
  ok: pages.filter((p) => p.status === 'ok').length, changed: pages.filter((p) => p.status === 'changed').length,
  unreachable: pages.filter((p) => p.status === 'unreachable').length, claimsNeedingAgent: needsAgent.length, details: pages };
writeFileSync('data/recheck-latest.json', JSON.stringify(report, null, 2) + '\n');
console.log(`Re-checked ${claims.length} claims on ${pages.length} pages: ${report.ok} ok, ${report.changed} changed, ${report.unreachable} unreachable; ${needsAgent.length} claim(s) need an agent.`);
