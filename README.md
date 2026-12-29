# AI Atlas

A living, independent graduate-level course on AI technology, political economy, governance and society for an educated, curious public. No affiliation with Harvard or any university. Models are interchangeable contributors; knowledge and the website belong to the project.

## Start here
- [Website](https://virajparikh.github.io/ai-atlas/)
- [Academy](https://virajparikh.github.io/ai-atlas/academy/) (merged into main; verify deployment at the public URL)
- [Papers Library](https://virajparikh.github.io/ai-atlas/library.html)
- [Search & Ask Atlas](https://virajparikh.github.io/ai-atlas/search/): universal search and conversational discovery; optional server-side AI answers
- [Ask the Papers](https://virajparikh.github.io/ai-atlas/ask/): free library search for everyone; AI answers are private (passcode) while they are tested
- [AI policy library](https://virajparikh.github.io/ai-atlas/policy/) and [policy questions](https://virajparikh.github.io/ai-atlas/ask/?mode=policy): sourced records of AI laws, proposals and cases with their legal status
- [AGENTS.md](AGENTS.md): required universal human/model contributor instructions
- [CHANGELOG.md](CHANGELOG.md) and [ROADMAP.md](ROADMAP.md): shared handoff and priorities
- [Contribution schema](schemas/contribution.schema.json): provider-neutral JSON and Markdown contract v1.0

## Shared project memory and publishing
Every contributor starts from current main, reads the instructions, changelog and roadmap, checks open PRs and the relevant source files, and checks the canonical Notion record for IDs, source duplicates and revision. Notion is the private canonical editorial workspace; GitHub is the public code and approved content history. Models with no write access provide a private portable contribution packet to an authorized reviewer. Do not commit private Notion notes, drafts, API keys or credentials to any public branch. Models may commit to their own branches and open PRs; the owner merges approved changes to main. GitHub Pages serves docs/ from main. Verify deployment before reporting publication. The scheduled task follows the same workflow.

## Repository map
| Path | Purpose |
| --- | --- |
| docs/index.html | Existing educational site |
| docs/academy/ | Interdisciplinary learning paths, labs, map, glossary, progress and approved readings |
| docs/library.html, docs/data/papers.json | Generated research library |
| content/papers/ | Curated paper metadata and summaries |
| content/policy/library.json | Source records for the AI policy library |
| docs/policy/, docs/data/policy.json | Generated policy library page and data |
| docs/search/ | Universal search and chat UI over the public site index |
| docs/data/search.json | Deterministically generated public discovery corpus |
| scripts/build_search.mjs | Build index from public website and approved article exports |
| docs/ask/ | Search-only fallback and optional AI research interface |
| worker/ | Optional server-side provider adapters and tests |
| content/articles/ | Owner-approved public contribution packets only |
| scripts/build_articles.py | Validate and export public packets to the site |
| scripts/build_papers.py | Rebuild paper library |
| scripts/build_policy.py | Validate and rebuild policy library |
| .github/workflows/atlas-checks.yml | PR checks |

## Local validation
Install Python 3.12 and Node.js 22 or compatible versions. From repo root:

```sh
pip install -r requirements-atlas.txt
python scripts/build_papers.py
python scripts/build_policy.py
python scripts/build_articles.py
git diff --exit-code -- docs/library.html docs/data/papers.json docs/data/articles.json
node scripts/build_search.mjs
node --test tests/search.test.mjs
git diff --exit-code -- docs/data/search.json
cd worker
npm ci
npm test
```

Use a local HTTP server rooted at docs/ to test Academy, Library and Ask on desktop and mobile. The public site requires no server API keys. Provider configuration is documented in worker/README.md; do not turn on paid API traffic before owner authorization. Never commit real credentials.

## Status
Academy and governance changes were merged in PR #4; live deployment verification is separate. Universal discovery was merged in PR #5, with free search and optional model-agnostic server chat. Full course content, authorized Notion export, continuous provider evaluation, branch rules, and live chatbot activation remain gated or incomplete. See roadmap and PR checks for exact status.
