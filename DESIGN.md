# EventFeed: design write-up

## Summary

A travel planner needs to know what is on in Hermanus while a traveller is there, and whether it is safe to tell the client. Trips are planned 6–18 months ahead and revisited, and travellers differ, so the feed must be per trip, must show how sure each fact is, and must say what changed since the planner last looked.

EventFeed is an **agent-orchestrated research pipeline**:
- **Any AI agent** connects over MCP or REST, reads [AGENTS.md](AGENTS.md), and researches. It fetches official pages, quotes exact words as evidence, and submits.
- **The platform** decides deterministically: it checks quotes, normalises, deduplicates, ranks sources, versions records and audits every change.
- **Independent review.** An agent from a *different organisation* reviews decision-critical facts before they are final.
- **Planners** (or their agents) call `trip_feed` for a stay and get ranked events, each with why it is relevant, how confident the dates are, and the next step. Later, `check_saved_events` tells them what changed.

**State today:**
- 10 real Hermanus events, all from quoted sources (`data/export/`). 3 are fully decision-ready.
- Of the 9 on during 2027: 5 have verified dates and 4 uncertain (`docs/feed-examples/quality.json`).
- The weekly re-check confirmed all 63 quoted excerpts are still on their 9 source pages.
- 17 tools; 81 tests.

## 1. Data model, interface, and what the agent does

**Data model** (SQLite, `src/db.ts`):

| Entity | What it holds | Why |
|---|---|---|
| `record` | One event or property. Current values plus version number | What planners read |
| `claim` | One field value with its raw input, canonical form, source URL, tier, **verbatim excerpt** and status | Provenance per field. A record is the sum of its live claims |
| `snapshot` | Platform-fetched page text, hashed and deduplicated | The excerpt check is against what *we* fetched, not what the agent says it saw |
| `record_version` | Full copy of a record at each change | Revisits ("what changed since …") and audit |
| `review` | A pending or decided independent check | The gate for dates, prices, booking links, status and children policy |
| `glossary`, `knowledge` | Shared vocabulary and method packets, each versioned | Later research gets easier; every agent tags the same way |
| `rate` | A dated accommodation price observation that expires | A price seen once is never shown as current |

**Time** has three shapes, because the task's examples don't fit one:

| Shape | Example | How it matches a stay |
|---|---|---|
| `dated` | FynArts 24 June – 4 July 2027; a concert on one day; an exhibition open for a year | Date ranges overlap |
| `seasonal` | Whale season, June–November | Months overlap. Presented as "months, not specific days" |
| `recurring` | Weekly: Country Market, Saturdays 09:00–14:00. Annual: Whale Festival, October | Weekly: by weekday. Annual: by month, labelled "a typical pattern" until dates are announced |

`datesConfirmed` and source tier carry how sure the dates are. Unknown is stored as unknown, never as "no".

**Interface.** 17 tools are defined once in an operation registry (`src/ops.ts`). MCP over HTTP, MCP over stdio, REST and OpenAPI are all generated from those definitions, and a test checks that MCP and REST return identical results.

| Role | Tools |
|---|---|
| Research agents | `fetch_source`, `submit_findings` (create or update, with `dryRun`), `submit_rate`, `lookup_glossary`, `propose_glossary_change`, `browse_knowledge`, `get_knowledge`, `propose_knowledge`, `list_pending_reviews`, `submit_review`, `my_work`, `register_agent` |
| Planners | `trip_feed`, `check_saved_events`, `search_records`, `get_record` |

Every response has `summary`, `warnings` and `nextActions`. Every error has a code, plain-language problems and a valid example.

**What the agent does vs the platform:**

| Agent (judgement) | Platform (deterministic) |
|---|---|
| Choose what to research; find the official source | Fetch and snapshot pages (blocks private addresses, enforces size and type limits) |
| Read the page and propose values as found ("24 June 2027", "7pm", "R150") | Normalise dates, times, money, URLs and tags; reject ambiguous dates like 03/04/2027 |
| Quote the exact supporting words | Check the excerpt is on the snapshot, and that dates and prices appear in it |
| Decide "same event or different?" when asked | Find duplicate candidates; merge exact matches; return 409 with candidates otherwise |
| Review other organisations' work by re-fetching | Rank source tiers; record conflicts; apply review outcomes; version everything |

## 2. Principles: each a rule, and what we accept by choosing it

1. **Evidence or nothing.** Every fact quotes exact words from a page the platform fetched; unknown fields stay empty.
   *We accept:* slower research. Some true facts can't be stored yet: PDF-only rate sheets, JavaScript-only pages, and the parkrun site, which returned HTTP 403.
2. **Agents interpret; the platform decides.** Normalising, deduplication, tiering and conflicts are code, not prompts, so any model gets the same result.
   *We accept:* rules must be maintained, and edge cases bounce back to the agent (for example, "possible duplicate: choose").
