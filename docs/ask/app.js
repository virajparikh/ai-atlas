import { normalizePapers, buildIndex, search, bestSnippet, shortAuthors } from './retrieval.js';

const cfg = window.ATLAS_ASK || {};
const endpoint = String(cfg.endpoint || '').replace(/\/$/, '');
const $ = id => document.getElementById(id);
const PASS_KEY = 'atlas-ask-passcode';

let papers = [], byId = new Map(), index = null, aiMode = false, needsPass = false;
const history = [];

const EXAMPLES = [
  'Why was the transformer such a big deal?',
  'Explain scaling laws to a CFO.',
  'Which papers made chatbots like ChatGPT possible?',
  'How did deep learning get started?',
];

function setStatus(text, warn = false) { $('status').textContent = text; $('status').classList.toggle('warn', warn); }

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

function addMsg(role) {
  const m = el('div', `msg ${role}`);
  m.append(el('div', 'who', role === 'user' ? 'You' : (aiMode ? 'Atlas assistant' : 'Library search')));
  const body = el('div', 'body');
  m.append(body);
  $('log').append(m);
  return body;
}

// Safe Markdown-lite renderer: paragraphs, bullets, **bold**, and [paper-id] citations.
function renderAnswer(target, text) {
  target.replaceChildren();
  const blocks = text.split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split('\n').filter(l => l.trim());
    if (!lines.length) continue;
    if (lines.every(l => /^\s*([-*•]|\d+\.)\s+/.test(l))) {
      const ul = el('ul');
      for (const l of lines) { const li = el('li'); inline(li, l.replace(/^\s*([-*•]|\d+\.)\s+/, '')); ul.append(li); }
      target.append(ul);
    } else {
      const p = el('p');
      lines.forEach((l, i) => { if (i) p.append(el('br')); inline(p, l.replace(/^#+\s*/, '')); });
      target.append(p);
    }
  }
}

function inline(parent, text) {
  const re = /\*\*([^*]+)\*\*|\[([a-z0-9][a-z0-9-]*)\]/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    parent.append(document.createTextNode(text.slice(last, m.index)));
    if (m[1]) parent.append(el('strong', null, m[1]));
    else {
      const p = byId.get(m[2]);
      if (p) {
        const a = el('a', 'cite', `${p.title.length > 38 ? p.title.slice(0, 36) + '…' : p.title}${p.year ? ' (' + p.year + ')' : ''}`);
        a.href = p.url || '#'; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = p.title;
        parent.append(a);
      } else parent.append(document.createTextNode(m[0]));
    }
    last = re.lastIndex;
  }
  parent.append(document.createTextNode(text.slice(last)));
}

function searchAnswer(target, question) {
  const hits = search(index, question, 5);
  target.replaceChildren();
  if (!hits.length) { target.append(el('p', null, 'No paper in the library matches that question yet. Try different words, or browse the Library.')); return; }
  target.append(el('p', null, `These are the ${hits.length} papers in the library most relevant to your question:`));
  for (const { paper: p } of hits) {
    const d = el('div', 'hit');
    const h = el('h3'); const a = el('a', null, p.title); a.href = p.url || '#'; a.target = '_blank'; a.rel = 'noopener noreferrer'; h.append(a);
    d.append(h, el('div', 'meta', [shortAuthors(p), p.year, p.venue].filter(Boolean).join(' · ')), el('p', null, bestSnippet(p, question)));
    target.append(d);
  }
}

async function askAI(target, question) {
  const headers = { 'Content-Type': 'application/json' };
  const pass = localStorage.getItem(PASS_KEY);
  if (pass) headers['X-Atlas-Passcode'] = pass;
  target.append(el('p', 'note', 'Reading the library…'));
  const res = await fetch(`${endpoint}/api/ask`, { method: 'POST', headers, body: JSON.stringify({ question, history: history.slice(-12) }) });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (res.status === 401) { $('passbox').classList.remove('hide'); $('pass').focus(); }
    throw new Error(err.error || `Request failed (${res.status}).`);
  }
  const reader = res.body.getReader(); const dec = new TextDecoder();
  let buf = '', answer = '', notice = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const line = buf.slice(0, i).replace(/^data: /, ''); buf = buf.slice(i + 2);
      let ev; try { ev = JSON.parse(line); } catch { continue; }
      if (ev.type === 'text') { answer += ev.text; renderAnswer(target, answer); }
      else if (ev.type === 'notice') notice = ev.text;
      else if (ev.type === 'error') throw new Error(ev.error);
    }
  }
  if (!answer) throw new Error('No answer came back. Please try again.');
  const cited = [...new Set([...answer.matchAll(/\[([a-z0-9][a-z0-9-]*)\]/g)].map(m => m[1]))].filter(id => byId.has(id));
  if (cited.length) {
    const s = el('div', 'sources', 'Sources: ');
    cited.forEach((id, n) => { const p = byId.get(id); if (n) s.append(document.createTextNode(' · ')); const a = el('a', null, `${p.title}${p.year ? ' (' + p.year + ')' : ''}`); a.href = p.url || '#'; a.target = '_blank'; a.rel = 'noopener noreferrer'; s.append(a); });
    target.append(s);
  }
  if (notice) target.append(el('p', 'note', notice));
  history.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
}

async function onAsk(question) {
  question = question.trim();
  if (!question || !index) return;
  addMsg('user').append(el('p', null, question));
  const target = addMsg('bot');
  $('send').disabled = true; $('q').value = '';
  try {
    if (aiMode) await askAI(target, question); else searchAnswer(target, question);
  } catch (e) {
    target.replaceChildren(el('p', 'err', e.message));
    if (aiMode) { const fb = el('div'); target.append(fb); searchAnswer(fb, question); }
  } finally {
    $('send').disabled = false; target.parentElement.scrollIntoView({ block: 'nearest' });
  }
}

async function init() {
  try {
    const res = await fetch(cfg.libraryUrl || '../data/papers.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    papers = normalizePapers(await res.json());
  } catch {
    setStatus('The paper library could not be loaded yet. Check back once the Library is published.', true);
    return;
  }
  byId = new Map(papers.map(p => [p.id, p]));
  index = buildIndex(papers);
  if (endpoint) {
    try {
      const s = await (await fetch(`${endpoint}/api/status`)).json();
      aiMode = !!s.ok; needsPass = s.mode === 'private';
    } catch { aiMode = false; }
  }
  if (aiMode) {
    setStatus(`AI answers on · ${papers.length} papers in the library${needsPass ? ' · private (passcode required)' : ''}.`);
    if (needsPass && !localStorage.getItem(PASS_KEY)) $('passbox').classList.remove('hide');
  } else {
    setStatus(`Search mode · ${papers.length} papers. AI answers are not switched on${endpoint ? ' (the assistant is unreachable right now)' : ' yet'}, so you will see the best-matching papers instead.`, true);
  }
  for (const q of EXAMPLES) { const b = el('button', null, q); b.type = 'button'; b.onclick = () => onAsk(q); $('chips').append(b); }
}

$('ask').addEventListener('submit', e => { e.preventDefault(); onAsk($('q').value); });
$('q').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onAsk($('q').value); } });
$('savepass').onclick = () => { localStorage.setItem(PASS_KEY, $('pass').value); $('pass').value = ''; $('passmsg').textContent = 'Saved on this device.'; };
init();
