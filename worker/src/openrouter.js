// OpenRouter adapter: one key, many models. The endpoint is fixed here; model and limits come from wrangler.toml.
const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const ENGINES = new Set(['exa', 'parallel', 'perplexity', 'firecrawl', 'native', 'auto']);

function httpError(status, detail) {
  const err = new Error('Model provider request failed');
  // A key that hits its spending limit can return 403 as well as 402.
  const limit = detail?.metadata?.limit_source || /limit exceeded/i.test(detail?.message || '');
  // OpenRouter also uses 402 when earlier requests are still being settled; that clears by itself.
  const settling = detail?.metadata?.reason === 'in_flight_budget_exhausted' || /in-flight requests/i.test(detail?.message || '');
  err.status = settling ? 429 : status === 403 && limit ? 402 : status;
  return err;
}

const bareUrl = u => u.replace(/[#?].*$/, '').replace(/\/$/, '').replace(/^https?:\/\/(www\.)?/i, '');

// Turns [text](https://…) written by the model into numbered [web-N] citations, even when a
// link is split across stream chunks. Everything else passes straight through.
// A link to a page the library already holds becomes a library citation instead.
export function linkCollector(emit, emitEvent, libraryIds = new Map()) {
  const sources = new Map();
  let buffer = '';
  const full = /^\[([^\]\n]{1,300})\]\((https?:\/\/[^\s()]*(?:\([^\s()]*\)[^\s()]*)*)\)/;
  const partial = /^\[(?:[^\]\n]{0,300}|[^\]\n]{1,300}\](?:\((?:h[^\s]{0,2000})?)?)$/;
  async function add(url, title) {
    if (!sources.has(url)) {
      const source = { n: sources.size + 1, url, title };
      sources.set(url, source);
      await emitEvent({ type: 'web_source', ...source });
    }
    return sources.get(url).n;
  }
  async function push(text, last = false) {
    buffer += text;
    let out = '';
    for (;;) {
      const i = buffer.indexOf('[');
      if (i < 0) { out += buffer; buffer = ''; break; }
      out += buffer.slice(0, i); buffer = buffer.slice(i);
      const m = full.exec(buffer);
      if (m) { const id = libraryIds.get(bareUrl(m[2])); out += id ? `[${id}]` : `[web-${await add(m[2], m[1])}]`; buffer = buffer.slice(m[0].length); continue; }
      if (!last && partial.test(buffer)) break; // wait for the rest of a possible link
      out += '['; buffer = buffer.slice(1);
    }
    if (out) await emit(out);
  }
  return { push, end: () => push('', true), add, sources };
}

export async function streamOpenRouter(env, { instructions, library, messages, maxTokens, context, webSearchUses = 0, cacheKey, sources = [] }, emit, emitEvent) {
  if (!env.OPENROUTER_API_KEY || !env.MODEL) throw httpError(401);
  const system = [{ type: 'text', text: instructions }, { type: 'text', text: library, cache_control: { type: 'ephemeral' } }];
  if (context) system.push({ type: 'text', text: context });
  const engine = ENGINES.has(env.WEB_SEARCH_ENGINE) ? env.WEB_SEARCH_ENGINE : 'exa';
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env.MODEL,
      messages: [{ role: 'system', content: system }, ...messages],
      max_completion_tokens: maxTokens,
      reasoning: { effort: env.EFFORT || 'low', exclude: true },
      provider: { data_collection: 'deny' }, // only use hosts that do not keep prompts for training
      ...(cacheKey ? { session_id: cacheKey } : {}), // same host for every question, so the cached library is reused
      ...(webSearchUses > 0 ? { tools: [{ type: 'openrouter:web_search', parameters: { engine, max_results: 5, max_uses: webSearchUses, max_total_results: 5 * webSearchUses } }] } : {}),
      stream: true,
    }),
  });
  if (!response.ok) throw httpError(response.status, (await response.json().catch(() => null))?.error);
  if (!response.body) throw new Error('Model provider returned no stream');

  const links = webSearchUses > 0 ? linkCollector(emit, emitEvent, new Map(sources.filter(s => s.url).map(s => [bareUrl(s.url), s.id]))) : null;
  const found = new Map(); // pages the search reported, when the provider includes them in the stream
  let stopReason = null, usage = null, model = env.MODEL, buffer = '';
  async function line(raw) {
    if (!raw.startsWith('data:')) return; // also skips ": OPENROUTER PROCESSING" keep-alives
    const payload = raw.slice(5).trim();
    if (!payload || payload === '[DONE]') return;
    const event = JSON.parse(payload);
    if (event.error) throw httpError(Number(event.error.code) || 502, event.error);
    model = event.model || model; usage = event.usage || usage;
    const choice = event.choices?.[0];
    if (!choice) return;
    for (const a of choice.delta?.annotations || choice.message?.annotations || []) {
      const c = a?.url_citation;
      if (/^https?:\/\//i.test(c?.url || '')) found.set(c.url, c.title || c.url);
    }
    if (typeof choice.delta?.content === 'string' && choice.delta.content) await (links ? links.push(choice.delta.content) : emit(choice.delta.content));
    if (choice.finish_reason) stopReason = { length: 'max_tokens', content_filter: 'refusal' }[choice.finish_reason] || choice.finish_reason;
  }
  const reader = response.body.getReader(), decoder = new TextDecoder();
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      let i;
      while ((i = buffer.indexOf('\n')) >= 0) { const l = buffer.slice(0, i).trimEnd(); buffer = buffer.slice(i + 1); await line(l); }
      if (done) { if (buffer.trim()) await line(buffer.trimEnd()); break; }
    }
  } finally { reader.releaseLock(); }

  if (links) {
    await links.end();
    const searches = usage?.server_tool_use_details?.web_search_requests;
    const linked = [...links.sources.keys()];
    const known = new Set([...found.keys()].map(bareUrl));
    const unmatched = found.size ? linked.some(u => !known.has(bareUrl(u))) : linked.length > 0 && searches === 0;
    if (unmatched) await emitEvent({ type: 'notice', text: 'Some web links in this answer did not come from the live search results. Check them before relying on them.' });
    // The model searched but linked nothing: still show the reader what it was given.
    if (!linked.length) for (const [url, title] of [...found].slice(0, 5)) await links.add(url, title);
  }
  return { model, usage, stopReason };
}
