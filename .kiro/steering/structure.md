# Structure

```
.kiro/steering/        Steering files (product, tech, structure)
data/accounts/         Hand-built account data
  accounts.csv         Bank account table, with source link and date read
  trade-names.csv      Trade name to legal name map
  low-cost-rule.txt    Rule for what counts as low-cost
docs/research/         Reference pages made before the build, outside Kiro. Read, never edited.
  product.md, tech.md, decision.md, story.md, acceptance.md, core-step.md,
  three-minutes.md, kiro-surface.md, DATA-NOTE.md
  postcodes-illinois.json, postcodes-nevada.json
docs/kiro/             Notes on building with Kiro
  log.md, tuning.md, ledger.csv
  evidence/, experiments/, reviews/
README.md              User-facing description
```

## Rules
- No source directory exists yet. When adding code, create it at the top level (for example `src/`) and update this file.
- Keep data in `data/`, research and process notes in `docs/`.
- Never edit `docs/research/`, by a tool or by a shell command, not even to correct errors. It is read-only reference. Read `docs/research/acceptance.md` for what counts as done.
- Before using any figure from the research notes, check it. Some are left out or superseded by later decisions (see the D9 note in `docs/research/tech.md`).
