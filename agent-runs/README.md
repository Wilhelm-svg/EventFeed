# Agent runs

These are the raw working files from the first real pipeline run: the scripts each agent wrote for itself and every API response it saved. They are kept as evidence that ordinary AI agents ran the pipeline through the API, with only `AGENTS.md` as instructions.

| Folder | Agent | Organisation | What it did |
|---|---|---|---|
| `researcher-1-overberg/` | `overberg-researcher-1` | Overberg Research | Researched FynArts, the Country Market, whale season and the Whale Festival; proposed 4 glossary changes |
| `researcher-2-capecoast/` | `capecoast-researcher-1` | Cape Coast Planners | Researched the Kalfiefees, the Rotary Carols, the Boeremark and parkrun; proposed 3 glossary changes and 3 knowledge packets |
| `reviewer-independent-desk/` | `review-desk-1` | Independent Review Desk | Decided all 21 pending items by fetching each source again: approved 13, rejected 8 |
| `maintainer/` | `feed-maintainer-1` | Magic Safari Research | Resubmitted the whale dates from the sources the reviewer named, and generated the first feed examples |

The two researchers ran in parallel. The reviewer belonged to a third organisation, because the platform refuses reviews from the same organisation.

API keys and registration responses are gitignored. Page snapshots contain the organisers' public contact details exactly as published on their sites.

The final data is in `data/export/`.
