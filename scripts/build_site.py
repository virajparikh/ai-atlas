#!/usr/bin/env python3
"""Fill the shared and generated parts of the hand-written pages, between <!-- name:start --> and <!-- name:end -->.

- the menu and footer on every page (from site_parts.py)
- "What's new" on the home page: the newest dated items from the articles, the research desk and the policy library
- the list of briefings on the Resources page
- the library counts on the home and Resources pages
Run after build_papers.py, build_policy.py and build_articles.py.
"""
import html
import json
import re
from pathlib import Path

from build_articles import lead, theme
from build_policy import STATUS, nice
from site_parts import footer, nav

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
PAGES = {"index.html": "", "learn/index.html": "learn", "academy/index.html": "learn", "research/index.html": "research",
         "about/index.html": "", "ask/index.html": "ask", "changelog.html": ""}


def research_id(title):
    """Same ids as scripts/build_search.mjs and docs/research/research.js."""
    return "research-" + re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")


def fill(text, name, value):
    start, end = f"<!-- {name}:start -->", f"<!-- {name}:end -->"
    a, b = text.index(start) + len(start), text.index(end)
    return text[:a] + value + text[b:]


def latest(policy, research, articles, count=3):
    """The newest items across both themes. If they all share one theme, the last gives way to the newest of the other."""
    items = [{"date": p["date"], "theme": "Policy", "title": p["title"], "text": p["summary"],
              "status": STATUS[p["policy"]["status"]], "href": f"policy/#{p['id']}"} for p in policy]
    items += [{"date": r["date"], "theme": "Policy" if r["category"] == "Policy" else "Education", "title": r["title"],
               "text": r["body"], "status": "", "href": f"research/#{research_id(r['title'])}"}
              for r in research if re.match(r"\d{4}", r["date"])]
    items += [{"date": a["event_date"], "theme": theme(a), "title": a["title"], "text": lead(a), "status": "Briefing",
               "href": f"articles/{a['atlas_id']}/"} for a in articles if a["event_date"]]
    items.sort(key=lambda i: (i["date"], i["title"]), reverse=True)
    top = items[:count]
    missing = {"Policy", "Education"} - {i["theme"] for i in top}
    if missing:
        top[-1] = next(i for i in items if i["theme"] in missing)
    return top


def news_card(i):
    label = " · ".join(filter(None, [i["theme"], nice(i["date"]), i["status"]]))
    cls = "tag rules" if i["theme"] == "Policy" else "tag"
    return (f'<article class="card"><span class="{cls}">{html.escape(label)}</span><h3><a href="{i["href"]}">{html.escape(i["title"])}</a></h3>'
            f'<p>{html.escape(i["text"])}</p></article>')


def article_card(a):
    when = nice(a["event_date"]) if a["event_date"] else ""
    return (f'<article class="card"><span class="tag">{html.escape(" · ".join(filter(None, [theme(a), when])))}</span>'
            f'<h3><a href="../articles/{a["atlas_id"]}/">{html.escape(a["title"])}</a></h3><p>{html.escape(lead(a))}</p></article>')


def main():
    policy = json.loads((DOCS / "data/policy.json").read_text())["papers"]
    papers = json.loads((DOCS / "data/papers.json").read_text())
    research = json.loads((DOCS / "data/research.json").read_text())
    articles = sorted(json.loads((DOCS / "data/articles.json").read_text())["articles"], key=lambda a: a["event_date"] or "", reverse=True)
    for name, section in PAGES.items():
        path = DOCS / name
        prefix = "../" * name.count("/")
        text = path.read_text()
        text = fill(fill(text, "nav", nav(prefix, section)), "footer", footer(prefix))
        if name == "index.html":
            text = fill(text, "news", "\n" + "\n".join(map(news_card, latest(policy, research, articles))) + "\n")
            text = fill(text, "policycount", f"Look up {len(policy)} laws, proposals and cases")
        if name == "research/index.html":
            text = fill(text, "papers", f"{len(papers['papers'])} papers in {len(papers['eras'])} chapters")
            text = fill(text, "policies", f"{len(policy)} entries")
            text = fill(text, "briefings", f"{len(articles)} articles")
            text = fill(text, "outside", f"{len(research)} links")
            text = fill(text, "articles", "\n" + "\n".join(map(article_card, articles)) + "\n")
        path.write_text(text)
    print(f"filled {len(PAGES)} pages")


if __name__ == "__main__":
    main()
