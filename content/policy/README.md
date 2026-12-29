# AI policy library

`library.json` holds the records behind `docs/policy/` and the policy mode of the Ask page.

## Adding or updating a record

1. Find the official text first (legislature, regulator, court, treaty body). Use law firm or news summaries only when the official page cannot be read, and say so.
2. Set the fields:
   - `status`: one of the values in `scripts/build_policy.py`. A bill, plan or draft is never `in_force`.
   - `status_note`: what is and is not in effect, and what could change next.
   - `date` (signed, issued, introduced or decided) and `effective_date` (null if none or unknown). Do not guess.
   - `checked`: `official` only if you opened an official source that supports the record; otherwise `reported`.
   - `verified_on`: the day you checked it. Update it only after rechecking.
   - `debate`: the main competing positions, in terms each side would accept, or null.
   - `related_ids`: ids of related records, linked both ways where useful.
3. Write for a curious reader who is not a lawyer. Allegations are allegations.
4. Run `python3 scripts/build_policy.py`, `node scripts/build_search.mjs`, then the tests.

Ids are permanent and may not start with `web-`, which is reserved for live search citations. The library is general education, not legal advice.
