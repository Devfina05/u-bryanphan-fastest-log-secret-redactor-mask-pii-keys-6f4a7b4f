// Fastest log secret redactor: mask API keys, emails, card numbers.
//
// Strategy, written for least CPU on multi-megabyte logs:
//  * Read the file once and decode it as latin1. Every byte maps to
//    exactly one code unit, so writing the result back as latin1
//    reproduces the untouched bytes exactly — including UTF-8
//    sequences, CR LF line ends and a missing final newline. The
//    three patterns only name ASCII characters, and JavaScript's \b
//    and \d without the u flag are ASCII-only too, so matching on
//    the latin1 view gives the same matches as matching on the
//    decoded UTF-8 text, without paying for UTF-8 decode/encode.
//  * Apply the passes in the brief's order — keys, then emails on
//    the key-masked text, then cards on the email-masked text —
//    because earlier replacements are visible to later passes.
//  * Skip a pass whose trigger character cannot appear: keys need
//    an underscore, emails need an at-sign. includes() is a fast
//    native scan, far cheaper than a regex pass that finds nothing.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const KEY_RE = /(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const CARD_RE = /\b(?:\d{4}[- ]?){3}\d{4}\b/g;

function redact(text) {
  if (text.includes('_')) text = text.replace(KEY_RE, '[KEY]');
  if (text.includes('@')) text = text.replace(EMAIL_RE, '[EMAIL]');
  // Cards are the one pass with no cheap trigger character, and
  // digits are everywhere in logs, so this pass always runs.
  return text.replace(CARD_RE, '[CARD]');
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir).find((f) => f.endsWith('.in'));
const raw = readFileSync(join(inDir, name), 'latin1');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, name.slice(0, -3) + '.out'), redact(raw), 'latin1');
