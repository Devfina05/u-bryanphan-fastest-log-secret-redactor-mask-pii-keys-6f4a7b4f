# Verification

Ran `main.ts` itself against all four public examples from the kit
(ex1-brief, ex2-edges, ex3-blank-lines and the 1.8 MB p1-practice) with
`MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` pointing at scratch
directories. Every output was byte-identical to the kit's reference
output (`cmp` clean), including the practice file. Earlier bench work in
the work directory also fuzzed the pipeline against the brief's three
regexes with zero diffs and measured it far faster than the plain
three-regex reference on the practice input. Entry file unchanged in
this commit.
