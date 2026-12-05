import { z } from 'zod';
import { p, type Db } from './db.js';
import { ApiError, type Ctx, type OpResult } from './registry.js';
import { claimsFor, liveClaim, loadRecord, openConflictClaims, whenText, type ClaimRow, type RecordRow } from './records.js';
import { parseWhen, type DateRange } from './when.js';
import { matchWhen } from './match.js';
import { resolve } from './glossary.js';

/**
 * Trip feed: discovery → eligibility → relevance → confidence → actionability.
 * Relevance and confidence are kept separate on purpose: a highly relevant event can have uncertain dates,
 * and a well-sourced event can be irrelevant to this traveller.
 */

const AUDIENCES = { family: 'family-friendly', 'with-pets': 'pet-friendly' } as const;
type Audience = keyof typeof AUDIENCES;

const list = z.union([z.string(), z.array(z.string())]).transform((v) => (Array.isArray(v) ? v : [v]).flatMap((s) => s.split(',')).map((s) => s.trim()).filter(Boolean));

export const tripFeedInput = z.strictObject({
  location: z.string().min(2).describe('Town or region, e.g. "Hermanus"'),
  stay: z.string().min(4).describe('Travel dates in plain words, e.g. "4 September 2027 to 13 September 2027" or "September 2027"'),
  interests: list.optional().describe('What the traveller enjoys, glossary terms or synonyms, e.g. ["wine", "live music"]'),
  audience: z.enum(Object.keys(AUDIENCES) as [Audience, ...Audience[]]).optional().describe('"family" (travelling with children) or "with-pets"'),
});

type Timing = { kind: 'fixed' | 'repeats' | 'season' | 'annual-pattern'; reason: string; strong: boolean; weakReason?: string };

/** How the event's timing meets the stay. strong = the record says it happens while the traveller is there.
 *  Unknown is never read as yes: dated events count as strong only when datesConfirmed is explicitly true. */
function timing(rec: RecordRow, range: DateRange): Timing | null {
  const t = rec.data.temporal;
  const dc = rec.data.datesConfirmed;
  const why = matchWhen(t, range);
  if (!why) return null;
  if (t.type === 'dated') {
    return { kind: 'fixed', reason: why, strong: dc === true,
      weakReason: dc === false ? 'The organiser has not confirmed these dates.' : dc === undefined ? 'Dates are on record, but whether the organiser has confirmed them is not recorded.' : undefined };
  }
  if (t.type === 'seasonal') {
    const inPeak = t.peakMonths?.some((m: number) => monthsOf(range).has(m));
    // A season is a period, not a schedule: say what the record holds, and make no claim about what happens on a given day.
    return { kind: 'season', reason: `${why}${inPeak ? ' (peak months)' : ''}. This is a season: the record gives months, not specific days or times.`, strong: true };
  }
  if (t.frequency === 'weekly') return { kind: 'repeats', reason: why, strong: dc !== false, weakReason: dc === false ? 'The schedule is marked not confirmed.' : undefined };
  return { kind: 'annual-pattern', reason: why, strong: false, weakReason: 'Held every year in these months, but no dates are on record for this stay: a typical pattern, not a schedule.' };
}

function monthsOf(r: DateRange): Set<number> {
  const out = new Set<number>();
  let [y, m] = r.start.split('-').map(Number);
  const [ey, em] = r.end.split('-').map(Number);
  while ((y < ey || (y === ey && m <= em)) && out.size < 12) { out.add(m); m === 12 ? ((m = 1), y++) : m++; }
  return out;
}

/** Confidence: how reliable and current the dates are. Separate from relevance. */
export function confidence(rec: RecordRow, claims: ClaimRow[]): { level: 'verified' | 'provisional' | 'uncertain'; reasons: string[] } {
  const reasons: string[] = [];
  const tc = liveClaim(claims, 'temporal');
  const conflict = openConflictClaims(rec, claims).some((c) => c.field === 'temporal');
  const pending = claims.some((c) => c.field === 'temporal' && c.status === 'pending_review');
  let level: 'verified' | 'provisional' | 'uncertain' = 'verified';
  const down = (to: 'provisional' | 'uncertain', why: string) => { reasons.push(why); if (level === 'verified' || to === 'uncertain') level = to; };
  if (!tc) down('uncertain', 'No dates on record.');
  else {
    reasons.push(`Dates from a tier ${tc.tier} source (${tc.sourceUrl}).`);
    if (tc.status === 'provisional') down('provisional', 'Dates not yet checked by an independent reviewer.');
    if (tc.tier > 2) down('uncertain', 'Dates come only from a listing or unknown site, not the organiser or tourism body.');
  }
  if (rec.data.datesConfirmed === false && rec.data.temporal?.type !== 'seasonal') down('uncertain', 'The organiser has not confirmed dates for this edition.');
  if (rec.data.datesConfirmed === undefined && rec.data.temporal?.type === 'dated') down('provisional', 'Not recorded whether the organiser has confirmed these dates (unknown, not "unconfirmed").');
  if (conflict) down('uncertain', 'Sources disagree on the dates (open conflict).');
  if (pending) down('provisional', 'A date change is waiting for review.');
  if (level === 'verified') reasons.push('Reviewed by an independent agent; no open conflicts.');
  return { level, reasons };
}

