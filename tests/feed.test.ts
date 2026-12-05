import { describe, it, expect, beforeEach } from 'vitest';
import { setup, snapshot, ev, NOW } from './helpers';

// Trip feed: eligibility (dates, place, status) → relevance (interests, audience) → confidence → actionability.
let clock = NOW;
let ctx: ReturnType<typeof setup>;
let ids: Record<string, string>;
const A = 'agent-alpha'; // researcher
const B = 'agent-beta';  // reviewer, different organisation

const submit = async (key: string, recordType: string, claims: any[], extra: object = {}) => {
  const r = await ctx.call('submit_findings', { agentId: A, idempotencyKey: key, recordType, claims, ...extra });
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.result.recordId as string;
};
const approveAll = async (field?: string) => {
  const list = await ctx.call('list_pending_reviews', { agentId: B, kind: 'claim', limit: 20 });
  for (const r of list.result.reviews.filter((x: any) => !field || x.field === field)) {
    await ctx.call('submit_review', { agentId: B, reviewId: r.reviewId, decision: 'approve', checksPerformed: 'Fetched the source again; the excerpt states this exact value.' });
  }
};
const feed = (args: object) => ctx.call('trip_feed', { location: 'Hermanus', ...args });
const names = (l: any[]) => l.map((x) => x.name);

beforeEach(async () => {
  clock = NOW;
  ctx = setup(() => clock);
  const fyn = await snapshot(ctx.call, 'https://www.hermanusfynarts.co.za/');
  const mkt = await snapshot(ctx.call, 'https://hermanuscountrymarket.co.za/');
  const wh = await snapshot(ctx.call, 'https://whales.example.org/season');
  ids = {};
  ids.fynarts = await submit('f', 'event', [
    { field: 'name', value: 'Hermanus FynArts Festival 2027', evidence: ev(fyn, 'Hermanus FynArts Festival') },
    { field: 'town', value: 'Hermanus', evidence: ev(fyn, 'Hermanus FynArts') },
    { field: 'temporal', value: { type: 'dated', startDate: '24 June 2027', endDate: '4 July 2027' }, evidence: ev(fyn, '24 June 2027 - 4 July 2027') },
    { field: 'datesConfirmed', value: true },
    { field: 'tags', value: ['arts', 'live music', 'food'] },
  ]);
  ids.concert = await submit('c', 'event', [
    { field: 'name', value: 'FynArts Old Harbour Sunset Concert', evidence: ev(fyn, 'Old Harbour Sunset Concert') },
    { field: 'town', value: 'Hermanus', evidence: ev(fyn, 'Hermanus FynArts') },
    { field: 'temporal', value: { type: 'dated', startDate: '6 March 2027' }, evidence: ev(fyn, 'Sunset Concert: 6 March 2027') },
    { field: 'datesConfirmed', value: true },
    { field: 'tags', value: ['concert', 'music'] },
  ]);
  ids.market = await submit('m', 'event', [
    { field: 'name', value: 'Hermanus Country Market', evidence: ev(mkt, 'Hermanus Country Market') },
    { field: 'town', value: 'Hermanus', evidence: ev(mkt, 'Hermanus Cricket Club') },
    { field: 'temporal', value: { type: 'recurring', frequency: 'weekly', daysOfWeek: ['saturday'], startTime: '9am', endTime: '2pm' }, evidence: ev(mkt, 'Open every Saturday from 9am to 2pm') },
    { field: 'venue', value: 'Hermanus Cricket Club', evidence: ev(mkt, 'Hermanus Cricket Club') },
    { field: 'officialUrl', value: 'https://hermanuscountrymarket.co.za/', evidence: ev(mkt, 'Hermanus Country Market') },
    { field: 'tags', value: ['market', 'family friendly', 'food', 'pet friendly'] },
  ]);
  const whaleEv = (excerpt: string) => ({ ...ev(wh, excerpt), sourceKind: 'tourism-body' });
  ids.whales = await submit('w', 'event', [
    { field: 'name', value: 'Southern Right Whale Season', evidence: whaleEv('Southern right whales') },
    { field: 'town', value: 'Hermanus', evidence: whaleEv('visit Hermanus') },
    { field: 'temporal', value: { type: 'seasonal', startMonth: 'June', endMonth: 'November', peakMonths: [9, 10] }, evidence: whaleEv('from June to November each year, with most whales in September and October') },
    { field: 'tags', value: ['wildlife', 'whales'] },
  ]);
  ids.festival = await submit('wf', 'event', [
    { field: 'name', value: 'Hermanus Whale Festival', evidence: whaleEv('Hermanus Whale Festival') },
    { field: 'town', value: 'Hermanus', evidence: whaleEv('visit Hermanus') },
    { field: 'temporal', value: { type: 'recurring', frequency: 'annual', months: [9, 10], typicalDates: 'late September or early October' }, evidence: whaleEv('held every year in late September or early October') },
    { field: 'datesConfirmed', value: false },
    { field: 'tags', value: ['festival', 'family friendly', 'whale watching'] },
  ]);
});

