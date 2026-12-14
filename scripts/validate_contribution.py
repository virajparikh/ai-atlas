#!/usr/bin/env python3
"""Validate AI Atlas contribution packets against schemas/contribution.schema.json.

Standard library only, so any contributor can run it without installing anything.
It implements the subset of JSON Schema the AI Atlas schemas use (type, enum, required,
properties, additionalProperties, items, pattern, minLength, minItems, minimum), plus the
extra rules listed in schemas/README.md.

Run: python3 scripts/validate_contribution.py packet.json [more.json ...]
Exit code 0 when every packet is valid, 1 otherwise.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMA = json.loads((ROOT / "schemas" / "contribution.schema.json").read_text())
V11_FIELDS = {"school", "teaching_format"}
TRACKING = re.compile(r"[?&](utm_[a-z]+|fbclid|gclid)=", re.I)
UNSAFE_HTML = re.compile(r"<script\b|\son[a-z]+\s*=", re.I)
TYPES = {"string": str, "integer": int, "number": (int, float), "boolean": bool,
         "array": list, "object": dict, "null": type(None)}


def type_ok(value, t):
    if t in ("integer", "number") and isinstance(value, bool):
        return False
    return isinstance(value, TYPES[t])


def check(value, schema, path, errors):
    types = schema.get("type")
    if types is not None:
        types = [types] if isinstance(types, str) else types
        if not any(type_ok(value, t) for t in types):
            errors.append(f"{path}: expected {' or '.join(types)}, got {type(value).__name__}")
            return
    if "enum" in schema and value not in schema["enum"]:
        allowed = ", ".join("null" if v is None else repr(v) for v in schema["enum"])
        errors.append(f"{path}: {value!r} is not one of {allowed}")
    if isinstance(value, str):
        if len(value) < schema.get("minLength", 0):
            errors.append(f"{path}: shorter than {schema['minLength']} characters")
        if "pattern" in schema and not re.search(schema["pattern"], value):
            errors.append(f"{path}: {value!r} does not match {schema['pattern']}")
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        if "minimum" in schema and value < schema["minimum"]:
            errors.append(f"{path}: below minimum {schema['minimum']}")
    if isinstance(value, list):
        if len(value) < schema.get("minItems", 0):
            errors.append(f"{path}: needs at least {schema['minItems']} item(s)")
        for i, item in enumerate(value):
            check(item, schema.get("items", {}), f"{path}[{i}]", errors)
    if isinstance(value, dict):
        props = schema.get("properties", {})
        for key in schema.get("required", []):
            if key not in value:
                errors.append(f"{path}: missing required field '{key}'")
        for key, item in value.items():
            if key in props:
                check(item, props[key], f"{path}.{key}", errors)
            elif schema.get("additionalProperties") is False:
                errors.append(f"{path}: unknown field '{key}'")


def validate(packet):
    errors = []
    check(packet, SCHEMA, "$", errors)
    if not isinstance(packet, dict):
        return errors
    if packet.get("schema_version") == "1.0":
        for f in sorted(V11_FIELDS & packet.keys()):
            errors.append(f"$.{f}: field needs schema_version 1.1")
    for i, s in enumerate(packet.get("sources") or []):
        if isinstance(s, dict) and isinstance(s.get("url"), str) and TRACKING.search(s["url"]):
            errors.append(f"$.sources[{i}].url: remove tracking parameters")
    body = packet.get("body_markdown")
    if isinstance(body, str) and UNSAFE_HTML.search(body):
        errors.append("$.body_markdown: contains a <script> tag or inline event handler")
    return errors


def main(paths):
    if not paths:
        print(__doc__.strip().splitlines()[-2], file=sys.stderr)
        return 2
    failed = 0
    for p in paths:
        try:
            packet = json.loads(Path(p).read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as e:
            print(f"FAIL {p}: {e}")
            failed += 1
            continue
        errors = validate(packet)
        if errors:
            failed += 1
            print(f"FAIL {p}")
            for e in errors:
                print(f"  - {e}")
        else:
            print(f"ok   {p}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
