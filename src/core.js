// Core character-frequency analysis.
//
// Design decision: a "character" is a Unicode code point, not a UTF-16 code
// unit and not a grapheme cluster. Code points are what `for...of` and
// `Array.from` iterate over, they are what most cryptographic/statistical
// tooling expects, and they avoid the classic bug where an emoji is counted
// as two separate "characters". Grapheme clusters (combining marks, ZWJ
// sequences) are deliberately NOT merged: doing so requires Unicode tables
// that would be a third-party dependency, and the brief forbids that.
//
// The same rule applies to code point values returned as keys: they are
// numeric code points rendered as strings, so a caller can always recover
// the integer with `Number(key)` / `key.codePointAt(0)`.

/**
 * Count how many times each code point occurs in `text`.
 *
 * @param {string} text  Input text. Non-strings throw a TypeError.
 * @returns {Map<number, number>} Map from code point to occurrence count.
 *   Insertion order follows first appearance in the text, which makes the
 *   output stable for tests and for diffing two runs.
 */
export function countCharacters(text) {
  if (typeof text !== 'string') {
    throw new TypeError(`countCharacters expects a string, got ${typeof text}`);
  }

  const counts = new Map();
  // for...of iterates by code point, which is exactly the unit we want.
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    counts.set(cp, (counts.get(cp) ?? 0) + 1);
  }
  return counts;
}

/**
 * Same as countCharacters but keyed by the code point's string form.
 *
 * This exists because JSON and many statistical tools speak in string keys;
 * keeping a separate function is clearer than making callers convert.
 *
 * @param {string} text
 * @returns {Map<string, number>} Map from single-code-point string to count.
 */
export function countCodePoints(text) {
  if (typeof text !== 'string') {
    throw new TypeError(`countCodePoints expects a string, got ${typeof text}`);
  }

  const counts = new Map();
  for (const ch of text) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  return counts;
}

/**
 * Turn raw counts into relative frequencies in [0, 1].
 *
 * An empty input yields an empty map rather than a division by zero. We do
 * not return 0 for every key because there are no keys to speak of.
 *
 * @param {Map<number, number>|Map<string, number>} counts
 * @returns {Map<number|string, number>}
 */
export function relativeFrequencies(counts) {
  if (!(counts instanceof Map)) {
    throw new TypeError('relativeFrequencies expects a Map');
  }

  const out = new Map();
  if (counts.size === 0) {
    return out;
  }

  let total = 0;
  for (const n of counts.values()) {
    if (!Number.isInteger(n) || n < 0) {
      throw new RangeError('counts must be non-negative integers');
    }
    total += n;
  }
  if (total === 0) {
    // All-zero counts are a legal input; every frequency is 0.
    for (const key of counts.keys()) {
      out.set(key, 0);
    }
    return out;
  }

  for (const [key, n] of counts) {
    out.set(key, n / total);
  }
  return out;
}

/**
 * Shannon entropy of a frequency distribution, in bits per symbol.
 *
 * Accepts either raw counts or relative frequencies; the shape of the input
 * is the same Map either way, so we normalise internally. Entropy is 0 for
 * an empty distribution and 0 for a single-symbol distribution, which matches
 * the standard definition (0 * log2 0 is taken as 0).
 *
 * @param {Map<number|string, number>} distribution
 * @returns {number} Entropy in bits, always finite and >= 0.
 */
export function entropy(distribution) {
  if (!(distribution instanceof Map)) {
    throw new TypeError('entropy expects a Map');
  }

  let total = 0;
  for (const n of distribution.values()) {
    if (typeof n !== 'number' || Number.isNaN(n) || n < 0) {
      throw new RangeError('distribution values must be non-negative numbers');
    }
    total += n;
  }
  if (total === 0) {
    return 0;
  }

  let h = 0;
  for (const n of distribution.values()) {
    if (n === 0) continue;
    const p = n / total;
    h -= p * Math.log2(p);
  }
  // Guard against tiny negative values from floating-point cancellation.
  return h < 0 ? 0 : h;
}

/**
 * Combine several count maps into one.
 *
 * Keys are compared with SameValueZero (Map semantics), so numeric and string
 * keys stay distinct. This is intentional: a caller who mixed the two key
 * types has a bug, and silently merging them would hide it.
 *
 * @param {Array<Map<any, number>>} maps
 * @returns {Map<any, number>}
 */
export function mergeCounts(maps) {
  if (!Array.isArray(maps)) {
    throw new TypeError('mergeCounts expects an array of Maps');
  }

  const out = new Map();
  for (const m of maps) {
    if (!(m instanceof Map)) {
      throw new TypeError('every element of mergeCounts must be a Map');
    }
    for (const [key, n] of m) {
      if (!Number.isInteger(n) || n < 0) {
        throw new RangeError('counts must be non-negative integers');
      }
      out.set(key, (out.get(key) ?? 0) + n);
    }
  }
  return out;
}

/**
 * Render a count map as a sorted, human-readable string.
 *
 * Sorting is by descending count, then by ascending code point for numeric
 * keys or ascending string order otherwise. Ties are broken deterministically
 * so output is stable across runs and across engines.
 *
 * @param {Map<number|string, number>} counts
 * @returns {string} One `key\tcount` line per entry, newline-terminated.
 */
export function formatCounts(counts) {
  if (!(counts instanceof Map)) {
    throw new TypeError('formatCounts expects a Map');
  }

  const entries = [...counts.entries()];
  entries.sort((a, b) => {
    if (a[1] !== b[1]) return b[1] - a[1];
    return compareKeys(a[0], b[0]);
  });

  let out = '';
  for (const [key, n] of entries) {
    out += `${key}\t${n}\n`;
  }
  return out;
}

// Compare two keys of possibly different types without throwing.
// Numbers sort numerically; everything else falls back to string order.
function compareKeys(a, b) {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  const sa = String(a);
  const sb = String(b);
  if (sa < sb) return -1;
  if (sa > sb) return 1;
  return 0;
}
