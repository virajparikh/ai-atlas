#!/usr/bin/env python3
"""Build docs/contents/index.html: a table of contents by theme and an A–Z index.

Reads content/contents/contents.json and the public data files. Run last, after build_search.mjs.
See content/contents/README.md.
"""
import html
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

from build_policy import REGIONS, STATUS
from site_parts import footer, nav

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "docs" / "data"
BASE = "https://virajparikh.github.io/ai-atlas/"
FILTERS = [("", "Everything"), ("topic", "Topics"), ("term", "Terms"), ("name", "People and organizations"), ("policy", "Laws and policy"), ("paper", "Papers")]
LABEL = {"topic": "Topic", "term": "Term", "name": "Name", "policy": "Policy", "paper": "Paper", "podcast": "Podcast", "news": "Outside reading", "article": "Briefing"}
e = html.escape


def plain(text):
    return "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c)).lower()


def sort_key(label):
    """Alphabetize the way a book index does: ignore accents, quotes and a leading A, An or The."""
    return re.sub(r"[^a-z0-9 ]", "", re.sub(r"^(a|an|the) ", "", plain(label)))


def last_first(name):
    parts = name.split()
    return f"{parts[-1]}, {' '.join(parts[:-1])}" if len(parts) > 1 else name


def local(record):
    return "../" + record["site_url"].removeprefix(BASE)


def text_of(record):
    return json.dumps({k: v for k, v in record.items() if k not in ("related_ids", "also_see", "site_url", "tags")}, ensure_ascii=False)


def build_entries(records, config):
    by_id = {r["id"]: r for r in records}
    entries, errors = [], []

    def add(kind, label, targets, note=""):
        targets = list({t["id"]: t for t in targets}.values())
        if targets:
            entries.append({"kind": kind, "label": label, "targets": targets, "note": note})

    # Topics: curated headings first, then any tag nobody has given a heading yet.
    used = set(config["skip_tags"])
    for topic in config["topics"]:
        tags, ids = set(topic.get("tags", [])), topic.get("ids", [])
        used |= tags
        errors += [f"topic {topic['label']}: no record {i}" for i in ids if i not in by_id]
        found = [by_id[i] for i in ids if i in by_id] + [r for r in records if tags & set(r["tags"])]
        if not found:
            errors.append(f"topic {topic['label']}: nothing to list")
        add("topic", topic["label"], found)
    for tag in sorted({t for r in records for t in r["tags"]} - used):
        add("topic", tag.replace("-", " ").capitalize(), [r for r in records if tag in r["tags"]])

    # People and organizations.
    names = defaultdict(list)
    for n in config["names"]:
        found = [r for r in records if r["id"] != "atlas-changelog" and re.search(rf"\b{re.escape(n['find'])}\b", text_of(r))]
        if not found:
            errors.append(f"name {n['label']}: not found in any record")
        names[n["label"]] += found
    papers = [r for r in records if r["kind"] == "Paper"]
    authored = defaultdict(list)
    for p in papers:
        for i, a in enumerate(p["authors"]):
            if a != "et al." and a not in config["organizations"]:
                authored[config["same_person"].get(a, a)].append((p, i == 0 or (p.get("author_count") or 99) <= 3))
    for author, works in authored.items():
        if len(works) > 1 or any(lead for _, lead in works):
            names[last_first(author)] += [p for p, _ in works]
    for label, found in names.items():
        add("name", label, found)

    # Everything with a title of its own.
    for r in records:
        if r["kind"] == "Paper":
            add("paper", r["title"], [r], str(r["year"]))
        elif r.get("policy"):
            add("policy", r["title"], [r], STATUS[r["policy"]["status"]])
        elif r["kind"] == "Glossary":
            add("term", r["title"], [r], r["summary"].split(" Related:")[0])
        elif r["kind"] == "Podcast":
            add("podcast", r["title"], [r])
        elif r["kind"] == "Article":
            add("article", r["title"], [r])
        elif r["id"].startswith("research-"):
            add("news", r["title"], [r], r["date"] if r["date"][0].isdigit() else "")
    entries.sort(key=lambda x: (sort_key(x["label"]), x["kind"]))
    return entries, errors


def entry_html(x):
    kind = f'<span class="k">{LABEL[x["kind"]]}</span>'
    label, targets = e(x["label"]), x["targets"]
    if len(targets) == 1:
        t = targets[0]
        note = x["note"] or (t["title"] if x["kind"] in ("topic", "name") else "")
        body = f'<a href="{e(local(t))}">{label}</a>{kind}' + (f'<span class="n">{e(note)}</span>' if note else "")
    else:
        links = "".join(f'<li><a href="{e(local(t))}">{e(t["title"])}</a></li>' for t in targets)
        body = f'<details><summary>{label}{kind}<span class="n">{len(targets)} entries</span></summary><ul>{links}</ul></details>'
    return f'<li data-kind="{x["kind"]}">{body}</li>'


def outline_html(config, records, eras):
    policy = [r for r in records if r.get("policy")]
    children = {
        "tracks": [(r["title"], local(r), "") for r in records if r["id"].startswith("track-")],
        "regions": [(label, f"../policy/#region-{key}", str(n)) for key, label in REGIONS
                    if (n := sum(r["policy"]["region"] == key for r in policy))],
        "chapters": [(x["title"], f"../library.html#chapter-{x['id']}", x["years"]) for x in eras],
    }
    out = []
    for group in config["outline"]:
        items = []
        for i in group["items"]:
            sub = "".join(f'<li><a href="{e(h)}">{e(t)}</a>{f" <span>{e(n)}</span>" if n else ""}</li>' for t, h, n in children[i["children"]]) if "children" in i else ""
            items.append(f'<li><a href="../{e(i["href"])}">{e(i["title"])}</a><p>{e(i["note"])}</p>{f"<ul>{sub}</ul>" if sub else ""}</li>')
        out.append(f'<div class="card toc"><h3><a href="../{e(group["href"])}">{e(group["title"])}</a></h3><p>{e(group["note"])}</p><ul class="items">{"".join(items)}</ul></div>')
    return "\n".join(out)


def main():
    config = json.loads((ROOT / "content/contents/contents.json").read_text())
    records = json.loads((DATA / "search.json").read_text())["papers"]
    for r in records:
        r.setdefault("tags", [])
    eras = json.loads((DATA / "papers.json").read_text())["eras"]
    entries, errors = build_entries(records, config)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    letters = defaultdict(list)
    for x in entries:
        first = sort_key(x["label"])[0]
        letters[first.upper() if first.isalpha() else "0–9"].append(x)
    anchor = lambda k: "az-" + ("num" if k == "0–9" else k.lower())
    page = (ROOT / "scripts" / "contents_template.html").read_text()
    for token, value in {
        "{{NAV}}": nav("../"), "{{FOOTER}}": footer("../"), "{{OUTLINE}}": outline_html(config, records, eras),
        "{{FILTERS}}": "".join(f'<button type="button" data-filter="{k}" aria-pressed="{str(not k).lower()}">{v}</button>' for k, v in FILTERS),
        "{{LETTERS}}": "".join(f'<a href="#{anchor(k)}">{k}</a>' for k in letters),
        "{{INDEX}}": "\n".join(f'<div class="letter" id="{anchor(k)}"><h3>{k}</h3><ul>{"".join(map(entry_html, v))}</ul></div>' for k, v in letters.items()),
    }.items():
        page = page.replace(token, value)
    out = ROOT / "docs" / "contents" / "index.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(page)
    print(f"wrote contents page with {len(entries)} index entries")
    return 0


if __name__ == "__main__":
    sys.exit(main())