describe('trip_feed: eligibility', () => {
  it('lists only events that fall within the stay; seasons and weekly events match by pattern', async () => {
    const r = await feed({ stay: '4 September 2027 to 13 September 2027' });
    expect(names(r.result.recommended).sort()).toEqual(['Hermanus Country Market', 'Hermanus Whale Festival', 'Southern Right Whale Season']);
    const market = r.result.recommended.find((x: any) => x.id === ids.market);
    expect(market.timingKind).toBe('repeats');
    expect(market.relevance.reasons[0]).toMatch(/2 date\(s\).*2027-09-04, 2027-09-11/);
    const whales = r.result.recommended.find((x: any) => x.id === ids.whales);
    expect(whales.timingKind).toBe('season');
    // Seasons are presented as a period, never as a scheduled event, and the platform adds no claim the source didn't make.
    expect(whales.relevance.reasons[0]).toMatch(/peak months.*This is a season: the record gives months, not specific days/);
    expect(JSON.stringify(whales)).not.toMatch(/guaranteed/);
    expect(whales.whenText).toMatch(/^June to November each year/);
  });

  it('an event overlapping only part of the stay says which days the traveller can attend', async () => {
    const part = await feed({ stay: '1 June 2027 to 26 June 2027' });
    expect(part.result.recommended.find((x: any) => x.id === ids.fynarts).relevance.reasons[0])
      .toBe('When: Overlaps your dates only on 2027-06-24 to 2027-06-26 (it runs 2027-06-24 to 2027-07-04)');
    const lastDay = await feed({ stay: '4 July 2027 to 10 July 2027' });
    expect(lastDay.result.recommended.find((x: any) => x.id === ids.fynarts).relevance.reasons[0]).toMatch(/only on 2027-07-04 \(it runs/);
    const inside = await feed({ stay: '20 June 2027 to 10 July 2027' });
    expect(inside.result.recommended.find((x: any) => x.id === ids.fynarts).relevance.reasons[0]).toMatch(/Takes place within your dates/);
  });

  it('a season outside its months and a dated event outside the stay are not listed', async () => {
    const r = await feed({ stay: 'March 2027' });
    expect(names(r.result.recommended).sort()).toEqual(['FynArts Old Harbour Sunset Concert', 'Hermanus Country Market']);
  });

  it('past editions are excluded with a reason', async () => {
    const wh = await snapshot(ctx.call, 'https://whales.example.org/season');
    await submit('wf26', 'event', [
      { field: 'name', value: 'Hermanus Whale Festival 2026', evidence: ev(wh, 'Hermanus Whale Festival') },
      { field: 'town', value: 'Hermanus', evidence: ev(wh, 'visit Hermanus') },
      { field: 'temporal', value: { type: 'dated', startDate: '2 October 2026', endDate: '4 October 2026' }, evidence: ev(wh, 'ran 2 to 4 October 2026') },
    ], { distinctFrom: [ids.festival] });
    const r = await feed({ stay: 'October 2026' });
    expect(r.result.excluded.find((x: any) => x.name === 'Hermanus Whale Festival 2026').reason).toMatch(/already taken place/);
    expect(r.warnings.join(' ')).toMatch(/in the past/);
  });
});

describe('trip_feed: relevance', () => {
  it('family in September: family-tagged and seasonal events rank high; an unconfirmed annual festival ranks medium', async () => {
    const r = await feed({ stay: 'September 2027', interests: ['wildlife', 'markets', 'festival'], audience: 'family' });
    const band = (id: string) => r.result.recommended.find((x: any) => x.id === id)?.relevance.band;
    expect(band(ids.market)).toBe('high');
    expect(band(ids.festival)).toBe('medium');
    expect(r.result.recommended.find((x: any) => x.id === ids.festival).relevance.reasons.join(' ')).toMatch(/typical pattern/);
    // Whale season matches wildlife but is not tagged family-friendly: kept, with suitability "unknown", never silently dropped.
    const whales = r.result.recommended.find((x: any) => x.id === ids.whales);
    expect(whales.relevance.band).toBe('medium');
    expect(whales.relevance.reasons.join(' ')).toMatch(/suitability unknown/);
  });

  it('couple into food and live music in June: same data, different ranking; non-matching events move to alsoHappening', async () => {
    const r = await feed({ stay: '20 June 2027 to 30 June 2027', interests: ['food', 'live music', 'wine'] });
    expect(r.result.recommended[0].name).toBe('Hermanus FynArts Festival 2027');
    expect(r.result.recommended[0].relevance.matchedInterests).toEqual(['culinary', 'music']);
    expect(names(r.result.alsoHappening)).toEqual(['Southern Right Whale Season']);
    expect(r.result.trip.interests).toEqual(['culinary', 'music', 'wine']);
  });

  it('every result says why it is in its band, and names synonyms the planner used', async () => {
    const r = await feed({ stay: '20 June 2027 to 30 June 2027', interests: ['food', 'live music', 'wine'] });
    const f = r.result.recommended.find((x: any) => x.id === ids.fynarts);
    expect(f.relevance.reasons).toContain('Matches interests: culinary (you asked "food"), music (you asked "live music").');
    expect(f.relevance.bandReason).toBe('High: on during the stay, matches culinary, music.');
    expect(r.result.alsoHappening[0].relevance.bandReason).toMatch(/^Low: .*match none of the requested interests \(culinary, music, wine\)/);
    const fam = await feed({ stay: 'September 2027', interests: ['wildlife', 'festival'], audience: 'family' });
    expect(fam.result.recommended.find((x: any) => x.id === ids.whales).relevance.bandReason)
      .toBe('Medium, not high, because it is not tagged family-friendly (unknown, not unsuitable).');
    expect(fam.result.recommended.find((x: any) => x.id === ids.festival).relevance.bandReason)
      .toBe('Medium, not high, because its dates are not certain for this stay.');
  });

  it('unknown is never read as negative: missing audience tag and unrecorded date confirmation', async () => {
    // Missing audience tag: kept (not filtered), reported as unknown.
    const fam = await feed({ stay: 'June 2027', audience: 'family' });
    expect(names(fam.result.recommended)).toContain('Hermanus FynArts Festival 2027');
    expect(fam.result.recommended.find((x: any) => x.id === ids.fynarts).relevance.reasons.join(' ')).toMatch(/suitability unknown, not ruled out/);
    // A dated event whose confirmation is not recorded is neither "confirmed" nor "unconfirmed".
    const wh = await snapshot(ctx.call, 'https://whales.example.org/season');
    const id = await submit('wf26', 'event', [
      { field: 'name', value: 'Hermanus Whale Festival 2026', evidence: ev(wh, 'Hermanus Whale Festival') },
      { field: 'town', value: 'Hermanus', evidence: ev(wh, 'visit Hermanus') },
      { field: 'temporal', value: { type: 'dated', startDate: '2 October 2026', endDate: '4 October 2026' }, evidence: ev(wh, 'ran 2 to 4 October 2026') },
    ], { distinctFrom: [ids.festival] });
    clock = new Date('2026-09-01T10:00:00Z'); // before that edition, so it is still eligible
    const r = await feed({ stay: 'October 2026' });
    const e = r.result.recommended.find((x: any) => x.id === id);
    expect(e.relevance.reasons.join(' ')).toMatch(/whether the organiser has confirmed them is not recorded/);
    expect(e.confidence.reasons.join(' ')).toMatch(/unknown, not "unconfirmed"/);
    expect(e.relevance.band).toBe('medium');
    expect(e.whenText).not.toMatch(/not yet confirmed/);
  });

  it('unknown interests are reported, not silently ignored', async () => {
    const r = await feed({ stay: 'June 2027', interests: ['skydiving'] });
    expect(r.warnings.join(' ')).toMatch(/"skydiving" is not in the glossary/);
  });
});

describe('trip_feed: confidence and actionability (kept separate from relevance)', () => {
  it('unreviewed dates are provisional; reviewed official dates are verified; weak or conflicting sources are uncertain', async () => {
    let r = await feed({ stay: 'June 2027' });
    const fyn = () => r.result.recommended.find((x: any) => x.id === ids.fynarts);
    expect(fyn().confidence.level).toBe('provisional');
    await approveAll('temporal');
    r = await feed({ stay: 'June 2027' });
    expect(fyn().confidence.level).toBe('verified');
    // A listing site disagrees: still listed (relevant), but confidence drops and the caveat says why.
    const lst = await snapshot(ctx.call, 'https://www.sa-venues.com/events/fynarts');
    await submit('lst', 'event', [{ field: 'temporal', value: { type: 'dated', startDate: '23 June 2027', endDate: '4 July 2027' }, evidence: ev(lst, '23 June 2027 to 4 July 2027') }], { recordId: ids.fynarts });
    r = await feed({ stay: 'June 2027' });
    expect(fyn().confidence.level).toBe('uncertain');
    expect(fyn().caveats.join(' ')).toMatch(/Sources disagree/);
    // The unconfirmed annual festival is uncertain no matter how relevant it is.
    const s = await feed({ stay: 'September 2027', audience: 'family' });
    expect(s.result.recommended.find((x: any) => x.id === ids.festival).confidence.reasons.join(' ')).toMatch(/not confirmed dates/);
  });

  it('actionability: booking link → bookable; official site → check; neither → confirm with organiser', async () => {
    const tix = await snapshot(ctx.call, 'https://www.hermanusfynarts.co.za/tickets');
    await submit('b', 'event', [{ field: 'bookingUrl', value: 'https://www.hermanusfynarts.co.za/tickets', evidence: ev(tix, 'Book at') }], { recordId: ids.fynarts });
    const r = await feed({ stay: 'June 2027' });
    const act = (id: string) => r.result.recommended.concat(r.result.alsoHappening).find((x: any) => x.id === id).actionability.level;
    expect(act(ids.fynarts)).toBe('bookable');
    expect(act(ids.market)).toBe('official-site');
    expect(act(ids.whales)).toBe('source-only');
  });

  it('a season is never "unconfirmed dates", and a conflict is resolved once the record adopts the same value', async () => {
    await submit('dc', 'event', [{ field: 'datesConfirmed', value: false }], { recordId: ids.whales });
    let r = await feed({ stay: 'September 2027', interests: ['wildlife'] });
    const w = () => r.result.recommended.find((x: any) => x.id === ids.whales);
    expect(w().whenText).not.toMatch(/not yet confirmed/);
    expect(w().confidence.reasons.join(' ')).not.toMatch(/this edition/);
    // A weaker source disagrees (conflict), then the stronger record is corrected to the same value: conflict closes.
    const lst = await snapshot(ctx.call, 'https://www.sa-venues.com/events/fynarts');
    await submit('l1', 'event', [{ field: 'temporal', value: { type: 'dated', startDate: '23 June 2027', endDate: '4 July 2027' }, evidence: ev(lst, '23 June 2027 to 4 July 2027') }], { recordId: ids.fynarts });
    expect((await ctx.call('get_record', { id: ids.fynarts })).result.openConflicts).toEqual(['temporal']);
    ctx.db.sql.prepare("UPDATE records SET data = json_set(data, '$.temporal.startDate', '2027-06-23') WHERE id = ?").run(ids.fynarts); // stands in for an approved correction
    expect((await ctx.call('get_record', { id: ids.fynarts })).result.openConflicts).toEqual([]);
  });

  it('a known event with no dates is listed under needsResearch, not dropped', async () => {
    const list = await ctx.call('list_pending_reviews', { agentId: B, kind: 'claim', limit: 20 });
    const whaleDates = list.result.reviews.find((x: any) => x.record.id === ids.whales && x.field === 'temporal');
    await ctx.call('submit_review', { agentId: B, reviewId: whaleDates.reviewId, decision: 'reject', checksPerformed: 'Fetched the page again and compared it with the operator site.', reason: 'Season end month disputed by the operator' });
    const r = await feed({ stay: 'September 2027' });
    expect(names(r.result.needsResearch)).toEqual(['Southern Right Whale Season']);
  });
});

describe('cancellations and revisiting a saved trip', () => {
  it('a reported cancellation is flagged for attention until reviewed, then excluded', async () => {
    const news = await snapshot(ctx.call, 'https://www.hermanusfynarts.co.za/news');
    await submit('x', 'event', [{ field: 'status', value: 'cancelled', evidence: ev(news, 'has been cancelled') }], { recordId: ids.concert });
    let r = await feed({ stay: 'March 2027' });
    expect(names(r.result.recommended)).not.toContain('FynArts Old Harbour Sunset Concert');
    expect(r.result.needsAttention[0].reason).toMatch(/Reported cancelled.*not yet reviewed/);
    await approveAll('status');
    r = await feed({ stay: 'March 2027' });
    expect(r.result.excluded[0]).toMatchObject({ name: 'FynArts Old Harbour Sunset Concert', reason: 'Status is cancelled (reviewed).' });
  });

  it('check_saved_events reports date changes, new booking links and cancellations since the planner last looked', async () => {
    await approveAll();
    const saved = await feed({ stay: 'March 2027 to July 2027' });
    const savedIds = saved.result.recommended.map((x: any) => x.id);
    const since = '2026-11-23T00:00:00Z';
    clock = new Date('2026-12-10T09:00:00Z'); // months later, the trip is revisited

    const tix = await snapshot(ctx.call, 'https://www.hermanusfynarts.co.za/tickets');
    const news = await snapshot(ctx.call, 'https://www.hermanusfynarts.co.za/news');
    await submit('u1', 'event', [
      { field: 'bookingUrl', value: 'https://www.hermanusfynarts.co.za/tickets', evidence: ev(tix, 'Book at') },
      { field: 'temporal', value: { type: 'dated', startDate: '24 June 2027', endDate: '5 July 2027' }, evidence: ev(tix, '24 June 2027 - 5 July 2027') },
    ], { recordId: ids.fynarts });
    await submit('u2', 'event', [{ field: 'status', value: 'cancelled', evidence: ev(news, 'has been cancelled') }], { recordId: ids.concert });

    let c = await ctx.call('check_saved_events', { eventIds: savedIds, since });
    const of = (id: string) => c.result.events.find((e: any) => e.id === id);
    expect(of(ids.market).verdict).toBe('unchanged');
    expect(of(ids.fynarts).verdict).toBe('check'); // booking link is live; the date change awaits review
    expect(of(ids.fynarts).alerts.join(' ')).toMatch(/Booking link now available.*Changes waiting for review on: temporal/);
    expect(of(ids.concert).verdict).toBe('check');

    await approveAll();
    c = await ctx.call('check_saved_events', { eventIds: savedIds, since, stay: 'March 2027 to July 2027' });
    expect(of(ids.fynarts).changes.map((x: any) => x.field).sort()).toEqual(['bookingUrl', 'temporal']);
    expect(of(ids.fynarts).alerts.join(' ')).toMatch(/Dates changed/);
    expect(of(ids.concert).verdict).toBe('remove');
    expect(c.summary).toMatch(/1 to remove/);
  });

  it('revisit separates value changes from new sources and review decisions', async () => {
    const savedIds = [ids.fynarts, ids.market];
    const since = '2026-11-23T00:00:00Z';
    clock = new Date('2026-12-10T09:00:00Z');
    // Review only: the market's dates were approved before the planner saved; the FynArts dates get approved afterwards. Values unchanged.
    const pending = (await ctx.call('list_pending_reviews', { agentId: B, kind: 'claim', limit: 20 })).result.reviews;
    const decide = async (recordId: string) => {
      const r = pending.find((x: any) => x.record.id === recordId && x.field === 'temporal');
      await ctx.call('submit_review', { agentId: B, reviewId: r.reviewId, decision: 'approve', checksPerformed: 'Fetched the source again; the excerpt states this exact value.' });
    };
    clock = new Date('2026-11-22T12:00:00Z');
    await decide(ids.market);
    clock = new Date('2026-12-10T09:00:00Z');
    await decide(ids.fynarts);
    // New source, same value: another agent corroborates the market's name.
    const mkt = await snapshot(ctx.call, 'https://hermanuscountrymarket.co.za/');
    await ctx.call('submit_findings', { agentId: 'agent-gamma', idempotencyKey: 'g', recordType: 'event', recordId: ids.market,
      claims: [{ field: 'name', value: 'Hermanus Country Market', evidence: ev(mkt, 'Hermanus Country Market') }] });
    const c = await ctx.call('check_saved_events', { eventIds: savedIds, since });
    const of = (id: string) => c.result.events.find((e: any) => e.id === id);
    expect(of(ids.fynarts)).toMatchObject({ verdict: 'unchanged', changes: [], evidenceChanges: [] });
    expect(of(ids.fynarts).reviewChanges).toEqual([expect.objectContaining({ field: 'temporal', decision: 'approved' })]);
    expect(of(ids.fynarts).alerts).toContain('temporal is now independently reviewed.');
    expect(of(ids.market)).toMatchObject({ verdict: 'unchanged', changes: [], reviewChanges: [] });
    expect(of(ids.market).evidenceChanges).toEqual([expect.objectContaining({ field: 'name', kind: 'corroborating' })]);
    // A disagreeing source with no value change still needs the planner's attention.
    const lst = await snapshot(ctx.call, 'https://www.sa-venues.com/events/fynarts');
    await submit('lst2', 'event', [{ field: 'temporal', value: { type: 'dated', startDate: '23 June 2027', endDate: '4 July 2027' }, evidence: ev(lst, '23 June 2027 to 4 July 2027') }], { recordId: ids.fynarts });
    const c2 = await ctx.call('check_saved_events', { eventIds: savedIds, since });
    const f2 = c2.result.events.find((e: any) => e.id === ids.fynarts);
    expect(f2).toMatchObject({ verdict: 'check', changes: [] });
    expect(f2.alerts).toContain('A new source disagrees on: temporal.');
  });

  it('works without an API key (read-only) and over REST', async () => {
    const r = await ctx.raw('trip_feed', { location: 'Hermanus', stay: 'June 2027' });
    expect(r.ok).toBe(true);
    const bad = await ctx.raw('trip_feed', { location: 'Hermanus', stay: 'next summer' });
    expect(bad.error.code).toBe('STAY_INVALID');
  });
});
