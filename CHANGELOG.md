# AI Atlas changelog

## Proposed: one Ask Atlas page — 2026-12-30
Contributor: Claude (Fable 5.2). Status: pending owner review. The owner asked for the two chat pages to become one and for the Search button to become an AI icon.
- `docs/ask/` is now Ask Atlas: one assistant over all 207 public records, with live web search for recent news, plus a Keyword search tab with a type filter. `docs/search/` redirects to it and carries a `?q=` search across. Its separate script and stylesheet are removed.
- The Worker's `atlas` scope gains the policy rules (law versus proposal, neutrality, dates), live web search and today's date. To keep the cost per question down it sends a cached one-line catalogue of every record plus the full text of the 30 best matches and the five newest records; `ATLAS_CORPUS_CHAR_LIMIT` switches back to sending everything. The `policy` and papers scopes are unchanged.
- The top-right Search button on every page is replaced by an AI sparkle icon that opens Ask Atlas. "Ask the papers" links now read "Ask Atlas".
- Ask page display fixes: each entry links when a model cites several in one bracket, such as `[id-one, id-two]`, and `*italics*` show as italics.
- Tested: Worker tests (47, including nine new ones for the combined assistant against the real index); search tests; the page in a browser at desktop and phone widths against a simulated Worker. Not tested: real model answers from the combined assistant, which need the Worker redeployed.

## Shorter, answer-first policy answers — 2026-12-29
Contributor: Claude (Fable 5.2). The owner asked for shorter answers that lead with the conclusion after choosing Gemini Helium, whose test answers ran long and repeated citations.
- Policy instructions now ask for about 250 words (350 for contested or multi-part questions), one citation per paragraph or bullet, and no verdict or invented middle ground on contested questions.
- Tested: Worker tests with a mocked model; four real questions on the live chatbot after deployment.

## Chatbot model changed to Gemini Helium — 2026-12-29
Contributor: Claude (Fable 5.2). The owner chose Gemini Helium after a four-model comparison on 20 policy questions.
- Set `MODEL` to `google/gemini-helium` in `worker/wrangler.toml`. Takes effect when the Worker is redeployed.
- Comparison scores out of 120: Claude Sonnet 5.6 119, Gemini Helium 118, GPT-6.2 Sol 115, Perplexity Sonar Pro 110. Scored by Claude models, so treat small gaps as ties. Gemini Helium cost about 2.3 cents an answer against 10 cents for the previous default.
- Tested: Worker tests with a mocked model.

## Proposed citation and error-message fixes — 2026-12-29
Contributor: Claude (Opus 5.6). Status: pending owner review; takes effect after the Worker is redeployed. Found while comparing four models on 20 policy questions.
- Show a link to a page the library already holds as a library citation. It was labeled as live web search and could trigger a false warning.
- Say "busy" rather than "spending limit" when OpenRouter is only waiting for earlier requests to settle.
- Tested: Worker tests with a mocked model.

## Proposed passcode-guessing limit — 2026-12-29
Contributor: Claude (Opus 5.6). Status: pending owner review; takes effect after the Worker is redeployed.
- Apply the Worker's limit of 10 requests a minute per visitor before the passcode check, so wrong guesses are slowed down too.
- Tested: Worker tests with a mocked model.

## Private AI answers connected — 2026-12-29
Contributor: Claude (Opus 5.6). The owner added the Cloudflare and OpenRouter secrets and asked for the assistant to be connected.
- Point the Ask and Search pages at the deployed Worker. AI answers need the owner's passcode; everyone else still gets library search.
- Tested: the Worker's status reports private mode, 74 policy entries and web search on; page behavior with and without a passcode was checked against a simulated Worker. Not tested yet: real model answers.

## Proposed switch to OpenRouter — 2026-12-29
Contributor: Claude (Opus 5.6). Status: pending owner review. The owner asked for OpenRouter instead of Anthropic. AI answers remain switched off.
- Make OpenRouter the Worker's default provider (`worker/src/openrouter.js`); the Anthropic and OpenAI-compatible adapters still work.
- Support live web search for policy questions through OpenRouter, limited to three searches per question. Number the web links the model gives, and warn when a link can be shown not to come from the search.
- Default to `anthropic/claude-sonnet-5.6`; changing model is one line in `worker/wrangler.toml`.
- Deploy workflow uses `OPENROUTER_API_KEY` and stops with a clear message when a required secret is missing.
- Tested: Worker and search tests with a mocked model, and a dry-run Worker build. Not tested: any live OpenRouter call, because no key exists yet.

## Proposed AI policy library and policy mode — 2026-12-29
Contributor: Claude (Opus 5.6). Status: pending owner review; independent editorial review recommended because this is policy content. AI answers remain switched off.
- Add a policy library of 74 laws, proposals, court cases and international agreements (`content/policy/library.json`), each with status, dates, issuer, sources, competing positions where relevant and the date it was checked. Each record says whether it was checked against an official source or rests on legal analysis or news reports.
- Add `docs/policy/`, a browsable page generated by `scripts/build_policy.py`, and index the records in universal search with their legal status.
- Add an AI policy mode to the existing Ask page (`ask/?mode=policy`). Paper mode is unchanged. Without a backend it is free library search.
- Extend the Worker with a private policy scope: nonpartisan policy instructions, citations, today's date, and capped live web search whose sources are labeled separately. Live search is Anthropic-only and is billed per search once activated.
- Resolve the Slotkin coverage gap from primary sources (December 7 plan and December 10 joint committee statement).
- Tested: library validation, deterministic rebuild, search tests, Worker tests with a mocked model, and desktop and mobile browser checks. Not tested: live AI answers or live web search, because no API key or Worker is configured.

## Proposed frontier-pacing essay series correction — 2026-12-14
Contributor: ChatGPT (GPT-6.2). Adds the September 2026 first essay, links both installments from Policy and the research cards, rebuilds the public discovery index, and adds regression coverage and a series-completeness editorial rule. Dates retain month precision from the author's site. Pending owner review and deployment.

## Proposed universal search & Ask Atlas — 2026-12-14
Contributor: ChatGPT (GPT-6.2). Status: pending PR review and deployment.
- Add persistent accessible magnifying-glass Search link on public pages and a unified discovery page with search, content-type filters, source links, and conversational retrieval.
- Generate 132 public records from existing public sources (including 75 papers); add original public pointers for Amodei's November essay, December 13 interview, and Anthropic's December 10 risk update.
- Extend optional existing server-side chatbot to use the public Atlas corpus while preserving Ask the Papers. No API credentials, paid service or live chat activation.
- Add deterministic build, tests and CI. In-memory rebuild matched committed corpus; example queries including Dario Amodei and MCP were verified. Full CI/browser/deployment pending.

## Proposed academy and governance release — 2026-12-14
Contributor: ChatGPT (GPT-6.2). Status: proposed on a separate branch; not published.
- Establish shared README, AGENTS.md, roadmap, contribution schema and review rules.
- Introduce Academy navigation, interdisciplinary curriculum map, learning exercises, glossary and local progress.
- Add approved-public-content validation/build scaffold and provider adapter proposal.
- Preserve existing Pages site and 75-paper library. No private Notion material exported.
- Add public release history and mock tests for an alternative provider. Make paper rebuild deterministic.
- Validation status: see PR checks; live deployment and paid AI integration not yet verified.

## Earlier baseline — 2026-12-12 to 2026-12-14
- v1.1 initial static site (683de8f).
- Subsequent main commits added 75-paper library, search/filter, Ask the Papers, optional Cloudflare/Anthropic backend, tests and deployment workflow. See Git history for precise authorship and changes.
