import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowHit } from './rate-limit.ts';

test('five hits per window per key, then refused until the window has passed', () => {
  const store = new Map<string, number[]>();
  const hits = [0, 1, 2, 3, 4, 5].map((i) => allowHit(store, 'a', i * 1000));
  assert.deepEqual(hits, [true, true, true, true, true, false]);
  assert.equal(allowHit(store, 'b', 6000), true, 'another visitor is not affected');
  assert.equal(allowHit(store, 'a', 10 * 60_000 + 1000), true, 'the oldest hit has left the window');
});
