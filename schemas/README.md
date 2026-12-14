# Schemas

Data and content contracts for AI Atlas. Every contributor, human or model, produces content in these formats so work stays portable across providers.

| File | Describes | Enforced by |
| --- | --- | --- |
| `contribution.schema.json` | Contribution packet: a proposed new entry or revision, JSON metadata plus a Markdown body (contract v1.0 from the Notion contributor guide, extended to v1.1) | `scripts/validate_contribution.py`, CI |
| `paper.schema.json` | One entry in `content/papers/library.json` | `scripts/build_papers.py` |
| `article-front-matter.md` | Front matter for approved articles in `content/articles/` | export pipeline (roadmap) |

## Versioning

- `1.0` is the contract in the Notion Architecture & Contributor Guide.
- `1.1` (2026-12-14) adds two optional fields, `school` and `teaching_format`. A `1.0` packet is still valid; a packet that uses the new fields must declare `1.1`.
- Additive changes bump the minor version. Renaming or removing a field is a major version and needs the owner's approval, plus a matching update to the Notion guide and to `docs/data/papers.json` consumers (the chatbot) where relevant.

## Validation rules beyond the schema

`scripts/validate_contribution.py` also checks that:

- source URLs carry no tracking parameters (`utm_*`, `fbclid`, `gclid`);
- a `1.0` packet does not use `1.1` fields;
- `body_markdown` has no raw `<script>` tags or inline event handlers.

Run: `python3 scripts/validate_contribution.py path/to/packet.json [more.json ...]`
