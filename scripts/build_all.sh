#!/bin/sh
# Rebuild every generated page and data file, in the order they depend on each other.
set -e
cd "$(dirname "$0")/.."
python3 scripts/build_papers.py
python3 scripts/build_policy.py
python3 scripts/build_articles.py
python3 scripts/build_site.py
node scripts/build_search.mjs
python3 scripts/build_contents.py
