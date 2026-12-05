# Prototype (v0)

This was the first tracer bullet, built in about 30 minutes before any of the real design. It had:
- 5 hand-researched Hermanus events in `events.json`;
- an Express and SQLite API with natural-language date search;
- a blind test in which a fresh agent was given only the URL.

It answered the first risky question: can an unfamiliar agent discover and use an agent-first API on its own? It could. Four blind-test rounds then shaped the real API: plain-language errors, `nextActions`, and no silent reinterpretation of input.

The prototype was then rebuilt as the platform in `../src/`. It is kept for reference and is not run by `npm test`.
