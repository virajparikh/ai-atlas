// AI Atlas · paper retrieval (shared by the browser page and the Worker).
// Plain ES module, no dependencies. Reads docs/data/papers.json as published
// by the Library and turns it into a searchable, citable corpus.

const STOP = new Set(('a an and are as at be by for from has have how in into is it its of on or that the this to was were what when which who why will with does did do can about than then there their these those i we you our your paper papers such big deal like made make possible explain tell me get got started start really important matter matters so much many most more some any one also just should would could').split(' '));

export function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(t => t && !STOP.has(t))
    .map(stem);
}

// Light suffix stripping so "transformers"/"transformer", "scaling"/"scale" match.
function stem(t) {
  if (t.length > 5 && t.endsWith('ing')) return t.slice(0, -3);
  if (t.length > 4 && t.endsWith('ies')) return t.slice(0, -3) + 'y';
  if (t.length > 4 && t.endsWith('es') && !t.endsWith('ses')) return t.slice(0, -2);
  if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) return t.slice(0, -1);
  return t;
}

const asList = v => Array.isArray(v) ? v.filter(Boolean).map(String) : (v ? [String(v)] : []);

// Accepts an array, or {papers:[...]}. Tolerates missing fields.
export function normalizePapers(data) {
  const eraTitles = new Map((data && Array.isArray(data.eras) ? data.eras : []).map(e => [e.id, e.title]));
  const raw = Array.isArray(data) ? data : (data && Array.isArray(data.papers) ? data.papers : []);
  const seen = new Set();
  const out = [];
  for (const p of raw) {
    if (!p || !p.title) continue;
    let id = String(p.id || p.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    while (seen.has(id)) id += '-x';
    seen.add(id);
    out.push({
      id,
      title: String(p.title),
      authors: asList(p.authors),
      year: p.year ?? (p.date ? Number(String(p.date).slice(0, 4)) : null),
      date: p.date || null,
      venue: p.venue || '',
      url: p.url || p.pdf_url || '',
      era: p.era || p.category || '',
      era_title: eraTitles.get(p.era) || '',
      tags: asList(p.tags),
      abstract: p.abstract || '',
      summary: p.summary || '',
      key_contributions: asList(p.key_contributions),
      why_it_matters: p.why_it_matters || '',
      policy_angle: p.policy_angle || '',
      related_ids: [...new Set([...asList(p.related_ids), ...asList(p.also_see)])],
      ...(p.policy && typeof p.policy === 'object' ? { policy: p.policy } : {}),
      // Only the site-wide index has these: what kind of record it is, and its page on AI Atlas.
      ...(p.kind ? { kind: String(p.kind) } : {}),
      ...(p.site_url ? { site_url: String(p.site_url) } : {}),
    });
  }
  return out;
}

export function shortAuthors(p) {
  if (!p.authors.length) return '';
  return p.authors.length > 2 ? `${p.authors[0]} et al.` : p.authors.join(' & ');
}

// The text the model reads for one paper. Deterministic, so prompt caching works.
export function paperToText(p) {
  if (p.policy) return policyToText(p);
  const lines = [`<paper id="${p.id}">`, `Title: ${p.title}`];
  if (p.kind) lines.push(`Type: ${p.kind}`);
  if (p.authors.length) lines.push(`Authors: ${p.authors.join(', ')}`);
  if (p.year || p.venue) lines.push(`Published: ${[p.date || p.year, p.venue].filter(Boolean).join(' · ')}`);
  if (p.url) lines.push(`Link: ${p.url}`);
  if (p.era) lines.push(`Era: ${p.era_title ? `${p.era_title} (${p.era})` : p.era}`);
  if (p.tags.length) lines.push(`Tags: ${p.tags.join(', ')}`);
  if (p.abstract) lines.push(`Abstract (verbatim): ${p.abstract}`);
  if (p.summary) lines.push(`Atlas summary: ${p.summary}`);
  if (p.key_contributions.length) lines.push(`Key contributions:\n- ${p.key_contributions.join('\n- ')}`);
  if (p.why_it_matters) lines.push(`Why it matters (operator/investor lens): ${p.why_it_matters}`);
  if (p.policy_angle) lines.push(`Policy and regulation angle: ${p.policy_angle}`);
  if (p.related_ids.length) lines.push(`Related papers: ${p.related_ids.join(', ')}`);
  lines.push('</paper>');
  return lines.join('\n');
}

// One line per record, so the model knows everything the library holds even when it reads only some records in full.
export function catalogueLine(p) {
  const facts = [p.kind || (p.policy ? 'Policy' : 'Paper'), p.policy ? policyStatus(p) : '', p.date || p.year || ''].filter(Boolean);
  return `- [${p.id}] ${p.title} (${facts.join('; ')})`;
}

// A policy record leads with its legal status, so proposals are never mistaken for law.
function policyToText(p) {
  const v = p.policy;
  const lines = [`<policy id="${p.id}">`, `Title: ${p.title}`,
    `Jurisdiction and type: ${v.jurisdiction} · ${v.instrument_type}`,
    `Status as of ${v.verified_on}: ${v.status_label}. ${v.status_note}`,
    `Date: ${p.date || p.year}`];
  if (v.effective_date) lines.push(`Effective date: ${v.effective_date}`);
  if (p.authors.length) lines.push(`Issued by: ${p.authors.join(', ')}`);
  lines.push(`Main source: ${p.url}`,
    `Verification: ${v.checked === 'official' ? 'checked against an official source' : 'based on legal analysis or news reports, not the official text'}`);
  if (p.tags.length) lines.push(`Tags: ${p.tags.join(', ')}`);
  lines.push(`Atlas summary: ${p.summary}`);
  if (p.key_contributions.length) lines.push(`Key points:\n- ${p.key_contributions.join('\n- ')}`);
  if (p.why_it_matters) lines.push(`Why it matters: ${p.why_it_matters}`);
  if (v.debate) lines.push(`The debate: ${v.debate}`);
  if (p.related_ids.length) lines.push(`Related: ${p.related_ids.join(', ')}`);
  lines.push('</policy>');
  return lines.join('\n');
}

// Status to show a reader today. A law checked before its start date reads as in effect once that date passes.
export function policyStatus(p, today = new Date().toISOString().slice(0, 10)) {
  const v = p.policy;
  if (!v) return '';
  if (v.status === 'enacted_not_effective' && /^\d{4}-\d{2}-\d{2}$/.test(v.effective_date || '')) {
    return v.effective_date <= today ? `Scheduled start ${v.effective_date} has passed` : `Enacted, takes effect ${v.effective_date}`;
  }
  return v.status_label;
}

// BM25 index over title (boosted), authors, tags, abstract and Atlas commentary.
export function buildIndex(papers) {
  const docs = papers.map(p => {
    const weighted = [
      p.title, p.title, p.title, p.id.replace(/-/g, ' '), p.id.replace(/-/g, ' '),
      p.authors.join(' '), p.tags.join(' '), p.tags.join(' '), p.era, String(p.year || ''),
      p.era_title, p.abstract, p.summary, p.key_contributions.join(' '), p.why_it_matters, p.policy_angle,
      ...(p.policy ? [p.policy.jurisdiction, p.policy.jurisdiction, p.policy.instrument_type, p.policy.status_label, p.policy.status_note, p.policy.debate || '', p.venue] : []),
    ].join(' ');
    const toks = tokenize(weighted);
    const tf = new Map();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    return { paper: p, tf, len: toks.length, key: new Set(tokenize(p.id.replace(/-/g, ' ') + ' ' + p.title)) };
  });
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  const avg = docs.reduce((s, d) => s + d.len, 0) / Math.max(1, docs.length);
  return { docs, df, avg, n: docs.length };
}

export function search(index, query, k = 8) {
  const q = [...new Set(tokenize(query))];
  const yearHits = (String(query).match(/\b(19|20)\d{2}\b/g) || []).map(Number);
  const k1 = 1.4, b = 0.75;
  const scored = [];
  for (const d of index.docs) {
    let s = 0;
    for (const t of q) {
      const f = d.tf.get(t);
      if (!f) continue;
      const idf = Math.log(1 + (index.n - index.df.get(t) + 0.5) / (index.df.get(t) + 0.5));
      s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / index.avg));
    }
    if (s > 0) for (const t of q) if (d.key.has(t)) s += 1 / (index.df.get(t) / index.n + 0.1);
    if (yearHits.includes(Number(d.paper.year))) s += 1.5;
    if (s > 0) scored.push({ paper: d.paper, score: s });
  }
  scored.sort((a, b2) => b2.score - a.score || String(a.paper.id).localeCompare(b2.paper.id));
  return scored.slice(0, k);
}

// Best sentence(s) from a paper for a query: used for the no-AI search answer.
export function bestSnippet(paper, query, maxLen = 320) {
  const q = new Set(tokenize(query));
  const text = [paper.summary, paper.abstract, paper.why_it_matters].filter(Boolean).join(' ');
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  let best = sentences[0] || '', bestScore = -1;
  for (const s of sentences) {
    const sc = tokenize(s).filter(t => q.has(t)).length;
    if (sc > bestScore) { best = s; bestScore = sc; }
  }
  best = best.trim();
  return best.length > maxLen ? best.slice(0, maxLen - 1) + '…' : best;
}
