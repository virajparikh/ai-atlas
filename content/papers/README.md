# Papers Library

Source data for the AI Atlas Papers Library (`docs/library.html`) and the papers chatbot (`docs/data/papers.json`).

| File | What it holds |
| --- | --- |
| `library.json` | One curated entry per paper: stable `id`, `era`, `tags`, plain-English `summary`, `key_contributions`, `why_it_matters`, optional `policy_angle` (regulatory lens) and `related_ids`. Non-arXiv papers also carry `title`, `authors`, `year`, `venue`, `doi`/`url`. |
| `eras.json` | The six story chapters, origin to today, that group the library. |
| `arxiv_metadata.json` | Title, authors, first-release date and verbatim abstract fetched from the arXiv API. Never edited by hand. |

## Adding a paper

1. Pick a stable lowercase kebab-case `id` (it never changes, even if the title does).
2. For an arXiv paper, add its metadata to `arxiv_metadata.json` from the arXiv API (`export.arxiv.org/api/query?id_list=...`) and set `arxiv_id` in the entry. For anything else, give `title`, `authors`, `year`, `venue` and a `doi` or original `url`; leave the abstract out rather than paraphrase it.
3. Write the explainer for an educated general reader: what the paper did, in everyday terms, and why it matters for business, society or regulation. Unknown dates stay `null`.
4. Run `python3 scripts/build_papers.py`. It validates ids, eras and cross-links, then writes `docs/data/papers.json` and `docs/library.html`.

Link to the original source; do not rehost PDFs.

Use `python3 scripts/build_papers.py --updated YYYY-MM-DD` when updating the curated sources. Plain rebuilds preserve the published release date for reproducible CI checks.
