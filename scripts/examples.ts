// Regenerates docs/feed-examples/ from the running server (planner scenarios A, B, C) plus a data-quality summary.
// The output is committed, so `npm run examples` then `git diff docs/feed-examples/` shows what a change did to real results.
// Read-only: no API key needed. Run the server first (npm run dev).
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.EVENTFEED_URL ?? 'http://127.0.0.1:3000';
let id = 0;
async function call(name: string, args: object): Promise<any> {
  const res = await fetch(`${BASE}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name, arguments: args } }) });
  const env = (await res.json()).result.structuredContent;
  if (!env.ok) throw new Error(`${name}: ${env.error.code} ${env.error.message}`);
  return env;
}

const OUT = 'docs/feed-examples';
mkdirSync(OUT, { recursive: true });
const save = (n: string, env: unknown) => writeFileSync(`${OUT}/${n}.json`, JSON.stringify(env, null, 2) + '\n');

const STAY_A = '4 September 2027 to 13 September 2027';
const A = await call('trip_feed', { location: 'Hermanus', stay: STAY_A, interests: ['wildlife', 'whale watching', 'markets', 'festival', 'outdoors'], audience: 'family' });
const C = await call('trip_feed', { location: 'Hermanus', stay: '22 June 2027 to 29 June 2027', interests: ['food', 'wine', 'arts', 'live music'] });
// B: revisit A. SINCE is fixed so the output is reproducible: everything changed after it is reported.
const SINCE = process.env.SINCE ?? '2026-12-03T19:53:06.143Z';
const saved = [...new Set([...A.result.recommended, ...A.result.needsResearch].map((x: any) => x.id))];
const B = await call('check_saved_events', { eventIds: saved, since: SINCE, stay: STAY_A });
save('A-family-september-2027', A);
save('B-revisit-saved-september-trip', { request: { eventIds: saved, since: SINCE }, ...B });
save('C-couple-food-wine-music-june-2027', C);

// Data-quality summary: the measurable metrics from docs/product.md.
const all = await call('search_records', { location: 'Hermanus', type: 'event', limit: 50 });
const year = await call('trip_feed', { location: 'Hermanus', stay: '1 January 2027 to 31 December 2027' });
const listed = [...year.result.recommended, ...year.result.alsoHappening];
const lv = (l: string) => listed.filter((e: any) => e.confidence.level === l).length;
const quality = {
  events: all.result.total,
  decisionReady: all.result.results.filter((r: any) => r.decisionReady).length,
  eventsWithOpenConflicts: all.result.results.filter((r: any) => r.openConflicts.length).length,
  onIn2027: listed.length,
  confidenceIn2027: { verified: lv('verified'), provisional: lv('provisional'), uncertain: lv('uncertain') },
  knownButNoDates: year.result.needsResearch.length,
};
save('quality', quality);

const cell = (s: string) => s.replace(/\|/g, '/');
const feedMd = (env: any) => [
  `**${env.summary}**`, '',
  '| # | Event | When | Relevance | Confidence | Next step |', '|---|---|---|---|---|---|',
  ...env.result.recommended.map((e: any, i: number) => `| ${i + 1} | ${cell(e.name)} | ${cell(e.whenText)} | **${cell(e.relevance.bandReason)}** ${cell(e.relevance.reasons.join(' '))} | **${e.confidence.level}**: ${cell(e.confidence.reasons.join(' '))} | ${cell(e.actionability.next)} |`),
  '',
  env.result.alsoHappening.length ? `Also on (no interest match): ${env.result.alsoHappening.map((e: any) => e.name).join('; ')}` : '',
  env.result.needsAttention.length ? `Needs attention: ${env.result.needsAttention.map((e: any) => `${e.name} (${e.reason})`).join('; ')}` : '',
  env.result.needsResearch.length ? `Known but no dates yet: ${env.result.needsResearch.map((e: any) => e.name).join('; ')}` : '',
].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
const revisitMd = (env: any) => [`**${env.summary}**`, '',
  '| Event | Verdict | Values changed | New sources | Review decisions | Alerts | Confidence now |', '|---|---|---|---|---|---|---|',
  ...env.result.events.map((e: any) => `| ${cell(e.name)} | **${e.verdict}** | ${e.changes.map((c: any) => c.field).join(', ') || '—'} | ${e.evidenceChanges.map((c: any) => `${c.field} (${c.kind})`).join(', ') || '—'} | ${e.reviewChanges.map((c: any) => `${c.field} ${c.decision}`).join(', ') || '—'} | ${cell(e.alerts.join(' ')) || '—'} | ${e.confidence.level} |`)].join('\n');

writeFileSync(`${OUT}/README.md`, [
  '# Feed examples (generated)', '',
  'Real output from the live API on the committed dataset. Regenerate with `npm run examples` (server running), then `git diff docs/feed-examples/` to see the effect of any change. Every event and date traces to a quoted source in `data/export/records.json`; nothing here is invented.', '',
  '## Data quality', '', '```json', JSON.stringify(quality, null, 2), '```', '',
  `## A. Family, 4–13 September 2027`, '`trip_feed { location: "Hermanus", stay: "4 September 2027 to 13 September 2027", interests: [wildlife, whale watching, markets, festival, outdoors], audience: "family" }`', '', feedMd(A), '',
  `## B. Revisiting the September trip (changes since ${SINCE})`, '`check_saved_events { eventIds: <events saved from A>, since, stay }`', '', revisitMd(B), '',
  '## C. Couple: food, wine, arts and live music, 22–29 June 2027', '`trip_feed { location: "Hermanus", stay: "22 June 2027 to 29 June 2027", interests: [food, wine, arts, live music] }`', '', feedMd(C), '',
].join('\n'));
console.log(`Wrote ${OUT}/ (A: ${A.result.recommended.length} recommended, B: ${B.summary}, C: ${C.result.recommended.length} recommended)`);
console.log(JSON.stringify(quality));