3. **Never overwrite silently.** Claims accumulate. A weaker source becomes a visible conflict. A change to a decision-critical field waits for an independent reviewer from another organisation.
   *We accept:* records stay "provisional" until reviewed, and reviewer supply becomes a bottleneck.
4. **Relevance is not confidence, and both are explained.** Bands (high, medium, low), not scores. Each event carries the sentence that explains its band.
   *We accept:* coarse ranking. A 0.73 score would claim precision the tags don't have.
5. **One definition, every interface.** MCP, REST and OpenAPI come from one registry, so they can't drift apart, which happened in the prototype.
   *We accept:* a small hand-written MCP layer instead of an SDK, and only the tools capability of MCP.

## 3. Open decisions

**D1. Annual events: one record per edition, or a single series record?**
*Recommendation:* a pattern record ("annual, October, not confirmed") until the organiser announces dates, then a dated record for that edition.
- **Under the recommendation:** the Whale Festival is stored as an October pattern from the organiser's site (2026 ran 2–4 October; 2027 not announced). An October 2027 stay sees it as "uncertain, typical pattern". A 4–13 September stay correctly doesn't see it.
- **Under series-only:** one record would hold 2026's dates. The feed would either show 2026 dates for a 2027 trip (wrong) or need edition logic everywhere.

**D2. A run with many dates (a theatre show with 81 performances): store the range, or each date?**
*Recommendation:* the range now, and a per-date list only when a source publishes one and planners need it.
- **Under the recommendation:** "1 March – 30 June, see schedule" matches any stay that overlaps it, and the feed says which days overlap.
- **Under per-date:** the feed could say "performances on 3 of your 5 nights". But it needs 81 quoted claims per show, and reviewers must check each one.

**D3. Before review, show a decision-critical first value or hide it?**
*Recommendation:* show it, labelled provisional.
- **Under the recommendation:** FynArts' dates appear the moment they are quoted from the organiser's site, as "provisional: not yet checked by an independent reviewer".
- **Under hide:** with no reviewer online, the feed is empty, even though the fact is quoted from the organiser.

## 4. How it is checked: cases worked by hand

| Case | Expected | Actual |
|---|---|---|
| Family, 4–13 Sep 2027 (wildlife, markets, festival, outdoors) | Market and parkrun **high** (Saturdays, family-tagged). Whale season **medium** (not family-tagged; unknown, not unsuitable) and **uncertain** (operator source, unreviewed). Whale Festival absent (October) | Matches (`docs/feed-examples/`) |
| Couple, 22–29 Jun 2027 (food, wine, arts, music) | FynArts **high**, "overlaps only 24–29 June". Parkrun and whale season under "also on" | Matches |
| An agent quotes words that aren't on the page | Claim rejected: `EVIDENCE_EXCERPT_NOT_FOUND`, with a next step | Test |
| Date written "03/04/2027" | Rejected as ambiguous, with both readings | Test |
| Cancellation reported, not yet reviewed | `needsAttention`, not recommended; after review `excluded`; revisit verdict `check`, then `remove` | Test |
| A listing site gives different FynArts dates | Organiser dates stay; open conflict; confidence **uncertain** | Test |

**How we know it's right:**
- the excerpt check against platform snapshots;
- independent review, which rejected 8 of 21 items in the first run: an old season, a non-organiser source for festival dates, and over-broad synonyms;
- blind agent tests, where a fresh agent with only the URL ran the whole flow;
- 81 tests;
- `npm run smoke` against the live web.

## 5. The domain questions

- **Sources.** Organiser sites (tier 1), the Hermanus tourism body (tier 2), and listing sites (tier 3), which are used only to corroborate. Tiers come from a platform registry, not from the agent. The prototype found that a listing site showed the market's hours as 08:00–12:00 while the organiser said 09:00–14:00. It also found that `whalefestival.co.za` no longer belongs to the festival.
- **Relevance and filtering.** Hard filters for eligibility: place, stay overlap by time shape, status, and past editions. Soft ranking: interests resolved through the glossary, audience tag, and timing certainty. See [docs/relevance.md](docs/relevance.md).
- **Got it right or wrong?** Every value traces to a quote, and every decision-critical value to a reviewer's written check. `get_record` shows both.
- **Checking it works.** Tests for behaviour, `npm run smoke` for the live web, and `npm run recheck` weekly. The recheck re-fetches every cited page and lists the claims whose quote has vanished.
- **Improving later and measuring the effect.** `npm run examples` regenerates the three planner scenarios and `quality.json` from the live API. They are committed, so after any change `git diff docs/feed-examples/` shows exactly which recommendations, bands and confidence labels moved.

## 6. Scale and cost

**Complexity** (N = events, k = claims per submission, L = page length, G = glossary terms):

