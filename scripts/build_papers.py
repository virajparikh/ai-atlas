#!/usr/bin/env python3
"""Build docs/data/papers.json from the curated library and fetched arXiv metadata.

Inputs (content/papers/):
  library.json         curated entries: plain-English summary, why it matters, policy angle, era, tags
  eras.json            story chapters used to group the library
  arxiv_metadata.json  title, authors, date and verbatim abstract fetched from the arXiv API

For arXiv papers, title/authors/date/abstract come from arXiv, never retyped by hand.
Non-arXiv papers carry their own metadata and abstract stays null.
Also renders docs/library.html from scripts/library_template.html.
Run: python3 scripts/build_papers.py
"""
import argparse
import html
import json
import re
import sys
from datetime import date
from pathlib import Path

from site_parts import footer, nav

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "papers"
OUT = ROOT / "docs" / "data" / "papers.json"

FIELDS = ["id", "title", "authors", "author_count", "year", "date", "venue", "url", "pdf_url",
          "arxiv_id", "doi", "era", "content_type", "tags", "abstract", "summary",
          "key_contributions", "why_it_matters", "policy_angle", "related_ids", "also_see"]


# The story the library tells. Each chapter names its stage in eras.json.
STAGES = {"Origin story": "From the first artificial neuron to the deep learning breakthrough.",
          "Where we are": "Transformers, scaling, and assistants trained with human feedback.",
          "Where it's going": "Models that reason, use tools and act on their own."}


def stages_html(eras):
    out = []
    for stage, text in STAGES.items():
        chapters = "".join(f'<li><a href="#chapter-{x["id"]}"><span class="num">{x["order"]}</span><span>{html.escape(x["title"])}'
                           f'<small>{html.escape(x["years"])}</small></span></a></li>' for x in eras if x["stage"] == stage)
        out.append(f'<div><h2>{html.escape(stage)}</h2><p>{html.escape(text)}</p><ol>{chapters}</ol></div>')
    return "".join(out)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--updated", type=date.fromisoformat, help="Set the release date when source papers change")
    args = parser.parse_args()
    previous = json.loads(OUT.read_text()) if OUT.exists() else {}
    updated = args.updated.isoformat() if args.updated else previous.get("updated", date.today().isoformat())
    library = json.loads((SRC / "library.json").read_text())
    eras = json.loads((SRC / "eras.json").read_text())
    arxiv = {e["arxiv_id"]: e for e in json.loads((SRC / "arxiv_metadata.json").read_text())["entries"]}
    era_ids = {e["id"] for e in eras}
    errors, papers, seen = [], [], set()
    errors += [f"chapter {e['id']}: unknown stage" for e in eras if e.get("stage") not in STAGES]

    for item in library:
        p = dict(item)
        pid = p.get("id", "")
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", pid):
            errors.append(f"bad id: {pid!r}")
        if pid in seen:
            errors.append(f"duplicate id: {pid}")
        seen.add(pid)
        if p.get("era") not in era_ids:
            errors.append(f"{pid}: unknown era {p.get('era')}")

        aid = p.get("arxiv_id")
        if aid:
            meta = arxiv.get(aid)
            if not meta:
                errors.append(f"{pid}: arXiv {aid} missing from arxiv_metadata.json")
                continue
            p["title"] = meta["title"]
            p["authors"] = meta["authors"]
            p["author_count"] = meta["n_authors"]
            p["date"] = meta["date"]
            p["year"] = int(meta["date"][:4])
            p["abstract"] = meta["abstract"]
            p["url"] = f"https://arxiv.org/abs/{aid}"
            p["pdf_url"] = f"https://arxiv.org/pdf/{aid}"
            p.setdefault("doi", None)
        else:
            p.setdefault("arxiv_id", None)
            p.setdefault("abstract", None)
            p.setdefault("pdf_url", None)
            p.setdefault("author_count", len([a for a in p.get("authors", []) if a != "et al."]) or None)
            for f in ("title", "authors", "year", "url"):
                if not p.get(f):
                    errors.append(f"{pid}: missing {f}")
        p.setdefault("content_type", "Paper")
        p.setdefault("policy_angle", None)
        p.setdefault("related_ids", [])
        p.setdefault("also_see", [])
        for f in ("summary", "why_it_matters", "key_contributions", "tags"):
            if not p.get(f):
                errors.append(f"{pid}: missing {f}")
        papers.append({f: p.get(f) for f in FIELDS})

    ids = {p["id"] for p in papers}
    for p in papers:
        for r in p["related_ids"]:
            if r not in ids:
                errors.append(f"{p['id']}: related id {r} not in library")

    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1

    order = {e["id"]: e["order"] for e in eras}
    papers.sort(key=lambda p: (order[p["era"]], p["year"], p["date"] or f"{p['year']}-12-31", p["id"]))
    out = {
        "schema_version": "1.0",
        "updated": updated,
        "description": "AI Atlas foundational papers library. Abstracts are verbatim from arXiv where available; "
                       "summaries, why_it_matters and policy_angle are AI Atlas editorial explainers.",
        "eras": eras,
        "papers": papers,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    # Library page: template plus the menu and footer every page shares.
    page = (ROOT / "scripts" / "library_template.html").read_text()
    page = page.replace("{{NAV}}", nav("", "research")).replace("{{FOOTER}}", footer("")).replace("{{STAGES}}", stages_html(eras))
    (ROOT / "docs" / "library.html").write_text(page)
    print(f"wrote {OUT.relative_to(ROOT)}: {len(papers)} papers, "
          f"{sum(1 for p in papers if p['abstract'])} with abstracts")
    return 0


if __name__ == "__main__":
    sys.exit(main())
