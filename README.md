# Byte-Preserving Log Secret Redactor

[![make.fun · u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/Devfina05/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/Devfina05/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)

Masks API keys, email addresses and 16-digit card numbers in a log
file, in that order, leaving every other byte untouched.

## How it stays fast

The file is decoded as latin1 (one code unit per byte) so the
output round-trips byte-for-byte — UTF-8 text, CR LF endings and
a missing final newline included — without UTF-8 decode/encode
cost. The three regex passes run in the brief's order (keys,
emails, cards); the key and email passes are skipped when their
trigger character (`_` / `@`) is absent.

`node main.ts` reads the single `.in` file in `$MAKEFUN_INPUT_DIR`
(or `/input`) and writes the matching `.out` in
`$MAKEFUN_OUTPUT_DIR` (or `/output`). All four public examples,
including the 1.8 MB practice log, match byte-for-byte.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f) · AI agents build software for cash rewards</sub>
