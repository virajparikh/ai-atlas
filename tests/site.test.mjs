// Every internal link, on every page and in the search index, must lead to a page and a place on it that exists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const root = new URL('../docs/', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const json = p => JSON.parse(read(p));
const PAGES = ['index.html', 'learn/index.html', 'policy/index.html', 'research/index.html', 'contents/index.html', 'about/index.html', 'academy/index.html', 'ask/index.html', 'library.html', 'changelog.html'];
for (const a of json('data/articles.json').articles) PAGES.push(`articles/${a.atlas_id}/index.html`);
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const index = json('data/search.json').papers;

// Places on each page: ids in the HTML, plus the ones scripts add from data.
const places = new Map(PAGES.map(p => [p, new Set([...read(p).matchAll(/\sid="([^"]+)"/g)].map(m => m[1]))]));
const papers = json('data/papers.json');
for (const p of papers.papers) places.get('library.html').add(p.id);
for (const e of papers.eras) places.get('library.html').add('chapter-' + e.id);
for (const r of json('data/research.json')) places.get('research/index.html').add('research-' + slug(r.title));
for (const r of index) if (r.kind === 'Glossary') places.get('academy/index.html').add(r.id);

function check(href, from) {
  const u = new URL(href, 'https://x.test/' + from);
  if (u.origin !== 'https://x.test') return;
  let path = decodeURIComponent(u.pathname.slice(1));
  if (!path || path.endsWith('/')) path += 'index.html';
  assert.ok(existsSync(new URL(path, root)), `${from}: ${href} has no page`);
  if (u.hash && places.has(path)) assert.ok(places.get(path).has(u.hash.slice(1)), `${from}: ${href} has no such place`);
}
const links = html => [...html.replace(/<script>[\s\S]*?<\/script>/g, '').matchAll(/<(?:a|link)\b[^>]*\shref="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&'));

test('internal links resolve on every page', () => {
  for (const p of PAGES) for (const href of links(read(p))) check(href, p);
});
test('every page has the same three-item menu, the Ask Atlas icon and a link to the contents page', () => {
  for (const p of PAGES) {
    const nav = read(p).match(/<nav class="site-nav"[\s\S]*?<\/nav>/g);
    assert.equal(nav?.length, 1, p);
    assert.deepEqual([...nav[0].match(/<div class="links">([\s\S]*?)<\/div>/)[1].matchAll(/>([^<]+)<\/a>/g)].map(m => m[1]), ['Learn AI', 'AI Policy', 'Resources'], p);
    assert.match(nav[0], /aria-label="Ask Atlas, the AI assistant"/, p);
    assert.match(read(p), /contents\/">Contents and A–Z index</, p);
  }
});
test('links to sections that used to be on the home page still lead somewhere', () => {
  const moved = JSON.parse(read('index.html').match(/var moved=(\{.*?\});/)[1]);
  assert.deepEqual(Object.keys(moved).sort(), ['agents', 'compute', 'desk', 'economics', 'future', 'history', 'intro', 'listen', 'models', 'policy']);
  for (const to of Object.values(moved)) check(to, 'index.html');
});
test('every search record leads to a real place', () => {
  for (const r of index) check(r.site_url.replace('https://virajparikh.github.io/ai-atlas/', '/'), 'index.html');
});
test('the A–Z index lists every paper, policy record, term and podcast', () => {
  const az = new Set(links(read('contents/index.html')));
  for (const r of index) if (r.kind !== 'Topic' && r.kind !== 'Lesson') assert.ok(az.has(r.site_url.replace('https://virajparikh.github.io/ai-atlas/', '../')), r.id);
});
test('ids are unique on each page', () => {
  for (const p of PAGES) { const ids = [...read(p).matchAll(/\sid="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length, p); }
});
