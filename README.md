# AI Atlas

**The Technology, Political Economy and Future of Intelligence.**

AI Atlas is a living, open educational project that explains the AI revolution from first principles to the frontier: its history, technology, infrastructure, economics, competitive dynamics, governance and possible futures. It aims for graduate-level rigor without graduate-level jargon, written from an educated layman's perspective for curious readers who do not have a computer-science degree.

- **Website:** https://virajparikh.github.io/ai-atlas/
- **Owner and editor:** Viraj Parikh

> We measure success by whether a curious, educated person can use AI Atlas to understand AI deeply enough to participate intelligently in decisions about its future.

This README is part of the project's **shared memory**. Any AI model or human contributor should be able to read this repository and know what the project is, how it is built, what has changed and what comes next.

## Mission

Explain what is happening in AI, how it works, how it evolved, why it matters, who captures the economic value, where it is heading and how society might govern it. Every topic follows the same narrative arc: **origin story → where we are today → where we are going.** The longer-term goal is to frame what a responsibly regulated AI industry could look like, by presenting competing approaches fairly.

## Guiding principles

| Principle | What it means in practice |
| --- | --- |
| Model agnostic | Any AI system or human can contribute through the same rules and formats. No vendor is required to read or render the Atlas. |
| Politically nonpartisan | Competing ideas are represented fairly, attributed to their proponents and examined critically. |
| Interdisciplinary | AI is a societal transformation, not only a technological one. Lessons connect technology to economics, policy, geopolitics and people. |
| Evidence-based | Facts, arguments, interpretations and forecasts are labeled as such, with primary sources and dates. |
| Accessible | Sophisticated ideas, communicated clearly. |
| Continuously evolving | A living body of knowledge, not a static textbook. History is preserved as new developments arrive. |

## Scope

### Schools of study

The curriculum is organized into ten interdisciplinary schools. The website's current sections and the Notion categories map onto them; see [ROADMAP.md](ROADMAP.md) for coverage.

| School | Areas of exploration |
| --- | --- |
| Technology & Engineering | LLMs, transformers, compute, agents, robotics |
| Economics & Finance | Productivity, labor, capital allocation, business models, wealth distribution |
| Government & Public Policy | Legislation, regulation, institutional capacity, antitrust |
| Geopolitics & National Security | US-China competition, sovereignty, defense, semiconductors |
| Society & Ethics | Inequality, privacy, democracy, human agency |
| Healthcare & Life Sciences | Drug discovery, clinical care, diagnostics, biosecurity |
| Education & Human Development | Personalized learning, employment, skills, human cognition |
| Energy & Environment | Electricity, data centers, water, sustainability |
| Business & Organizational Design | Enterprise adoption, agentic organizations, management |
| Frontier Intelligence | AGI, scientific discovery, recursive improvement, future scenarios |

The **AI Academy** learning path (101 foundations, 201 model engineering, 301 infrastructure, 401 agentic systems, 501 business and economics, 601 frontier) runs across these schools.

### Teaching formats

The Atlas should serve different ways of learning, not only long articles: interactive simulations, policy laboratories, animated explanations, decision-making exercises, intellectual debates built from documented positions, knowledge maps, a Socratic tutor, historical analogies, scenario laboratories, and layered explanations (60 seconds, five minutes, deep dive). The `teaching_format` field in [schemas/](schemas/) records which one a piece uses.

## Architecture

```
 Contributors (ChatGPT, Claude, Gemini, Muse, open-weight models, human editors)
        │ read state / propose changes                 ▲ read updated state
        ▼                                               │
 ┌───────────────────────────────┐   approved   ┌───────────────────────────┐
 │ Notion: canonical knowledge   │ ───────────▶ │ GitHub repo: shared       │
 │ base (research, drafts,       │   content    │ project memory + approved │
 │ private notes, review status) │     only     │ public content            │
 └───────────────────────────────┘              └────────────┬──────────────┘
                                                             │ deterministic build
                                                             ▼
                                                 GitHub Pages: published website
```

