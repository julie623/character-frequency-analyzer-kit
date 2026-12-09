import test from 'node:test';
import assert from 'node:assert/strict';

import {
  countCharacters,
  countCodePoints,
  relativeFrequencies,
  entropy,
  mergeCounts,
  formatCounts,
} from '../src/index.js';

test('countCharacters counts each code point once', () => {
  const counts = countCharacters('aab');
  assert.equal(counts.get('a'.codePointAt(0)), 2);
  assert.equal(counts.get('b'.codePointAt(0)), 1);
  assert.equal(counts.size, 2);
});

test('countCharacters treats an astral emoji as one code point', () => {
  // U+1F600 is a surrogate pair in UTF-16; a naive .length loop would see 2.
  const counts = countCharacters('\u{1F600}');
  assert.equal(counts.size, 1);
  assert.equal(counts.get(0x1f600), 1);
});

test('countCharacters preserves first-seen insertion order', () => {
  const counts = countCharacters('ba');
  assert.deepEqual([...counts.keys()], ['b'.codePointAt(0), 'a'.codePointAt(0)]);
});

test('countCharacters rejects non-strings', () => {
  assert.throws(() => countCharacters(42), TypeError);
  assert.throws(() => countCharacters(null), TypeError);
});

test('countCodePoints keys by the code point string', () => {
  const counts = countCodePoints('aab');
  assert.equal(counts.get('a'), 2);
  assert.equal(counts.get('b'), 1);
});

test('countCodePoints handles the empty string', () => {
  assert.equal(countCodePoints('').size, 0);
});

test('relativeFrequencies normalises counts', () => {
  const freqs = relativeFrequencies(countCharacters('aab'));
  assert.equal(freqs.get('a'.codePointAt(0)), 2 / 3);
  assert.equal(freqs.get('b'.codePointAt(0)), 1 / 3);
});

test('relativeFrequencies of an empty map is empty', () => {
  assert.equal(relativeFrequencies(new Map()).size, 0);
});

test('relativeFrequencies of all-zero counts is all zero', () => {
  const freqs = relativeFrequencies(new Map([['a', 0], ['b', 0]]));
  assert.equal(freqs.get('a'), 0);
  assert.equal(freqs.get('b'), 0);
});

test('relativeFrequencies rejects negative or fractional counts', () => {
  assert.throws(() => relativeFrequencies(new Map([['a', -1]])), RangeError);
  assert.throws(() => relativeFrequencies(new Map([['a', 1.5]])), RangeError);
});

test('entropy of a uniform two-symbol distribution is one bit', () => {
  const h = entropy(new Map([['a', 1], ['b', 1]]));
  assert.ok(Math.abs(h - 1) < 1e-12, `expected ~1, got ${h}`);
});

test('entropy of a single symbol is zero', () => {
  assert.equal(entropy(new Map([['a', 5]])), 0);
});

test('entropy of an empty distribution is zero', () => {
  assert.equal(entropy(new Map()), 0);
});

test('entropy ignores zero-count symbols', () => {
  const h = entropy(new Map([['a', 1], ['b', 1], ['c', 0]]));
  assert.ok(Math.abs(h - 1) < 1e-12, `expected ~1, got ${h}`);
});

test('mergeCounts sums overlapping keys and keeps distinct key types apart', () => {
  const a = new Map([[1, 2], ['x', 1]]);
  const b = new Map([[1, 3], ['x', 4]]);
  const merged = mergeCounts([a, b]);
  assert.equal(merged.get(1), 5);
  assert.equal(merged.get('x'), 5);
  assert.equal(merged.size, 2);
});

test('mergeCounts of no maps is empty and does not mutate inputs', () => {
  const a = new Map([[1, 2]]);
  assert.equal(mergeCounts([]).size, 0);
  mergeCounts([a]);
  assert.equal(a.get(1), 2);
});

test('formatCounts sorts by descending count then key', () => {
  const counts = new Map([['b', 1], ['a', 3], ['c', 1]]);
  // 'b' and 'c' tie at 1, so 'b' comes before 'c' by string order.
  assert.equal(formatCounts(counts), 'a\t3\nb\t1\nc\t1\n');
});

test('formatCounts on an empty map is the empty string', () => {
  assert.equal(formatCounts(new Map()), '');
});

test('full pipeline: counts, frequencies, entropy', () => {
  const counts = countCharacters('mississippi');
  const freqs = relativeFrequencies(counts);
  let sum = 0;
  for (const p of freqs.values()) sum += p;
  assert.ok(Math.abs(sum - 1) < 1e-12, `frequencies should sum to 1, got ${sum}`);
  const h = entropy(counts);
  assert.ok(h > 0 && h < Math.log2(4));
});