/** Actionability: what the planner can do next with this event. */
function actionability(rec: RecordRow, claims: ClaimRow[]) {
  const d = rec.data;
  if (d.bookingUrl) return { level: 'bookable', next: `Book or buy tickets: ${d.bookingUrl}` };
  if (d.officialUrl) return { level: 'official-site', next: `Check details on the official site: ${d.officialUrl}` };
  const src = liveClaim(claims, 'temporal')?.sourceUrl ?? liveClaim(claims, 'name')?.sourceUrl;
  return { level: 'source-only', next: `No official site on record. Confirm with the organiser before telling the client${src ? ` (source: ${src})` : ''}.` };
}

const ORDER = { high: 0, medium: 1, low: 2 } as const;
const CONF = { verified: 0, provisional: 1, uncertain: 2 } as const;

export function tripFeed(input: z.infer<typeof tripFeedInput>, { db, now }: Ctx): OpResult {
  const parsed = parseWhen(input.stay, now());
  if (!parsed.ok) throw new ApiError(400, 'STAY_INVALID', parsed.message, { suggestions: parsed.suggestions });
  const range = parsed.range;
  const warnings = [...parsed.assumptions];
  const today = now().toISOString().slice(0, 10);
  if (range.end < today) warnings.push(`These dates are in the past (today is ${today}).`);

  const interests: string[] = [];
  const askedAs: Record<string, string> = {}; // canonical term → the planner's word, when they differ
  for (const w of input.interests ?? []) {
    const hit = resolve(db, w, 'interest')[0];
    if (hit) { interests.push(hit.entry.term); if (hit.via !== 'term') askedAs[hit.entry.term] = w; }
    else warnings.push(`Interest "${w}" is not in the glossary, so it was ignored. Use lookup_glossary to find the right term.`);
  }
  const wanted = [...new Set(interests)];
  const audienceTag = input.audience ? AUDIENCES[input.audience] : undefined;

  // 1. Discovery: every event stored for this place.
  const q = input.location.toLowerCase();
  const discovered = (db.sql.prepare("SELECT id FROM records WHERE type = 'event' ORDER BY createdAt").all() as any[])
    .map((r) => loadRecord(db, r.id)!)
    .filter((r) => [r.data.town, r.data.region].filter(Boolean).some((v: string) => v.toLowerCase().includes(q) || q.includes(v.toLowerCase())));

  const items: any[] = [];
  const attention: any[] = [];
  const excluded: any[] = [];
  const needsResearch: any[] = [];
  for (const rec of discovered) {
    const d = rec.data;
    const claims = claimsFor(db, rec.id);
    const base = { id: rec.id, name: d.name };
    // 2. Eligibility.
    if (!d.temporal) { needsResearch.push({ ...base, reason: 'No dates on record yet, so it cannot be matched to a stay.' }); continue; }
    const tm = timing(rec, range);
    if (!tm) continue; // outside the stay: not listed
    const statusClaim = liveClaim(claims, 'status');
    if (d.status === 'cancelled' || d.status === 'ended') {
      if (statusClaim?.status === 'provisional') {
        attention.push({ ...base, reason: `Reported ${d.status} by ${statusClaim.sourceUrl}, not yet reviewed. Do not recommend until confirmed.` });
      } else excluded.push({ ...base, reason: `Status is ${d.status} (reviewed).` });
      continue;
    }
    if (d.temporal.type === 'dated' && (d.temporal.endDate ?? d.temporal.startDate) < today) { excluded.push({ ...base, reason: 'This edition has already taken place.' }); continue; }
    if (d.status === 'postponed') attention.push({ ...base, reason: 'Status is postponed: new dates unknown.' });

    // 3. Relevance (why this suits the traveller).
    const tags: string[] = d.tags ?? [];
    const matched = wanted.filter((t) => tags.includes(t));
    const audienceOk = audienceTag ? tags.includes(audienceTag) : undefined;
    const reasons = [`When: ${tm.reason}`];
    // Matches are exact glossary terms on the event's tags; when the planner used a synonym, say so.
    if (matched.length) reasons.push(`Matches interests: ${matched.map((t) => (askedAs[t] ? `${t} (you asked "${askedAs[t]}")` : t)).join(', ')}.`);
    // A missing audience tag is unknown, never "unsuitable": it lowers the band, it never removes the event.
    if (audienceTag) reasons.push(audienceOk ? `Tagged ${audienceTag}.` : `Not tagged ${audienceTag}; suitability unknown, not ruled out.`);
    const interestFit = wanted.length === 0 || matched.length > 0;
    let band: 'high' | 'medium' | 'low';
    if (wanted.length && !matched.length) band = 'low';
    else if (tm.strong && interestFit && audienceOk !== false) band = 'high';
    else band = 'medium';
    if (!tm.strong && tm.weakReason) reasons.push(tm.weakReason);
    const why = band === 'low'
      ? `Low: on during the stay, but its tags match none of the requested interests (${wanted.join(', ')}).`
      : band === 'high'
        ? `High: on during the stay${matched.length ? `, matches ${matched.join(', ')}` : ''}${audienceOk ? `, tagged ${audienceTag}` : ''}.`
        : `Medium, not high, because ${[!tm.strong && 'its dates are not certain for this stay', audienceOk === false && `it is not tagged ${audienceTag} (unknown, not unsuitable)`].filter(Boolean).join(' and ')}.`;

    // 4. Confidence and 5. actionability.
    const conf = confidence(rec, claims);
    const act = actionability(rec, claims);
    const caveats: string[] = [];
    if (d.whatToExpect) caveats.push(d.whatToExpect);
    if (conf.level !== 'verified') caveats.push(...conf.reasons.filter((r) => !r.startsWith('Dates from')));
    if (!d.venue) caveats.push('Venue not on record.');

    items.push({
      ...base,
      description: d.description ?? null,
      whenText: whenText(d.temporal, d.datesConfirmed),
      timingKind: tm.kind,
      venue: d.venue ?? null,
      tags,
      relevance: { band, bandReason: why, matchedInterests: matched, reasons },
      confidence: conf,
      actionability: act,
      caveats,
    });
  }
  items.sort((a, b) => ORDER[a.relevance.band as keyof typeof ORDER] - ORDER[b.relevance.band as keyof typeof ORDER]
    || b.relevance.matchedInterests.length - a.relevance.matchedInterests.length
    || CONF[a.confidence.level as keyof typeof CONF] - CONF[b.confidence.level as keyof typeof CONF]
    || a.name.localeCompare(b.name));

  const recommended = items.filter((i) => i.relevance.band !== 'low');
  const alsoHappening = items.filter((i) => i.relevance.band === 'low');
  const count = (l: string) => recommended.filter((i) => i.confidence.level === l).length;
  return {
    result: {
      trip: { location: input.location, stay: range, interests: wanted, audience: input.audience ?? null },
      recommended,
      alsoHappening,
      needsAttention: attention,
      excluded,
      needsResearch,
      legend: {
        relevance: 'high = certainly on during the stay and fits the interests/audience; medium = fits but timing is a typical pattern or no interests were given; low = on during the stay but matches none of the interests.',
        confidence: 'verified = reviewed dates from an official or tourism source; provisional = not yet reviewed; uncertain = unconfirmed edition, weak source or conflicting sources.',
        actionability: 'bookable = booking link on record; official-site = official site to check; source-only = confirm with the organiser first.',
      },
    },
    summary: `${recommended.length} recommended for ${input.location}, ${range.start} to ${range.end} (${count('verified')} verified, ${count('provisional')} provisional, ${count('uncertain')} uncertain); ${alsoHappening.length} also on; ${attention.length} need attention; ${needsResearch.length} known events lack dates.`,
    warnings,
    nextActions: [
      ...(recommended[0] ? [{ tool: 'get_record', why: 'See every source behind a recommendation', args: { id: recommended[0].id } }] : []),
      { tool: 'check_saved_events', why: 'When revisiting the trip later, see what changed since you saved these events', args: { eventIds: recommended.map((i) => i.id), since: now().toISOString() } },
    ],
  };
}

