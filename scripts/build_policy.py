#!/usr/bin/env python3
"""Build docs/data/policy.json and docs/policy/index.html from content/policy/library.json.

Checks every record (status, dates, HTTPS links, related ids, verification date) before writing.
Output is deterministic: "updated" is the newest verified_on date in the source.
Run: python3 scripts/build_policy.py, then node scripts/build_search.mjs
"""
import html
import json
import re
import sys
from pathlib import Path

from site_parts import footer, nav

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "content" / "policy" / "library.json"
OUT = ROOT / "docs" / "data" / "policy.json"
PAGE = ROOT / "docs" / "policy" / "index.html"

STATUS = {
    "in_force": "In force",
    "partly_in_force": "Partly in force",
    "enacted_not_effective": "Enacted, not yet in effect",
    "awaiting_enactment": "Passed, not yet law",
    "proposed": "Proposed",
    "draft": "Draft",
    "guidance": "Policy or guidance",
    "voluntary": "Voluntary",
    "litigation_pending": "Lawsuit pending",
    "decided": "Case closed",
    "repealed": "Repealed",
    "historical": "Historical",
    "not_in_force": "Signed, not confirmed in force",
}
REGIONS = [("us-federal", "United States: federal"), ("us-state", "United States: states and cities"),
           ("eu", "European Union"), ("uk", "United Kingdom"), ("asia", "Asia"),
           ("americas", "Canada and Latin America"), ("international", "International")]
CHECKED = {"official": "Checked against an official source",
           "reported": "Based on legal analysis or news reports"}
DATE = re.compile(r"\d{4}(-\d{2}(-\d{2})?)?")
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
REQUIRED = ["title", "jurisdiction", "instrument_type", "status_note", "date", "issuer", "url",
            "summary", "key_points", "why_it_matters", "tags", "verified_on"]


def validate(records):
    errors, ids = [], [r.get("id", "") for r in records]
    regions = dict(REGIONS)
    for r in records:
        rid = r.get("id", "")
        def bad(msg):
            errors.append(f"{rid or '?'}: {msg}")
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", rid) or rid.startswith("web-"):
            bad("bad id (lowercase words and hyphens; 'web-' is reserved for live search citations)")
        if ids.count(rid) > 1:
            bad("duplicate id")
        for f in REQUIRED:
            if not r.get(f):
                bad(f"missing {f}")
        if r.get("status") not in STATUS:
            bad(f"unknown status {r.get('status')}")
        if r.get("region") not in regions:
            bad(f"unknown region {r.get('region')}")
        if r.get("checked") not in CHECKED:
            bad(f"unknown checked value {r.get('checked')}")
        for f in ("date", "effective_date", "verified_on"):
            if r.get(f) and not DATE.fullmatch(r[f]):
                bad(f"{f} must be YYYY, YYYY-MM or YYYY-MM-DD")
        for u in [r.get("url", "")] + [s.get("url", "") for s in r.get("sources", [])]:
            if not u.startswith("https://"):
                bad(f"link must be https: {u}")
        for rel in r.get("related_ids", []):
            if rel not in ids or rel == rid:
                bad(f"related id {rel} not in library")
    return errors


def nice(d):
    parts = d.split("-")
    if len(parts) == 1:
        return d
    month = MONTHS[int(parts[1]) - 1]
    return f"{month} {parts[0]}" if len(parts) == 2 else f"{month} {int(parts[2])}, {parts[0]}"


def to_public(r):
    """Same shape as papers.json, plus a policy object, so search and the assistant can share code."""
    return {
        "id": r["id"], "title": r["title"], "authors": [r["issuer"]], "year": int(r["date"][:4]),
        "date": r["date"], "venue": f"{r['jurisdiction']} · {r['instrument_type']}", "url": r["url"],
        "tags": r["tags"], "summary": r["summary"], "key_contributions": r["key_points"],
        "why_it_matters": r["why_it_matters"], "related_ids": r["related_ids"],
        "policy": {
            "status": r["status"], "status_label": STATUS[r["status"]], "status_note": r["status_note"],
            "effective_date": r["effective_date"], "jurisdiction": r["jurisdiction"], "region": r["region"],
            "instrument_type": r["instrument_type"], "checked": r["checked"], "verified_on": r["verified_on"],
            "debate": r["debate"], "sources": r["sources"],
        },
    }


