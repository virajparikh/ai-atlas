# Ask the papers · backend

The page at `docs/ask/` works on its own in **search mode** (free, no AI): it finds the most relevant papers in `docs/data/papers.json` and shows their summaries.

AI answers need this small Cloudflare Worker, because an AI API key can never sit in a public website. The Worker:

- keeps the Anthropic API key as a Cloudflare secret,
- reads the published library from the site, so new papers are picked up automatically (within ~10 minutes),
- sends the whole library to Claude when it is small enough (with prompt caching, so repeat questions are cheap) and otherwise only the best-matching papers,
- streams back a plain-English answer that cites papers by id,
- enforces access: `ACCESS_MODE = "private"` needs a passcode; `"public"` is open but throttled to 10 questions a minute per visitor, with an optional daily cap.

Model, effort, access mode and limits are settings in `wrangler.toml`, not code.

## Policy mode

`ask/?mode=policy` sends `scope: "policy"`. The Worker then reads `policy.json` (next to `papers.json`), uses policy-specific instructions and adds today's date. It has the same passcode, rate limit and daily cap as paper mode.

With the Anthropic provider it can also search the live web, up to `WEB_SEARCH_MAX_USES` times per question. Anthropic charges for each search ($10 per 1,000 when checked on 2026-12-29) plus the tokens the results use. Set `POLICY_WEB_SEARCH = "off"` to disable it. Web search must also be allowed in the Anthropic Console. Web sources are shown separately from library citations.

## One-time setup (about 15 minutes)

1. Create a free Cloudflare account and an API token with "Edit Cloudflare Workers" permission. Note your account id.
2. In console.anthropic.com create an API key and **set a monthly spend limit** (the hard cost ceiling).
3. In GitHub, Settings → Secrets and variables → Actions, add `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `ANTHROPIC_API_KEY`, and `ASK_PASSCODE` (private mode).
4. Actions → "Deploy Ask-the-papers worker" → Run workflow. The log prints the Worker URL.
5. Put that URL in `docs/ask/config.js` (`endpoint`). The page switches from search mode to AI answers.

To go public later: set `ACCESS_MODE = "public"`, optionally bind the `USAGE` KV namespace for a daily cap, and redeploy.

## Develop and test

```bash
cd worker
npm install
npm test                         # unit + end-to-end tests with a mocked model; no key needed
echo 'ANTHROPIC_API_KEY=...' > .dev.vars && echo 'ASK_PASSCODE=dev' >> .dev.vars
npx wrangler dev                 # local Worker at http://localhost:8787
```

## Alternative providers

The worker uses a common streaming adapter interface. Default Anthropic behavior is preserved. For an authorized compatible endpoint set MODEL_PROVIDER = "openai-compatible", MODEL_BASE_URL to its HTTPS API base (typically ending in /v1), MODEL to a supported model ID, and MODEL_API_KEY as a Cloudflare secret. This adapter uses Chat Completions SSE; provider-specific reasoning and token settings may require further adapters. Google Gemini or hosted open-weight models can use this path only if their chosen service offers a compatible endpoint. Never accept endpoint, key or model choice from browser input. The existing deploy workflow is Anthropic-oriented; alternate credentials must be provisioned separately via an authorized deployment. No service is activated or charged by these source changes. Run mock tests and a controlled live test with a spending limit before enabling the frontend endpoint.
