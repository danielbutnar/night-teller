# Review: plain-screen

I read the specification, implementation, tests, supplied `npm test` evidence, the Walk record, and the Hand_Check record. I did not run tests or use a shell. The supplied evidence at `docs/kiro/evidence/plain-screen-npm-test-2026-12-03.txt:1-11` reports exit code 0, 79 Vitest files and 516 tests passed; that is evidence from the supplied file, not a test run by this reviewer.

| # | Location (file and line) | Evidence (the lines, quoted) | Trigger (the input or situation that makes it go wrong) | Consequence (what the user sees or which result is wrong) | Breaks (criterion, property or rule) | Suggested fix | Decision |
|---|---|---|---|---|---|---|---|
| 1 | `vitest.config.mjs:5`; `.kiro/specs/plain-screen/tasks.md:288` | `vitest.config.mjs` sets `testTimeout: 30000`. The task plan says: `Requirement 14.10 sets no time limit and no test checks a time.` | Any Vitest test or property run exceeds 30 seconds. Vitest now fails it solely for elapsed time. | The suite contains a time-based test condition even though this spec expressly disallows one. It can reject a correct result when the host is busy, as the project log records happened to property tests before this global setting was added. | Requirement 14.10; working agreement test rule; scope rule, because no plain-screen task authorizes changing `vitest.config.mjs`. | Remove the global timeout change. Keep only the explicitly specified per-test timeouts where Daniel has approved them, or amend the requirement and tasks first if a project-wide runner policy is wanted. | |
| 2 | `.kiro/specs/plain-screen/tasks.md:279-285`; `tests/page-scripts.test.ts:7-39` | Task 15.2 says: `Check the untouched files with git status` and cites `13.10`. The named repository test covers only `Req 13.2`, `Req 13.7`, and `Req 13.8`; no named test covers 13.10. | An existing module owned by `postcode-answer` or `account-join`, other than the specifically allowed wording change, is modified while implementing or later maintaining this page. `npm test` can still pass. | A regression or unapproved scope change in the answer, join, readers, or acceptance code has no named automated check for this criterion. The manual checkpoint does not meet the working agreement requirement that every cited acceptance criterion has a named test. | Requirement 13.10; working agreement Done means 3 and Tests rule. | Add a named scope-integrity test based on an approved manifest of the unchanged files, or explicitly amend the requirement to make this a Daniel-performed manual check and remove its claim of test coverage. | |

Notes

- I found named example or property coverage for the other acceptance criteria and all 17 design properties. The properties use `fast-check` and meet the specified 100- or 1,000-run minimums where the design requires them.
- The Walk at `docs/kiro/evidence/walk-plain-screen-2026-12-03-4.md` precedes the Hand_Check recorded in `docs/kiro/log.md:59`. The Hand_Check records both required postcodes, source dates, disclaimer, no links, and demo-path step 2 plus part of step 6.
- A scoped test-search request was refused by the `Guard the keys` hook because it could not read the event. I did not retry it or work around the refusal.

Checked 135 acceptance criteria and 17 correctness properties.
Found 2 findings.
