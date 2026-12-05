# Design history

These are the planning rounds, in order. They record how the design changed and why; they are not the current specification.

**Current design:** [../../DESIGN.md](../../DESIGN.md)

| File | What changed in that round |
|---|---|
| `01-design-v1.md` | First full design: evidence model, knowledge packets, three-stage verification |
| `02-design-v2-accommodation-open-network.md` | Accommodation as expiring observations; third-party agents; no human checks; no platform-paid review |
| `03-design-v3-agent-native.md` | Universal agent interoperability made the core requirement: MCP-first, REST equal |
| `04-design-v4-final-decisions.md` | No payments or credits; glossary and knowledge index separated; model-agnostic qualification |
| `05-api-design.md` | API plan: operations, ingestion pipeline order, updates as claims, errors |
| `06-what-was-built.md` | Snapshot of the build before the planner layer (14 tools, 60 tests); see the update at its end |

**Simplified away when building, on purpose:**
- sandbox qualification and verified organisations (replaced by self-service API keys plus review across organisations);
- canaries and reputation;
- task leasing.

All are recorded as next steps in DESIGN.md §8.
