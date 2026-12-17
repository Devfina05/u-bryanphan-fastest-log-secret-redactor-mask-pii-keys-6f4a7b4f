# Strategy

## What the brief fixes

The answer is three JavaScript regex replacements over the whole text, in
order — keys `/(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g` → `[KEY]`, then emails
`/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g` → `[EMAIL]`, then cards
`/\b(?:\d{4}[- ]?){3}\d{4}\b/g` → `[CARD]` — byte-for-byte, later passes
seeing what earlier ones wrote. Any faster program must produce exactly
those matches, including the awkward ones: keys inside words
(`disk_usage_bytes_total` → `di[KEY]`), a key inside an email killing the
email, an email immediately followed by a card or by another email
(`a@b.co1x@y.org` → `[EMAIL][EMAIL]`), cards starting at the second group
(`1234 5678 9012 34567890`), non-ASCII next to a match, CR LF preserved.

## Where the reference spends its time

Per-pass profile on the 1.8 MB practice log (median, this machine):
key pass 2.1 ms, **email pass 73 ms**, card pass 12 ms, decode/encode
~1 ms. The email regex is the whole game: at every word it greedily eats
local-part characters, fails to find `@`, and backtracks character by
character. The kit's timings agree that plain `replace` beats exec-rebuild,
line-by-line, and a byte scanner — but they never anchored on `@`.

## The three passes as entered

1. **Latin-1 I/O.** Every character the patterns name is ASCII; a non-ASCII
   byte is a non-word character that cannot join a match, exactly like the
   decoded character. Latin-1 keeps the string one-byte (one emoji forces
   two-byte under UTF-8), skips UTF-8 validation, and round-trips every
   untouched byte. Worth ~4% on its own (95.5 → 89.1 ms).
2. **Keys: regex replace** with the alternation folded to `(?:[sp]k|mfk)_`.
   Literal prefixes let the engine skip; a hand scan over `_` (13,948 of
   them) was slower (2.8 vs 2.1 ms).
3. **Emails: anchored on `@`.** A match's local part is the maximal run of
   local characters ending at its `@`, clamped where the previous match
   ended (the `a@b.co1x@y.org` case). Its domain ends at the rightmost dot
   with at least one domain character before it and at least two letters
   after, taking all those letters — the fixed point of the regex's greedy
   domain plus backtracking. `indexOf('@')` searches natively (4,190 `@`
   in the practice log); the scans around each are a few dozen characters.
   73 ms → ~2 ms.
4. **Cards: candidate regex + hand check.** `/\b\d{4}[- ]?\d{4}/g` finds
   two-group candidates; groups three and four and the closing word
   boundary are checked by hand, and a failed candidate resumes one
   character after its start, where the full regex would resume.
   12 ms → ~7 ms. (Three-group candidates, no-boundary candidates, and
   full-pattern exec were all slower; a per-character hand scanner was
   13.5 ms.)

## Things tried and rejected

- Atomic-group emulation for email `(?=(...))\1`: slower.
- Run-start lookbehind for email `(?<![A-Za-z0-9._%+-])`: 16 ms but wrong —
  it misses an email starting where the previous match ended. Adding an
  email-suffix allowance branch made it correct but cost 42 ms; a repair
  pass anchored on `[EMAIL]` was still wrong on chained cases.
- `\w` in place of explicit classes: dramatically slower in V8 here.
- `includes('@')` / `includes('_')` guards before passes: no gain.
- Manual key scan over `_`: slower than the regex.

## Correctness evidence

- Byte-identical to the reference outputs on all four public examples
  (brief, edges, blank lines, 1.8 MB practice).
- Byte-identical to the brief's three regexes on synthetic dense, mixed,
  sparse, and near-miss-heavy logs (~1–1.9 MB each).
- Fuzzed against the brief's regexes on token soup built from the tricky
  cases: email formulation 30,000 strings, card formulation 30,000,
  key formulation 30,000, whole pipeline 3,000 — zero differences.

## Benchmarks

Interleaved rounds, median ms per run, in-process (decode + passes +
encode), this machine:

| dataset | reference (UTF-8) | latin1 3-regex | entered |
|---|---|---|---|
| practice 1.82 MB | 95.5 | 89.1 | **14.2** |
| dense 1.47 MB | 28.6 | 29.3 | **10.2** |
| mixed 1.10 MB | 23.3 | 24.1 | **6.6** |
| sparse 0.72 MB | 17.0 | 17.0 | **3.2** |
| tricky 1.88 MB | 46.6 | 46.3 | **11.2** |

Node start-up and file I/O are common to every entry and netted out by the
null-entry control; the entered pipeline's own work is roughly 3–7× less
than the reference's, so the margin should survive grader noise. Worst
case is bounded by the `@` count and candidate count, both linear in the
input, with tiny constants; nothing here can backtrack.
