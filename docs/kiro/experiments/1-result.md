# Experiment 1: building from a spec, or by chat alone, on the same feature. The result

The plan is `docs/kiro/experiments/1-plan.md`, committed at `1901a3b` (4 December 2026, 12:04:44) before either arm ran, with its list filled at `3e18cb7`. It stays as committed. The yardstick is the acceptance tests in `tests/acceptance/closed-branches/`, locked at `b9490f5`. The steering's names were replaced after the lock and before either arm ran, so both arms were cut from `f0e16cd` (13:10:39), the commit after the lock that the plan's "its commit after the lock" names.

Both arms ran through Kiro's command line (`kiro-cli chat --v3 --no-interactive`, model auto), from the same brief (`docs/kiro/briefs/closed-branches.md`), each in a git worktree of its own. This file was written outside Kiro, from the build log, the runs' saved output under `docs/kiro/evidence/` and the two reviews. It reports one feature and one run of each arm, and claims nothing beyond that.

| Arm | Branch | How it ran | End |
|---|---|---|---|
| A, the spec | `closed-branches-spec` | spec mode (`--mode spec`, `/spec new`), one phase per run with a review between: requirements, design, tasks; then the tasks in two prompts in the default mode; 6 runs | `6e40308` (15:25:19); review `c22a3b3` |
| B, the chat | `closed-branches-chat` | the Default agent, one chat, the brief with its first sentence left out and "Build" in place of "Generate the spec for"; 1 run | `50bd5bf` (16:11:48); review `d77155c` |

## The build: what the records show about each arm's code

**Where the arms are equal.**
- The yardstick: both pass the locked tests, 17 of 17, at their first stop. Each was run outside Kiro on the arm's branch with the acceptance runner's own Vitest options and no key data, because the shell guard refuses any command of Kiro's that names `tests/acceptance`.
- Both arms' full `npm test` passes, and both type-check clean.
- Neither arm loosened a test of the yardstick; neither changed `tests/acceptance/`.
- Neither has a Walk or a Hand_Check yet; both READMEs say "not run" for the closed branches.

**The review, given only the criteria** (the project's reviewer agent, `--agent reviewer`, one new chat per branch, the same prompt, told to read requirement 6 of `docs/research/acceptance.md` and the locked tests only, and no spec, design or tasks file):
- **Arm A, one finding** (`docs/kiro/reviews/closed-branches-arm-a-2026-12-04.md`): `src/page/dom.ts` computes the answer before the closings, and the answer receives no closing events. So a branch that the saved offices file records as open and full-service, and the saved closings record as closed within reach, would be offered, while the same address is also shown struck out. That breaks requirement 6 ("never offered as the branch of an account"). The suggested fix: pass the in-reach closed office numbers to the answer and exclude them, with a test of a matching open office and closing. None of the four addresses of the locked tests is such a case (arm A's design phase compared them with the 403 saved offices and found no shared address), which is why the locked tests pass on arm A.
- **Arm B, no finding** (`docs/kiro/reviews/closed-branches-arm-b-2026-12-04.md`): it removes the closed office numbers before the answer is computed.
- On this record, **arm B's build is the better one on requirement 6**: the case the review names is open in arm A and closed in arm B.

**The tests each arm wrote.**
- Arm A's branch holds 664 Vitest tests, arm B's 612 (the Node tests are 515 in both). Arm A's new files include 26 feature files (modules and tests) against arm B's 15.
- Arm A's property tests found one counterexample: one failed on a register field whose institution name was `"km "`; Kiro narrowed the test to the system's own text and kept the input as an example test (`tests/closings-render.test.ts`, lines 113 to 121, as `'km'`). Arm B reported none.
- On this record, **arm A tested more**: more tests, and one input its own property tests found. Whether its tests cover more of the requirement is not measured here; the review above found a case they miss.

**Files changed outside the feature** (the files the arm's commits changed since `f0e16cd`, other than its new feature files, its spec folder, and the build log, hook log, evidence and reviews):
- Arm A, 14: `.kiro/specs/plain-screen/requirements.md`, `.kiro/steering/structure.md`, `README.md`, `src/page/dom.ts`, `src/page/loading.ts`, `src/page/view-model.ts`, and eight tests under `tests/page-*`.
- Arm B, 11: `.kiro/steering/structure.md`, `README.md`, `src/page/dom.ts`, `src/page/loading.ts`, `src/page/view-model.ts`, and six tests under `tests/page-*` (its two new files `src/page/closed-attach.ts` and `src/page/render-closed.ts` are counted as feature files).

**A proof.** A Lean proof that could tell the two arms' offering rules apart is the Lean lane's work, and is pending.

## The cost

- Credits are the command line's own figure for each run (`meteringUsage` in its `--output-format stream-json` output); the plan names the dashboard, and the command line's figure is the one recorded run by run.
- Arm A, the spec: 87.61 credits. The spec took 33.88 (requirements 1.55 and 7.25, design 21.56, tasks 3.52); the code took 53.74 (52.78 and 0.96).
- Arm B, the chat: 26.37 credits, in one run.
- The reviews cost 4.87 (A) and 3.52 (B), outside these figures.
- What the extra bought, as the records show it: a written requirements, design and task list that the project's plan reviewed and answered at each gate (the five questions of the first run, the ten of the requirements, the three of the design); more tests (664 against 612) and one counterexample. It did not buy a cleaner result on requirement 6: the one review finding is in arm A.
- Follow-up prompts until the yardstick passed: none in either arm (arm A after its phase gates; arm B used 0 of the 5 the plan allowed).

## How the arms differed, besides the method

1. In the chat arm, Kiro wrote a spec of its own without being asked: `requirements.md`, `design.md` and `tasks.md` under `.kiro/specs/closed-branches/`, in the one chat. So the comparison is between a spec with gates and reviews between its phases, and a spec Kiro wrote and followed alone; it is not a spec against none.
2. Arm B decided alone what arm A was given by the project's plan after its questions: B keeps the earlier date when one branch has two closings, orders the list by date, earliest first, counts only years with a closing (A counts every year from 2019, zeros included), and planned its Walk for 89169 and 89115.
3. Arm B tried its Walk in the same run: the browser tools of the playwright server were refused by the command line, which had not been told to trust them, and it started and stopped the Dev_Server itself. Arm A left its Walk for the IDE (its task 12).
4. Arm B changed the existing tests from nine saved files to eleven without loosening an assertion, by its own account.
5. Arm B ran after arm A, in a chat of its own and a worktree of its own, cut from the same commit, with none of arm A's files in it.
6. Arm A got its standing lines in pieces during its run (the sentence to read files instead of searching came with its second message, after its first run stopped at a refused search; the line against web fetch and web search came only with its last run, tasks 11 to 13), and arm B got all of them at the start of its one prompt.

## After the result

Arm A is the arm that is merged, so its one review finding was fixed afterwards, test first, in `4581e83` (4 December 2026): the answer now leaves out the offices recorded as closed within reach. The result above stands as measured, before that fix.

## The limit

One feature, one run of each arm, one reviewer agent's reading of each. A second run of either arm could come out differently.