| Layer | Where | Responsibility |
| --- | --- | --- |
| Editorial source of truth | Notion "AI Atlas" knowledge base | Research, drafts, private notes, canonical Atlas IDs, revisions and review status |
| Shared project memory | This repository: `README.md`, `AGENTS.md`, `CHANGELOG.md`, `ROADMAP.md`, `schemas/` | Mission, rules, history, priorities and data contracts every contributor reads first |
| Approved public content | `content/` | Portable Markdown/JSON exported from Notion after owner approval |
| Build | `scripts/` | Validation and deterministic static build |
| Website | `docs/` (served by GitHub Pages from `main`) | The living course: lessons, analyses, visuals and interactive experiences |
| Optional services | `worker/` | Server-side helpers (the papers chatbot backend); keys never live in the site |

Only explicitly approved public content reaches this repository. Personal notes, reading status and private research stay in Notion. The website is generated from approved content and is never edited as a competing source of truth.

## Current state (as of 2026-12-14)

| Component | Status | Where |
| --- | --- | --- |
| Website v1.1 | Live since 2026-12-12. Sections: research desk, history, inside an LLM, compute, agents, agent unit economics (interactive calculator), policy, research diet, future. | `docs/index.html` |
| Papers Library | Live. 75 landmark papers (1943 to today) in six story chapters, each with a plain-English summary, why it matters and, where relevant, a regulatory lens. Abstracts are verbatim from arXiv. Mirrored in Notion as Content Type = Paper. | `docs/library.html`, source in `content/papers/` |
| Ask the papers | Page live in free search mode. The AI-answer backend (Cloudflare Worker, private passcode mode) is built but not yet deployed. | `docs/ask/`, `worker/` |
| Shared project memory | Added 2026-12-14 (this file, AGENTS, CHANGELOG, ROADMAP, schemas). | repo root, `schemas/` |
| Contribution validation | `scripts/validate_contribution.py` checks packets against `schemas/contribution.schema.json`. | `scripts/` |
| Not yet built | Article pipeline from Notion to `content/articles/`, schools-of-study navigation, most teaching formats, visible website changelog. | see [ROADMAP.md](ROADMAP.md) |

## How to contribute

1. **Read the latest state:** this README, [AGENTS.md](AGENTS.md), the top of [CHANGELOG.md](CHANGELOG.md) and [ROADMAP.md](ROADMAP.md).
2. **Research or build:** pick a roadmap item or a known gap; check for an existing Atlas ID first.
3. **Validate and record:** check your work against [schemas/](schemas/) and the rules in AGENTS.md, and add a CHANGELOG entry.
4. **Commit and review:** open a pull request with a clear description. The owner approves before anything merges or publishes.
5. **Next contributor reads the updated state.**

Models without direct repository access submit a **contribution packet** (JSON plus Markdown, see [schemas/contribution.schema.json](schemas/contribution.schema.json) and [contributions/](contributions/)) to an authorized reviewer, who validates it and records it.

## Repository map

```
README.md            mission, scope, architecture, current state (start here)
AGENTS.md            provider-neutral contributor rules, standards, safety and quality checks
CHANGELOG.md         what changed, by whom, why
ROADMAP.md           priorities, upcoming work, known gaps, educational goals
schemas/             data and content contracts, front matter, validation rules
contributions/       contribution packet guide and a worked example
content/             approved public source content (papers today; articles next)
scripts/             build and validation scripts
docs/                the published website (GitHub Pages)
worker/              optional chatbot backend (Cloudflare Worker)
```

## Quick commands

```bash
python3 scripts/build_papers.py                                    # rebuild the papers library and its data
python3 scripts/validate_contribution.py contributions/examples/*.json   # validate contribution packets
cd worker && npm install && npm test                               # chatbot backend tests
```
