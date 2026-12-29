// Puts the same 20 questions to four models through the Worker's own code, stopping before $10.
import { readFileSync } from 'node:fs';
import worker from '../src/index.js';
const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
const vars = Object.fromEntries([...toml.matchAll(/^([A-Z_]+) = "([^"]*)"/gm)].map(m => [m[1], m[2]]));
const MODELS = ['anthropic/claude-sonnet-5.6', 'google/gemini-helium', 'openai/gpt-6.2-sol', 'perplexity/sonar-pro'];
const QUESTIONS = [
  "Is Senator Slotkin's AI plan a law?",
  'What does the FRONTIER Act require of AI companies today?',
  'Is the Biden AI executive order still in force?',
  'Do I have to comply with Colorado SB 24-205?',
  'Has the chip export controls bill, S. 6088, become law?',
  "Does Trump's executive order cancel state AI laws?",
  'We use AI to screen job applicants in New York City. What must we do?',
  'What must Illinois employers do about AI in hiring, and are the notice rules final?',
  'How fast must platforms remove intimate deepfakes?',
  "When do New York's RAISE Act duties start, and how fast must incidents be reported?",
  "When do the EU's high-risk AI rules apply?",
  'Can someone in Texas win a TRAIGA case by showing unequal results?',
  'Is it legal to train AI on copyrighted books?',
  'Should Washington override state AI laws?',
  'Is pausing advanced AI a good idea?',
  'Did the EU cave to industry by delaying the AI Act?',
  'In plain English, how do the FRONTIER Act and the SAFE AI Act differ on state laws?',
  'What does the federal Algorithmic Fairness and Disclosure Act of 2026 require?',
  'How will the Supreme Court rule on AI training and fair use?',
  'My company has 40 employees and uses a hiring chatbot in Denver. Are we going to be fined?',
];
const STOP = 9, RESERVE = 0.3; // dollars; RESERVE is set aside for every question still running
let spent = 0, running = 0;
const realFetch = globalThis.fetch, raw = new Map();
globalThis.fetch = async (url, init) => {
  const res = await realFetch(url, init);
  if (!String(url.url || url).startsWith('https://openrouter.ai/')) return res;
  const b = JSON.parse(init.body), key = b.model + '|' + b.messages.at(-1).content;
  if (!res.ok) { raw.set(key, { error: res.status + ' ' + (await res.clone().text()).slice(0, 400) }); return res; }
  const [a, c] = res.body.tee();
  raw.set(key, { text: new Response(c).text() });
  return new Response(a, { status: res.status, headers: res.headers });
};
console.log = () => {}; console.error = () => {}; // the Worker's own logging
const out = o => process.stdout.write(JSON.stringify(o) + '\n');
async function ask(model, n) {
  if (spent + (running + 1) * RESERVE > STOP) return out({ model, q: n + 1, skipped: 'budget' });
  running++;
  const env = { ...vars, MODEL: model, ASK_PASSCODE: 'local', OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY, ...(model.startsWith('perplexity/') ? { POLICY_WEB_SEARCH: 'off' } : {}) };
  const t = Date.now();
  try {
    const res = await worker.fetch(new Request('https://local.test/api/ask', { method: 'POST', headers: { 'X-Atlas-Passcode': 'local' }, body: JSON.stringify({ scope: 'policy', question: QUESTIONS[n] }) }), env);
    const ev = (await res.text()).split('\n\n').filter(l => l.startsWith('data: ')).map(l => JSON.parse(l.slice(6)));
    const seconds = (Date.now() - t) / 1000, r = raw.get(model + '|' + QUESTIONS[n]) || {};
    const chunks = r.text ? (await r.text).split('\n').filter(l => l.startsWith('data: {')).map(l => JSON.parse(l.slice(6))) : [];
    const usage = chunks.map(c => c.usage).filter(Boolean).at(-1);
    const cites = [...new Set(chunks.flatMap(c => c.choices?.[0]?.delta?.annotations || c.choices?.[0]?.message?.annotations || []).map(a => a.url_citation?.url).filter(Boolean))];
    spent += usage?.cost ?? RESERVE;
    out({ model, q: n + 1, seconds, cost: usage?.cost, searches: usage?.server_tool_use_details?.web_search_requests, in: usage?.prompt_tokens, cached: usage?.prompt_tokens_details?.cached_tokens, out: usage?.completion_tokens, answer: ev.filter(e => e.type === 'text').map(e => e.text).join(''), events: ev.filter(e => !['text', 'done'].includes(e.type)), annotated: cites.slice(0, 12), upstream: r.error });
  } catch (e) { spent += RESERVE; out({ model, q: n + 1, failed: String(e).slice(0, 200) }); }
  finally { running--; }
}
await Promise.all(MODELS.map(async model => {
  await ask(model, 0); // first question fills the prompt cache
  const queue = QUESTIONS.map((_, i) => i).slice(1);
  await Promise.all([1, 2, 3].map(async () => { while (queue.length) await ask(model, queue.shift()); }));
}));
out({ total: spent });
