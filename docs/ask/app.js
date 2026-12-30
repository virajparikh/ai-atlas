import { normalizePapers, buildIndex, search, bestSnippet, shortAuthors, policyStatus } from './retrieval.js';

// Ask Atlas: one assistant and one keyword search over every public record on the site.
const cfg = window.ATLAS_ASK || {};
const endpoint = String(cfg.endpoint || '').replace(/\/$/, '');
const DATA_URL = cfg.indexUrl || '../data/search.json';
const SCOPE = 'atlas';
const $ = id => document.getElementById(id);
const PASS_KEY = 'atlas-ask-passcode';
const EXAMPLES = ['Why was the transformer such a big deal?', 'What does the EU AI Act require today?', "Is Senator Slotkin's AI plan a law?", 'What changed in AI policy this week?', 'What is MCP?'];

let records = [], byId = new Map(), index = null, aiMode = false, needsPass = false, busy = false;
let webSources = new Map(); // live web sources cited in the current answer
const history = [];

function setStatus(text, warn = false) { $('status').textContent = text; $('status').classList.toggle('warn', warn); }

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '#';
function link(url, text, cls) { const a = el('a', cls, text); a.href = safeUrl(url); a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
// Where a record lives on AI Atlas; records without a page of their own fall back to the original source.
const entryUrl = p => p.site_url || p.url;
const kindOf = p => p.kind || (p.policy ? 'Policy' : 'Paper');

function addMsg(role) {
  const m = el('div', `msg ${role}`);
  m.append(el('div', 'who', role === 'user' ? 'You' : (aiMode ? 'Atlas assistant' : 'Library search')));
  const body = el('div', 'body');
  m.append(body);
  $('log').append(m);
  return body;
}

// Some models cite several entries in one bracket, like [id-one, id-two]. Split them so each one links.
const CITE_ID = '[a-z0-9][a-z0-9-]*';
const splitCites = t => t.replace(new RegExp(`\\[(${CITE_ID}(?:\\s*[,;]\\s*${CITE_ID})+)\\]`, 'g'), (_, ids) => ids.split(/\s*[,;]\s*/).map(id => `[${id}]`).join(' '));

// Answers are rendered by Streamdown (Vercel's streaming Markdown component), loaded only when AI answers are on.
// If it cannot load, the small built-in renderer below is used, so the chat never depends on it.
let streamdown = null;
async function loadStreamdown() {
  try {
    const css = el('link'); css.rel = 'stylesheet'; css.href = new URL('./streamdown/answer.css', import.meta.url).href;
    document.head.append(css);
    streamdown = await import('./streamdown/answer.js');
  } catch { streamdown = null; }
}

const mdText = t => t.replace(/[\\\[\]*_`<>]/g, '\\$&');
const mdUrl = u => safeUrl(u).replace(/[()<>\s"\\]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
const mdTitle = t => String(t || '').replace(/["\\\n]/g, ' ');
const citeLabel = p => `${p.title.length > 38 ? p.title.slice(0, 36) + '…' : p.title}${p.year ? ' (' + p.year + ')' : ''}`;
function webLabel(source) { try { return `Web: ${new URL(source.url).hostname.replace(/^www\./, '')}`; } catch { return `Web: ${source.title}`; } }

// Turn [record-id] citations into Markdown links before Streamdown sees the text. The link title carries the kind.
function citeMarkdown(text) {
  return splitCites(text).replace(new RegExp(`\\[(${CITE_ID})\\](?!\\()`, 'g'), (whole, id) => {
    if (webSources.has(id)) { const w = webSources.get(id); return `[${mdText(webLabel(w))}](${mdUrl(w.url)} "web|${mdTitle(w.title)}")`; }
    const p = byId.get(id);
    return p ? `[${mdText(citeLabel(p))}](${mdUrl(entryUrl(p))} "cite|${mdTitle(p.title)}")` : whole;
  });
}

// One answer on the page: Streamdown when it loaded, the built-in renderer otherwise.
function answerView(box) {
  const view = streamdown ? streamdown.mountAnswer(box) : null;
  return {
    update(text, streaming) { if (view) view.update(citeMarkdown(text), streaming); else renderAnswer(box, text); },
    close() { if (view) view.unmount(); },
  };
}

// Fallback Markdown-lite renderer: paragraphs, bullets, **bold**, *italics* and [record-id] citations.
function renderAnswer(target, text) {
  target.replaceChildren();
  text = splitCites(text);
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

function webLink(source, cls) {
  const a = link(source.url, webLabel(source), cls);
  a.title = source.title;
  return a;
}

function inline(parent, text) {
  const re = /\*\*([^*]+)\*\*|\[([a-z0-9][a-z0-9-]*)\]|\*([^*\s](?:[^*]*[^*\s])?)\*/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    parent.append(document.createTextNode(text.slice(last, m.index)));
    if (m[1]) parent.append(el('strong', null, m[1]));
    else if (m[3]) parent.append(el('em', null, m[3]));
    else {
      const p = byId.get(m[2]);
      if (webSources.has(m[2])) parent.append(webLink(webSources.get(m[2]), 'cite web'));
      else if (p) {
        const a = link(entryUrl(p), citeLabel(p), 'cite');
        a.title = p.title;
        parent.append(a);
      } else parent.append(document.createTextNode(m[0]));
    }
    last = re.lastIndex;
  }
  parent.append(document.createTextNode(text.slice(last)));
}

// One record as a result card: what it is, its status if it is a policy record, and where to read it.
function card(p, query) {
  const d = el('div', 'hit');
  d.append(el('div', 'kind', kindOf(p)));
  const h = el('h3'); h.append(link(entryUrl(p), p.title)); d.append(h);
  const meta = el('div', 'meta', p.policy ? '' : [shortAuthors(p), p.date || p.year, p.venue].filter(Boolean).join(' · '));
  if (p.policy) meta.append(el('span', 'badge', policyStatus(p)), document.createTextNode(` ${p.venue} · checked ${p.policy.verified_on}`));
  d.append(meta, el('p', null, bestSnippet(p, query, 420) || p.summary.slice(0, 420)));
  if (p.url && p.url !== entryUrl(p)) { const more = el('div', 'more'); more.append(link(p.url, 'Original source ↗')); d.append(more); }
  return d;
}

function searchAnswer(target, question) {
  const hits = search(index, question, 5);
  target.replaceChildren();
  if (!hits.length) { target.append(el('p', null, 'Nothing in the library matches that question yet. Try different words, or use Keyword search.')); return; }
  target.append(el('p', null, `These are the ${hits.length} records most relevant to your question:`));
  for (const { paper } of hits) target.append(card(paper, question));
}

function renderSearch() {
  if (!index) return;
  const q = $('kw').value.trim(), kind = $('kind').value;
  const ofKind = p => !kind || kindOf(p) === kind;
  const hits = q ? search(index, q, records.length).map(h => h.paper).filter(ofKind)
    : records.filter(ofKind).sort((a, b) => String(b.date || b.year || '').localeCompare(String(a.date || a.year || ''))).slice(0, 20);
  $('count').textContent = q ? `${hits.length} matching ${hits.length === 1 ? 'record' : 'records'}` : `Showing the 20 most recent ${kind ? kind.toLowerCase() + ' ' : ''}records. Type to search all ${records.length}.`;
  $('results').replaceChildren(...hits.slice(0, 40).map(p => card(p, q || p.title)));
  if (hits.length > 40) $('results').append(el('p', 'note', 'Showing the first 40 matches. Add a word to narrow it down.'));
  if (!hits.length) $('results').append(el('p', null, 'No matching records. Try another word or type.'));
}

async function askAI(target, question) {
  const headers = { 'Content-Type': 'application/json' };
  const pass = localStorage.getItem(PASS_KEY);
  if (pass) headers['X-Atlas-Passcode'] = pass;
  const waiting = el('p', 'note', 'Reading the library…');
  const box = el('div', 'answer');
  webSources = new Map();
  target.append(waiting, box);
  const view = answerView(box);
  try { await streamAnswer(target, question, headers, waiting, view); } catch (e) { view.close(); throw e; }
}

async function streamAnswer(target, question, headers, waiting, view) {
  const res = await fetch(`${endpoint}/api/ask`, { method: 'POST', headers, body: JSON.stringify({ question, history: history.slice(-12), scope: SCOPE }) });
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
      if (ev.type === 'text') { answer += ev.text; waiting.remove(); view.update(answer, true); }
      else if (ev.type === 'web_source') webSources.set(`web-${ev.n}`, { url: ev.url, title: ev.title });
      else if (ev.type === 'searching') waiting.textContent = 'Checking the live web…';
      else if (ev.type === 'notice') notice = ev.text;
      else if (ev.type === 'error') throw new Error(ev.error);
    }
  }
  if (!answer) throw new Error('No answer came back. Please try again.');
  waiting.remove();
  view.update(answer, false); // once more, now that every web source is known
  const cited = [...new Set([...splitCites(answer).matchAll(/\[([a-z0-9][a-z0-9-]*)\]/g)].map(m => m[1]))].filter(id => byId.has(id));
  if (cited.length) {
    const s = el('div', 'sources', 'Sources: ');
    cited.forEach((id, n) => { const p = byId.get(id); if (n) s.append(document.createTextNode(' · ')); s.append(link(entryUrl(p), `${p.title}${p.year ? ' (' + p.year + ')' : ''}`)); });
    target.append(s);
  }
  if (webSources.size) {
    const s = el('div', 'sources', 'From live web search, not checked by AI Atlas: ');
    [...webSources.values()].forEach((w, n) => { if (n) s.append(document.createTextNode(' · ')); s.append(link(w.url, w.title)); });
    target.append(s);
  }
  if (notice) target.append(el('p', 'note', notice));
  history.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
}

function setBusy(on) { busy = on; $('send').disabled = on; $('reset').disabled = on; }

async function onAsk(question) {
  question = question.trim();
  if (!question || !index || busy) return;
  setBusy(true);
  addMsg('user').append(el('p', null, question));
  const target = addMsg('bot');
  $('q').value = '';
  try {
    if (aiMode) await askAI(target, question); else searchAnswer(target, question);
  } catch (e) {
    target.replaceChildren(el('p', 'err', e.message));
    if (aiMode) { const fb = el('div'); target.append(fb); searchAnswer(fb, question); }
  } finally {
    setBusy(false); target.parentElement.scrollIntoView({ block: 'nearest' });
  }
}

function showTab(tab, focus = true) {
  const searching = tab === 'search';
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
  $('ask-panel').hidden = searching; $('search-panel').hidden = !searching;
  if (focus) (searching ? $('kw') : $('q')).focus();
}

async function load() {
  let data;
  try {
    const res = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
  } catch {
    setStatus('The library could not be loaded. Please try again later.', true);
    return;
  }
  let ai = false, priv = false, web = false;
  if (endpoint) {
    try {
      const s = await (await fetch(`${endpoint}/api/status?scope=${SCOPE}`)).json();
      // An older backend ignores the scope, so check that it confirms the one we asked for.
      ai = !!s.ok && s.scope === SCOPE; priv = s.mode === 'private'; web = !!s.web_search;
    } catch { ai = false; }
  }
  records = normalizePapers(data); byId = new Map(records.map(p => [p.id, p])); index = buildIndex(records); aiMode = ai; needsPass = priv;
  if (aiMode) {
    await loadStreamdown();
    setStatus(`AI answers on · ${records.length} public records in the library${web ? ' · can check the live web for recent news' : ''}${needsPass ? ' · private (passcode required)' : ''}.`);
    if (needsPass && !localStorage.getItem(PASS_KEY)) $('passbox').classList.remove('hide');
  } else {
    setStatus(`Search mode · ${records.length} public records. AI answers are not switched on${endpoint ? ' (the assistant is unreachable right now)' : ' yet'}, so you will see the best matches instead.`, true);
  }
  for (const q of EXAMPLES) { const b = el('button', null, q); b.type = 'button'; b.onclick = () => onAsk(q); $('chips').append(b); }
  for (const k of [...new Set(records.map(kindOf))].sort()) { const o = el('option', null, k); o.value = k; $('kind').append(o); }
  // Old links: /search/?q=words opened keyword results, and ?mode=search asks for the keyword tab.
  const params = new URLSearchParams(location.search);
  if (params.get('ask')) return openQuestion(params.get('ask').slice(0, 2000));
  if (params.get('q')) $('kw').value = params.get('q');
  renderSearch();
  if (params.get('q') || params.get('mode') === 'search') showTab('search');
}

// A question typed on the home page. Answer it with AI only if this visitor asked it there and has a saved passcode
// (when one is needed). A bare link can fill in the question but cannot trigger a paid answer.
function openQuestion(question) {
  let asked = null;
  try { asked = sessionStorage.getItem('atlas-asked'); sessionStorage.removeItem('atlas-asked'); } catch { /* storage is off */ }
  $('q').value = question; $('kw').value = question;
  renderSearch();
  if (!aiMode || (needsPass && !localStorage.getItem(PASS_KEY))) return showTab('search');
  if (asked === question) onAsk(question); else $('q').focus();
}

document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => showTab(b.dataset.tab); });
$('kw').addEventListener('input', renderSearch);
$('kind').addEventListener('change', renderSearch);
$('ask').addEventListener('submit', e => { e.preventDefault(); onAsk($('q').value); });
$('q').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onAsk($('q').value); } });
$('reset').onclick = () => { if (busy) return; history.length = 0; $('log').replaceChildren(); $('q').value = ''; $('q').focus(); };
$('savepass').onclick = () => { localStorage.setItem(PASS_KEY, $('pass').value); $('pass').value = ''; $('passmsg').textContent = 'Saved on this device.'; };
load();
