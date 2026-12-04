# Closed branches review

Scope: requirement 6 of `docs/research/acceptance.md`, read for the accounts-table rows, and `tests/acceptance/closed-branches/closed-branches.test.ts`.

| # | Location (file and line) | Evidence (the lines, quoted) | Trigger (the input or situation that makes it go wrong) | Consequence (what the user sees or which result is wrong) | Breaks (criterion, property or rule) | Suggested fix | Decision |
|---|---|---|---|---|---|---|---|
| 1 | `src/page/dom.ts:116-145`; `src/answer/answer.ts:69-104` | `const outcome = computeAnswer(... state.offices, ...)` is evaluated before `computeClosed(...)`. `computeAnswer` selects every `o` for which `if (!o.openFullService) continue;` does not continue; it receives no closing events and excludes no office number. | A saved offices record marks an office as open and full-service, while a saved closing record for the same tied institution and office number records that branch as closed within the requested reach. | The account answer offers that branch address, while the closed-branches section can also show the same address struck out. | Requirement 6: a branch recorded closed within reach must not be offered. | Compute the in-reach tied closing office numbers before forming the account answer, and pass them to the answer calculation so it excludes matching office numbers. Add a non-frozen test with a matching open-office and closing record that asserts the address is absent from the offered account. | |

The locked acceptance test has named checks for each listed branch being struck out, dated, and not offered. No other finding was identified within the requested scope. The tests were read and not run.

Criteria checked: 1. Properties checked: 0.
Findings: 1.
