"""Build public article JSON from explicitly approved, sanitized packets.
The caller verifies Notion approval and revision; this script never reads private Notion.
"""
import json
from pathlib import Path
from urllib.parse import urlsplit, parse_qsl, urlencode, urlunsplit
import jsonschema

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

if __name__ == "__main__":
    out = ROOT / "docs/data/articles.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(build(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
