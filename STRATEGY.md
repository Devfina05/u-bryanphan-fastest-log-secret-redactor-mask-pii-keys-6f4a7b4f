# Strategy — Byte-Preserving Log Secret Redactor

Least CPU wins among entries that pass every hidden test, and
answers are compared byte-for-byte. The design spends effort
only where the brief forces it:

- Order is semantics: keys first, emails on the key-masked text,
  cards last, because each replacement is visible to the next
  pass (a key inside an email kills the email; a card glued to
  an email becomes matchable once the email is masked). A single
  combined pass would get those cases wrong.
- latin1 in, latin1 out: one code unit per byte, so untouched
  bytes — UTF-8 sequences, CR LF, no trailing newline — survive
  exactly, and the ASCII-only patterns plus ASCII \b/\d match
  identically to the UTF-8 reading.
- Trigger guards: the key pass is skipped when no `_` exists
  and the email pass when no `@` exists; includes() is a native
  scan much cheaper than a fruitless regex pass. The card pass
  always runs — digits are too common for a useful guard.
- No per-line splitting, no string building by hand: three
  native replace passes over one string is the fastest shape
  V8 offers for this, and regexes are compiled once at load.
- Verified byte-for-byte against all four public examples
  (brief, edges, blank lines, 1.8 MB practice log) plus a
  hand-made case mixing an email, a pk_ key, a mixed-gap card,
  a too-short key, an IP address, UTF-8 text and a CR LF line
  with no final newline.
