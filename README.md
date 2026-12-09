# character-frequency-analyzer-kit

Counts how often each Unicode code point appears in a text body and derives the
statistics (relative frequencies, Shannon entropy) that cryptographic and
statistical analysis usually needs next.

## Usage

```js
import {
  countCharacters,
  relativeFrequencies,
  entropy,
  mergeCounts,
  formatCounts,
} from 'character-frequency-analyzer-kit';

const counts = countCharacters('mississippi');
// Map { 109 => 1, 105 => 4, 115 => 4, 112 => 2 }

const freqs = relativeFrequencies(counts);
// Map { 109 => 0.0909..., 105 => 0.3636..., 115 => 0.3636..., 112 => 0.1818... }

entropy(counts); // ~1.72 bits per symbol

formatCounts(counts);
// 'i\t4\ns\t4\np\t2\nm\t1\n'

mergeCounts([countCharacters('ab'), countCharacters('ac')]);
// Map { 97 => 2, 98 => 1, 99 => 1 }
```

`countCharacters` returns a `Map<number, number>` keyed by numeric code point.
`countCodePoints` is the same operation keyed by the single-code-point string,
for callers that want JSON-friendly keys. `relativeFrequencies` and `entropy`
accept either shape.

## Why this exists

The problem is narrow: given a string, produce a frequency table that is safe
to feed into statistical or cryptographic code. The usual bugs are counting
UTF-16 code units instead of code points (so emoji and many CJK characters are
split), and losing determinism when ties need to be broken.

I picked **code points as the unit of counting**. The alternative, grapheme
clusters, would merge combining marks and ZWJ sequences into one visible glyph,
which is what a human perceives — but it requires Unicode segmentation tables,
and this library has zero third-party dependencies. Code points are also what
most statistical and cryptographic tooling already assumes. The trade-off is
that `e` + combining acute accent is two entries here, not one.

Ties in `formatCounts` are broken by key (numeric code point order for numeric
keys, string order otherwise), so the output is byte-for-byte stable across
runs and engines.

## The awkward edge

Keys are compared with `Map` semantics, so the number `1` and the string `'1'`
are distinct entries in `mergeCounts`. This is deliberate: mixing the two key
types in one table is almost always a caller bug, and silently merging them
would hide it. Pick one key type per table.

`relativeFrequencies` on an all-zero count map returns a map of zeros rather
than throwing, and on an empty map returns an empty map. `entropy` treats
`0 * log2 0` as `0`, so a single-symbol distribution has entropy `0`.
