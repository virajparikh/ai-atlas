"""Build public article JSON from explicitly approved, sanitized packets.
The caller verifies Notion approval and revision; this script never reads private Notion.
"""
import html
import json
import re
import shutil
from pathlib import Path
from urllib.parse import urlsplit, parse_qsl, urlencode, urlunsplit
import jsonschema

from build_policy import nice
from site_parts import footer, nav

ROOT = Path(__file__).resolve().parents[1]

def normalized(url):
    u = urlsplit(url)
    q = sorted((k, v) for k, v in parse_qsl(u.query) if not k.lower().startswith("utm_") and k.lower() not in ("fbclid", "gclid"))
    return urlunsplit((u.scheme.lower(), u.netloc.lower(), u.path.rstrip("/") or "/", urlencode(q), ""))

def build(root=ROOT):
    schema = json.loads((root / "schemas/contribution.schema.json").read_text())
    validator = jsonschema.Draft202012Validator(schema, format_checker=jsonschema.FormatChecker())
    items, ids = [], set()
    for path in sorted((root / "content/articles").glob("*.json")):
        p = json.loads(path.read_text())
        validator.validate(p)
        key = p["atlas_id"]
        if path.stem != key or key in ids:
            raise ValueError(f"Duplicate or mismatched ID: {key}")
        ids.add(key)
        sources = [normalized(s["url"]) for s in p["sources"]]
        if len(sources) != len(set(sources)):
            raise ValueError(f"Duplicate sources within {key}")
        if any(urlsplit(s["url"]).username or urlsplit(s["url"]).password for s in p["sources"]):
            raise ValueError("Credentials in source URL")
        items.append(p)
    return {"schema_version": "1.0", "articles": items}

def inline(text):
    """Bold, italics and https links. Everything else, including raw HTML, is shown as text."""
    text = html.escape(text)
    text = re.sub(r"\[([^\]]+)\]\((https://[^\s)]+)\)", r'<a href="\2">\1</a>', text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    return re.sub(r"\*(.+?)\*", r"<em>\1</em>", text)

def render(markdown):
    """The Markdown an article may use: ## headings, paragraphs, bullet lists and tables, separated by blank lines."""
    out = []
    for block in re.split(r"\n\s*\n", markdown.strip()):
        lines = block.strip().split("\n")
        if lines[0].startswith("## "):
            out.append(f"<h2>{inline(lines[0][3:])}</h2>")
            lines = lines[1:]
        if not lines:
            continue
        if all(l.startswith("- ") for l in lines):
            out.append("<ul>" + "".join(f"<li>{inline(l[2:])}</li>" for l in lines) + "</ul>")
        elif lines[0].startswith("|"):
            rows = [[inline(c.strip()) for c in l.strip().strip("|").split("|")] for l in lines]
            head = "".join(f'<th scope="col">{c}</th>' for c in rows[0])
            body = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows[2:])
            out.append(f'<div class="table"><table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>')
        else:
            out.append(f"<p>{inline(' '.join(lines))}</p>")
    return "\n".join(out)

def lead(article):
    """The first paragraph, used as the summary in lists."""
    return re.sub(r"[*]", "", re.split(r"\n\s*\n", article["body_markdown"].strip())[0])

def theme(article):
    return "Policy" if article["category"] == "Politics & Regulation" else "Education"

def page(p, titles):
    e = html.escape
    sources = "".join(f'<li><a href="{e(s["url"])}">{e(s["title"])}</a>{", " + nice(s["published_date"]) if s["published_date"] else ""}</li>' for s in p["sources"])
    related = "".join(f'<li><a href="{e(titles[i][1])}">{e(titles[i][0])}</a></li>' for i in p["related_atlas_ids"] if i in titles)
    when = nice(p["event_date"]) if p["event_date"] else ""
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#101c29">'
            f'<meta name="description" content="{e(lead(p))}"><title>{e(p["title"])} — AI Atlas</title>\n'
            f'<link rel="stylesheet" href="../../site.css"><link rel="stylesheet" href="../../nav.css"></head><body>{nav("../../", "research")}\n'
            f'<main class="read"><article><p class="trail"><a href="../../research/">Resources</a> / <a href="../../research/#articles">Briefings</a></p><h1>{e(p["title"])}</h1><p class="date">{" · ".join(filter(None, [theme(p), when, p["level"]]))}</p>\n'
            f'{render(p["body_markdown"])}\n</article>\n<section><h2>Sources</h2><ul>{sources}</ul></section>'
            + (f'<section><h2>Related on AI Atlas</h2><ul>{related}</ul></section>' if related else "")
            + '<p class="made">Drafted and checked against the sources with AI, and approved by the editor before publication.</p>'
            f'</main>{footer("../../")}</body></html>\n')

if __name__ == "__main__":
    out = ROOT / "docs/data/articles.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    data = build()
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    # Names and addresses of everything an article can point to.
    titles = {x["id"]: (x["title"], "../../library.html#" + x["id"]) for x in json.loads((ROOT / "docs/data/papers.json").read_text())["papers"]}
    titles |= {x["id"]: (x["title"], "../../policy/#" + x["id"]) for x in json.loads((ROOT / "docs/data/policy.json").read_text())["papers"]}
    titles |= {a["atlas_id"]: (a["title"], f"../{a['atlas_id']}/") for a in data["articles"]}
    pages = ROOT / "docs/articles"
    shutil.rmtree(pages, ignore_errors=True)
    for a in data["articles"]:
        missing = [i for i in a["related_atlas_ids"] if i not in titles]
        if missing:
            raise ValueError(f"{a['atlas_id']}: no such record {missing}")
        (pages / a["atlas_id"]).mkdir(parents=True)
        (pages / a["atlas_id"] / "index.html").write_text(page(a, titles), encoding="utf-8")
