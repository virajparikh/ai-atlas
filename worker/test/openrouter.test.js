import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/index.js';
import { linkCollector } from '../src/openrouter.js';

const policyJson = readFileSync(new URL('../../docs/data/policy.json', import.meta.url), 'utf8');
const papersJson = readFileSync(new URL('./fixtures/papers.json', import.meta.url), 'utf8');
const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
const vars = Object.fromEntries([...toml.matchAll(/^([A-Z_]+) = "([^"]*)"/gm)].map(m => [m[1], m[2]]));
const env = { ...vars, ASK_PASSCODE: 'letmein', OPENROUTER_API_KEY: 'or-test' }; // the settings that will be deployed

let reply, sent;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input.url || input);
  if (url.endsWith('/policy.json')) return new Response(policyJson);
  if (url.endsWith('/papers.json')) return new Response(papersJson);
  if (url === 'https://openrouter.ai/api/v1/chat/completions') { sent = { headers: init.headers, body: JSON.parse(init.body) }; return reply(); }
  throw new Error('unexpected fetch ' + url);
};
const chunk = (delta, more = {}) => `data: ${JSON.stringify({ model: 'm', choices: [{ index: 0, delta, finish_reason: null, ...more }] })}\n\n`;
const usage = searches => `data: ${JSON.stringify({ choices: [{ delta: { content: '' }, finish_reason: 'stop' }], usage: { cost: 0.01, server_tool_use_details: { web_search_requests: searches } } })}\n\n`;
const sse = (...parts) => () => new Response(': OPENROUTER PROCESSING\n\n' + parts.join('') + 'data: [DONE]\n\n');
async function ask(body) {
  const r = await worker.fetch(new Request('https://w.test/api/ask', { method: 'POST', headers: { 'X-Atlas-Passcode': 'letmein' }, body: JSON.stringify(body) }), env);
  const events = (await r.text()).split('\n\n').filter(Boolean).map(l => JSON.parse(l.slice(6)));
  return { events, answer: events.filter(e => e.type === 'text').map(e => e.text).join('') };
}

