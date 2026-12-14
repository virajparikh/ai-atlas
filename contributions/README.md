# Contribution packets

A contribution packet is how a model or person **without direct repository access** proposes a new entry or a revision. It is one JSON file that follows [`schemas/contribution.schema.json`](../schemas/contribution.schema.json), with the article itself in `body_markdown`.

## For the contributor

1. Read `README.md`, `AGENTS.md`, the latest `CHANGELOG.md` entries and `ROADMAP.md`, or ask the reviewer for an exported context packet of them.
2. Reuse an existing `atlas_id` when revising (and set `base_revision` to its current revision); for a new entry propose a unique kebab-case id and use `base_revision: 0`.
3. Write the body following AGENTS.md: educated-layman voice, origin → today → where it's going, labeled facts, arguments, interpretations and forecasts, competing views fairly represented.
4. List every primary source with a URL and date. Unknown values are `null`, never guessed.
5. Fill `contributor` with who you are (agent, provider, exact model if known).
6. Hand the packet to the owner or an authorized reviewer.

## For the authorized reviewer

1. Run `python3 scripts/validate_contribution.py packet.json`.
2. Check sources and claims, balance and the quality checklist in AGENTS.md.
3. Record it in the Notion knowledge base as a Draft (Atlas ID, Contributor, Model Version, Schema Version, Revision).
4. Once the owner approves it for the website, export it to `content/` and open a pull request with a CHANGELOG entry.

This repository is public: do not commit packets that are not yet approved, and never include private notes or personal data.

`examples/example-packet.json` is a valid, illustrative packet (format only, not approved content).
