# Design Document: proof-kit

## Overview

`proof-kit` is a Kiro power at `powers/proof-kit/`, in the Agent Plugins format. It packages:

- one skill, `prove-in-lean` (`skills/prove-in-lean/SKILL.md`), that tells an agent how to state and check a Lean 4 proof about one of this project's functions;
- one MCP server, `lean-check` (`server/server.mjs`), offering one tool (`lean_check`) and one prompt (`prove_function`);
- the manifest (`plugin.json`) and server configuration (`mcp.json`) Kiro needs to import and start the power.

The server's reason to exist: running `lean` on a file and reading its exit code is not a verdict. A file that writes `sorry` compiles and exits 0. A file that declares `axiom bad : False` and proves a theorem from it exits 0. A file whose theorem rests on an axiom pulled in through an import exits 0 and says nothing about it unless the file itself asks, with `#print axioms`, and someone reads the answer. The server therefore reads the file's own text before Lean runs (for `sorry`/axiom declarations/imports/forbidden words), and reads Lean's output after it runs (for errors, `sorryAx`, printed axiom names, eval output), and how the run ended (exit code, and whether the timer killed it at the timeout). It does not rest `checks` on exit code 0, and it does not ignore a code other than 0 either: a run that ended with a non-zero code or was killed by the timeout, and printed no error line, is `does not check`. Only then does it compute one of three verdicts: `checks`, `incomplete`, `does not check`.

The same decision logic (the Check_Module) backs both the MCP tool and a terminal command (`npm run proof:check`), so there is one rule set, not two.

This feature is a pure decision procedure (path classification, text scanning, output sectioning, verdict logic) wrapped in a thin, stateless MCP transport and a thin CLI. Property-based testing fits the decision procedure well; the transport and CLI wrapping are better suited to example-based process tests, because their correctness is about wiring and fixed message shapes, not about behavior that varies meaningfully across a wide input space.

## Architecture

```
powers/proof-kit/
├── plugin.json
├── mcp.json
├── skills/
│   └── prove-in-lean/
│       └── SKILL.md
└── server/
    ├── server.mjs              # MCP transport: stdio, JSON-RPC framing, dispatch
    ├── check-module.mjs         # Check_Module: the one rule set (Requirements 5-9)
    ├── fixtures/                # Lean fixture files used by server tests
    ├── server.test.mjs          # Node test runner tests (not run by `npm test`)
    └── power-files.test.mjs     # Node test runner tests that read the power's own files (Requirements 1, 2)
```

`npm run proof:check` (the Check_Command, `scripts/proof-check.mjs` at the project's top, wired into the project's own `package.json`) is a separate thin file that imports `check-module.mjs` directly — it does not go through the MCP server or spawn it. There is one copy of the rules (`check-module.mjs`); the server and the command are two callers.

```mermaid
flowchart LR
    subgraph "MCP client (Kiro)"
        A[agent]
    end
    subgraph "powers/proof-kit/server/"
        S[server.mjs<br/>stdio JSON-RPC]
        M[check-module.mjs<br/>Check_Module]
    end
    subgraph "project top"
        C[scripts/proof-check.mjs<br/>Check_Command]
    end
    L[(lean binary)]
    A <-- stdio, one JSON-RPC message per line --> S
    S --> M
    C --> M
    M -- spawn, Project_Top as cwd --> L
```

### Process boundaries

- The Check_Server is started by Kiro as a child process with the Power_Folder as its working folder (per Kiro's `mcp.json` convention: `command: node`, `args: ["server/server.mjs"]`, resolved against the power's own folder). Requirement 3.8 says the server must not rely on that, so `server.mjs` resolves `check-module.mjs` and its own file list with `import.meta.url`/`fileURLToPath`, never `process.cwd()`.
- The Check_Module itself takes a Candidate path and (for Requirement 7) an optional `cwd` override for the Check_Command's own relative-path resolution; it never reads or writes `process.cwd()` as an implicit input to the path-safety rules in Requirement 5 — those rules work from the Resolved_Path alone.
- Lean is spawned with the Project_Top (computed fresh from the Candidate, per call) as the subprocess's working directory, per Requirement 7.1.

## Components and Interfaces

### `plugin.json` (Plugin_Manifest)

Exact content:

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
  "name": "proof-kit",
  "version": "0.1.0",
  "description": "Checks one Lean 4 file of this project with a verdict that reads the file's text and Lean's output, not Lean's exit code, so sorry, a false axiom or an imported axiom cannot pass as proved.",
  "author": { "name": "Night Teller project" },
  "keywords": ["lean", "prove", "proof", "theorem", "axiom", "lean_check"]
}
```

The `description` is the exact text of Requirement 1.4 and is written once, here. That no file of the power names a person is checked by reading every file of the Power_Folder before the commit (Requirement 1.9), not by a test in code. `version` starts at `0.1.0` (semantic version, `major.minor.patch`) since nothing has run yet (Requirement 17.5).

### `mcp.json` (Mcp_Config)

Exact content:

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  "mcpServers": {
    "lean-check": {
      "type": "stdio",
      "command": "node",
      "args": ["server/server.mjs"]
    }
  }
}
```

No `env` field, no `${` anywhere in the file (Requirement 2.4; the `$` of the `$schema` key is allowed), and no path of any PC: no drive letter, no backslash, no value that begins with `/`, no `..`, no home-folder reference (Requirement 2.3; the URL of the `$schema` key is not a path of a PC and is allowed) — there are no secrets and no per-machine paths to carry, since the server resolves everything from its own file location.

### `server/server.mjs` (Check_Server)

Responsibilities: read stdin line by line, parse each line as JSON-RPC 2.0, dispatch, write exactly one JSON-RPC response (or none, for notifications) to stdout per line, write every log/diagnostic line of its own to stderr, end the process when stdin closes.

**Message handling:**

