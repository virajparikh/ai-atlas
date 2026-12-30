import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/index.js';
import { normalizePapers, catalogueLine, paperToText } from '../../docs/ask/retrieval.js';

// The combined "Ask Atlas" assistant, tested against the real site-wide index and the settings that will be deployed.
const searchJson = readFileSync(new URL('../../docs/data/search.json', import.meta.url), 'utf8');
const records = normalizePapers(JSON.parse(searchJson));
const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
const vars = Object.fromEntries([...toml.matchAll(/^([A-Z_]+) = "([^"]*)"/gm)].map(m => [m[1], m[2]]));
const env = { ...vars, ASK_PASSCODE: 'letmein', OPENROUTER_API_KEY: 'or-test' };

let sent;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input.url || input);
  if (url.endsWith('/search.json')) return new Response(searchJson);
  if (url === 'https://openrouter.ai/api/v1/chat/completions') {
    sent = JSON.parse(init.body);
    return new Response(`data: ${JSON.stringify({ model: 'm', choices: [{ index: 0, delta: { content: 'Not a law [slotkin-ai-plan].' }, finish_reason: null }] })}\n\ndata: ${JSON.stringify({ choices: [{ delta: { content: '' }, finish_reason: 'stop' }], usage: { cost: 0.01 } })}\n\ndata: [DONE]\n\n`);
  }
  throw new Error('unexpected fetch ' + url);
};
async function ask(question, e = env, history) {
  const r = await worker.fetch(new Request('https://w.test/api/ask', { method: 'POST', headers: { 'X-Atlas-Passcode': 'letmein' }, body: JSON.stringify({ question, scope: 'atlas', history }) }), e);
  const events = (await r.text()).split('\n\n').filter(Boolean).map(l => JSON.parse(l.slice(6)));
  const [instructions, library, context] = sent.messages[0].content;
  return { events, instructions: instructions.text, library, context: context.text };
}
const entryIds = text => [...text.matchAll(/<(?:paper|policy) id="([^"]+)">/g)].map(m => m[1]);

test('status for the combined assistant reports every record and live search', async () => {
  const s = await (await worker.fetch(new Request('https://w.test/api/status?scope=atlas'), env)).json();
  assert.deepEqual(s, { ok: true, mode: 'private', model: vars.MODEL, papers: records.length, scope: 'atlas', web_search: true });
});

test('every record is in the cached catalogue, and only the best matches are sent in full', async () => {
  const { library, context, instructions, events } = await ask("Is Senator Slotkin's AI plan a law?");
  assert.equal(library.cache_control.type, 'ephemeral');
  for (const r of records) assert.ok(library.text.includes(`- [${r.id}] `), r.id);
  assert.doesNotMatch(library.text, /<policy id=/); // the catalogue holds no full records, so it stays the same for every question
  const ids = entryIds(context);
  assert.ok(ids.includes('slotkin-ai-plan'));
  assert.ok(ids.length <= Number(vars.ATLAS_TOP_K) + 5 && ids.length < records.length / 2);
  assert.match(context, /Status as of \d{4}-\d{2}-\d{2}: Proposed/);
  assert.match(context, /Today's date is \d{4}-\d{2}-\d{2}\.$/);
  assert.ok(library.text.length + context.length < 120000, 'a question should cost far less than sending the whole library');
  assert.match(instructions, /<catalogue>/); assert.match(instructions, /Never describe a bill, draft, plan or lawsuit allegation as law/);
  assert.match(instructions, /\[site name\]\(full URL\)/); assert.doesNotMatch(instructions, /\{\{/);
  assert.equal(sent.session_id, 'ai-atlas-atlas');
  assert.deepEqual(sent.tools, [{ type: 'openrouter:web_search', parameters: { engine: 'exa', max_results: 5, max_uses: 3, max_total_results: 15 } }]);
  assert.equal(events.at(-1).type, 'done');
});

test('the catalogue is identical for different questions, so it can be cached', async () => {
  const a = (await ask('Why was the transformer such a big deal?')).library.text;
  const b = (await ask('What does the EU AI Act require today?')).library.text;
  assert.equal(a, b);
});

test('paper, policy and glossary questions each get the right full record', async () => {
  for (const [q, id] of [['Why was the transformer such a big deal?', 'transformer-2017'], ['What does the EU AI Act require today?', 'eu-ai-act'], ['What is MCP?', 'glossary-mcp'], ['We use AI to screen job applicants in New York City. What must we do?', 'nyc-local-law-144'], ['Has the chip export controls bill, S. 6088, become law?', 'export-controls-modernization-act']]) {
    assert.ok(entryIds((await ask(q)).context).includes(id), `${q} -> ${id}`);
  }
});

test('a follow-up question is matched together with the question before it', async () => {
  const { context } = await ask('Is it in force yet?', env, [{ role: 'user', content: 'Tell me about the New York RAISE Act.' }, { role: 'assistant', content: 'It is a frontier AI law [new-york-raise-act].' }]);
  assert.ok(entryIds(context).includes('new-york-raise-act'));
});

test('the newest records always ride along', async () => {
  const newest = [...records].filter(r => r.date).sort((a, b) => String(b.date).localeCompare(String(a.date)) || a.id.localeCompare(b.id)).slice(0, 5);
  const ids = entryIds((await ask('What changed in AI policy this week?')).context);
  for (const r of newest) assert.ok(ids.includes(r.id), r.id);
});

test('raising the limit sends every record, all of it cached', async () => {
  const { library, context } = await ask('EU?', { ...env, ATLAS_CORPUS_CHAR_LIMIT: '350000' });
  assert.equal(entryIds(library.text).length, records.length);
  assert.match(context, /^Today's date/);
});

test('live search can be switched off for the combined assistant too', async () => {
  await ask('EU?', { ...env, POLICY_WEB_SEARCH: 'off' });
  assert.equal(sent.tools, undefined);
});

test('catalogue lines carry the type and, for policy, the legal status', () => {
  const by = id => records.find(r => r.id === id);
  assert.match(catalogueLine(by('slotkin-ai-plan')), /^- \[slotkin-ai-plan\] Senator Slotkin's AI Plan \(Policy; Proposed; 2026-12-07\)$/);
  assert.match(catalogueLine(by('glossary-mcp')), /\(Glossary/);
  assert.match(paperToText(by('transformer-2017')), /^<paper id="transformer-2017">\nTitle: .*\nType: Paper\n/);
});
