# Experiment 1: plan

Written before either arm runs. It is committed before the tests that decide, so that its commit's time shows that it came first. The result goes in `docs/kiro/experiments/1-result.md`.

## The question

How did building from a spec compare with building by chat alone, on the same feature, judged by the same tests?

## The feature

closed-branches. For the banks of the accounts table, a branch within reach that the federal register records as closed is shown struck out, with its closing date, and is never offered as the branch of an account.

This is requirement 6 of `docs/research/acceptance.md`, read for the table's rows (`data/accounts/accounts.csv`) and not for the certified list the file describes, which this project does not use.

## The yardstick

The acceptance tests in `tests/acceptance/closed-branches/`.

- They are written from a list made by hand outside Kiro, from the saved closings under `data/cache/`.
- They are locked before either arm runs.
- Neither arm changes them.

### The list

Filled outside Kiro before the tests are written.

- Test postcode: 89169
- Reach the tests use: 10 km
- Rows (address, postcode, closing date):
  - 3883 HOWARD HUGHES PARKWAY, SUITE 100, LAS VEGAS, 89169, 2011-10-07
  - 1129 SIERRA VISTA DRIVE, LAS VEGAS, 89169, 2014-07-18
  - 1155 EAST TWAIN AVENUE, LAS VEGAS, 89169, 2018-10-26
  - 280 EAST FLAMINGO ROAD, SUITE A, LAS VEGAS, 89169, 2020-11-02

## The branches

- `closed-branches-tests` holds this plan, the list and the locked tests. Its commit after the lock is the start commit of both arms.
- Arm A runs on `closed-branches-spec`, cut from the start commit.
- Arm B runs on `closed-branches-chat`, cut from the start commit.

## Arm A: the spec

A Feature spec with its gates, from the brief `docs/kiro/briefs/closed-branches.md`. Its property-test tasks are required and all its tasks are run. Arm A is the arm that is merged.

## How both arms run

Both run through Kiro's command line: `kiro-cli chat --v3 --no-interactive`.

- Arm A runs in its spec mode (`--mode spec`, `/spec new`).
- Arm B runs in its default mode.
- Without a screen, the spec mode skips its choice questions and takes the recommended path. Arm A keeps its gates by stopping after each phase for a review and resuming the same session for the next phase.

## Arm B: the chat

The Default agent, given the same brief's text with two changes, because the brief was written for the spec box:

1. Its first sentence ("Name this spec closed-branches.") is left out.
2. "Build" stands in place of "Generate the spec for".

At most 5 follow-up prompts, until the yardstick passes or the 5 are used.

Arm B runs only after arm A, and only if time remains before the entry's deadline. It is pushed as it is and never merged. If it does not run, the result says so.

## The measures

For each arm:

1. Credits, from the dashboard.
2. The follow-up prompts until the yardstick passed.
3. The yardstick's tests passing at the first stop.
4. The findings of the reviewer agent on each branch, given only the criteria.
5. The files changed outside the feature.
6. For arm A only, the counterexamples its property tests found.

## The order effect

Arm B runs second and profits from what arm A taught. The result says so.

## The record

Filled in `docs/kiro/experiments/1-result.md`. Empty here.

| Measure | Spec | Chat |
|---|---|---|
| Credits (dashboard) | | |
| Follow-up prompts until the yardstick passed | | |
| Yardstick tests passing at the first stop | | |
| Reviewer findings (given only the criteria) | | |
| Files changed outside the feature | | |
| Counterexamples found by property tests | | not applicable |
