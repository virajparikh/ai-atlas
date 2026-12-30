# AI policy library

`library.json` holds the records behind `docs/policy/` and the policy answers on the Ask Atlas page.

## What earns an entry

This is a curated library, not a legal database. Add an item only if it does one of these:

- sets or changes a rule, such as an enacted law, a final regulation or a precedent-setting ruling, or
- is a serious proposal that shapes the debate.

Leave out routine filings and minor bills. Update an existing record when its status changes instead of adding a new one.

## Editorial flow

Draft additions and status changes in Notion first. The owner approves them there, in one batch a month. Only approved items go into `library.json`, through a pull request. Private notes stay in Notion. Publishing from Notion is not automated yet.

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
