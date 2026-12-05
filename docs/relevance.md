# Relevance, confidence and actionability: design

Implemented in `src/feed.ts` as two read-only tools, `trip_feed` and `check_saved_events`. Both reuse the existing records, claims, versions, glossary and date matching; no tables or fields were added.

## Pipeline per event

1. **Discovery.** Every event whose town or region matches the location.
2. **Eligibility** (hard filters, each with a stated reason when it removes something):
   - No dates → `needsResearch`.
   - Not on during the stay → not listed.
     - Dated: date ranges overlap.
     - Weekly: at least one matching weekday falls in the stay (the dates are listed).
     - Seasonal: the stay touches a season month.
     - Annual: the stay touches one of its months.
   - Status cancelled or ended → `excluded` if reviewed, `needsAttention` if only reported.
   - A dated edition already over → `excluded`.
3. **Relevance** (soft: ranks, never removes):
   - **Timing strength.** "Strong" means it certainly happens during the stay: a confirmed dated event, a weekly event, or a season. Annual events and unconfirmed editions are "a typical pattern".
   - **Interest match.** Requested interests are resolved through the glossary (so "food" means `culinary`), then compared with the event's tags.
   - **Audience.** `family` looks for `family-friendly` and `with-pets` for `pet-friendly`. A missing tag is reported as "suitability unknown, not ruled out", because the absence of a tag is not evidence of unsuitability.
4. **Confidence**, independent of relevance:

   | Level | Meaning |
   |---|---|
   | verified | Reviewed dates from a tier 1–2 source, no open conflict |
   | provisional | Dates not yet independently reviewed, or a change is pending |
   | uncertain | Tier 3–4 source only, the edition is not confirmed, or sources disagree |

   Every level comes with its reasons.
5. **Actionability:** a booking link, else the official site, else "confirm with the organiser" with the source URL.

## Ranking

Bands, not scores:

| Band | Rule |
|---|---|
| **high** | Timing is strong, at least one interest matches (or no interests were given), and the audience is not missing |
| **medium** | Interests fit, but the timing is a typical pattern or the audience tag is missing; or no interests were given and the timing is weak |
| **low** | On during the stay but matches none of the interests. Listed under `alsoHappening` |

Within a band, items are ordered by number of matched interests, then confidence (verified first), then name.

**Why bands.** The inputs are coarse: a handful of tags, a source tier and a review state. A score like 0.73 would imply a precision the data does not have. Bands are stable, explainable in one sentence, and easy to test. Each item carries `relevance.reasons`, which is the explanation a planner can repeat to a client.

**Why confidence does not change the band.** It is used only to break ties within a band. An uncertain event that fits perfectly stays high or medium, visibly labelled uncertain. The planner decides whether to chase it. Demoting it would hide exactly the events where research is most valuable.

## Revisiting a trip: `check_saved_events`

For each saved event id it compares the record version at `since` (from `record_versions`) with the current record. It returns:
- the changed fields, with before and after values;
- alerts for date changes, new booking links, cancellations and pending reviews;
- whether the event still fits the stay;
- current confidence;
- a verdict: `unchanged`, `changed`, `check` or `remove`.

## Data model review

| Need | Supported today | Change made |
|---|---|---|
| Categories and interests | Glossary-mapped `tags` | None |
| Audience | `family-friendly` and `pet-friendly` tags | None. Age bands need sources that state them; none do yet |
| Geography | `town` and `region` | None. Proximity would need coordinates; not justified for one town |
| Date confidence | `datesConfirmed`, source tier, review status, conflicts | **Fix:** seasons no longer show "dates not confirmed"; a season has no edition to confirm |
| Recurring and seasonal | `dated`, `seasonal`, `recurring` (weekly or annual) | None. Monthly recurrence is a known gap |
| Booking | `bookingUrl`, `officialUrl`, `ticketPrice` | None |
| Status and change over time | `status` claims, `record_versions` | New read: `check_saved_events` |
| Source reliability | Per-claim tier, excerpt and review | **Fix:** a conflict closes once the record adopts the same value. Before this, a resubmission that agreed with the old contradicting claim still showed as a conflict |
| Personalised filtering | — | New read: `trip_feed` |

Also fixed: `&prime;` and a few other HTML entities were not decoded in page text, so excerpts containing them could not be quoted.

## Cost and scale

- `trip_feed` loads the events for one place and scans their claims: O(E·C) for E events and C claims per event. That is trivial at tens or hundreds of events per town.
- `check_saved_events` is O(S) indexed lookups for S saved events.
- Neither tool uses an LLM or the network.

## Checked against planner concerns

Each row was verified against the code and pinned by a test in `tests/feed.test.ts`. "Before" is what the first version did.

| Concern | Behaviour now | Before |
|---|---|---|
| Explicit interest match vs broad category | There is no category hierarchy, so a broad match cannot happen. Every match is an exact glossary term on the event's tags. When the planner used a synonym, the reason says so: `culinary (you asked "food")` | The synonym was resolved silently |
| Missing audience information | A missing `family-friendly` tag lowers the band to medium and says "unknown, not unsuitable". It never removes the event | Same rule, but the band reason didn't say so |
| Partial overlap with the stay | The reason says which days the traveller can attend: `Overlaps your dates only on 2027-06-24 to 2027-06-29 (it runs 2027-06-24 to 2027-07-04)` | **Wrong:** it said "Takes place within your dates" |
| Seasons vs scheduled events | `timingKind: "season"`. The text says the record gives months, not specific days or times. A season never shows "dates not confirmed" | **Wrong:** the platform added "sightings … not guaranteed", a claim no source made |
| Revisit: changed record vs changed source or review | Three separate lists: `changes` (values differ), `evidenceChanges` (new corroborating, contradicting or pending sources) and `reviewChanges` (approve or reject decisions). An approval alone stays `unchanged`, with an alert. A new contradicting source makes it `check`, even with no value change | Only value changes were reported; review and evidence changes were invisible |
| Why high vs medium | `relevance.bandReason`, for example "Medium, not high, because its dates are not certain for this stay" | Only the list of reasons; the band itself wasn't explained |
| Unknown vs negative | Missing `datesConfirmed` on a dated event means "not recorded". The timing isn't treated as certain (band medium) and confidence is provisional, with the reason "unknown, not unconfirmed". A missing tag, venue or booking link is reported as "not on record" | **Wrong:** a missing `datesConfirmed` was treated as confirmed |

## Limitations

- Relevance is only as good as the tags. An event tagged too sparsely ranks lower. The `unmappedTags` warnings and glossary review are the mitigation.
- Significance and popularity are not modelled, because no source in the dataset supports them.
- "Strong" timing for weekly events assumes the stated schedule holds. Holiday closures are not captured.
