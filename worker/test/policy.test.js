import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/index.js';
import { normalizePapers, paperToText, policyStatus, buildIndex, search } from '../../docs/ask/retrieval.js';

const papersJson = readFileSync(new URL('./fixtures/papers.json', import.meta.url), 'utf8');
const policyJson = readFileSync(new URL('../../docs/data/policy.json', import.meta.url), 'utf8');
const policies = normalizePapers(JSON.parse(policyJson));
const env = {
  ACCESS_MODE: 'private', ASK_PASSCODE: 'letmein', MODEL_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'test-key', MODEL: 'claude-opus-5-5',
  LIBRARY_URL: 'https://policy.test/data/papers.json', ALLOWED_ORIGINS: 'https://virajparikh.github.io', POLICY_MAX_TOKENS: '8000',
};

const usage = { input_tokens: 10, output_tokens: 5, server_tool_use: { web_search_requests: 1 } };
const stream = (blocks, stop) => [
  { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage } },
  ...blocks.flatMap((b, index) => [
    { type: 'content_block_start', index, content_block: b.start },
    ...(b.deltas || []).map(delta => ({ type: 'content_block_delta', index, delta })),
    { type: 'content_block_stop', index },
  ]),
  { type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null }, usage },
  { type: 'message_stop' },
].map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('');
const cite = (url, title) => ({ type: 'citations_delta', citation: { type: 'web_search_result_location', url, title, cited_text: 'x', encrypted_index: 'e' } });
const text = (t, ...cites) => ({ start: { type: 'text', text: '' }, deltas: [...cites, { type: 'text_delta', text: t }] });

