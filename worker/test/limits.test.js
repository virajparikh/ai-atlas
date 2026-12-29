import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

test('wrong passcode guesses are rate limited', async () => {
  let left = 2;
  const env = { ACCESS_MODE: 'private', ASK_PASSCODE: 'letmein', RATE_LIMITER: { limit: async () => ({ success: left-- > 0 }) } };
  const guess = async () => (await worker.fetch(new Request('https://w.test/api/ask', { method: 'POST', headers: { 'X-Atlas-Passcode': 'nope' }, body: '{}' }), env)).status;
  assert.deepEqual([await guess(), await guess(), await guess()], [401, 401, 429]);
});