| Method | Behavior |
|---|---|
| `initialize` | Respond with `{ protocolVersion, capabilities: { tools: {}, prompts: {} }, serverInfo: { name: "lean-check", version } }`. `version` is read once from `plugin.json` at startup (same folder, resolved via `import.meta.url`), not hand-duplicated. |
| `tools/list` | Respond with one tool, `lean_check`: `{ name: "lean_check", description: "Checks a Lean 4 file at its full path and gives a verdict (checks / incomplete / does not check) that does not rest on Lean's exit code. Give the file's full path.", inputSchema: { type: "object", properties: { path: { type: "string", description: "The full path of the Lean file to check." } }, required: ["path"] } }`. |
| `tools/call` | Validate `name === "lean_check"` (else JSON-RPC error, Requirement 4.6); validate `arguments.path` is a present string (else a tool result with `isError: true` per Requirement 4.5); call `checkPath(path)` from `check-module.mjs`; map the result to a tool result (`isError: true` unless Verdict is `checks`, per Requirements 9.7–9.8). |
| `prompts/list` | Respond with one prompt, `prove_function`: `{ name: "prove_function", description: "Starts a Lean proof of one property of a function of this project, following the prove-in-lean skill.", arguments: [{ name: "function_name", required: true }, { name: "file", required: true }] }`. |
| `prompts/get` | Validate both `function_name` and `file` are present strings (else JSON-RPC error naming the missing/wrong argument, Requirement 10.4); respond with one user message built by the fixed template below (Requirement 10). Reads no file, runs no program. |
| anything else | JSON-RPC error, standard code `-32601` (Method not found). |
| a line that is not valid JSON | JSON-RPC error, standard code `-32700` (Parse error); keep reading. |

**Prompt message template** (Requirement 10.2–10.3), with `{function_name}` and `{file}` substituted verbatim and nothing else inserted or escaped out of them:

```
Follow the steps of the prove-in-lean skill to prove a property of the function `{function_name}` in the file `{file}`.
The Lean file you write under `proof/` is checked with the `lean_check` tool, given the file's full path — never with a shell command.
```

**Logging and statelessness:** every line the server writes about its own operation (startup, errors, dispatch) goes to `process.stderr` only, via one small `log()` helper, never `console.log`/`process.stdout.write`. The server holds no top-level mutable state besides the constant data read once at startup (its own `name`/`version`, the fixed tool/prompt descriptors) — every call reads `LEAN_BIN`/`PATH`/home folder and resolves every path fresh, per Requirement 3.6–3.7 and Requirement 7.7.

