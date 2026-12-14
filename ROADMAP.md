# Roadmap

Priorities, upcoming work, known gaps and educational goals for AI Atlas. Contributors should prefer work listed here. Update this file when an item ships (move it to the CHANGELOG) or when priorities change. Last reviewed: 2026-12-14.

## Educational goals

- A curious, educated reader can understand AI deeply enough to take part in decisions about its future.
- Every school of study has an on-ramp lesson (origin → today → where it's going), a layered explanation (60 seconds, five minutes, deep dive) and at least one interactive or case-based experience.
- Governance topics present competing approaches side by side, with consequences for innovation, employment, capital formation, national security and civil liberties.
- The Atlas stays current through a visible changelog while preserving history.

## Now (next few weeks)

1. **Adopt the shared project memory.** Every contributor and automated task reads `README.md`, `AGENTS.md`, `CHANGELOG.md` and `ROADMAP.md` first and records changes in the CHANGELOG. *(Owner: point external automations at these files.)*
2. **Evolve the scheduled research task** from research-driven to curriculum-driven, covering the five roles in AGENTS.md (researcher, curriculum designer, educator, editor, publisher) and a broader set of stakeholders. Extend the existing task rather than adding a competing one. *(Owner action: the task runs outside this repository.)*
3. **Close the policy coverage gap** (see Known gaps): a fair, sourced case study comparing current U.S. AI governance proposals.
4. **Article pipeline:** export approved Notion entries to `content/articles/` as Markdown with front matter (`schemas/article-front-matter.md`) and render them on the site with a deterministic build.
5. **Deploy "Ask the papers" AI answers:** Cloudflare and Anthropic accounts, GitHub secrets, then set `docs/ask/config.js` endpoint. *(Owner action.)*

## Next

- Schools-of-study navigation on the website, mapped from the existing sections.
- Visible website changelog generated from `CHANGELOG.md`.
- Layered explanations (60 seconds / five minutes / deep dive) for the existing home-page sections.
- A `School` property in the Notion knowledge base so entries map to the ten schools. *(Needs owner decision; the property does not exist yet.)*
- First teaching formats beyond articles: a policy laboratory and an intellectual-debate page built only from documented positions.

## Later

- Knowledge map connecting semiconductors, energy, capital, intelligence and geopolitics.
- Scenario laboratory for alternative futures under different technical and economic assumptions.
- Socratic tutor mode for the chatbot, grounded in approved content.
- Historical analogies series: nuclear energy, aviation and financial regulation as precedents for AI governance.
- Animated explanation: follow a token through a transformer.
- Optional provider adapters in `adapters/`, behind a common interface, chosen by configuration.

## Coverage by school of study

| School | Current coverage | Gap |
| --- | --- | --- |
| Technology & Engineering | Strong: inside an LLM, compute, agents, 75-paper library | Robotics |
| Economics & Finance | Agent unit-economics calculator | Labor, productivity, capital allocation, wealth distribution |
| Government & Public Policy | One policy section | Legislation tracker; competing proposals compared |
| Geopolitics & National Security | Touched in policy section | US-China, export controls, defense uses |
| Society & Ethics | Minimal | Inequality, privacy, democracy, human agency |
| Healthcare & Life Sciences | None | Whole school |
| Education & Human Development | None | Whole school |
| Energy & Environment | Touched in compute section | Electricity, water, siting, sustainability |
| Business & Organizational Design | Agents section, economics calculator | Enterprise adoption, agentic organizations |
| Frontier Intelligence | "Where this could go" section, papers | Scenarios, recursive improvement, scientific discovery |

## Known gaps

- **Senator Elissa Slotkin's AI policy proposals are not covered.** Neither the site nor the papers library mentions them. Treat as a graduate-level case study alongside competing approaches, using her office's primary sources. The details in the proposal that flagged this gap (dates, provisions, caucus support) have not yet been verified by an AI Atlas editor and must be checked against primary sources before publication.
- Policy coverage generally leans on a few voices; add international institutions, labor, civil society, academics and economists across the political spectrum.
- The article pipeline from Notion to the repository is not built, so only papers are machine-exported today.
- No machine check yet that published content excludes private Notion fields beyond the contribution validator.
- The chatbot answers only from papers; it does not yet see articles.
