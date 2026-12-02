# Log table and ledger

## docs/kiro/log.md, spec table

One row per spec. Columns, in order:

Spec | Kind | Requirements | Criteria | Properties | Tasks | Tasks done | Property tests run | Counterexamples found | Findings of Analyze Requirements | Requirements changed in review | Credits | Commits

- Take counts from the spec's files and from the evidence file in `docs/kiro/evidence/`, not from memory.
- "Counterexamples found" comes from the evidence file. Write 0 only if the output shows none.
- Credits and Commits: fill only what is known. Commits are mine; leave the cell empty if the commit does not exist yet and say so.
- A task removed from `tasks.md` needs a line in the sitting table above (the first table) that says why.

## docs/kiro/ledger.csv

Header: `date,surface,model,what,credits,minutes`

- Add one line per sitting spent on the spec. Take them from the first table of `log.md`.
- Leave `credits` or `minutes` empty when not known. Quote any field that contains a comma.
- Append only. Do not edit existing lines.
