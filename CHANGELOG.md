# AI Atlas changelog

## Proposed frontier-pacing essay series correction — 2026-12-14
Contributor: ChatGPT (GPT-6.2). Adds the September 2026 first essay, links both installments from Policy and the research cards, rebuilds the public discovery index, and adds regression coverage and a series-completeness editorial rule. Dates retain month precision from the author's site. Pending owner review and deployment.

## Proposed universal search & Ask Atlas — 2026-12-14
Contributor: ChatGPT (GPT-6.2). Status: pending PR review and deployment.
- Add persistent accessible magnifying-glass Search link on public pages and a unified discovery page with search, content-type filters, source links, and conversational retrieval.
- Generate 132 public records from existing public sources (including 75 papers); add original public pointers for Amodei's November essay, December 13 interview, and Anthropic's December 10 risk update.
- Extend optional existing server-side chatbot to use the public Atlas corpus while preserving Ask the Papers. No API credentials, paid service or live chat activation.
- Add deterministic build, tests and CI. In-memory rebuild matched committed corpus; example queries including Dario Amodei and MCP were verified. Full CI/browser/deployment pending.

## Proposed academy and governance release — 2026-12-14
Contributor: ChatGPT (GPT-6.2). Status: proposed on a separate branch; not published.
- Establish shared README, AGENTS.md, roadmap, contribution schema and review rules.
- Introduce Academy navigation, interdisciplinary curriculum map, learning exercises, glossary and local progress.
- Add approved-public-content validation/build scaffold and provider adapter proposal.
- Preserve existing Pages site and 75-paper library. No private Notion material exported.
- Add public release history and mock tests for an alternative provider. Make paper rebuild deterministic.
- Validation status: see PR checks; live deployment and paid AI integration not yet verified.

## Earlier baseline — 2026-12-12 to 2026-12-14
- v1.1 initial static site (683de8f).
- Subsequent main commits added 75-paper library, search/filter, Ask the Papers, optional Cloudflare/Anthropic backend, tests and deployment workflow. See Git history for precise authorship and changes.
