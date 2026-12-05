# EventFeed: the planner's problem and how the feed solves it

## The problem

A luxury trip to Hermanus is booked 6 to 18 months ahead and refined closer to the date. At both points the planner must answer one question for one traveller: **what is on while they are there that is worth their time, and can I safely tell the client about it?**

Today that means searching organiser sites, tourism pages and listings by hand, every time, for every trip. Three things go wrong:
- **Misses.** A festival or market the traveller would have loved is never found.
- **Stale or wrong facts.** A listing site shows last year's hours, a tourism blog shows an old season, or an event has quietly been cancelled.
- **No memory.** When the planner returns months later, nothing tells them what changed since they last looked.

EventFeed keeps one shared, evidence-backed record per event. Agents research and maintain it; planners and their agents query it per trip.

## Who uses it

| User | Needs | What EventFeed gives them |
|---|---|---|
| **Travel planner** (or the planner's AI agent) | What is on during this stay; what fits this traveller; what is safe to quote; what changed since last time | `trip_feed` (ranked, explained, confidence-labelled) and `check_saved_events` (changes since a date) |
| **Traveller** (indirectly) | Suggestions that fit their age, interests and pace, with no surprises | Relevance by interests and audience; caveats such as "a season, not a dated event" |
| **The business** | Less manual research; no misleading information; reusable across destinations | One record per event shared by every trip; source tiers, review and versioning; the same tools for any town |
| **Research agents** | Know what to find next and how | `missingInformation`, `needsResearch`, the glossary and knowledge packets (see `AGENTS.md`) |

**Assumptions** (worth confirming with planners):
- Planners need *candidates with reasons*, not a finished itinerary. The planner decides; the feed narrows.
- A wrong date told to a client costs more than a missed event, so confidence must be visible on every item.
- "Family-friendly" is the audience distinction planners use most; finer age bands need sources that state them (see limitations).

## Five separate questions

The feed keeps these apart because mixing them misleads:

| Question | Answered by | Example from the real data |
|---|---|---|
| **Discovery**: what exists? | Every event record for the place | 10 Hermanus events are stored |
| **Eligibility**: is it on during this stay? | Date overlap by event type; status; past editions removed | The Whale Festival is annual in October, so it is not eligible for a 4–13 September stay |
| **Relevance**: does it suit this traveller? | Matching interests and audience | The Boeremark matches food and wine for a couple; it ranks low for a family looking for wildlife |
| **Confidence**: how sure are the dates? | Source tier, independent review, confirmed edition, conflicts | Whale season matches a wildlife family perfectly, but its dates come only from a tour operator and are unreviewed, so it is **uncertain** |
| **Actionability**: what can the planner do next? | Booking link → official site → "confirm with organiser" | The Country Market has an official site to check; the Boeremark has only a tourism listing |

A highly relevant event can have uncertain dates (whale season for a wildlife family). A verified event can be irrelevant (parkrun for a food-and-wine couple). The feed shows both facts instead of blending them into one score.

## Three worked scenarios (real data)

The full outputs, generated from the live API on the committed dataset, are in [`feed-examples/`](feed-examples/README.md).

### A. Family, 10 days in September 2027

**Planner provides:** Hermanus, 4–13 September 2027, interests wildlife, whale watching, markets, festival, outdoors; audience `family`.

**System does:** finds all Hermanus events; keeps those on during the stay (weekly events by weekday, seasons by month, annual events by month); ranks by fit; labels confidence and next step.

**Planner receives** (4 recommended):

| Event | Why relevant | Confidence | Next step |
|---|---|---|---|
| Hermanus Country Market | Saturdays (2 in the stay); market; tagged family-friendly | verified (organiser site, reviewed) | Check the official site |
| Hermanus parkrun | Saturdays 08:00; outdoors; tagged family-friendly | verified (tourism body, reviewed) | Check parkrun's site |
| Southern Right Whale Season | In season June–November; wildlife, whale watching. Not tagged family-friendly: shown as "suitability unknown", not hidden | **uncertain**: only a tour operator states the months, and no reviewer has checked them yet | No official site on record: confirm before quoting |
| Hermanuspietersfontein Boeremark | Saturdays; market. Not tagged family-friendly | verified (tourism body) | Only a tourism listing: confirm with the organiser |

**What is deliberately absent:** the Hermanus Whale Festival. The organiser's site gives 2–4 October 2026 and no date for 2027, so it is stored as "annual, October, not confirmed" and does not fall in a stay ending 13 September. A planner who extends the trip into October would see it, marked uncertain.

**Decision the planner can make:** build Saturdays around the market and parkrun with confidence; mention whale watching as likely (it is peak season) but not as a guaranteed sighting, and confirm before quoting.

### B. Returning to the trip months later

**Planner provides:** the event ids saved from scenario A and the time they last looked (`check_saved_events`).

**Real result:** 3 unchanged, 1 to check. Whale season's dates changed after a reviewer rejected the earlier June–December reading (from a 2022 blog post) and a maintainer resubmitted June–November from the operator's current page. The planner sees *which field changed, from what, to what*, and the new confidence.

**Covered by tests with fixture pages** (illustrative, not real Hermanus events):
- A booking link appears → "Booking link now available".
- A date change is pending review → verdict **check**, with "Changes waiting for review on: temporal".
- A cancellation is reported but unreviewed → **check**; once reviewed → **remove**.
- An event no longer falls in the stay → **remove**.

Nothing stale can stay in an itinerary silently: every saved event gets a verdict.

### C. A couple into food, wine, culture and live music

**Planner provides:** Hermanus, 22–29 June 2027, interests food, wine, arts, live music. No audience.

**Same dataset, different answer** (no separate database, no new scraper):

| Event | Why relevant | Confidence |
|---|---|---|
| Hermanus FynArts Festival 2027 | Runs 24 June – 4 July, so the couple can attend only 24–29 June (the feed says so); arts, food and music | verified (organiser site, reviewed) |
| Hermanus Country Market | Saturdays; food and music | verified |
| Hermanuspietersfontein Boeremark | Saturdays; food and wine | verified; confirm with organiser |

**Also on, but no interest match:** parkrun and whale season, listed separately so the planner can still mention them.

## Missing, conflicting and uncertain information

| Situation | What the planner sees |
|---|---|
| Event known but no dates | Listed under `needsResearch`, never silently dropped |
| Sources disagree on dates | Kept in the feed, confidence **uncertain**, caveat "Sources disagree on the dates" |
| Dates from a listing or unknown site only | **uncertain**, with the reason |
| Dates not reviewed yet | **provisional** |
| Organiser hasn't confirmed this year's edition | **uncertain**, timing "a typical pattern, not confirmed dates" |
| Reported cancelled, unreviewed | `needsAttention`, not recommended |
| Reviewed cancellation or past edition | `excluded`, with the reason |
| Interest word not in the glossary | Warning, so the planner knows the filter was not applied |

## Business value

- **Less manual research.** Each event is researched once and reused by every trip to that destination, instead of per trip.
- **Fewer wrong facts reach clients.** Every date carries its source, tier and review state; weak or conflicting sources are flagged, not hidden.
- **Revisits are cheap.** `check_saved_events` replaces re-researching a trip from scratch months later.
- **Destinations are configuration, not code.** A new town needs sources and research, not new software. The glossary and knowledge packets make each new destination faster.

### Metrics

**Proposed** (not yet measured; they need planner usage):

| Metric | Why it matters |
|---|---|
| Share of a planner's chosen events that were in the feed | Coverage of what actually matters |
| Share of recommended events at **verified** confidence | How much planners can quote without checking |
| Time for a planner to shortlist events for a stay | The manual work saved |
| Stale or wrong records found per review cycle, and time to correct | Whether maintenance keeps up |
| Share of recommended events the planner acts on (adds, books) | Whether ranking surfaces the right things |

**Measured on the committed dataset** (first pipeline run, `data/export/`): 10 Hermanus events; 21 review decisions, 13 approved and 8 rejected. The rejections were judgement calls the automatic checks could not make: a stale season, a non-organiser source for festival dates, and over-broad glossary synonyms.

## Limitations that would change the design

- **Audience is a tag, not an age range.** No source in the dataset states age limits, so the feed can say "tagged family-friendly" or "suitability unknown", never "ages 6+".
- **Place is a town or region.** There are no coordinates, so "within 30 minutes of Hermanus" (Stanford, Gansbaai) isn't possible yet.
- **Monthly events can't be stored** (for example "first Saturday of the month"), so the Onrus Market was left out.
- **Significance is not modelled.** Nothing in the sources lets us rank a festival above a market by importance without inventing a judgement.