def card(r, titles):
    def e(s):
        return re.sub(r"10\^(\d+)", r"10<sup>\1</sup>", html.escape(s))
    when = f"Dated {nice(r['date'])}"
    if r["effective_date"]:
        when += f" · Effective {nice(r['effective_date'])}"
    links = [f'<a href="{e(r["url"])}" target="_blank" rel="noopener noreferrer">Main source</a>']
    links += [f'<a href="{e(s["url"])}" target="_blank" rel="noopener noreferrer">{e(s["label"])}</a>' for s in r["sources"]]
    related = ", ".join(f'<a href="#{i}">{e(titles[i])}</a>' for i in r["related_ids"])
    debate = f"<p><b>The debate.</b> {e(r['debate'])}</p>" if r["debate"] else ""
    return f"""<article class="card" id="{r['id']}" data-region="{r['region']}" data-status="{r['status']}" data-effective="{r['effective_date'] or ''}">
<div class="meta"><span class="badge {r['status']}">{e(STATUS[r['status']])}</span> {e(r['jurisdiction'])} · {e(r['instrument_type'])}</div>
<h3>{e(r['title'])}</h3><p>{e(r['summary'])}</p>
<details><summary>Key points, status and sources</summary>
<ul>{''.join(f'<li>{e(k)}</li>' for k in r['key_points'])}</ul>
<p><b>Why it matters.</b> {e(r['why_it_matters'])}</p>{debate}
<p><b>Status.</b> {e(r['status_note'])}</p>
<p class="small">{e(when)} · Issued by {e(r['issuer'])}<br>{CHECKED[r['checked']]}, {nice(r['verified_on'])}<br>Sources: {' · '.join(links)}{f'<br>Related: {related}' if related else ''}</p>
</details></article>"""


def main() -> int:
    records = json.loads(SRC.read_text())
    errors = validate(records)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    order = {k: i for i, (k, _) in enumerate(REGIONS)}
    records.sort(key=lambda r: (order[r["region"]], r["jurisdiction"], r["date"], r["id"]))
    updated = max(r["verified_on"] for r in records)
    OUT.write_text(json.dumps({
        "schema_version": "1.0", "updated": updated,
        "description": "AI Atlas policy library. Summaries are AI Atlas editorial explainers, not legal advice. "
                       "Status is as of each record's verified_on date.",
        "papers": [to_public(r) for r in records]}, ensure_ascii=False, indent=1) + "\n")

    titles = {r["id"]: r["title"] for r in records}
    sections = []
    for key, label in REGIONS:
        cards = [card(r, titles) for r in records if r["region"] == key]
        if cards:
            sections.append(f'<section class="region" data-section="{key}"><a class="region-anchor" id="region-{key}"></a><h2>{html.escape(label)}</h2><div class="grid">\n' + "\n".join(cards) + "\n</div></section>")
    page = (ROOT / "scripts" / "policy_template.html").read_text()
    used = {r["status"] for r in records}
    for token, value in {
        "{{NAV}}": nav("../", "policy"), "{{FOOTER}}": footer("../"),
        "{{SECTIONS}}": "\n".join(sections), "{{COUNT}}": str(len(records)), "{{UPDATED}}": nice(updated),
        "{{OFFICIAL}}": str(sum(r["checked"] == "official" for r in records)),
        "{{REGION_OPTIONS}}": "".join(f'<option value="{k}">{html.escape(v)}</option>' for k, v in REGIONS),
        "{{STATUS_OPTIONS}}": "".join(f'<option value="{k}">{html.escape(v)}</option>' for k, v in STATUS.items() if k in used),
    }.items():
        page = page.replace(token, value)
    PAGE.parent.mkdir(parents=True, exist_ok=True)
    PAGE.write_text(page)
    print(f"wrote {len(records)} policy records, updated {updated}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
