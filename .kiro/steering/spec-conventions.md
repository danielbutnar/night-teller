---
inclusion: auto
name: spec-conventions
description: How specs are written in this project. Use when creating or changing a spec, its requirements, design or tasks.
---
# Specs in this project

## One spec per feature
One folder under `.kiro/specs/` for each feature a user would name. Kiro advises many small specs, not one for the whole codebase.

## Requirements
- Every acceptance criterion is one EARS sentence:
  - Normal behaviour: `WHEN <event> THE <system name> SHALL <response>`.
  - Errors and bad input: `IF <condition>, THEN THE <system name> SHALL <response>`.
  - A state that lasts: `WHILE <state> THE <system name> SHALL ...`.
  - A thing that must not happen: `THE <system name> SHALL NOT ...`.
- Name the system by its real name. The hand-over packet gives none. Its sentences say "THE system".
- Until the design step names the product, specs say `THE System`. Change it in one pass across `.kiro/specs/` when the name exists.
- A spec's criteria name their test set, their measure and their pass line. All three must be computable from what this repository holds.
- The acceptance test in `docs/research/acceptance.md` was measured with the certified list. Do not take it over as it stands.
  - Its postcode measure is reported, never gated, by the spec for the answer for a postcode.
  - The join's own test is the rows of the accounts table against their keys. The testing steering has both.
  - That page begins with dated notes. Where a note and the text below it disagree, the note governs.
  - The accounts are the rows of the accounts table, not the certified list's entries.
- A criterion is checkable by a test. "Fast", "intuitive" and "robust" are not criteria. A number or an observable result is.

## Design
- The design has a section of correctness properties.
- Each property is a "for any ..." statement and names the requirements it validates.
- Each is one of: a quantity that is conserved, an order that is kept, a round trip, an operation safe to repeat, an output inside stated bounds.
- Properties for the rules that must never break come first. They are the ten of `docs/research/acceptance.md`, read for the accounts table.
- Six for the answer:
  - A closed branch is never offered.
  - Widening the reach never removes an account from the answer.
  - The answer for a postcode does not depend on the order of the table's rows or of the register's rows.
  - Every listed account is a row of the accounts table.
  - Two entries of one institution never both appear in one answer.
  - Matching is unchanged by case, punctuation and a legal tail such as "National Association".
- Four for the trip:
  - Adding a bus to the timetable never makes any arrival later.
  - Every journey the router returns replays against the timetable.
  - A second calculator, written apart from the first, gives the same earliest arrival at every stop.
  - A walk is never slower than the answer.
- A requirement that depends on a live outside service is covered by an example test against saved data, not by a property.

## Tasks
- Tests are written before the code they test. A property-test task comes right after the task it checks.
- Every task that writes or runs a test is required, never optional. Example and property tests alike. "Optional" is for documentation polish only.
- Every task cites the requirements it implements.
- A task is small enough to review in one sitting: one behaviour, its tests, nothing else.
- The last task of every spec runs `npm run accept` and records the result.
- The research's own commands in `docs/research/acceptance.md` belong to its scripts. Those are not in this repository.
- A requirement that cannot be tested yet says so in the spec.
- The bus trip is the case. Its tasks need a timetable file that only the maintainer puts in place.
- One is in hand, for the Las Vegas valley. For any other town the tasks wait.

## When the plan changes
Change the requirement first. Then ask for the design and tasks to follow ("Sync Files" in `tasks.md`). Never change code against the spec and leave the spec behind.
