import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from '../scripts/build_search.mjs';
import {normalizePapers,buildIndex,search} from '../docs/ask/retrieval.js';
const root=new URL('../docs/',import.meta.url);
const paths=["data/papers.json","data/policy.json","data/articles.json","index.html","academy/index.html","academy/academy.js","changelog.html"];
const corpus=build(Object.fromEntries(paths.map(p=>[p,readFileSync(new URL(p,root),'utf8')])));
const index=buildIndex(normalizePapers(corpus));
test('public index deterministically rebuilds and all IDs are unique',()=>{
 assert.deepEqual(corpus,JSON.parse(readFileSync(new URL('data/search.json',root),'utf8')));
 assert.equal(new Set(corpus.papers.map(p=>p.id)).size,corpus.papers.length);
 for(const p of corpus.papers){assert.ok(p.site_url.startsWith('https://virajparikh.github.io/ai-atlas/'));assert.ok(p.title);}
});
test('Amodei primary essay is discoverable in top five',()=>{
 assert.ok(search(index,'Dario Amodei recursive self-improvement',5).some(h=>h.paper.url==='https://darioamodei.com/post/we-must-pace-the-frontier-part-2'));
});
test('global search includes multiple educational formats',()=>{
 for(const type of ['Paper','Policy','Topic','Lesson','Podcast','Glossary'])assert.ok(corpus.papers.some(p=>p.kind===type));
 assert.ok(search(index,'MCP',10).some(h=>h.paper.id==='glossary-mcp'));
});
test('research IDs match generated card anchors and original sources are HTTPS',()=>{
 for(const p of corpus.papers.filter(p=>p.id.startsWith('research-'))){
  assert.ok(p.site_url.endsWith('#'+p.id));assert.ok(p.url.startsWith('https://'));
 }
});

test('both frontier-pacing essays are indexed with distinct primary URLs and anchors',()=>{
 const entries=corpus.papers.filter(p=>p.title.includes('We Must Pace the Frontier'));
 assert.equal(entries.length,2);
 for(const [part,date,url] of [[1,'2026-09','https://darioamodei.com/post/we-must-pace-the-frontier'],[2,'2026-11','https://darioamodei.com/post/we-must-pace-the-frontier-part-2']]){
  const entry=entries.find(p=>p.title.endsWith('Part '+part));
  assert.equal(entry.date,date);assert.equal(entry.url,url);assert.ok(entry.site_url.endsWith('-part-'+part));
 }
 assert.ok(search(index,'Dario Amodei We Must Pace the Frontier Part 1',10).some(h=>h.paper.url==='https://darioamodei.com/post/we-must-pace-the-frontier'));
});
