// Asks the deployed Worker four questions. Needs ASK_PASSCODE; prints answers, never the passcode.
const base = 'https://ai-atlas-ask.virajparikh.workers.dev';
const origin = 'https://virajparikh.github.io';
const post = (body, pass) => fetch(base + '/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, ...(pass ? { 'X-Atlas-Passcode': pass } : {}) }, body: JSON.stringify(body) });
let r = await fetch(base + '/api/status?scope=policy', { headers: { Origin: origin } });
console.log('STATUS', r.status, r.headers.get('access-control-allow-origin'), await r.text());
console.log('NO PASSCODE', (await post({ question: 'hi' })).status);
const qs = [
  { scope: 'policy', question: 'What does the EU AI Act require today?' },
  { scope: 'policy', question: "What is in Senator Slotkin's AI plan, and is it a law?" },
  { scope: 'policy', question: 'Search the web: what is the latest news this week on the AI chip export controls bill, S. 6088?' },
  { question: 'Why did the transformer matter?' },
];
for (const q of qs) {
  const t = Date.now(); r = await post(q, process.env.ASK_PASSCODE);
  const raw = await r.text();
  if (!r.ok) { console.log('\nFAILED', r.status, raw); process.exitCode = 1; continue; }
  const ev = raw.split('\n\n').filter(Boolean).map(l => JSON.parse(l.slice(6)));
  console.log(`\n=== ${q.question} (${((Date.now() - t) / 1000).toFixed(1)}s)\n` + ev.filter(e => e.type === 'text').map(e => e.text).join(''));
  for (const e of ev) if (!['text', 'done'].includes(e.type)) console.log('EVENT', JSON.stringify(e));
  if (ev.some(e => e.type === 'error')) process.exitCode = 1;
}