| Operation | Cost | Notes |
|---|---|---|
| `submit_findings` | O(k·L) excerpt checks, plus O(Nₜₒwₙ) duplicate candidates | Fine for thousands of events |
| `trip_feed` and `search_records` | O(N·c), loading the place's events and their claims | Today all events are loaded, then filtered by place. Beyond about 10k events, filter by town in SQL. Nothing else changes |
| Glossary lookup | O(G) per word | Hundreds of terms. Use a map if it grows to thousands |
| Re-tag after a glossary change | O(records with unmapped tags) | |
| `recheck` | O(distinct pages) fetches, 1 request per second per host | Hermanus today: 9 pages, under a minute |

**What dominates cost:** LLM tokens for research and review, not infrastructure. The design keeps the LLM out of anything deterministic. The weekly sweep (`recheck`) uses no model at all; agents are spent only on claims that broke, new events, and reviews.

**Weekly run for Hermanus** (estimate, not measured):
- The recheck is free apart from about 10 fetches.
- Suppose about 5 items need research and review each week.
- Research: a mid-tier model (Claude Sonnet class, list price about $3 per million input tokens and $15 per million output) at about 40k input and 5k output tokens per item ≈ $0.20 each.
- Review ≈ $0.06 each.
- **Total ≈ $1–3 per week per destination.** A smaller model could handle re-checks that only confirm a value is unchanged.
- **Infrastructure:** one small server, with SQLite on disk.

**Measured for this build:** 2 h 20 min of my time end to end, and R244.47 (about US$13) in AI tokens and credits. Nearly all of it was design iteration and building, not running the pipeline.

**Models:** the Kiro IDE agent. Claude-class sub-agents ran the parallel researchers, the independent reviewer and the blind tests.

## 7. Tech stack, and why

| Choice | Why |
|---|---|
| TypeScript, Node, Express | The handbook stack is TypeScript. This is an API with no UI, so Next.js would add nothing |
| SQLite (`better-sqlite3`, WAL) | One file, no ops, transactions, fast enough for one destination. Move to Postgres when there are several writers or regions |
| Raw SQL, no ORM | The schema is small; nothing to hide |
| Zod | Generates input validation, JSON schemas for MCP and OpenAPI, and the plain-language errors |
| chrono-node | Natural-language dates |
| Vitest | Fast tests with a fake network and a frozen clock |
| A hand-written MCP layer (`src/mcp.ts`) | About 60 lines; full control of error results for models |

The steering files proposed Next.js, Postgres and Prisma before the problem was known. These were deliberately replaced by the simpler choices above: "simple over clever", and nothing in the problem needed them.

## 8. Execution plan, sized by risk and impact

**Built:**
1. **Prototype.** 5 events, a search API and a blind agent test. *Risk: is an agent-first API usable?* Answered: yes.
2. **Evidence model and ingestion.** Snapshots, claims, the excerpt check, normalisation and deduplication. *Highest risk: data quality.*
3. **One registry → MCP and REST**, plus API keys and review across organisations.
4. **Glossary and knowledge base** with the same propose-and-review loop.
5. **Pilot run.** 2 researchers and 1 reviewer, all through the API: 10 events, 8 of 21 items rejected.
6. **Planner layer.** `trip_feed` and `check_saved_events`, checked against seven planner concerns.

**Next, in order of impact:**
1. Monthly recurrence ("first Saturday of the month": the Onrus Market couldn't be stored).
2. Clear the review queue for the two whale records.
3. Turn `recheck` failures into agent tasks automatically.
4. PDF evidence.
5. Location proximity, for nearby towns.
6. Then a second destination, to prove nothing is Hermanus-specific.

## 9. How it fits Magic Safari

This is the events-and-seasons layer of the destination-matching step in an itinerary builder. The same ideas apply beyond events:
- quoted provenance and confidence act as a "standard grade" that buyers can trust;
- the glossary and knowledge packets are the reusable playbook that makes the next destination cheaper;
- rates are stored as expiring observations, never as bookable prices.

Itinerary assembly, transport and booking are out of scope.

## Process evidence

- **Agent setup:**
  - `.kiro/steering/`, the directives the agent works under;
  - `AGENTS.md`, the operating guide any agent follows;
  - the agents' own scripts and API responses from the pilot run, in `agent-runs/researcher-1-overberg/`, `agent-runs/researcher-2-capecoast/` and `agent-runs/reviewer-independent-desk/` (two researchers and the reviewer, in parallel). `agent-runs/maintainer/` holds the maintainer's scripts.
- **Design history:**
  - `docs/design/`, four design rounds and the API design, numbered in order;
  - `docs/agent-usability-report.md`, the blind-test findings and fixes.
- **Inputs:** `context/` holds the brief, the design skeleton and the engineering rules the work started from.
