import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizePapers, buildIndex, search, paperToText, bestSnippet } from '../../docs/ask/retrieval.js';

const data = JSON.parse(readFileSync(new URL('./fixtures/papers.json', import.meta.url)));
const papers = normalizePapers(data);
const index = buildIndex(papers);

test('normalizes the library format and tolerates missing fields', () => {
  assert.equal(papers.length, 5);
  assert.deepEqual(normalizePapers([{ title: 'X Y' }])[0].authors, []);
  assert.equal(normalizePapers([{ title: 'No Id Here' }])[0].id, 'no-id-here');
  assert.equal(normalizePapers(null).length, 0);
});

test('search ranks the obvious paper first', () => {
  assert.equal(search(index, 'what is the transformer attention?')[0].paper.id, 'attention-is-all-you-need');
  assert.equal(search(index, 'GPUs and the deep learning boom')[0].paper.id, 'imagenet-alexnet');
  assert.equal(search(index, 'how does ChatGPT follow instructions')[0].paper.id, 'instructgpt');
  assert.equal(search(index, 'paper from 2020 about compute')[0].paper.id, 'scaling-laws');
  assert.equal(search(index, 'zzzz qqqq').length, 0);
});

test('paper text is deterministic and labels verbatim vs editorial text', () => {
  const t = paperToText(papers[0]);
  assert.equal(t, paperToText(papers[0]));
  assert.match(t, /<paper id="attention-is-all-you-need">/);
  assert.match(t, /Atlas summary:/);
  assert.doesNotMatch(t, /Abstract \(verbatim\)/); // null abstract is omitted, never faked
});

test('snippet picks a relevant sentence', () => {
  assert.match(bestSnippet(papers[2], 'compute investors'), /compute/);
});

test('carries era titles and the policy angle into the model text', () => {
  const [p] = normalizePapers({ eras: [{ id: 'origins', title: 'The dream of a thinking machine' }], papers: [{ id: 'x', title: 'X', era: 'origins', policy_angle: 'Shapes liability debates.', also_see: ['y'] }] });
  const t = paperToText(p);
  assert.match(t, /Era: The dream of a thinking machine \(origins\)/);
  assert.match(t, /Policy and regulation angle: Shapes liability debates\./);
  assert.match(t, /Related papers: y/);
});
