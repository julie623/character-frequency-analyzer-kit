// Public surface of character-frequency-analyzer-kit.
// Everything callers need is re-exported here so the package can be imported
// as a single entry point without reaching into internal modules.

export {
  countCharacters,
  countCodePoints,
  relativeFrequencies,
  entropy,
  mergeCounts,
  formatCounts,
} from './core.js';