test('policy question: cached library, capped search, private routing, no key leak', async () => {
  reply = sse(chunk({ content: 'In force [eu-ai-act].' }), usage(0));
  const { answer, events } = await ask({ question: 'EU?', scope: 'policy' });
  assert.equal(answer, 'In force [eu-ai-act].');
  const b = sent.body;
  assert.equal(sent.headers.Authorization, 'Bearer or-test');
  assert.equal(b.model, vars.MODEL); assert.match(b.model, /^[a-z0-9-]+\/[a-z0-9.-]+$/);
  assert.equal(b.messages[0].content[1].cache_control.type, 'ephemeral');
  assert.match(b.messages[0].content[2].text, /^Today's date/);
  assert.match(b.messages[0].content[0].text, /\[site name\]\(full URL\)/);
  assert.doesNotMatch(b.messages[0].content[0].text, /\{\{/);
  assert.deepEqual(b.tools, [{ type: 'openrouter:web_search', parameters: { engine: 'exa', max_results: 5, max_uses: 3, max_total_results: 15 } }]);
  assert.deepEqual(b.reasoning, { effort: 'low', exclude: true });
  assert.equal(b.provider.data_collection, 'deny');
  assert.equal(b.session_id, 'ai-atlas-policy');
  assert.doesNotMatch(JSON.stringify(events), /or-test/);
});

test('paper question gets no search tool, and links are left alone', async () => {
  reply = sse(chunk({ content: 'See [x](https://a.test)' }), usage(0));
  const { answer } = await ask({ question: 'Transformers?' });
  assert.equal(sent.body.tools, undefined); assert.equal(answer, 'See [x](https://a.test)');
});

test('status reports live search on', async () => {
  const s = await (await worker.fetch(new Request('https://w.test/api/status?scope=policy'), env)).json();
  assert.equal(s.web_search, true); assert.equal(s.mode, 'private');
});

test('links become numbered web sources, however the stream is split', async () => {
  const text = 'Law [eu-ai-act]. New [a.gov](https://a.gov/x_(1)), again [A](https://a.gov/x_(1)) and [b](https://b.gov/y). [note] end [';
  for (let size = 1; size < 30; size++) {
    let out = ''; const ev = [];
    const c = linkCollector(async t => { out += t; }, async e => ev.push(e));
    for (let i = 0; i < text.length; i += size) await c.push(text.slice(i, i + size));
    await c.end();
    assert.equal(out, 'Law [eu-ai-act]. New [web-1], again [web-1] and [web-2]. [note] end [');
    assert.deepEqual(ev.map(e => e.url), ['https://a.gov/x_(1)', 'https://b.gov/y']);
  }
});

test('a javascript link is never turned into a source', async () => {
  let out = ''; const ev = [];
  const c = linkCollector(async t => { out += t; }, async e => ev.push(e));
  await c.push('[x](javascript:alert(1))'); await c.end();
  assert.equal(ev.length, 0); assert.equal(out, '[x](javascript:alert(1))');
});

test('links the search did not return are flagged', async () => {
  const note = a => ({ annotations: [{ type: 'url_citation', url_citation: { url: a, title: 'A' } }] });
  const link = chunk({ content: 'New [a](https://a.gov/x).' });
  const flagged = async (...p) => { reply = sse(...p); return (await ask({ question: 'n', scope: 'policy' })).events.some(e => e.type === 'notice'); };
  assert.equal(await flagged(link, chunk(note('https://a.gov/x/')), usage(1)), false);
  assert.equal(await flagged(link, chunk(note('https://other.gov/')), usage(1)), true);
  assert.equal(await flagged(link, usage(0)), true);
  assert.equal(await flagged(link, usage(1)), false);
});

test('search results the model did not link are still listed', async () => {
  reply = sse(chunk({ content: 'Something new.', annotations: [{ type: 'url_citation', url_citation: { url: 'https://a.gov/x', title: 'A' } }] }), usage(1));
  const { events } = await ask({ question: 'n', scope: 'policy' });
  assert.deepEqual(events.filter(e => e.type === 'web_source').map(e => e.url), ['https://a.gov/x']);
});

test('errors are reported in plain words, before and during the stream', async () => {
  const err = async (status, error) => { reply = () => new Response(JSON.stringify({ error }), { status }); return (await ask({ question: 'n' })).events.find(e => e.type === 'error').error; };
  assert.match(await err(402, { message: 'x' }), /spending limit/);
  assert.match(await err(403, { message: 'Key limit exceeded' }), /spending limit/);
  assert.match(await err(401, { message: 'bad key' }), /API key/);
  assert.match(await err(429, {}), /busy/);
  reply = sse(chunk({ content: 'Part' }), `data: ${JSON.stringify({ error: { code: 429, message: 'x' }, choices: [{ delta: { content: '' }, finish_reason: 'error' }] })}\n\n`);
  assert.match((await ask({ question: 'n' })).events.find(e => e.type === 'error').error, /busy/);
});

test('a cut-off answer says so', async () => {
  reply = sse(chunk({ content: 'Part' }), chunk({ content: '' }, { finish_reason: 'length' }));
  assert.ok((await ask({ question: 'n' })).events.some(e => e.type === 'notice'));
});

test('a link to a library page is a library citation, not a web source', async () => {
  const entry = JSON.parse(policyJson).papers.find(p => p.id === 'nyc-local-law-144');
  reply = sse(chunk({ content: `Audit it [NYC](${entry.url}).` }), usage(0));
  const { events, answer } = await ask({ question: 'n', scope: 'policy' });
  assert.equal(answer, 'Audit it [nyc-local-law-144].');
  assert.ok(!events.some(e => e.type === 'web_source' || e.type === 'notice'));
});

test('requests held back while others settle are reported as busy, not as a spending limit', async () => {
  reply = () => new Response(JSON.stringify({ error: { message: 'This request would exceed your available credits given your current in-flight requests.', metadata: { reason: 'in_flight_budget_exhausted' } } }), { status: 402 });
  assert.match((await ask({ question: 'n' })).events.find(e => e.type === 'error').error, /busy/);
});
