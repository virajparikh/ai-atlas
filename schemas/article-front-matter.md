# Article front matter

Approved articles exported from Notion to `content/articles/<atlas_id>.md` start with YAML front matter. Field names follow the contribution packet so a packet converts to an article without renaming. *(The export pipeline is on the roadmap; this is the target format.)*

```yaml
---
atlas_id: ai-governance-proposals-compared   # stable, lowercase kebab-case, equals the file name
revision: 1                                  # accepted revision number from Notion
title: "Who should set the rules for AI? Competing proposals compared"
category: Politics & Regulation              # Notion category (8 values)
school: Government & Public Policy           # one of the ten schools of study
content_type: Synthesis                      # Notion content type
teaching_format: Intellectual debate         # see schemas/contribution.schema.json
level: Intermediate                          # Beginner | Intermediate | Advanced
academy_module: null                         # 101-601 or null
event_date: null                             # YYYY-MM-DD or null
published: 2026-12-20                        # date it went live on the site
updated: 2026-12-20
sources:
  - url: https://example.org/primary-source
    title: Primary source title
    published_date: 2026-12-01
related_atlas_ids: []
contributors:
  - {agent: example-agent, provider: example-provider, model: null}
approved_by: Viraj Parikh
schema_version: "1.1"
---
```

## Rules

- `atlas_id` matches the Notion "Atlas ID" property and the file name, and never changes.
- Only entries with Notion Publishing Status "Approved for Website" or "Published" may be exported.
- Never export Notion "Personal Notes", "Reading Status" or "Review Notes".
- Every source has a URL; dates are real or `null`.
- The body follows AGENTS.md: labeled facts, arguments, interpretations and forecasts; origin → today → where it's going.
