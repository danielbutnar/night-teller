---
name: close-spec
description: Use when I ask to close a spec, finish a spec, wrap up a spec, get a spec ready for my commit, or do the end-of-spec steps. Not for single tasks inside a spec.
---

# Close a spec

Do the steps in order. Do not skip ahead. Never run `git commit` or `git push`.

1. Run `node .kiro/skills/close-spec/scripts/run-checks.mjs <spec>`. It runs `npm test` and `npm run accept`. Both must pass. If either fails, stop and report the failing output. If `npm run accept` says `keys file missing`, report it and change nothing.
2. The same script saves the `npm test` output to `docs/kiro/evidence/<spec>-npm-test-<date>.txt`. Report from that file how many properties, how many cases, and any counterexample. If the output does not show a number, say so. Do not estimate.
3. Use the `reviewer` agent to review the spec's code. Its review must be a file in `docs/kiro/reviews/`. Give it the spec name and the evidence file.
4. **Stop.** Every finding needs my decision, written by me in the review's Decision column as `fixed in <commit>` or `declined: <reason>`. Tell me the review file's path and wait. Continue only after I say the column is filled.
5. Run `node .kiro/skills/close-spec/scripts/check-tasks.mjs <spec>`. Every task in `tasks.md` must be ticked, or removed with a line in `docs/kiro/log.md` that says why. If any is open, list it and stop.
6. Fill the spec's row in the table of `docs/kiro/log.md` and add its lines to `docs/kiro/ledger.csv`. Columns and rules: `references/log-and-ledger.md`. Leave a cell empty when the figure is not known.
7. **Stop** and tell me the spec is ready for my commit. I make every commit myself, after my own checks.
