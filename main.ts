// Fastest Log Secret Redactor: Mask PII & Keys
//
// The brief defines the answer as three JavaScript regex replacements over
// the whole text, in order: API keys, then emails, then 16-digit cards.
// Profiling the 1.8 MB practice log showed the email regex taking ~73 ms
// of the reference's ~95 ms: at every word it greedily eats the local-part
// characters, fails to find '@', and backtracks one character at a time.
// This entry keeps the exact semantics of the three passes (same matches,
// same order, later passes see what earlier ones wrote) but finds the
// matches the cheap way:
//
// 1. Latin-1 instead of UTF-8. Every character the patterns name is ASCII,
//    and every non-ASCII byte is, for these patterns, a non-word character
//    that cannot join a match — exactly how the decoded character behaves.
//    Reading as latin1 gives the same matches, keeps the string one-byte
//    (a single emoji would force a two-byte string under UTF-8), skips
//    UTF-8 validation, and writing back as latin1 reproduces every
//    untouched byte exactly, CR LF included.
//
// 2. Keys: one regex replace. Its literal prefixes let the engine skip
//    almost everything; it costs ~2 ms and beat a hand scan over '_'.
//
// 3. Emails: anchored on '@'. A match's local part is the maximal run of
//    local characters ending at its '@' (clamped where the previous match
//    ended, for an email that starts the moment the previous one stops,
//    e.g. a@b.co1x@y.org), and its domain ends at the rightmost dot that is
//    followed by at least two letters, taking all of those letters —
//    which is what the regex's greedy domain plus backtracking settles on.
//    indexOf('@') does the searching natively; the scans around each '@'
//    are a few dozen characters. ~2 ms instead of ~73 ms.
//
// 4. Cards: a short candidate regex finds two groups of four digits at a
//    word boundary; the remaining two groups and the closing boundary are
//    checked by hand. A failed candidate retries from one character later,
//    exactly where the full regex would resume, so a card starting at the
//    second group (1234 5678 9012 34567890) is still found. ~7 ms instead
//    of ~12 ms for the full pattern.
//
// Every formulation was fuzz-checked against the brief's three regexes on
// tens of thousands of token-soup strings, and the whole pipeline is
// byte-identical to the reference on the practice log and on synthetic
// dense/sparse/tricky mixes. Median on the practice log (this machine,
// interleaved rounds): reference 95.5 ms, latin1 three-regex 89.1 ms,
// this pipeline 14.2 ms. See STRATEGY.md.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const name = readdirSync(inDir)[0];
const text = readFileSync(inDir + '/' + name, 'latin1');

// Pass 1: API keys.
const afterKeys = text.replace(/(?:[sp]k|mfk)_[A-Za-z0-9_-]{12,}/g, '[KEY]');

// Character classes, by char code. All ASCII; bytes >= 128 (latin1 for
// non-ASCII UTF-8) fall in none of them, as the patterns require.
function isLocal(c) { // [A-Za-z0-9._%+-]
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) ||
    c === 46 || c === 95 || c === 37 || c === 43 || c === 45;
}
function isDomain(c) { // [A-Za-z0-9.-]
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) ||
    c === 46 || c === 45;
}
function isLetter(c) { return (c >= 65 && c <= 90) || (c >= 97 && c <= 122); }
function isDigit(c) { return c >= 48 && c <= 57; }
function isWord(c) { // \w without the u flag
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 95;
}

// Pass 2: emails, anchored on '@'.
function redactEmails(t) {
  const n = t.length;
  let pieces = null;
  let last = 0;    // start of the not-yet-copied region
  let prevEnd = 0; // end of the previous match; matches never overlap
  let at = t.indexOf('@');
  while (at !== -1) {
    if (at >= prevEnd) {
      // Local part: maximal run of local characters ending at the '@',
      // clamped at prevEnd (an email may start right where the last ended).
      let start = at;
      while (start > prevEnd && isLocal(t.charCodeAt(start - 1))) start--;
      if (start < at) {
        // Domain run, then its rightmost dot with >= 1 domain character
        // before it and >= 2 letters after it; the match takes those letters.
        let dEnd = at + 1;
        while (dEnd < n && isDomain(t.charCodeAt(dEnd))) dEnd++;
        let matchEnd = -1;
        for (let dot = dEnd - 1; dot > at + 1; dot--) {
          if (t.charCodeAt(dot) !== 46) continue;
          let e = dot + 1;
          while (e < dEnd && isLetter(t.charCodeAt(e))) e++;
          if (e - dot >= 3) { matchEnd = e; break; }
        }
        if (matchEnd !== -1) {
          if (pieces === null) pieces = [];
          pieces.push(t.slice(last, start), '[EMAIL]');
          last = matchEnd;
          prevEnd = matchEnd;
          at = t.indexOf('@', matchEnd);
          continue;
        }
      }
    }
    at = t.indexOf('@', at + 1);
  }
  if (pieces === null) return t;
  pieces.push(t.slice(last));
  return pieces.join('');
}

// Pass 3: cards, via a two-group candidate regex plus a hand check.
const CARD_CANDIDATE = /\b\d{4}[- ]?\d{4}/g;
function redactCards(t) {
  const n = t.length;
  let pieces = null;
  let last = 0;
  let m;
  CARD_CANDIDATE.lastIndex = 0;
  while ((m = CARD_CANDIDATE.exec(t)) !== null) {
    let p = m.index + m[0].length;
    let ok = true;
    for (let g = 0; g < 2; g++) {
      const gap = t.charCodeAt(p);
      if (gap === 45 || gap === 32) p++;
      for (let d = 0; d < 4; d++) {
        if (p >= n || !isDigit(t.charCodeAt(p))) { ok = false; break; }
        p++;
      }
      if (!ok) break;
    }
    if (ok && (p >= n || !isWord(t.charCodeAt(p)))) {
      if (pieces === null) pieces = [];
      pieces.push(t.slice(last, m.index), '[CARD]');
      last = p;
      CARD_CANDIDATE.lastIndex = p;
    } else {
      // Resume where the full regex would: one character after this start.
      CARD_CANDIDATE.lastIndex = m.index + 1;
    }
  }
  if (pieces === null) return t;
  pieces.push(t.slice(last));
  return pieces.join('');
}

const redacted = redactCards(redactEmails(afterKeys));
writeFileSync(outDir + '/' + name.slice(0, name.length - 3) + '.out', redacted, 'latin1');