**JSON-RPC framing:** standard JSON-RPC 2.0 over newline-delimited stdin/stdout (Content-Length-free "one message per line" framing, which is what Requirement 3.2 specifies and what Kiro's stdio transport uses).

### `server/check-module.mjs` (Check_Module)

Exported function: `checkPath(candidate, { now, timeoutMs, leanBin } = {})` returning one of:

- `{ kind: "refused", reason: string }` — Requirement 5 or 6 refusals, or an unreadable Runner_File pass-through case for the CLI (handled by the CLI, not here — see Requirement 14.6).
- `{ kind: "no-lean", reason: string, searched: string[] }` — Requirement 7.4.
- `{ kind: "verdict", verdict: "checks" | "incomplete" | "does not check", reasons: string[], sections: { errorLines, axiomLines, evalOutput } }`.

Internal steps, each a separately testable pure function:

1. `classifyPath(candidate)` — Requirement 5. Resolves symlinks (`fs.realpathSync`) to get the Resolved_Path, then classifies. The `.lean` extension check ignores letter case: a name ending `.lean`, `.LEAN` or `.Lean` is a Lean file. The Runner_File name is compared the same way, so `proof/RUN.LEAN` is refused as the Runner_File, because Windows paths ignore letter case.
2. `scanText(text)` — Requirement 6. Returns the first (by line, then column) Refused_Word / Refused_Text / foreign-import hit, or `null`. Two matching rules run over the whole text, comments and strings included, and a third, the import step, reads the import lines; their hits are merged by position:
   - **Refused_Words** (`IO`, `System`, `FS`, `readFile`, `Process`, `unsafe`, `extern`, `implemented_by`, `run_cmd`, `run_elab`, `run_meta`, `initialize`, every Word beginning `include_`, and `#exit` when the next character is not part of a Word): matched on whole Words, exact in case. `IOError`, `Systematic`, `unsafely` are single Words that merely contain a Refused_Word and do not match.
   - **Refused_Texts** (`keys.csv`, `data/accounts`): matched anywhere in the text, as substrings, ignoring letter case, and with a forward slash or a backslash accepted as the slash of `data/accounts`. Implemented as one case-insensitive pattern per text (`keys\.csv` and `data[/\\]accounts`). The hit reports the text as the file spells it (`Data/Accounts`, `data\accounts`, `KEYS.CSV`), and the line and column where it starts. The case-insensitive and either-slash rule applies to these two texts only; it is never applied to the Refused_Words.
   - **Import step** (Requirements 6.4, 6.7, 6.8, 6.17): for each line whose text, after white space, begins with the Word `import`, the line is stripped of `--` and everything after it on that line before any module name is read. If the line still holds `/-` after that stripping, the file is refused with the reason that a block comment on an import line is not read as module names, with the line number. Otherwise every module name left on the line is read, and each whose first part (before the first dot) is not a Library_Root is a foreign import. So `import Lean -- note` is an import of `Lean` and is accepted. The stripping applies to the reading of module names only: the whole-text scan for Refused_Words and Refused_Texts above is unchanged and still reads comments and strings.
   The list of Refused_Texts and its matcher are exported from `check-module.mjs` as one list (`REFUSED_TEXTS`) and one function, so the Keys_Scan_Test imports them and keeps no second copy (Requirement 16.4).
3. `findLeanProgram(env, homedir)` — Requirement 7.2–7.3. Pure given its inputs; the caller supplies `process.env`, `process.platform`, `os.homedir()` so the function itself is deterministic and testable without mutating the real environment.
4. `runLean(leanBin, filePath, cwd, timeoutMs)` — spawns Lean, enforces `Run_Timeout` (120 seconds unless the test-only `timeoutMs` override is given), returns `{ stdout, code, timedOut }`. `code` is the exit code Lean ended with. `timedOut` is `true` only when the timer fired and the Check_Module killed the run; it is set by the timer, never read from a signal's name, because on Windows `child.kill()` ends the process whatever the signal is called.
5. `sectionOutput(stdout)` — Requirement 8. Splits `stdout` into Error_Lines / Sorry_Report / Axiom_Lines / Eval_Output by diagnostic blocks (see Data Models), discards unclassified lines, cuts each of the three returned sections to `OUTPUT_LIMIT` characters.
6. `decideVerdict(fileFacts, outputFacts, runEnd)` — Requirement 9. Pure function from the five booleans (plus name lists) and the run-end fact `runEnd = { code, timedOut }` to a Verdict and reasons. Model-based: this is the function the Property 5 test exercises directly, without spawning Lean.

### `scripts/proof-check.mjs` (Check_Command, project top)

Thin CLI: reads `process.argv`, requires exactly one positional path argument (else usage + exit 1, Requirement 14.7), resolves it to a Full_Path against `process.cwd()` (Requirement 14.2) with `path.resolve`, special-cases the Runner_File by name match before calling into the Check_Module at all (Requirement 14.6), otherwise calls `checkPath` from `powers/proof-kit/server/check-module.mjs` and prints the Verdict/reasons/sections to stdout, exiting 0 only when the Verdict is `checks`.

### `package.json` changes (project top)

Only the `scripts` block gains two entries (Requirement 17.2):

```json
"proof:check": "node scripts/proof-check.mjs",
"test:proof-kit": "node --test \"powers/proof-kit/server/*.test.mjs\""
```

## Data Models

### Verdict

```ts
type Verdict = "checks" | "incomplete" | "does not check";
```

### The five conditions (Requirement 9.2)

| Key | Meaning | Source |
|---|---|---|
| `a` | Lean_Output has no Error_Line | Lean_Output |
| `b` | Lean_Output has no Sorry_Report | Lean_Output |
| `c` | file's text has no Declared_Axiom | file's text |
| `d` | Axiom_Lines name no axiom other than `propext`, `Quot.sound`, `Classical.choice` | Lean_Output |
| `e` | every Theorem_Name has its own Axiom_Line | file's text + Lean_Output |

### The run-end fact (Requirements 9.1, 9.13, 9.14)

Besides the five conditions, the verdict reads how the run ended. The run-end fact is `{ code, timedOut }`. The run **ended abnormally** when `timedOut` is `true`, or Lean's exit code is not 0. The timeout is decided by the `timedOut` flag the timer sets, never by the name of a signal. Rules:

- An abnormal end with no Error_Line (condition `a` true) adds one reason, reason (f). When `timedOut` is `true`, reason (f) says the run was killed by the timeout and printed no error line (`Lean was killed by the timeout and printed no error line`), whatever `code` holds. Otherwise `code` is a non-zero `N` and reason (f) is `Lean exited with code N and printed no error line`. The reason counts with the reasons of 9.6 and gives `does not check`.
- A timeout also keeps its own reason from Requirement 7.5 (`Lean did not finish in 120 seconds`); both reasons are listed.
- An abnormal end with an Error_Line needs no extra reason: `a` already fails and the verdict is already `does not check`.
- A verdict of `checks` or `incomplete` therefore never follows an abnormal end (9.14). An exit code of 0 is never enough for `checks` (9.1): the five conditions still decide.
- A Lean that could not be started at all is a different case (7.6): `does not check`, reason `Lean failed to run` with the system's cause. It is not reason (f), since there was no run.

### Line classification (fixed rules, Requirement 8.2 and 8.6)

Lean's plain-text diagnostic format is `<file>:<line>:<col>: <severity>: <message>`, and a message may run over several lines. The Check_Module sorts the lines of Lean's standard output by diagnostic blocks, in file order. This sorts the output for display only; the Verdict rests on the five conditions of Requirement 9 and on the run-end fact, not on this sorting.

- **Diagnostic line**: a line that begins with the file's path, a line number, a column number and then `error:` or `warning:` (matched as the path as given to Lean, then `:<digits>:<digits>:`, then optional white space, then `error:` or `warning:`). A diagnostic line opens a diagnostic block.
- **Block of a diagnostic**: every line after a diagnostic line belongs to that diagnostic, until the next diagnostic line or the next `#print axioms` header (a line holding `depends on axioms:`), whichever comes first. Blank lines inside the block belong to it.
- **Error_Lines**: the diagnostic line of an error, and every continuation line of that error.
- **Sorry_Report**: the diagnostic line of a warning that says a declaration uses `sorry` (matched on `warning:` and the word `sorry`), every continuation line of that warning, and the name `sorryAx` in an axioms line.
- **Axiom_Lines**: the block of a `#print axioms <name>` command. The Check_Module recognizes the header by the fixed substring `depends on axioms:`, takes every bracketed or comma-separated name from the header line and from the lines right after it that are indented and not blank, and stops at the first line that is blank, not indented, or a diagnostic line.
- **Left out**: the diagnostic line and every continuation line of a warning that is not a sorry warning (an `unused variable` warning with its lines, for example), and any blank line outside every block. A left-out line is in none of the three sections (Requirement 8.2).
- **Eval_Output**: only a line outside every diagnostic block and outside an axioms block, and not blank. Lean prints `#eval` results as bare lines at the point of the `#eval` command in file order, so these lines are taken in the order Lean printed them. A continuation line of an error or of a warning is never Eval_Output, because it stands inside a diagnostic block.

A bare line that follows a diagnostic line and a bare line printed by an `#eval` after it cannot be told apart by their text, and the rule does not try: the diagnostic block runs until the next diagnostic line or `#print axioms` header, so such a bare line after a diagnostic is taken as a continuation of that diagnostic. This costs at most a missing Eval_Output line in a display, never a wrong Verdict, since the Verdict does not read Eval_Output. The fixtures of Requirement 15 run against the real Lean exercise the rule on Lean's real output, among them the multi-line error of `multi-line-error.lean`.

### Output_Limit

**Output_Limit = 2000 characters** per section (Error_Lines, Axiom_Lines, Eval_Output), each counted after joining that section's lines with `\n`. 2000 characters is generous enough to carry a handful of real Lean error messages or a `#print axioms` block in full for any proof this skill produces (proofs are expected to be small, per the skill's own step to keep files simple), while still bounding a runaway `#eval` loop's output to a size an agent can read in one tool result. When a section is cut, the Check_Module appends the exact trailer:

```
… [cut, N characters left out]
```

