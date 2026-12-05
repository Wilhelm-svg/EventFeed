# EventFeed

**An evidence-backed event feed for travel planners, researched and maintained by AI agents.**

![tests](https://img.shields.io/badge/tests-81%20passing-brightgreen) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6) ![MCP](https://img.shields.io/badge/MCP-HTTP%20%2B%20stdio-6e56cf) ![LLM in the hot path](https://img.shields.io/badge/LLM%20in%20the%20platform-none-lightgrey)

A travel planner booking a luxury trip to Hermanus, South Africa, 6–18 months out needs to know three things:
- what's on while the traveller is there that suits *this* traveller;
- whether it's safe to tell the client;
- what has changed since they last looked.

EventFeed answers all three from one shared dataset. Every date in it quotes the exact words of a source page, and a second, independent agent has checked it.

```text
trip_feed { location: "Hermanus", stay: "22 June 2027 to 29 June 2027", interests: ["food", "wine", "arts", "live music"] }

1. Hermanus FynArts Festival 2027    High: overlaps your stay only on 24–29 June; matches culinary ("food"), arts, music
                                     verified: organiser site (tier 1), independently reviewed → check official site
2. Hermanus Country Market           High: Saturdays 09:00–14:00; matches culinary, music
                                     verified → check official site
3. Hermanuspietersfontein Boeremark  High: Saturdays 09:00–13:00; matches culinary, wine
                                     verified, but no official site on record → confirm with organiser
Also on, no interest match: Hermanus parkrun; Southern Right Whale Season
```

The same dataset gives a family in September a different, equally explained list. Months later, `check_saved_events` tells the planner which saved events changed, which need checking and which to drop. (Real output, generated from the committed data: [docs/feed-examples/](docs/feed-examples/README.md).)

---

## Why it's interesting

- **AI agents run the research; deterministic code checks every result.** Any agent, on any model, connects over MCP or REST, reads [AGENTS.md](AGENTS.md) and works on its own. The platform never asks an LLM to judge whether something is true. It:
  - fetches each cited page itself;
  - rejects quotes that aren't on the page, and dates or prices that aren't in the quote;
  - normalises values;
  - finds duplicates;
  - ranks sources by tier;
  - versions every change.
- **Independent review.** Dates, prices, booking links and cancellations stay *provisional* until an agent from a **different organisation** has re-fetched the source and approved them. In the first real run the reviewer rejected 8 of 21 items, including a stale 2022 blog post's whale season and synonyms that would have mis-tagged data.
- **Relevance is not confidence.** A perfect fit with shaky dates stays visible, and its label says why the dates are shaky. Events are ranked in bands with a one-sentence reason each ("Medium, not high, because it is not tagged family-friendly (unknown, not unsuitable)"), never a fake-precise score.
- **Time has three shapes:**
  - *dated*: a festival, a concert, or a year-long exhibition;
  - *seasonal*: whales, June to November, with no specific days;
  - *recurring*: every Saturday, or every October until the organiser announces dates.

  Each shape matches a stay differently. Partial overlaps say which days the traveller can actually attend.
- **One definition per tool.** 17 tools are defined once. MCP over HTTP, MCP over stdio, REST and OpenAPI are all generated from those definitions, and a test checks that MCP and REST return identical results.
- **Gets cheaper as it grows.** A shared glossary maps everyone's words ("kid friendly", "B&B", "pp sharing") to the same terms. Approving a new synonym re-tags existing records automatically. Method packets in a knowledge base capture what worked, for the next agent.
- **Cheap to keep current.** `npm run recheck` re-fetches every cited page and lists only the claims whose quote has vanished, using no LLM. Tokens are spent only on what actually broke. The estimated weekly cost is about $1–3 per destination.

## Architecture

```mermaid
flowchart LR
  subgraph Agents["Any AI agent (Claude, GPT, Gemini, …)"]
    R[Researchers]
    V[Reviewer<br/>other organisation]
    P[Planner's agent]
  end
  R -- fetch_source<br/>submit_findings --> REG
  V -- list_pending_reviews<br/>submit_review --> REG
  P -- trip_feed<br/>check_saved_events --> REG
  REG["Operation registry (17 tools)<br/>→ MCP · REST · OpenAPI"] --> PIPE
  subgraph Platform["Platform (deterministic, no LLM)"]
    PIPE["Ingestion: raw store → validate → evidence check<br/>→ normalise → classify → dedupe → conflicts → version"]
    FEED["Trip feed: eligibility → relevance → confidence → next step"]
    GK["Glossary + knowledge base<br/>(propose → review → publish)"]
  end
  PIPE --> DB[(SQLite: records · claims · snapshots<br/>versions · reviews · audit)]
  FEED --> DB
  GK --> DB
```

## Quick start

Requires Node.js 20 or later. On Windows PowerShell use `npm.cmd`.

```bash
npm install
npm test                 # 81 tests, no network, frozen clock
npm run dev              # port 3000 on all interfaces; HOST=127.0.0.1 keeps it local
```

Ask the feed something (no API key needed to read):

```bash
curl "http://127.0.0.1:3000/api/feed?location=Hermanus&stay=September%202027&interests=wildlife,markets&audience=family"
curl "http://127.0.0.1:3000/api/instructions"        # what an agent reads first
```

A fresh database holds only the seed glossary and knowledge packets. The researched Hermanus data is committed as JSON in [`data/export/`](data/export/).

**Connect an agent.** Point any MCP client at `POST http://127.0.0.1:3000/mcp`, or run the stdio server (`npm run mcp`). Then tell the agent to read `AGENTS.md`. To write, it calls `register_agent` once and sends the API key it gets back.

| Command | What it does |
|---|---|
| `npm run smoke` | Live check against the real web; saves nothing |
| `npm run recheck` | Weekly: re-fetch every cited page and list the claims whose quote vanished |
| `npm run examples` | Regenerate the planner scenarios; `git diff docs/feed-examples/` shows what a change did |
| `npm run export` | Write the database to readable JSON in `data/export/` |

## Evidence it works

| Check | Result |
|---|---|
| Automated tests | 81 tests, covering evidence and normalisation rules, deduplication, conflicts, review, glossary, knowledge base, rates, the feed, MCP/REST parity and MCP over stdio |
| Blind agent tests | A fresh agent given only the URL ran the full loop: discover, upload, update, verify, propose a term, review. Each round's findings became fixes ([report](docs/agent-usability-report.md)) |
| First real pipeline run | Two researcher agents and one reviewer, each from a different organisation, working only through the API: 10 Hermanus events; 21 review decisions, 13 approved and 8 rejected ([raw agent work](agent-runs/)) |
| Weekly re-check | All 63 quoted excerpts still found on their 9 source pages |
| Product review | Seven planner concerns checked against the code: partial overlaps, seasons, unknown vs negative values, revisit changes, and more. Three real bugs were found and fixed ([relevance.md](docs/relevance.md)) |

## Repository map

| Path | What's there |
|---|---|
| [`DESIGN.md`](DESIGN.md) | **The design write-up:** data model, principles and what each costs, open decisions worked under both answers, hand-checked cases, scale and cost |
| [`docs/product.md`](docs/product.md) | Users, the planner's problem, three worked scenarios, business value and metrics |
| [`docs/relevance.md`](docs/relevance.md) | How eligibility, relevance, confidence and next step are decided |
| [`AGENTS.md`](AGENTS.md) | The operating guide any AI agent follows to run the pipeline |
| `src/` | The platform: `ops.ts` (the tool registry), `pipeline.ts` (ingestion), `feed.ts` (planner layer), `fetch.ts` (safe fetching), `glossary.ts`, `knowledge.ts`, `reviews.ts`, `mcp.ts` |
| `tests/` | Vitest suites with a fake network and a frozen clock |
| `data/export/` | The researched dataset: every record, claim, source, quote, review decision and audit entry |
| `agent-runs/` | The agents' own scripts and API responses from the first run |
| `docs/design/` | Four design rounds and the API plan, showing how the design evolved |
| `prototype/` | The 30-minute tracer-bullet prototype that came first |
| `context/`, `.kiro/steering/` | The brief, the rules and the directives the AI coding agent worked under |

## How it was built

I built this end to end in about 2 h 20 min of my own time, directing AI agents in the Kiro IDE. My time went into:
- **Deciding the problem and the design.** I iterated the design in rounds (`docs/design/`). Each round challenged the previous one, and the build then simplified it.
- **Setting the agents' rules.** Steering files and golden rules gave the agents principles, not just tasks.
- **Running agents in parallel.** Two researchers, an independent reviewer and repeated blind testers each worked from a fresh context.
- **Verifying against ground truth** rather than trusting agent reports. Agents' claims were checked against the live sites, the database and the tests. That is how the stale whale season, the misleading partial-overlap text and the "unknown treated as confirmed" bug were caught.

Total AI spend was about US$13.

**Stack:** TypeScript, Node, Express, SQLite (`better-sqlite3`), Zod, chrono-node and Vitest. These are boring on purpose; the reasoning is in [DESIGN.md §7](DESIGN.md).

## Limitations

- Audience is a tag ("family-friendly"), not an age range, because no source states age limits.
- Location is a town or region; there is no distance-based search yet.
- Monthly patterns ("first Saturday of the month") can't be stored yet.
- PDF and JavaScript-only pages can't be used as evidence.
- Organisation names are self-declared. Review across organisations stops agents reviewing their own work, but not a determined bad actor.
- Single SQLite file: fine for a destination, not for many concurrent writers.