let replies = [], bodies = [], fetched = [];
globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  fetched.push(url);
  if (url.endsWith('/policy.json')) return new Response(policyJson);
  if (url.endsWith('/papers.json')) return new Response(papersJson);
  if (url.includes('api.anthropic.com')) {
    bodies.push(JSON.parse(init.body));
    return new Response(replies.shift(), { headers: { 'Content-Type': 'text/event-stream' } });
  }
  throw new Error('unexpected fetch ' + url);
};
const call = (path, body, headers = {}) => new Request(`https://worker.test${path}`, body
  ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Atlas-Passcode': 'letmein', ...headers }, body: JSON.stringify(body) } : {});
async function ask(body, e = env) {
  bodies = [];
  const r = await worker.fetch(call('/api/ask', body), e);
  const events = (await r.text()).split('\n\n').filter(Boolean).map(l => JSON.parse(l.replace(/^data: /, '')));
  return { events, answer: events.filter(x => x.type === 'text').map(x => x.text).join('') };
}

test('policy status confirms the scope, its size and whether live search is on', async () => {
  const s = await (await worker.fetch(call('/api/status?scope=policy'), env)).json();
  assert.equal(s.scope, 'policy'); assert.equal(s.papers, policies.length); assert.equal(s.web_search, true); assert.equal(s.mode, 'private');
  const off = await (await worker.fetch(call('/api/status?scope=policy'), { ...env, MODEL_PROVIDER: 'openai-compatible' })).json();
  assert.equal(off.web_search, false);
});

test('policy mode is private too', async () => {
  const r = await worker.fetch(call('/api/ask', { question: 'hi', scope: 'policy' }, { 'X-Atlas-Passcode': 'wrong' }), env);
  assert.equal(r.status, 401);
});

test('policy answers use the policy library, a capped search tool and an uncached date', async () => {
  replies = [stream([text('In force [eu-ai-act].')], 'end_turn')];
  const { answer } = await ask({ question: 'EU AI Act?', scope: 'policy' });
  assert.equal(answer, 'In force [eu-ai-act].');
  const b = bodies[0];
  assert.match(b.system[0].text, /AI policy guide/);
  assert.match(b.system[1].text, /<policy id="eu-ai-act">/);
  assert.equal(b.system[1].cache_control.type, 'ephemeral');
  assert.match(b.system[2].text, /^Today's date is \d{4}-\d{2}-\d{2}\.$/);
  assert.equal(b.system[2].cache_control, undefined);
  assert.deepEqual(b.tools, [{ type: 'web_search_20260318', name: 'web_search', max_uses: 3, allowed_callers: ['direct'] }]);
  assert.equal(b.max_tokens, 8000);
});

test('paper questions never get the search tool, and libraries do not evict each other', async () => {
  fetched = [];
  replies = [stream([text('ok')], 'end_turn'), stream([text('ok')], 'end_turn')];
  await ask({ question: 'Transformers?' });
  assert.equal(bodies[0].tools, undefined); assert.equal(bodies[0].system.length, 2);
  assert.match(bodies[0].system[0].text, /research librarian/);
  await ask({ question: 'EU?', scope: 'policy' });
  assert.equal(fetched.filter(u => u.endsWith('/policy.json')).length, 0);
});

test('live search can be switched off', async () => {
  replies = [stream([text('ok')], 'end_turn')];
  await ask({ question: 'EU?', scope: 'policy' }, { ...env, POLICY_WEB_SEARCH: 'off' });
  assert.equal(bodies[0].tools, undefined);
});

test('web citations become numbered, deduplicated, http-only sources', async () => {
  replies = [stream([
    { start: { type: 'server_tool_use', id: 's1', name: 'web_search', input: {} } },
    text('It passed.', cite('https://a.gov/x', 'A')),
    text(' It was signed.', cite('https://a.gov/x', 'A'), cite('https://b.gov/y', 'B')),
    text(' Bad link.', cite('javascript:alert(1)', 'C')),
  ], 'end_turn')];
  const { events, answer } = await ask({ question: 'News?', scope: 'policy' });
  assert.equal(answer, 'It passed. [web-1] It was signed. [web-1] [web-2] Bad link.');
  assert.deepEqual(events.filter(e => e.type === 'web_source').map(e => [e.n, e.url]), [[1, 'https://a.gov/x'], [2, 'https://b.gov/y']]);
  assert.ok(events.some(e => e.type === 'searching'));
});

test('a paused search resumes with the assistant turn unchanged, and stops after a limit', async () => {
  replies = [stream([text('Part one.')], 'pause_turn'), stream([text(' Part two.')], 'end_turn')];
  const { answer } = await ask({ question: 'Long?', scope: 'policy' });
  assert.equal(answer, 'Part one. Part two.');
  assert.deepEqual(bodies[1].messages.map(m => m.role), ['user', 'assistant']);
  assert.equal(bodies[1].messages[1].content[0].text, 'Part one.');
  replies = Array.from({ length: 9 }, () => stream([text('x')], 'pause_turn'));
  const { events } = await ask({ question: 'Forever?', scope: 'policy' });
  assert.equal(bodies.length, 5);
  assert.ok(events.some(e => e.type === 'notice'));
});

test('old web markers are dropped from history', async () => {
  replies = [stream([text('ok')], 'end_turn')];
  await ask({ question: 'And?', scope: 'policy', history: [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Passed. [web-1] See [eu-ai-act].' }] });
  assert.equal(bodies[0].messages[1].content, 'Passed. See [eu-ai-act].');
});

test('policy text leads with status; paper text is unchanged by the policy fields', () => {
  const slotkin = policies.find(p => p.id === 'slotkin-ai-plan');
  assert.match(paperToText(slotkin), /Status as of 2026-12-29: Proposed\. A plan, not a bill/);
  for (const p of normalizePapers(JSON.parse(papersJson))) { assert.equal('policy' in p, false); assert.match(paperToText(p), /^<paper id=/); }
});

test('a scheduled law stops reading as "not yet" once its start date passes', () => {
  const raise = policies.find(p => p.id === 'new-york-raise-act');
  assert.equal(policyStatus(raise, '2026-12-31'), 'Enacted, takes effect 2027-01-01');
  assert.equal(policyStatus(raise, '2027-01-01'), 'Scheduled start 2027-01-01 has passed');
});

test('common policy questions find the right entry in free search', () => {
  const index = buildIndex(policies);
  for (const [q, id] of [
    ["What is in Senator Slotkin's AI plan?", 'slotkin-ai-plan'], ['What does the EU AI Act require today?', 'eu-ai-act'],
    ['Which state AI laws affect hiring?', 'nyc-local-law-144'], ['Can AI companies train on copyrighted books?', 'bartz-v-anthropic'],
    ['Can Washington override state AI laws?', 'us-eo-14365-state-law-preemption'], ['chip exports to China', 'export-controls-modernization-act'],
  ]) assert.ok(search(index, q, 5).some(h => h.paper.id === id), `${q} -> ${search(index, q, 5).map(h => h.paper.id)}`);
});