where `N` is the number of characters removed to reach the limit (so the kept prefix is exactly `OUTPUT_LIMIT - trailer.length` characters, and `kept + trailer` together communicate the true total length: `original.length === kept.length + N`, before the trailer is appended — the trailer's own length is not counted against `N`). An empty section is returned as the literal text `none` (Requirement 8.5).

### Run_Timeout

**Run_Timeout = 120 seconds.** A cold first run of Lean on this PC took 75 seconds on a 185-line core-only file (the only kind of file this skill produces, since imports outside `Lean`/`Init`/`Std` are refused). A limit of 20 seconds would turn that slow start into a false `does not check`; 120 seconds leaves room above the measured 75 seconds while still ending a genuinely non-terminating `#eval`. The override parameter (`timeoutMs` on `checkPath`) exists only for the tests of Requirements 7.10 and 9.15 (which use the `never-ends.lean` Fixture with a short override so the test does not wait 120 seconds), and is not exposed by the Lean_Check_Tool's schema or the Check_Command's argument list.

### Case_Folder location

**Case_Folder is created under `data/derived/proof-kit-tests/`.** `data/derived/` is already a `.gitignore`'d folder of this repository (see `.gitignore`, line `data/derived/`), so a fresh subfolder under it satisfies "never outside the project" and "a folder that the repository's `.gitignore` names" without adding a new ignore entry. Each test creates its own uniquely-named subfolder (e.g. `data/derived/proof-kit-tests/<random-id>/`) holding a `.kiro/` folder and a `proof/` folder, copies the relevant Fixture into `proof/`, runs the check against it, and removes the whole subfolder afterward (in a `finally`/`afterEach`), even on failure. This is distinct from `data/derived/trips.json`, which is the one file under `data/derived/` the maintainer will eventually let past `.gitignore` for a later spec — nothing under `proof-kit-tests/` is ever a candidate for that, and these tests never touch `trips.json`.

### Fixture catalogue (Requirement 15.3, 15.9)

Kept at `powers/proof-kit/server/fixtures/`, one `.lean` file per case:

| Fixture file | Exercises |
|---|---|
| `clean-checks.lean` | A clean theorem with a `#print axioms` line — expected `checks`. |
| `has-error.lean` | A line that fails to elaborate — expected `does not check`, reason (a). |
| `multi-line-error.lean` | A real Lean error whose message spans several lines — expected `does not check`, reason (a); used for the Requirement 8.8 test: the continuation lines of the error are in the Error_Lines and none is in the Eval_Output, with the expected lines written in the test from the Fixture's own text. |
| `has-sorry.lean` | A theorem proved with `sorry` — expected `does not check`, reason (b), despite exit code 0. |
| `false-axiom-no-print.lean` | Declares a false axiom, proves a theorem from it, no `#print axioms` line — expected `does not check`, reasons (c) and (e) both named. |
| `clean-no-print.lean` | A clean theorem with no `#print axioms` line — expected `incomplete`, naming the theorem. |
| `native-decide-axiom.lean` | A theorem proved via `native_decide` (brings in an axiom that is not a Lean_Own_Axiom, with no `axiom` declaration in the file) — expected `does not check`, reason (d). |
| `namespaced-theorem.lean` | A theorem inside a `namespace`, with its own `#print axioms` line — expected `checks` (the two extra cases of Requirement 15.9, combined with the namespace-qualified Theorem_Name case). |
| one fixture per Refused_Word (`io-word.lean`, `system-word.lean`, `fs-word.lean`, `readfile-word.lean`, `process-word.lean`, `unsafe-word.lean`, `extern-word.lean`, `implemented-by-word.lean`, `run-cmd-word.lean`, `run-elab-word.lean`, `run-meta-word.lean`, `initialize-word.lean`, `exit-word.lean`) | Requirement 6.12, each file otherwise checks cleanly. |
| `include-str-word.lean`, `include-other-word.lean` | the `include_` family. |
| `keys-csv-text.lean`, `data-accounts-text.lean` | Refused_Texts in their lower-case, forward-slash spelling. |
| `data-accounts-mixed-case.lean` (holds `Data/Accounts`), `data-accounts-backslash.lean` (holds `data\accounts`), `keys-csv-upper.lean` (holds `KEYS.CSV`) | The case rule and the slash rule of the Refused_Texts (Requirement 6.16). Each file would otherwise check; the test expects the text as the file spells it and its line, written from the Fixture's own text. |
| `foreign-import.lean` | import of a module outside `Lean`/`Init`/`Std`. |
| `import-with-comment.lean` | the import line `import Lean -- note`; otherwise checks — accepted (6.7, 6.18). |
| `import-block-comment.lean` | a block comment on an import line; refused with the reason that names the rule and the line (6.17, 6.18). |
| `refused-word-in-comment.lean` | Refused_Word appears only inside a `--` or `/- -/` comment — still refused (6.13). |
| `string-with-comment-token.lean` | a string literal containing `/-`, with a second line that would read a dummy file if comments were (wrongly) stripped first — refused for the right reason, dummy file untouched. |
| `harmless-eval.lean` | contains `#eval` and nothing refused — accepted, passes. |
| `ioerror-word.lean` | contains `IOError`/`Systematic`/`unsafely`-style superstrings only — not refused (6.10/6.14). |
| `never-ends.lean` | an `#eval` of a non-terminating computation — exercises the Run_Timeout path (7.10 via the override) and the exit-code reason (9.13 to 9.15): expected `does not check` with a reason holding `printed no error line`. |
| `run-lean-name-fixture.lean` (actually named `Run.lean` when copied into the Case_Folder) | exercises the Runner_File refusal path (5.7, 5.11, 14.6), including an other-case copy (`run.lean`/`RUN.LEAN`) for the case-insensitive check. |
| `long-output.lean` | an `#eval` whose output is longer than the Output_Limit; expected `checks`, with an `-- EXPECT: checks` line. |
| `unused-variable-warning.lean` | Lean's output holds an unused-variable warning, which Requirement 8.2 leaves out; expected `checks`. |

The catalogue holds 39 files. The file `run-lean-name-fixture.lean` is copied into the Case_Folder as `Run.lean`.

Each fixture's expected word/line/verdict is read by the test from the fixture's own source text (e.g. by finding the planted token with the test's own small search, or by a one-line comment convention `-- EXPECT: checks` at the top of files where the brief doesn't already fix the expectation), never copied from a prior run of the Check_Module (Requirement 6.12, 9.12).

## Correctness Properties

A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.

### Redundancy check before writing properties

Before listing properties, redundancy was checked across the prework's PROPERTY-classified criteria:

- The classification property for Requirement 5 (5.1–5.8) already implies 5.9 would be redundant as a *separate* property if stated as "no read happens on acceptance," but 5.9 ("no read, no Lean run, on **refusal**") is the opposite direction (refused case, not accepted case) and is kept as a sub-clause of the same property rather than a new one, since it is naturally checked as an additional assertion on the same generated inputs that produce a refusal.
- The Requirement 6 scanning properties (6.2–6.6, 6.8–6.10, and the case and slash rule of the Refused_Texts) describe one scanner with several facets (word detection, text detection with case and slash variants, import detection, first-cause-wins ordering, comment/string inclusion, superstring exclusion). These are combined into one property (the scanner's classification is correct for all planted-token texts) plus one narrower property for the import-line extraction sub-grammar (6.7), which is a distinct parsing step feeding the same scanner and worth isolating because its failure mode (wrong module names extracted) is different from the token-matching failure mode (wrong token/line reported).
- Requirement 3.7 (deterministic/stateless under repeated and concurrent calls) and Requirement 3.9 (malformed-input handling keeps the server alive and correctly answering) are kept separate: 3.7 is about *outputs* not depending on call history, 3.9 is about *survival and correct error shape* under one bad input, and merging them would hide the distinct bug each catches (statefulness vs. crash-on-bad-input).
- Requirement 4.5's "any non-string/absent path" property and Requirement 10's "prompt echoes its two strings" property both concern argument handling at the MCP boundary but test opposite things (rejection vs. faithful echo) and are kept separate.
- Requirement 8's sectioning/cutting property (8.1–8.5) and Requirement 16's tree-walk property (16.1/16.2/16.6) both scan text for fixed substrings, but operate over different structures (one file's classified lines vs. a directory tree) and validate different components (`check-module.mjs`'s sectioning vs. the standalone Keys_Scan_Test), so they are kept separate; the token-matching sub-logic they could share is already covered once by the Requirement 6 scanner property, since the Keys_Scan_Test is required (16.4) to call the very same Refused_Texts list/matcher rather than reimplement it.
- Requirement 9's verdict-table property (9.2–9.6, 9.13, 9.14) is one property: all five conditions, the run-end fact and both non-`checks` verdicts' reason lists are facets of a single decision table, and splitting "incomplete" and "does not check" into two properties would just be testing two rows of the same table with less coverage per run.

### Property 1: Path acceptance matches the proof-folder rule exactly

*For any* generated Candidate string and surrounding synthetic folder layout (built under a Case_Folder with a `.kiro` folder, a `proof` folder at a random depth, an extension drawn from `.lean`, `.LEAN`, `.Lean` and non-Lean extensions, optional existing/missing target file, optional symlink escaping the `proof` folder where the platform supports it, optional `..` segments, and the Runner_File's name in varied letter case), `classifyPath` SHALL accept the Candidate if and only if it is a Full_Path, ends in `.lean` in any letter case (`.LEAN` and `.Lean` included; an extension is refused as not Lean only if it is not `.lean` in any letter case), names a file that exists, and its Resolved_Path has a `proof` segment that sits directly inside a folder that itself holds a `.kiro` folder, and that Resolved_Path is not the Runner_File (`Run.lean`, compared case-insensitively); and on refusal SHALL report the one reason matching whichever rule failed first among 5.1–5.4/5.7, and SHALL NOT have read the target file's contents or spawned the Lean_Program.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9**

### Property 2: The text scanner finds the first planted refusal cause, anywhere in the text

*For any* generated Lean-like source text with zero or more of a Refused_Word, a Refused_Text, or a foreign-module import planted at random lines and columns (including inside `--`/`/- -/` comments and inside string literals, and including superstrings like `IOError` that must NOT trigger a match), `scanText` SHALL report `null` when nothing refused was planted; SHALL report the single planted cause, with its exact word/text and 1-based line number, when exactly one was planted anywhere (comment or string included); and SHALL report whichever of several planted causes occurs first by line and then by column when more than one was planted; and SHALL NOT report a match for a Word that merely contains a Refused_Word as a substring. For a planted Refused_Text, the generator draws a random letter-case variant of `keys.csv` and `data/accounts` and, for `data/accounts`, a forward slash or a backslash, and `scanText` SHALL report the text as spelled in the planted text. For a planted Refused_Word, the generator also draws wrong-case variants (for example `io`, `SYSTEM`, `Unsafe`), and `scanText` SHALL NOT report them.

**Validates: Requirements 6.2, 6.3, 6.4, 6.5, 6.6, 6.8, 6.9, 6.10, 6.16**

### Property 3: Import-line module extraction is complete and exact

*For any* generated set of `import` lines (with random leading whitespace and one or more module names per line, each name's first segment drawn from a mix of `Lean`/`Init`/`Std`-rooted and other names, and each line with or without a trailing line comment `-- ...` of random text), `scanText`'s import step SHALL extract every module name actually following the `import` keyword on each such line, ignoring the text from `--` to the end of the line, and SHALL flag as foreign exactly those whose first dot-separated segment is not `Lean`, `Init`, or `Std`, and no others; a trailing line comment SHALL never add, remove or change a module name read. The generator also draws import lines that hold a block comment `/- ... -/` before any `--` on the line, and `scanText` SHALL refuse each of them, with the reason that a block comment on an import line is not read as module names and the line's number, and SHALL NOT read module names from it. A `/-` that stands only after a `--` on the line is stripped with it, so that line is read as module names and is not refused by this rule.

**Validates: Requirements 6.4, 6.7, 6.8, 6.17**

### Property 4: Output sectioning keeps each diagnostic block together, drops the rest, and cutting is bounded and honestly labelled

*For any* generated sequence of synthetic Lean output made of blocks in a random order: error diagnostics with zero to several continuation lines (including blank and indented continuation lines and continuation lines that look like bare `#eval` output), sorry warnings with zero to several continuation lines, other warnings (such as unused-variable) with zero to several continuation lines, `#print axioms` blocks naming random axiom lists, and bare lines standing for `#eval` output of random length including far below, at, and far above the Output_Limit, and blank lines outside every block, `sectionOutput` SHALL place every error diagnostic line and every one of its continuation lines into Error_Lines; every sorry warning line and its continuation lines into the Sorry_Report; every `#print axioms` block's names into Axiom_Lines; and only the bare lines that stand outside every diagnostic block and every axioms block into Eval_Output, all in original order; every line of a non-sorry warning, its continuation lines, and every blank line outside a block SHALL be absent from all three sections, and no continuation line of any diagnostic SHALL appear in Eval_Output. The generator places a bare `#eval` line only where no diagnostic block is open: before the first diagnostic, or after a `#print axioms` block. Each returned section's text SHALL be at most `OUTPUT_LIMIT` characters when not cut and SHALL carry the exact cut marker reporting the true number of characters left out when it is cut; and a section with no lines SHALL be exactly the text `none`.

**Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5**

### Property 5: The verdict table is decided correctly from the five conditions and the run-end fact

*For any* generated combination of the five booleans `(a, b, c, d, e)`, a generated run-end fact `{ code, timedOut }` (exit code 0 with `timedOut` false, a generated non-zero exit code with `timedOut` false, or `timedOut` true with a generated code), and a generated list of Theorem_Names and which of them have a matching Axiom_Line (consistent with `e`), with `clean` meaning the run did not end abnormally (exit code 0 and `timedOut` false), `decideVerdict` SHALL return `checks` if and only if `a ∧ b ∧ c ∧ d ∧ e ∧ clean`; SHALL return `incomplete`, naming exactly the Theorem_Names lacking an Axiom_Line, if and only if `a ∧ b ∧ c ∧ d ∧ ¬e ∧ clean`; and SHALL return `does not check` whenever any of `a, b, c, d` is false or the run ended abnormally. A `does not check` verdict SHALL list a reason for every one of `a, b, c, d` that is false (and none for one that is true). When `timedOut` is true and `a` is true (no Error_Line), it SHALL also list the reason that the run was killed by the timeout and printed no error line. When `timedOut` is false, the exit code `N` is non-zero and `a` is true, it SHALL list exactly the reason `Lean exited with code N and printed no error line`, with `N` the generated exit code. When the run ended abnormally and `a` is false, or the run ended cleanly, it SHALL NOT list either reason. A generated `timedOut` true SHALL also list the timeout reason. No generated input carries a signal name, and no outcome depends on one. Under no generated input SHALL `checks` or `incomplete` follow an abnormal end.

**Validates: Requirements 9.1, 9.2, 9.3, 9.5, 9.6, 9.13, 9.14, 7.5**

### Property 6: The server's answer to a call does not depend on call history or concurrency

*For any* sequence of generated `tools/call` requests against `lean_check` (each naming one of a fixed small set of Candidates spanning accepted and refused shapes, in a randomly generated order, including the same Candidate repeated), running them one at a time against a single Check_Server process SHALL give, for each request, the same result it would give if that request were the only call made to a freshly started Check_Server process; and the set of files under the Case_Folder and the Power_Folder SHALL be byte-for-byte identical before the sequence and after it.

**Validates: Requirements 3.6, 3.7, 3.11**

### Property 7: Malformed input never stops the server and always yields a shaped JSON-RPC error

*For any* generated line of text that is not valid JSON, and *for any* generated well-formed JSON-RPC request naming a method the server does not implement (a random string not equal to `initialize`, `tools/list`, `tools/call`, `prompts/list`, or `prompts/get`), sending that line to a running Check_Server SHALL produce exactly one JSON-RPC 2.0 error response on stdout with the standard code for parse error or method-not-found respectively, nothing on stdout that is not a valid JSON-RPC message, nothing of the server's own on stdout, and the server process SHALL still answer a subsequent valid `initialize` request correctly afterward.

**Validates: Requirements 3.9, 3.2, 3.3**

### Property 8: A non-string or absent `path` argument is always refused by name, never run

*For any* generated JSON value standing in for `arguments.path` that is not a string (number, boolean, null, array, object) or is omitted entirely, calling `lean_check` with that argument SHALL return a tool result marked as an error whose text names the argument `path`, and SHALL NOT have spawned the Lean_Program.

**Validates: Requirements 4.5**

### Property 9: The prompt message always carries its two arguments verbatim

*For any* generated strings for `function_name` and `file` (including empty strings, strings with Markdown-special characters, backticks, and non-ASCII text), asking for the `prove_function` prompt with those two arguments SHALL return one user message whose text contains both strings exactly as given, together with the literal tool name `lean_check` and the literal path segment `proof/`.

**Validates: Requirements 10.1, 10.2, 10.3, 10.6**

### Property 10: The keys/accounts-folder scan finds a planted occurrence at any depth in any file

*For any* generated directory tree (random depth and breadth, random file contents) with a Refused_Text planted at a random line inside a randomly chosen file at a randomly chosen depth, spelled in any letter case and, for `data/accounts`, with either slash (`keys.csv`, `KEYS.CSV`, `Data/Accounts`, `data\accounts`, and random variants), the Keys_Scan_Test's walk SHALL report that file's path and that line number as failing without printing the line's other text, and SHALL report nothing when the tree has no planted occurrence; and the walk SHALL use the same Refused_Texts list and matcher that the Check_Module's Requirement 6 scan exports rather than a second implementation.

**Validates: Requirements 16.1, 16.2, 16.4, 16.6**

## Error Handling

- **Refusal results** (Requirement 5, 6) are not exceptions inside the Check_Module's normal control flow for expected shapes — `classifyPath`/`scanText` return a tagged result (`{ ok: false, reason }` or `{ ok: true, resolvedPath }`), and `checkPath` short-circuits on the first `ok: false`, never reading the file or spawning Lean after a refusal (this is the behavior Property 1/2 assert directly).
- **Lean not found** (Requirement 7.4): `findLeanProgram` returns `null`; `checkPath` returns `{ kind: "no-lean", ... }` without attempting a spawn. The Check_Server maps this to a tool error result; the Check_Command maps it to a non-zero exit with the same message, and per Requirement 7.11 the Proof_Test_Script lets this failure propagate (no `try/catch` that turns it into a skip).
- **Spawn/timeout/exit-code failures** (Requirements 7.5–7.6, 9.13): `runLean` wraps `child_process.spawn` in a `Promise` that resolves normally on exit and is raced against a `setTimeout(timeoutMs)` (120 seconds by default) that sets the `timedOut` flag and calls `child.kill()` on firing. The flag, not any signal's name, distinguishes the timeout case (→ `does not check`, the timeout reason `Lean did not finish in 120 seconds`, plus reason (f), killed by the timeout and printed no error line, when no Error_Line was printed) from a spawn error (→ `does not check`, `Lean failed to run` with the system's cause, Requirement 7.6). A run that started and ended with a non-zero code is not a spawn error: it goes to `decideVerdict` like any other run, and when it printed no Error_Line it gets reason (f), `Lean exited with code N and printed no error line`; when the timer killed the run, reason (f) says it was killed by the timeout and printed no error line. All these paths are terminal — no retry, since a retry would be new, unrequested behavior.
- **Server-level protocol errors** (Requirement 3.9): a `try/catch` around `JSON.parse` of each incoming line catches parse failures and emits a JSON-RPC `-32700` error without throwing further; an unknown `method` is checked against a fixed dispatch table and produces `-32601` the same way. Neither path throws past the per-line handler, so one bad line cannot take down the process (this is what Property 7 verifies end-to-end).
- **Argument validation errors** (Requirement 4.5, 10.4) are raised as plain `Error`s inside the dispatch handler for `tools/call`/`prompts/get` and caught at the single top-level per-request `try/catch`, which turns a tool-call validation failure into a tool result with `isError: true` (per the MCP spec's own distinction between a protocol-level error and a tool-level error) and a prompt-call validation failure into a JSON-RPC error (per Requirement 10.4's explicit wording).
- **Unreadable Runner_File / CLI usage errors** (Requirement 14.6–14.7) are handled entirely inside `scripts/proof-check.mjs` before any call into the Check_Module, by a plain `if`/`process.exit(code)` — there is nothing to "throw" here since these are expected, named branches, not exceptional conditions.
- **Test cleanup**: every test that creates a Case_Folder removes it in a `finally` (Node's test runner `after`/`afterEach` or a bare `try/finally` around the case body) so a failing assertion never leaves a stray folder under `data/derived/proof-kit-tests/`.

## Testing Strategy

**Dual approach.** Property tests (fast-check, Node's built-in `node:test` runner since the server package has no Vitest/npm dependency available to it per Requirement 1.8 — see note below) cover the ten properties above, each with a dedicated generator. Example tests cover fixed-shape protocol responses (`initialize`, `tools/list`, `prompts/list` exact payloads), the manifest/config file content checks, the skill's required phrases, the fixture-driven end-to-end verdicts against the real Lean binary (Requirement 9.10–9.12, 15.3/15.9), and the CLI's argument-count/Runner_File-passthrough behavior (Requirement 14).

**On the test framework for the power's own tests.** Requirement 1.8 forbids a `package.json`, `node_modules`, or lock file *inside* `powers/proof-kit/`. The project's own `devDependencies` (`fast-check`, `vitest`) are installed at the project's top level and are reachable by any file under the repository, including `powers/proof-kit/server/*.test.mjs`, via Node's normal module resolution (`node_modules/` at the project root). Requirement 15.4 requires `test:proof-kit` to "run the tests of the Power_Folder with Node's own test runner" — so the property tests under `powers/proof-kit/server/` are written as `node:test` files (`import { test } from "node:test"`) that `import fc from "fast-check"` from the project's top-level `node_modules`, exactly as `fast-check` is already used from Vitest elsewhere in this project. This keeps the Power_Folder free of its own manifest while still reaching the one `fast-check` already approved for this project (Requirement 17.3 — no new dependency is added; the existing one is reused from a different test runner).

**Where the power-files tests live, and when they are written.** The tests that read the power's own files (Requirement 1.10 for criteria 1 to 8, Requirement 2.5) are in `powers/proof-kit/server/power-files.test.mjs`, run by `npm run test:proof-kit` with Node's own runner. The tests of R1.5 (exactly one skill, at `skills/prove-in-lean/SKILL.md`), R1.6 (the server at `server/server.mjs`, with its test and Fixtures beside it) and R2.5 (the file named by the argument of `mcp.json` exists) need those files to exist, so they are written and run in the tasks that create `skills/` and `server/server.mjs`, not in the task that creates the manifest and `mcp.json`. The manifest and configuration tests of R1.1 to R1.4, R1.7, R1.8 and R2.1 to R2.4 read only `plugin.json`, `mcp.json` and the folder's listing. The `mcp.json` tests check that the text holds no `${`, no `env` field and no path of any PC (no drive letter, no backslash, no value that begins with `/`, no `..`), and they let the `$schema` key pass.

**Requirement 1.9 is not tested in code.** That no file of the Power_Folder names a person is checked by reading every file of the Power_Folder before the commit, as the requirement says. No test holds the text it would forbid, and none of the properties above covers it.

**Property test configuration:**
- Library: fast-check, `fc.assert(fc.property(...), { numRuns: 100 })` at minimum per the project's testing steering; Properties 1, 2, and 5 (path acceptance, text scanning, verdict table) are the ones "listed first" in this design's Correctness Properties section and are run at `numRuns: 1000` per that steering.
- Each test file carries the comment `// Feature: proof-kit, Property <n>: <title>` immediately above the `test(...)` call, plus the Requirements it validates, matching this design's property numbering exactly.
- Each property above is implemented as a single `node:test` test case built on a single `fc.assert`/`fc.property` call — no property is split across multiple test cases, and no property is weakened, skipped, or has its generator narrowed to make it pass (per the working agreement).
- On a failing property, the shrunk counterexample fast-check reports is kept as a new, separately named example test (`*.test.mjs`, not `*.property.test.mjs`) reproducing that exact case, and the underlying code is fixed — the property itself, its generator, and its `numRuns` are never loosened.

**Fixtures used directly by Lean** (Property 5's own generator does not need Lean — it feeds synthetic booleans straight to `decideVerdict` — but Requirement 9.10–9.12 additionally requires the fixture catalogue to be run through the *real* `lean` binary end to end, since "no test replaces Lean with a stand-in"; these end-to-end runs are separate example tests, not part of Property 5).

**Unit/example test balance:** kept deliberately small — one example test per fixed protocol message shape, one per fixture-driven end-to-end verdict, one per CLI scenario named in Requirement 14.9, one reading each of `plugin.json`/`mcp.json` for their fixed fields, one reading the skill for each required phrase. Properties carry the combinatorial weight; examples exist only where a concrete, non-generated case is what the requirement actually asks for (a fixed message shape, a fixed file's fixed content, a real compiler's real answer on one named file).

**Example tests added for the case rule, the slash rule and the exit-code reason:**
- Requirement 6.16: three Fixture runs (`Data/Accounts`, `data\accounts`, `KEYS.CSV`), each refused with the text as the file spells it and the line number, both written in the test from the Fixture's own text.
- Requirements 9.13 to 9.15: the `never-ends.lean` Fixture is run on the real Lean through the `timeoutMs` override. The test asserts the verdict `does not check` and a reason that says the run was killed by the timeout and printed no error line. It compares no signal name: the kill is recognized by the `timedOut` flag the timer sets. Nothing is copied from the Check_Module's output.
- The exit-code rule (a non-zero `N` with no Error_Line gives `Lean exited with code N and printed no error line`) is also tested on the pure `decideVerdict` with made-up run-end facts `{ code, timedOut }`, not with a stand-in for Lean. Requirement 9.1 stays covered by the `has-sorry.lean` run, where the test also asserts that Lean ended with code 0 and the verdict is `does not check`.
- Test names carry the requirement and criterion numbers (15.6).

**The Keys_Scan_Test (Requirement 16).** It is a Vitest test under `tests/` that runs in `npm test`. It imports the Refused_Texts list and the matcher exported from `powers/proof-kit/server/check-module.mjs` (no second list), walks every file under the repository's `proof/` folder at any depth (the Runner_File included), and on a hit names the file and line only, never the line's other text. When `proof/` does not exist it passes and says in its name or output that no folder was found; it does not make the folder. Its own behavior is tested on made-up folders under `data/derived/proof-kit-tests/` (not on `proof/`): a folder holding each Refused_Text and each of the spellings `Data/Accounts`, `data\accounts` and `KEYS.CSV`, at depth one and depth two; a folder holding none; and an empty folder. Property 10 is run in the same Vitest suite (a `*.property.test.ts` file under `tests/`, using fast-check) over generated trees built under the same ignored folder and removed in a `finally`. The tests that need Lean stay in the Node-runner suite, and the Keys_Scan_Test needs no Lean.

**No test anywhere in this suite is gated by, or replaces, Lean with a stand-in** for the cases Requirement 7.11/9.11 name; `npm run test:proof-kit` fails loudly (not skips) when no Lean is found, and is never invoked from `npm test`.

## Open points resolved in this design (for the maintainer to confirm)

Per the requirements document's "Decided in this requirements step, for the design to confirm" list and the two Requirement 8.6-mandated choices:

1. **"Word" rule (Glossary):** taken exactly as the requirements already state it — a maximal run of `A`–`Z`, `a`–`z`, `0`–`9`, `_`. No change; stated here because Property 2's generator depends on it directly (it must plant Refused_Words on Word boundaries to test the superstring-exclusion half of the property correctly). Refused_Words stay whole-Word and exact in case; only the two Refused_Texts are matched ignoring case and with either slash.
2. **Declared_Axiom line-start rule (9.4):** a line counts as declaring an axiom when, after stripping leading whitespace, optional modifiers (`private`, `protected`, `scoped`, `noncomputable`) and optional `@[...]` attribute blocks, it begins with the Word `axiom`. This matches Lean 4's own declaration grammar closely enough for this tool's purpose (refusing a file, not type-checking attributes) and keeps the check a line-text pattern rather than a full parser, consistent with "read a Declared_Axiom from a line only" (9.4).
3. **Library_Roots (6.8):** `Lean`, `Init`, `Std` exactly as named in the Glossary — this design adds no fourth root. (Mathlib and any other library are explicitly out of scope per the Introduction.)
4. **Timeout treatment (7.5):** resolved above as a hard kill at **120 seconds**, verdict `does not check`, reason naming the timeout explicitly, plus reason (f) when no Error_Line was printed (killed by the timeout and printed no error line; the `timedOut` flag decides, not a signal's name) — not a warning, not a partial result. The 120 seconds come from the measured cold first run (75 seconds on a 185-line core-only file); the requirements fix this number, so the design only applies it.
5. **Case_Folder's place (15.1):** resolved above as `data/derived/proof-kit-tests/<random>/`, reusing the existing `.gitignore` entry `data/derived/` rather than adding a new one. This is distinct from, and never touches, `data/derived/trips.json`.
6. **The two extra Requirement 15.9 fixtures:** the `native_decide`-based axiom fixture and the namespaced-theorem-with-`#print axioms` fixture, both specified in the Data Models fixture table above.
7. **Output_Limit (new number, Requirement 8.3/8.6):** resolved above as **2000 characters** per section, with the exact cut-marker text `… [cut, N characters left out]`. This is a new number this design introduces (the requirements only ask the design to state one); the maintainer should confirm 2000 is a reasonable size for an agent's tool-result budget.
8. **Line-classification rule (new, Requirement 8.6):** resolved above using Lean 4's actual plain-text diagnostic prefixes (`error:`, `warning:` with `sorry`, `depends on axioms:`) and the diagnostic-block rule of Requirement 8.2 (a diagnostic line and its continuation lines stay together, and only a line outside every diagnostic and axioms block is Eval_Output), rather than JSON output (Lean's `--json` flag output was considered and rejected for this design: parsing fixed plain-text markers is simpler and avoids a flag this design would otherwise need to add to every Lean invocation; the maintainer should confirm this is acceptable, since it is a small assumption about Lean's fixed output format that only the Requirement 15 tests against a real Lean can confirm or refute).

None of the two items the requirements document lists under "Open points for the maintainer" (the steering files' missing lines for `powers/`, `proof/`, the two scripts, Lean itself; and the "refused anywhere, comments included" rule for Refused_Words) are changed by this design — they are carried forward unresolved, as the requirements document says this spec cannot settle them.
