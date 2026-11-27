# Tuning log

## 1. All test tasks tagged as optional (P7)

* What happened: When Kiro generated the practice task list (8 tasks, 23 sub-tasks, 3 checkpoints), every one of the 17 test tasks—13 property tests plus 4 standard unit, example, and screen tests—was marked optional with `[ ]*`. Kiro didn't check with me first; it just mentioned the tests were marked optional and noted that starred items could be skipped to get an MVP out quicker. Triggering `"Run all"` with `"Run required tasks"` would have bypassed the entire test suite.
* What I changed: I told Kiro to make every test task mandatory. It cleared the `*` off all 17 items and left the rest of the list untouched.
* Did it happen again? Not yet — practice only covered one spec. (Check the first task list in Part 7 for `[ ]*` on test tasks.)

## 2. Design introduced unrequested behavior (P6)

* What happened: Where the requirements didn't specify a detail, the design filled it in on its own—for instance, adding a `"total too large"` error that wasn't asked for anywhere. If I let that through, the code ends up enforcing behavior that was never approved or documented in the requirements.
* What I changed: Any new behavior the design introduces goes back into `requirements.md` before I let Kiro generate the task list.
* Did it happen again? Not yet — practice only covered one spec. (Check when the first design is drafted in Part 7.)

## 3. False property caught by hand (P6)

* What happened: Of the five properties I brought into the practice, one turned out to violate the practice's own rules. I only spotted it after working through a small example on paper. If a property is wrong, the test built from it won't actually verify the real rules.
* What I changed: My review checklist now includes checking every property manually against a small case before running tasks, and I follow that step.
* Did it happen again? Not yet — practice only covered one spec. (Check during manual property verification before running the first tasks in Part 7.)

## 4. Supervised mode did not pause for file approval (P2, P4)

* What happened: Supervised mode is supposed to pause after every edit so I can approve or reject changes instead of letting files get modified without my sign-off. Two separate issues showed up:
   * P2 (steering): After the steering step, the mode menu switched to read `"Accept file changes"` instead of Supervised.
   * P4 (spec chat): Kiro wrote `requirements.md` without stopping for approval and only showed a bar with `"2 files changed"`, `"View changes"`, and `"Revert changes"`.
* What I changed: I now verify the active mode whenever I open a new chat, inspect diffs through `"View changes"`, and commit after every run.
* Did it happen again? Not yet — practice only covered one spec. (Check in the first Part 6 chat that modifies files.)