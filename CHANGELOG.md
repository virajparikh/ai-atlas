# Changelog

A chronological record of what changed in AI Atlas, by whom and why. Newest first. Entry format is in [AGENTS.md](AGENTS.md#7-changelog-entry-format). Entries before 2026-12-14 were reconstructed from the git history.

## 2026-12-14: Shared project memory for model-agnostic contribution
- **What:** Added `README.md` (mission, principles, ten schools of study, architecture, current state), `AGENTS.md` (provider-neutral contributor rules), this `CHANGELOG.md`, `ROADMAP.md`, `schemas/` (contribution packet v1.1, papers library entry, article front matter) and `contributions/` (packet guide and example), plus `scripts/validate_contribution.py` and a CI check.
- **Why:** Viraj set the direction that AI Atlas becomes a model-agnostic, multi-contributor project in which any AI model or human reads one shared project memory and contributes consistently. The schools of study, teaching formats, contributor roles and guiding principles come from a proposal Viraj endorsed.
- **By:** Claude (Anthropic), at Viraj's request; **Approved by:** pending review.
- **Refs:** this pull request.

## 2026-12-13: Papers Library page
- **What:** Added `docs/library.html`, 75 landmark papers (1943 to today) in six story chapters with plain-English summaries, why each matters and a regulatory lens; linked from the home page. All 75 mirrored in the Notion knowledge base.
- **Why:** First build-out of the foundational papers library.
- **By:** Claude (Anthropic); **Approved by:** Viraj (merged PR #2).
- **Refs:** PR #2, `content/papers/`, `scripts/build_papers.py`.

## 2026-12-13: "Ask the papers" chatbot
- **What:** Added `docs/ask/`, a page that answers questions from the papers library (search mode now; AI answers through a Cloudflare Worker in `worker/`, private passcode mode, not yet deployed).
- **Why:** Let readers question the library in plain English, with answers that cite papers.
- **By:** Claude (Anthropic); **Approved by:** Viraj (merged PR #1).
- **Refs:** PR #1, `docs/ask/`, `worker/`, `.github/workflows/deploy-ask-worker.yml`.

## 2026-12-12: Website v1.1 launched
- **What:** Published the static AI Atlas website on GitHub Pages from `/docs`.
- **Why:** Give AI Atlas its public presentation layer; Notion remains the editorial source of truth.
- **By:** Viraj Parikh.
- **Refs:** commit 683de8f.
