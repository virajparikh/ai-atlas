# Ask Atlas · backend

The page at `docs/ask/` works on its own in **search mode** (free, no AI): it finds the most relevant papers in `docs/data/papers.json` and shows their summaries.

AI answers need this small Cloudflare Worker, because an AI API key can never sit in a public website. The Worker:

- keeps the OpenRouter API key as a Cloudflare secret,
- reads the published library from the site, so new papers are picked up automatically (within ~10 minutes),
- sends the whole library to the AI model when it is small enough (with prompt caching, so repeat questions are cheap) and otherwise only the best-matching papers,
- streams back a plain-English answer that cites papers by id,
- enforces access: `ACCESS_MODE = "private"` needs a passcode; `"public"` is open but throttled to 10 questions a minute per visitor, with an optional daily cap.

Model, effort, access mode and limits are settings in `wrangler.toml`, not code.

## Policy mode

The Ask Atlas page (`docs/ask/`) sends `scope: "atlas"`. The Worker then reads `search.json`, the index of every public record (papers, policy records, lessons, glossary terms, research briefs and podcasts). It uses one set of instructions that covers both research and policy, including the rule that a proposal is never described as law, and it adds today's date. It has the same passcode, rate limit and daily cap as every other request.

That index is too large to send cheaply with every question. Above `ATLAS_CORPUS_CHAR_LIMIT` the model gets a one-line catalogue of every record, which is cached, plus the full text of the `ATLAS_TOP_K` best matches and the five newest records. Raise the limit to send the whole library every time, at roughly three to four times the cost per question.

`scope: "policy"` (policy records only, sent whole) and no scope (papers only) still work for older pages and tests.

It can also search the live web, up to `WEB_SEARCH_MAX_USES` times per question (default 3). OpenRouter's Exa search cost $0.007 per search when checked on 2026-12-29, plus the tokens the results use. Set `POLICY_WEB_SEARCH = "off"` to disable it. Web sources are shown separately from library citations. If an answer links a page the search did not report, the page shows a warning when OpenRouter's response makes that detectable.

## One-time setup (about 15 minutes)

1. Create a free Cloudflare account and an API token with "Edit Cloudflare Workers" permission. Note your account id.
2. Create an account at [openrouter.ai](https://openrouter.ai) and buy a small amount of credit ([Credits](https://openrouter.ai/settings/credits)). Leave automatic top-up off, so the balance is a hard ceiling. OpenRouter adds a 5.5% fee to card purchases ($0.80 minimum).
3. On the [Keys page](https://openrouter.ai/settings/keys) create an API key and **give it a credit limit that resets monthly**. Then in GitHub, Settings → Secrets and variables → Actions, add `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `OPENROUTER_API_KEY`, and `ASK_PASSCODE` (private mode).
4. Actions → "Deploy Ask-the-papers worker" → Run workflow. The log prints the Worker URL.
5. Put that URL in `docs/ask/config.js` (`endpoint`). The page switches from search mode to AI answers.

To go public later: set `ACCESS_MODE = "public"`, optionally bind the `USAGE` KV namespace for a daily cap, and redeploy.

## Develop and test

```bash
cd worker
npm install
npm test                         # unit + end-to-end tests with a mocked model; no key needed
echo 'OPENROUTER_API_KEY=...' > .dev.vars && echo 'ASK_PASSCODE=dev' >> .dev.vars
npx wrangler dev                 # local Worker at http://localhost:8787
```

## Choosing a model

`MODEL` in `wrangler.toml` takes any id from [openrouter.ai/models](https://openrouter.ai/models). Change that one line and redeploy. Prices per million tokens (input / output), checked 2026-12-29:

| Model | Price |
|---|---|
| `anthropic/claude-sonnet-5.6` | $2 / $10 |
| `google/gemini-helium` (default) | $1.50 / $7.50 |
| `google/gemini-4-neon` | $3 / $15 |
| `anthropic/claude-opus-5.6` | $4 / $20 |
| `openai/gpt-6.3-astra` | $8 / $40 |

Requests ask OpenRouter to use only hosts that do not collect prompts (`data_collection: "deny"`). A model with no such host returns an error.

## Other providers

- `MODEL_PROVIDER = "anthropic"` calls Anthropic directly. Use an Anthropic model id such as `claude-opus-5-5` and the secret `ANTHROPIC_API_KEY`. Live web search works here too, at Anthropic's price.
- `MODEL_PROVIDER = "openai-compatible"` calls another Chat Completions endpoint. Set `MODEL_BASE_URL` to its HTTPS base (typically ending in /v1) and the secret `MODEL_API_KEY`, which the deploy workflow does not upload. There is no live web search.

Never accept endpoint, key or model choice from browser input. No service is activated or charged by source changes alone. Before enabling the frontend endpoint, run the mock tests and a controlled live test with a spending limit.