export const checkSavedInput = z.strictObject({
  eventIds: z.array(z.string()).min(1).max(50),
  since: z.string().describe('When the planner last looked (ISO timestamp from the earlier feed, e.g. "2026-12-03T10:00:00Z")'),
  stay: z.string().optional().describe('The stay, to re-check that each event still falls in it'),
});

/** Revisit: what changed in each saved event since the planner last looked, so nothing stale stays in an itinerary. */
export function checkSaved(input: z.infer<typeof checkSavedInput>, { db, now }: Ctx): OpResult {
  const since = new Date(input.since);
  if (isNaN(since.getTime())) throw new ApiError(400, 'SINCE_INVALID', `"${input.since}" is not a timestamp. Use the ISO time from the earlier feed, e.g. "2026-12-03T10:00:00Z".`);
  let range: DateRange | null = null;
  if (input.stay) {
    const r = parseWhen(input.stay, now());
    if (!r.ok) throw new ApiError(400, 'STAY_INVALID', r.message, { suggestions: r.suggestions });
    range = r.range;
  }
  const out = input.eventIds.map((id) => {
    const rec = loadRecord(db, id);
    if (!rec) return { id, verdict: 'missing', changes: [], alerts: [`Record ${id} does not exist.`] };
    const then = db.sql.prepare('SELECT version, data FROM record_versions WHERE recordId = ? AND at <= ? ORDER BY version DESC LIMIT 1').get(id, since.toISOString()) as any;
    const old = then ? p(then.data) : {};
    const d = rec.data;
    const changes = [...new Set([...Object.keys(old), ...Object.keys(d)])]
      .filter((f) => JSON.stringify(old[f]) !== JSON.stringify(d[f]))
      .map((f) => ({ field: f, before: old[f] ?? null, now: d[f] ?? null }));
    const claims = claimsFor(db, id);
    const alerts: string[] = [];
    const sinceIso = since.toISOString();
    // Three different kinds of change, reported separately:
    // value changes (the record says something different), evidence changes (new sources, same value), review changes (status only).
    const evidenceChanges = claims
      .filter((c) => c.createdAt > sinceIso && ['corroborating', 'contradicting', 'pending_review'].includes(c.status))
      .map((c) => ({ field: c.field, kind: c.status, source: c.sourceUrl, tier: c.tier }));
    const reviewChanges = (db.sql.prepare("SELECT c.field, r.status AS decision, r.decidedAt AS at FROM reviews r JOIN claims c ON c.id = r.refId WHERE r.kind = 'claim' AND c.recordId = ? AND r.decidedAt > ? ORDER BY r.decidedAt").all(id, sinceIso) as any[]);
    const versionReasons = (db.sql.prepare('SELECT version, reason FROM record_versions WHERE recordId = ? AND at > ? ORDER BY version').all(id, sinceIso) as any[]);
    let verdict: 'unchanged' | 'changed' | 'remove' | 'check' = changes.length ? 'changed' : 'unchanged';
    if (!then) alerts.push('This record did not exist yet at that time, so every value is new.');
    for (const r of reviewChanges) alerts.push(r.decision === 'approved' ? `${r.field} is now independently reviewed.` : `${r.field} was rejected in review.`);
    const newConflicts = evidenceChanges.filter((e) => e.kind === 'contradicting');
    if (newConflicts.length) { alerts.push(`A new source disagrees on: ${[...new Set(newConflicts.map((e) => e.field))].join(', ')}.`); verdict = 'check'; }
    if (d.status === 'cancelled' || d.status === 'ended') {
      const sc = liveClaim(claims, 'status');
      alerts.push(sc?.status === 'provisional' ? `Reported ${d.status} (not yet reviewed): confirm before keeping it in the itinerary.` : `Now ${d.status}: remove it from the itinerary.`);
      verdict = sc?.status === 'provisional' ? 'check' : 'remove';
    }
    if (changes.some((c) => c.field === 'temporal')) { alerts.push('Dates changed: check the itinerary still fits.'); if (verdict === 'changed') verdict = 'check'; }
    if (changes.some((c) => c.field === 'bookingUrl' && c.now)) alerts.push(`Booking link now available: ${d.bookingUrl}`);
    const pending = claims.filter((c) => c.status === 'pending_review').map((c) => c.field);
    if (pending.length) { alerts.push(`Changes waiting for review on: ${[...new Set(pending)].join(', ')}.`); if (verdict !== 'remove') verdict = 'check'; }
    if (range && d.temporal && !matchWhen(d.temporal, range)) { alerts.push('No longer falls within the stay.'); verdict = 'remove'; }
    const conf = confidence(rec, claims);
    return { id, name: d.name, verdict, versionThen: then?.version ?? null, versionNow: rec.version, whenText: whenText(d.temporal, d.datesConfirmed), confidence: conf, changes, evidenceChanges, reviewChanges, versionReasons, alerts };
  });
  const n = (v: string) => out.filter((o) => o.verdict === v).length;
  return {
    result: { since: since.toISOString(), events: out },
    summary: `${out.length} saved event(s): ${n('unchanged')} unchanged, ${n('changed')} changed, ${n('check')} to check, ${n('remove')} to remove${n('missing') ? `, ${n('missing')} missing` : ''}.`,
    nextActions: out.filter((o) => o.verdict === 'check' || o.verdict === 'changed').slice(0, 3).map((o) => ({ tool: 'get_record', why: `See what changed in ${o.name} and its sources`, args: { id: o.id, history: true } })),
  };
}
