# Requirements Document

## Introduction

This spec makes one Kiro power of this project's own, `proof-kit`, in the folder `powers/proof-kit/`, in the Agent Plugins format. The power holds one skill, `prove-in-lean`, one MCP server, `lean-check`, and the manifest and configuration files that Kiro needs to import it. The skill tells an agent how to prove a property of one of this project's functions in Lean 4. The server checks the Lean file that the agent wrote and gives a verdict that does not rest on Lean's exit code.

The point of the server is that a Lean file can lie in three ways that a plain run of `lean` does not show: `sorry` exits 0, a declared `axiom` makes a false theorem check cleanly, and an imported file can bring in an axiom that only a `#print axioms` line reveals. The server therefore reads the file's text before it runs Lean, reads Lean's output after, and says `checks` only when five conditions hold.

The same checking code serves the MCP tool `lean_check` and a command, `npm run proof:check`. The server is plain Node with no package. It speaks the Model Context Protocol over standard input and output, writes its own messages to standard error only, writes no file, uses no network and keeps no state between calls, because Kiro may start it twice. Importing the power copies the whole power folder, and Kiro starts the server in that copy, so the server holds no path of the project's own folder and does not rely on the folder it is started in.

**Out of scope.** Any Lean proof about this project's functions (those come from later uses of the skill); the folder `proof/` and its files; a Lean project file or a package manager for Lean; Mathlib or any Lean library other than Lean's own; running the check in the page or in a workflow (nothing under `.github/workflows` changes); any network call.

**Status: not run.** Nothing of this spec has run in this repository. The power is called working only after its server has been seen answering a real MCP client and a real Lean run here (the tests of Requirement 15 on a real Lean, and the Walk of Requirement 17). Whether Kiro resolves `server/server.mjs` against the power's own folder when it starts the server is a claim of the brief and is not confirmed; the Walk of Requirement 17 settles it.

**Test set, measure and pass line.** The test set is the small Lean files kept beside the test in `powers/proof-kit/server/` (the Fixtures), each copied into a temporary Case_Folder that the test makes; made-up paths; and the files of the power itself. The measure is the result of the named tests, one or more for each acceptance criterion that a test can check. The pass line is that `npm run test:proof-kit` passes with every one of those tests on a real Lean, and that `npm test` passes, with the Keys_Scan_Test among its tests. The two are separate: the tests that run Lean are not part of `npm test`. No test replaces Lean with a stand-in.

**Decided in the brief of this spec.** The tool's inputs, refusals and verdict rule; the five conditions; the Refused_Words and Refused_Texts; the names of the tool, the prompt, the skill and the server; the layout of the power; the two npm scripts; the list of test cases; the skill's steps.

**Decided in this requirements step, for the design to confirm.** The rule written as "Word" (the Glossary), the line-start rule for a Declared_Axiom (Requirement 9.4), the roots of Lean's own library (Requirement 6.8), the treatment of a timeout (Requirement 7.5), the Case_Folder's place (Requirement 15.1), and the two extra test cases of Requirement 15.9.

**Open points for the maintainer** (this spec changes no file other than new files and the scripts block of `package.json`, so it cannot settle them):

- `.kiro/steering/structure.md` and `.kiro/steering/tech.md` do not list `powers/`, `proof/`, the two new scripts, the new tests or Lean. They need a line each. Lean is a program that this project runs and `tech.md` does not list it; the brief names it, and this spec takes that as the yes.
- A file's own `include_` words, `import` words and the like are refused wherever they stand, comments included, so a header comment that says "import" or "Process" at the wrong place is refused. The brief fixes this.

## Glossary

- **Proof_Kit**: the power in `powers/proof-kit/`, named `proof-kit`.
- **Power_Folder**: the folder `powers/proof-kit/` and everything under it.
- **Plugin_Manifest**: the file `plugin.json` at the top of the Power_Folder.
- **Mcp_Config**: the file `mcp.json` at the top of the Power_Folder.
- **Skill**: the file `skills/prove-in-lean/SKILL.md` of the Power_Folder.
- **Check_Server**: the program `server/server.mjs` of the Power_Folder: the MCP server named `lean-check`.
- **Check_Module**: the code in `server/` that decides a Verdict for one path; the Check_Server and the Check_Command both call it and neither holds a second copy of its rules.
- **Check_Command**: the command `npm run proof:check`.
- **Lean_Check_Tool**: the MCP tool `lean_check` of the Check_Server.
- **Prove_Prompt**: the MCP prompt `prove_function` of the Check_Server.
- **Candidate**: the path that a caller gives to the Lean_Check_Tool or the Check_Command.
- **Full_Path**: a path that names a place with no reference to a current folder: on Windows it starts with a drive letter and a separator or with two separators; elsewhere it starts with one separator. A relative path, a path that starts with one separator on Windows, and a path with a drive letter and no separator are not a Full_Path.
- **Resolved_Path**: the Candidate after every link in it is resolved.
- **Project_Top**: a folder that holds a folder named `.kiro` and a folder named `proof`, where the Resolved_Path lies under that `proof` folder.
- **Proof_Folder**: the folder named `proof` directly inside the Project_Top.
- **Runner_File**: the file `Run.lean` directly in the Proof_Folder.
- **Refusal**: a result of the Lean_Check_Tool or the Check_Command that gives the reason and has not run Lean.
- **Word**: a maximal run of the characters A to Z, a to z, 0 to 9 and the underscore, in the file's text.
- **Refused_Words**: the Words `IO`, `System`, `FS`, `readFile`, `Process`, `unsafe`, `extern`, `implemented_by`, `run_cmd`, `run_elab`, `run_meta` and `initialize`; the text `#exit` when the next character is not part of a Word; and every Word that begins with `include_`, `include_str` among them. Matching is exact in case.
- **Refused_Texts**: the texts `keys.csv` and `data/accounts`, matched anywhere in the file's text, ignoring letter case, and with either slash (forward or backslash) taken as the slash of `data/accounts`, because Windows paths ignore case and accept both slashes. So `Data/Accounts`, `data\accounts` and `KEYS.CSV` are Refused_Texts too. This rule is for these two texts only; the Refused_Words stay whole-Word and exact in case.
- **Library_Roots**: the first parts of module names that belong to Lean's own library: `Lean`, `Init` and `Std`.
- **Lean_Program**: the program that the Check_Module runs, found by Requirement 7.
- **Lean_Output**: the standard output of the Lean_Program for one run.
- **Error_Lines**: the lines of the Lean_Output that report an error.
- **Sorry_Report**: a warning of the Lean_Output that a declaration uses `sorry`, or the name `sorryAx` in an axioms line.
- **Axiom_Lines**: the lines of the Lean_Output that a `#print axioms` command prints.
- **Eval_Output**: the lines of the Lean_Output that an `#eval` command prints.
- **Lean_Own_Axioms**: `propext`, `Quot.sound` and `Classical.choice`.
- **Declared_Axiom**: a line of the file's text that, after optional white space, optional modifiers and optional attributes, begins with the Word `axiom`.
- **Theorem_Name**: the name of a declaration that the file's text opens with the keyword `theorem`, with the namespaces that enclose it.
- **Verdict**: one of `checks`, `incomplete` and `does not check`.
- **Output_Limit**: the fixed length, in characters, that the design states for each section of the result (Requirement 8.3).
- **Run_Timeout**: the fixed time of 120 seconds for one run of the Lean_Program. A first, cold run of Lean on this PC took 75 seconds on a 185-line core-only file, and a limit of 20 seconds would turn a slow start into a false `does not check`.
- **Fixture**: a small Lean file kept beside the test in `powers/proof-kit/server/`, never under any `proof` folder.
- **Case_Folder**: a temporary folder that a test makes for one case, that holds a `.kiro` folder and a `proof` folder, and that the test removes afterwards.
- **Proof_Test_Script**: the script `npm run test:proof-kit`.
- **Keys_Scan_Test**: the test of Requirement 16, run by `npm test`.

## Requirements

### Requirement 1: Lay the power out in the Agent Plugins format

**User Story:** As a maintainer, I want the power laid out as Kiro's documentation on creating powers describes it, so that Kiro imports it and copies the whole folder.

**Source:** the brief of this spec. Kiro's documentation on creating powers (Agent Plugins).

#### Acceptance Criteria

1. THE Power_Folder SHALL hold a Plugin_Manifest that is valid JSON with the fields `$schema`, `name`, `version`, `description`, `author` and `keywords`.
2. THE Plugin_Manifest SHALL set `name` to `proof-kit`, SHALL set `author` to an object whose `name` is `Night Teller project`, and SHALL set `version` to a string of the form `major.minor.patch`.
3. THE Plugin_Manifest SHALL list in `keywords` at least `lean`, `prove`, `proof`, `theorem`, `axiom` and `lean_check`.
4. THE Plugin_Manifest SHALL set `description` to exactly this text: `Checks one Lean 4 file of this project with a verdict that reads the file's text and Lean's output, not Lean's exit code, so sorry, a false axiom or an imported axiom cannot pass as proved.`
5. THE Power_Folder SHALL hold exactly one skill, at `skills/prove-in-lean/SKILL.md`.
6. THE Power_Folder SHALL hold the Check_Server at `server/server.mjs`, and SHALL hold the test of the Check_Server and the Fixtures in `server/`, beside it.
7. THE Power_Folder SHALL hold no folder for the server other than `server/`.
8. THE Power_Folder SHALL hold no `package.json`, no `node_modules` and no lock file.
9. THE Plugin_Manifest and every other file of the Power_Folder SHALL name no person; this criterion is checked by reading every file of the Power_Folder before the commit, and by no test in code, because a test would have to hold the text that it forbids.
10. THE test suite SHALL test criteria 1 to 8 by reading the files of the Power_Folder, and SHALL name each missing field or file in its failure message.

### Requirement 2: Configure the one server

**User Story:** As a maintainer, I want the server's start command written relative to the power's folder and free of any path of this PC, so that the imported copy starts its own server.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. THE Mcp_Config SHALL be valid JSON that holds exactly one server, named `lean-check`, and MAY hold a `$schema` key whose value is the URL given in Kiro's documentation on creating powers.
2. THE Mcp_Config SHALL give that server the type `stdio`, the command `node`, and exactly one argument, `server/server.mjs`.
3. THE Mcp_Config SHALL hold no path of any PC: no drive letter, no backslash, no value that begins with `/`, no `..` part, and no home folder; the URL of the `$schema` key is not a path of a PC and is allowed.
4. THE Mcp_Config SHALL hold no environment variable: no `env` field, and no `${` anywhere in its text; the `$` of the `$schema` key is allowed.
5. THE test suite SHALL test criteria 1 to 4 by reading the Mcp_Config, and SHALL test that the file named by the argument exists in the Power_Folder.

### Requirement 3: Run the server as plain Node that touches nothing outside its answers

**User Story:** As a maintainer, I want the server to be a plain program with no side effects, so that Kiro may start it twice and the imported copy behaves like the original.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. THE Check_Server SHALL run on Node as it is, with no package and no build step, and SHALL import only modules that Node provides and files of the Power_Folder named by a path relative to the Check_Server's own file.
2. THE Check_Server SHALL speak the Model Context Protocol over standard input and standard output, one JSON-RPC 2.0 message on each line.
3. THE Check_Server SHALL write to standard output only messages of the protocol, and SHALL write its own messages, including every log line and every failure of its own, to standard error only.
4. THE Check_Server SHALL write no file, under any path.
5. THE Check_Server SHALL make no network call, and SHALL import no module that opens a network connection.
6. THE Check_Server SHALL keep no state between calls: no cache, no counter, no file, and no variable that one call sets and another reads.
7. WHEN the Check_Server runs two calls in either order, or two Check_Server processes run at the same time, THE Check_Server SHALL give the same answer to each call as when it runs alone.
8. THE Check_Server SHALL NOT rely on the folder it is started in: THE Check_Server SHALL find its own files by the place of its own file, and SHALL run Lean with the Project_Top as the working folder.
9. WHEN a message is not valid JSON, or is a request for a method that the Check_Server does not offer, THE Check_Server SHALL answer with a JSON-RPC error of the standard code for that failure and SHALL go on reading.
10. WHEN standard input closes, THE Check_Server SHALL end its process.
11. THE test suite SHALL test criteria 2 to 4, 6 to 10 by starting the Check_Server as a separate process in a folder that is not the Power_Folder, speaking the protocol to it, and checking that every line of its standard output parses as a JSON-RPC 2.0 message and that the files of the Case_Folder and the Power_Folder are the same before and after a call.
12. THE test suite SHALL test criteria 1 and 5 by reading the Check_Server's source and the source of every file it imports for the names of modules that open a network connection (`node:net`, `node:http`, `node:https`, `node:dgram`, `node:tls`, `node:dns`, and `fetch`) and for calls that write a file, and SHALL find none.

### Requirement 4: Offer one tool and one prompt

**User Story:** As an agent, I want a tool and a prompt with plain descriptions, so that I give the tool the file's full path and start the prompt with a function and a file.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. WHEN a client sends the protocol's `initialize` request, THE Check_Server SHALL answer with its name `lean-check`, a version, and the capabilities `tools` and `prompts`.
2. WHEN a client asks for the list of tools, THE Check_Server SHALL answer with exactly one tool, `lean_check`.
3. THE Lean_Check_Tool SHALL take one argument, `path`, a string that is required, and its description SHALL say to give the file's full path.
4. WHEN a client asks for the list of prompts, THE Check_Server SHALL answer with exactly one prompt, `prove_function`.
5. WHEN a client calls the Lean_Check_Tool without `path`, or with a `path` that is not a string, THEN THE Check_Server SHALL answer with a Refusal that names the argument, as a result of the tool that is marked as an error.
6. WHEN a client calls a tool or a prompt that the Check_Server does not offer, THE Check_Server SHALL answer with a JSON-RPC error.
7. THE test suite SHALL test criteria 1 to 6 by speaking the protocol to a separate process of the Check_Server.

### Requirement 5: Accept a path only when it lies in a project's proof folder

**User Story:** As a maintainer, I want the tool to run Lean only on a file that lies in the proof folder of a project, so that an agent cannot make it run any file on the PC.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. IF the Candidate is not a Full_Path, THEN THE Check_Module SHALL refuse it with the reason that the path is not a full path.
2. IF the Candidate does not end in `.lean`, the comparison ignoring letter case, THEN THE Check_Module SHALL refuse it with the reason that the file name does not end in `.lean`; a name that ends in `.LEAN` or `.Lean` is a Lean file and passes this criterion.
3. IF the Candidate names no file that exists, or names a folder, THEN THE Check_Module SHALL refuse it with the reason that no such file exists.
4. IF the Resolved_Path has no part named `proof` that stands directly inside a folder that holds a folder named `.kiro`, THEN THE Check_Module SHALL refuse it with the reason that the file is not in the proof folder of a project.
5. THE Check_Module SHALL judge the criteria of this requirement on the Resolved_Path and not on the Candidate, so that a link that leads out of a Proof_Folder, or a part `..` that leads out, is refused.
6. THE Check_Module SHALL take as the Project_Top the folder that holds the `.kiro` folder and the `proof` folder of criterion 4, and SHALL look for that folder among the parts of the Resolved_Path only, without searching any other place.
7. WHEN the Resolved_Path names the Runner_File, THE Check_Module SHALL refuse it with the reason that `Run.lean` is the runner of a differential test and is never checked by this tool; the comparison of the name SHALL ignore case, extension included, so that `proof/RUN.LEAN` and `proof/run.Lean` are refused as the Runner_File, because Windows paths ignore letter case.
8. WHEN a file lies in the Proof_Folder at any depth other than the Runner_File's place, THE Check_Module SHALL accept it as far as this requirement goes.
9. WHEN the Check_Module refuses a Candidate by this requirement, THE Check_Module SHALL NOT read the file's text and SHALL NOT run the Lean_Program.
10. WHEN the Check_Module gives a Refusal, THE Lean_Check_Tool SHALL return it as a result of the tool that is marked as an error, with the reason as its text.
11. THE test suite SHALL test criteria 1 to 10 with Fixtures copied into a Case_Folder, and with: a relative path; a path with a drive letter and no separator, where the platform has drive letters; a path that does not end in `.lean` in any letter case; a path of a file whose name ends in `.LEAN` and one whose name ends in `.Lean`, each accepted by criterion 2; a path of a file that does not exist; the path of a folder; a full path of a file in a folder that has no `proof` part; a `proof` folder whose parent holds no `.kiro` folder; a `.kiro` that is a file and not a folder; a file at depth two under `proof`; a link under `proof` that leads to a file outside it, where the platform lets the test make a link; a path that leaves `proof` by `..`; the Runner_File; and the Runner_File's name in other case, among them `RUN.LEAN` and `run.Lean`.

### Requirement 6: Refuse a file whose text holds a refused word, a refused text or a foreign import

**User Story:** As a maintainer, I want a file refused before Lean runs when its text could read a file, run a program or reach a key, so that a proof file cannot be a way to read this project's private data.

**Source:** the brief of this spec. `.kiro/steering/working-agreement.md`, "Scope" (the keys file and the accounts table).

#### Acceptance Criteria

1. WHEN the Check_Module has accepted a Candidate by Requirement 5, THE Check_Module SHALL read the file's whole text, including every comment and every string, before it runs the Lean_Program.
2. IF the text holds a Refused_Word, THEN THE Check_Module SHALL refuse the file with a reason that names the word it found and the number of the line, counted from 1, where the word stands.
3. IF the text holds a Refused_Text, THEN THE Check_Module SHALL refuse the file with a reason that names the text it found and the number of the line where the text starts.
4. IF the text holds an import of anything but Lean's own library, THEN THE Check_Module SHALL refuse the file with a reason that names the module and the number of the line.
5. WHERE the text holds more than one cause for refusal, THE Check_Module SHALL name the one that stands first in the text, by line and then by column.
6. THE Check_Module SHALL find a Refused_Word, a Refused_Text and an import in a comment and in a string as it finds them anywhere else, and SHALL NOT remove comments or strings before it reads.
7. THE Check_Module SHALL read an import from each line whose text, after white space, begins with the Word `import`; before it takes the module names, THE Check_Module SHALL strip from that line the text `--` and everything that follows it on the same line, and SHALL then take every module name that remains on the line, so that `import Lean -- note` is an import of `Lean` and is accepted. This stripping applies to the reading of module names only: the whole text, comments included, is still scanned for Refused_Words and Refused_Texts as criteria 1, 2, 3 and 6 say.
8. THE Check_Module SHALL accept an import only when the first part of the module name, before the first dot, is one of the Library_Roots.
9. THE Check_Module SHALL accept `#eval` in the file's text, so that an `#eval` can compute a value.
10. WHEN the text holds a Word that only contains a Refused_Word, such as `IOError`, `Systematic` or `unsafely`, THE Check_Module SHALL NOT refuse the file for it.
11. WHEN the Check_Module refuses a file by this requirement, THE Check_Module SHALL NOT run the Lean_Program.
12. THE test suite SHALL test criteria 1 to 11 with one Fixture for each Refused_Word (`IO`, `System`, `FS`, `readFile`, `Process`, `unsafe`, `extern`, `implemented_by`, `run_cmd`, `run_elab`, `run_meta`, `initialize`, `#exit`), one Fixture that holds `include_str`, one Fixture that holds another Word that begins with `include_`, one for `keys.csv`, one for `data/accounts`, and one for an import of a module that is not in Lean's library; each Fixture a file that would otherwise check; and with the expected word or text and the expected line number written in the test from the Fixture's own text and not taken from the Check_Module's output.
13. THE test suite SHALL test criterion 6 with a Fixture that holds a refused word in a comment only, and with a Fixture whose first line holds a string that holds `/-` and whose next line reads a dummy file that the test makes in its own Case_Folder, and SHALL find that both are refused and that the dummy file is not read.
14. THE test suite SHALL test criterion 9 with a Fixture that holds a harmless `#eval` and that passes, and criterion 10 with a Fixture that holds a Word such as `IOError` and no refused word, and SHALL find that the Check_Module does not refuse either of them.
15. THE test suite SHALL name a Fixture only as text in its own test and SHALL NOT open any file under `data/accounts/`.
16. THE test suite SHALL test the case rule and the slash rule of the Refused_Texts with three further Fixtures, each a file that would otherwise check: one that holds `Data/Accounts`, one that holds `data\accounts`, and one that holds `KEYS.CSV`; and SHALL find that each is refused with a reason that names the text as the file spells it and the number of the line, written in the test from the Fixture's own text.
17. IF a line that begins with the Word `import` holds the text `/-` after the stripping of criterion 7, THEN THE Check_Module SHALL refuse the file with a reason that names the rule: a block comment on an import line is not read as module names, and the line is refused, with the number of the line.
18. THE test suite SHALL test criterion 7 with a Fixture whose import line is `import Lean -- note` and that would otherwise check, and SHALL find that the Check_Module accepts it; and SHALL test criterion 17 with a Fixture whose import line holds a block comment, and SHALL find that it is refused with a reason that names the rule and the line number written in the test from the Fixture's own text.

### Requirement 7: Run Lean on the file, in the project, with a timeout

**User Story:** As an agent, I want the file checked by the real Lean in the project's own folder, so that the verdict is the verdict of the real compiler.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. WHEN the Check_Module has accepted a file by Requirements 5 and 6, THE Check_Module SHALL run the Lean_Program on the file's Resolved_Path, with the Project_Top as the working folder.
2. WHEN the environment variable `LEAN_BIN` is set and is not empty, THE Check_Module SHALL use the program that it names as the Lean_Program.
3. WHEN `LEAN_BIN` is unset or empty, THE Check_Module SHALL use the program `lean` on the PATH as the Lean_Program; and WHEN there is none on the PATH, THE Check_Module SHALL use the program in elan's own place in the home folder of the user: `.elan/bin/lean.exe` on Windows and `.elan/bin/lean` elsewhere.
4. IF none of the three places holds a program, or `LEAN_BIN` names a program that does not exist, THEN THE Check_Module SHALL say that no Lean was found, SHALL name the three places it looked at (in the case of `LEAN_BIN`, the one it named), SHALL give no Verdict, and THE Lean_Check_Tool SHALL return that as a result of the tool that is marked as an error.
5. IF the Lean_Program has not ended after the Run_Timeout of 120 seconds, THEN THE Check_Module SHALL end it, and SHALL give the Verdict `does not check` with the reason that Lean did not finish in 120 seconds; the reason of criterion 13 of Requirement 9 applies as well when the run left no Error_Line.
6. IF the Lean_Program cannot be started, THEN THE Check_Module SHALL give the Verdict `does not check` with the reason that Lean failed to run and the cause that the system gave. A Lean_Program that was started and ended with a code other than 0 is judged by criterion 13 of Requirement 9.
7. THE Check_Module SHALL read `LEAN_BIN`, the PATH and the home folder at each call, and SHALL NOT hold their values from one call to the next.
8. THE Check_Module SHALL pass the file's path to the Lean_Program as one argument and not through a shell, so that a path with a space or a quote is one argument.
9. THE Check_Module SHALL accept a Run_Timeout override as an argument of its own function, for the tests only; THE Lean_Check_Tool and the Check_Command SHALL NOT give a way to change the Run_Timeout.
10. THE test suite SHALL test criteria 1 to 8 on a real Lean, with the real Lean_Program found by the criteria 2 and 3, a Case_Folder, and a Check_Server started in a folder that is not the Case_Folder; criterion 4 with `LEAN_BIN` set to a name that does not exist, and with `LEAN_BIN` unset, an empty PATH and a made-up home folder; and criterion 5 through the override of criterion 9 with a Fixture whose `#eval` does not end.
11. IF the test suite finds no Lean, THEN THE Proof_Test_Script SHALL fail with the message of criterion 4 and SHALL NOT skip the tests that need Lean, and no test of this spec SHALL replace the Lean_Program with a stand-in.

### Requirement 8: Give back only the parts of Lean's output that matter, cut to a fixed length

**User Story:** As an agent, I want Lean's error lines, its axiom lines and the output of my `#eval`, and nothing else, so that the answer is short and carries nothing the file did not ask for.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. THE Check_Module SHALL return the Verdict, the Error_Lines, the Axiom_Lines and the Eval_Output, and SHALL return no other part of the Lean_Output and none of the Lean_Program's standard error; THE Check_Module SHALL sort the lines of the Lean_Output into these sections by the rule of criterion 2.
2. THE Check_Module SHALL sort the lines of the Lean_Output as follows. A diagnostic line is a line that begins with the file's path, a line number, a column number and then `error:` or `warning:`. Every line after a diagnostic line belongs to that diagnostic, until the next diagnostic line or the next `#print axioms` header. A continuation line of an error belongs to the Error_Lines. A continuation line of a warning that is not a sorry warning is left out of the result. A continuation line of a sorry warning belongs to the Sorry_Report. Only a line outside every diagnostic can be Eval_Output. WHEN the Lean_Output holds a line that is none of an error line, an axioms line, a Sorry_Report line or an Eval_Output line, THE Check_Module SHALL leave it out of the result. This rule sorts the output for display only; the Verdict still rests on the five conditions of Requirement 9.
3. THE Check_Module SHALL cut each of the three sections, Error_Lines, Axiom_Lines and Eval_Output, to the Output_Limit, and WHEN it cuts a section, THE Check_Module SHALL end the section with a marker that says the section was cut and by how many characters.
4. WHEN a section is not longer than the Output_Limit, THE Check_Module SHALL return it whole and without the marker.
5. THE Check_Module SHALL return each section under its own label, and SHALL return an empty section as the label with the text `none`.
6. THE design SHALL state the Output_Limit and the way the Check_Module tells the three kinds of line apart, by the sectioning rule of criterion 2.
7. THE test suite SHALL test criteria 1 to 5 with a Fixture whose `#eval` prints a text longer than the Output_Limit, a Fixture with an error, a Fixture with `#print axioms` lines, and a Fixture whose Lean_Output holds a line of a kind that criterion 2 leaves out; and SHALL write the expected text in the test from the Fixture's own text.
8. THE test suite SHALL test criteria 1 and 2 with a real multi-line Lean error, produced by the real Lean_Program in the tests that run Lean (the Fixture's own text is the source of the error, and no Lean_Output is written by hand), and SHALL find that the continuation lines of the error are in the Error_Lines, that none of them is in the Eval_Output, and that the expected lines are written in the test from the Fixture's own text.

### Requirement 9: Give a verdict that does not rest on Lean's exit code

**User Story:** As an agent, I want the verdict `checks` only when the file really proves what it says, so that a file with `sorry` or a false axiom never passes.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. THE Check_Module SHALL NOT rest the Verdict `checks` on the exit code 0 of the Lean_Program, since a file that uses `sorry` ends with 0; and THE Check_Module SHALL NOT ignore an exit code other than 0, which criterion 13 judges.
2. THE Check_Module SHALL give the Verdict `checks` only when all five of these hold: (a) the Lean_Output has no error line; (b) the Lean_Output has no Sorry_Report; (c) the file's text holds no Declared_Axiom; (d) the Axiom_Lines name no axiom other than the Lean_Own_Axioms; (e) every Theorem_Name of the file has an Axiom_Line of its own.
3. THE Check_Module SHALL find the Theorem_Names and the Declared_Axioms by reading the file's text, and SHALL find (a), (b), (d) and (e) from the Lean_Output.
4. THE Check_Module SHALL read a Declared_Axiom from a line only, and SHALL read every line of the file, including lines inside comments and strings, so that a text cannot hide a declaration from the reading.
5. WHEN (a), (b), (c) and (d) hold and (e) fails, THE Check_Module SHALL give the Verdict `incomplete`, and SHALL name each Theorem_Name that has no Axiom_Line, and SHALL say that an axiom can come in through an imported file and that only a `#print axioms` line shows it.
6. WHEN any of (a) to (d) fails, THE Check_Module SHALL give the Verdict `does not check`, and SHALL give every reason that fails among (a) to (e), each as its own line, with the line of the file or of the Lean_Output that shows it.
7. WHEN the Check_Module gives any Verdict but `checks`, THE Lean_Check_Tool SHALL return it as a result of the tool that is marked as an error.
8. WHEN the Check_Module gives the Verdict `checks`, THE Lean_Check_Tool SHALL return it as a result of the tool that is not marked as an error, with the sections of Requirement 8.
9. THE Check_Module SHALL say that a Verdict covers the file as it was read at the call, and SHALL claim nothing about what the file's theorems mean.
10. THE test suite SHALL test criteria 1 to 8 with these Fixtures, each copied into a Case_Folder: a clean file with a `#print axioms` line for each theorem, which gives `checks`; a file with an error; a file with `sorry`, which ends with 0 and gives `does not check`; a file that declares a false axiom and proves a theorem from it with no `#print axioms` line, which gives `does not check` with both reason (c) and reason (e); a clean theorem with no `#print axioms` line, which gives `incomplete` and names the theorem; and a file whose theorem rests on an axiom that is not a Lean_Own_Axiom without the file declaring one (by `native_decide`), which gives `does not check` with reason (d).
11. THE test suite SHALL test criterion 1 with the Fixture that uses `sorry`: THE test SHALL run the real Lean_Program on it, SHALL find that Lean ends with the code 0, and SHALL find that the Verdict is `does not check`.
12. THE test suite SHALL write the expected Verdict of each Fixture in the test from what the Fixture's own text says.
13. THE Check_Module SHALL record the end of each run of the Lean_Program as the run-end fact `{ code, timedOut }`, where `timedOut` is true only when the timer of the Run_Timeout ended the run, and SHALL decide a timeout by the `timedOut` flag alone and never by the name of a signal, because on Windows the end of a process by `child.kill()` does not depend on the name of the signal. IF the Lean_Output holds no Error_Line and `timedOut` is true, THEN THE Check_Module SHALL give the Verdict `does not check` with a reason that says the run was killed by the timeout and printed no error line. IF the Lean_Output holds no Error_Line, `timedOut` is false and `code` is a number N other than 0, THEN THE Check_Module SHALL give the Verdict `does not check` with the reason `Lean exited with code N and printed no error line`.
14. THE Check_Module SHALL count the reason of criterion 13 among the reasons of criterion 6, so that a Verdict other than `does not check` never follows a run-end fact whose `timedOut` is true or whose `code` is other than 0.
15. THE test suite SHALL test criteria 13 and 14 on a real Lean with the Fixture whose `#eval` does not end, run through the Run_Timeout override of criterion 9 of Requirement 7, and SHALL find the Verdict `does not check` with a reason that holds the text `printed no error line`; and SHALL write the expected reason in the test from the Fixture's own text and from the fact that the run was ended by the timeout, not from the Check_Module's output and not by comparing the name of a signal. THE exit-code rule of criteria 13 and 14 is testable at the level of the pure verdict function, which takes the run-end fact and the Lean_Output text and gives the Verdict and the reasons; THE test suite SHALL therefore also test it there with made-up run-end facts (`{ code: N, timedOut: false }` for a code N other than 0, and `{ code, timedOut: true }`) and a Lean_Output that holds no Error_Line. That test runs no Lean and does not stand in for the Lean_Program; the tests on a real Lean stay as the first sentence of this criterion says.

### Requirement 10: Offer the prompt that starts a proof

**User Story:** As an agent, I want a prompt that takes a function and its file and asks me to follow the skill, so that I start a proof the same way every time.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. THE Prove_Prompt SHALL take two arguments, `function_name` and `file`, both strings and both required.
2. WHEN a client asks for the prompt with both arguments, THE Check_Server SHALL answer with one user message that gives the function's name and the file, and asks for the steps of the skill `prove-in-lean` on that function.
3. THE message SHALL name the tool `lean_check` and SHALL say that the file under `proof/` is checked with that tool and with the file's full path.
4. IF an argument is missing or is not a string, THEN THE Check_Server SHALL answer with a JSON-RPC error that names the argument.
5. THE Prove_Prompt SHALL read no file and run no program.
6. THE test suite SHALL test criteria 1 to 5 by speaking the protocol to a separate process of the Check_Server, and SHALL find the function's name and the file in the message as the test gave them.

### Requirement 11: Say in the skill what it is for

**User Story:** As an agent, I want the skill's description to say when to use it, so that Kiro starts it for the right request.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. THE Skill SHALL begin with a front matter block that holds the fields `name` and `description`.
2. THE Skill SHALL set `name` to `prove-in-lean`.
3. THE Skill SHALL set `description` to a text that says to use the skill when asked to prove a property of a function of this project in Lean.
4. THE Skill SHALL give its steps as a numbered list, each step short.
5. THE Skill SHALL use no word of the Banned_Words of `plain-screen` and SHALL name no person.
6. THE test suite SHALL test criteria 1 to 5 by reading the Skill.

### Requirement 12: Teach the steps of the model and the theorems

**User Story:** As an agent, I want the steps that say how to write the model and the theorems, so that a proof is about the function's intent and each theorem says something.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. THE Skill SHALL give a step that says to read the function and its spec first, and to take the function's intent from the spec, the design and the code, and from no outside file.
2. THE Skill SHALL give a step that says to write the model in a file under `proof/` that keeps the structure of the source, and to begin the file with a header that names the source file and the lines it models.
3. THE Skill SHALL give a step that says to state the intent as theorems, each with one comment line above it in plain words.
4. THE Skill SHALL give a step that says to give, for each theorem, one concrete input that meets all of the theorem's assumptions, checked in Lean, so that no theorem is empty of content.
5. THE Skill SHALL give a step that says to use only Lean's own core library.
6. THE Skill SHALL give a step that says to write no `sorry`, no `admit` and no axiom of this project's own.
7. THE Skill SHALL give a step that says to write one `#print axioms` line for each theorem.
8. THE Skill SHALL give a step that says that a proof file reads no file and runs no IO.
9. THE Skill SHALL give a step that says to check the file with the `lean_check` tool after every change, giving the file's full path, and never with a shell command.
10. THE test suite SHALL test criteria 1 to 9 by reading the Skill for the phrases that the design lists, one set for each criterion, and SHALL name the missing step in its failure message.

### Requirement 13: Teach the steps of the differential test, the stuck proof and the stop

**User Story:** As an agent, I want the steps that say how to compare the model with the real function, what to do with a counterexample and when to stop, so that a proof is tied to the code and never forced.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. THE Skill SHALL give a step that says to write a differential test that runs the same generated inputs, aimed at the boundaries, through the model and through this project's own function, the model by way of the runner.
2. THE Skill SHALL give a step that says that the runner's text, the part with `main`, lies in `proof/Run.lean`; that it is the one Lean text that may use IO; that it has no import and no Lean project file; that it does not check by itself; that it reads only standard input and writes only standard output; and that it is never given to the `lean_check` tool.
3. THE Skill SHALL give a step that says that the test command joins the model's text and the runner's text in a temporary file outside this repository and runs Lean on that file.
4. THE Skill SHALL give a step that says that the differential test writes its result to a file with the fields `cases`, `agree` and `firstMismatch`, and fails on the first difference.
5. THE Skill SHALL give a step that says that, when a proof is stuck at an input that breaks the property, the agent states that input as a theorem named `bug_` followed by the property, checks it in Lean, writes a small script that runs that input on the real, unmodified code, and reports what the script shows.
6. THE Skill SHALL give a step that says to stop after eight failed checks of a file, and to say which theorem did not go through and what Lean said.
7. THE Skill SHALL give a step that says never to weaken a theorem to make it pass.
8. THE test suite SHALL test criteria 1 to 7 by reading the Skill for the phrases that the design lists, one set for each criterion, and SHALL name the missing step in its failure message.
9. THE Skill SHALL NOT claim that a model proves the real function: THE Skill SHALL say that a theorem is about the model and that the differential test is what ties the model to the code, as far as the inputs it ran.

### Requirement 14: Offer the same check as a command

**User Story:** As a maintainer, I want to run the same check from a terminal, so that I see the verdict the tool gives, without Kiro.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. THE Check_Command SHALL call the Check_Module, and SHALL hold no second copy of any rule of Requirements 5 to 9.
2. WHEN a path is given, THE Check_Command SHALL make it a Full_Path from the folder it is run in, and SHALL then apply Requirement 5 to the result.
3. THE Check_Command SHALL print the Verdict, the reasons and the sections of Requirement 8 to standard output.
4. WHEN the Verdict is `checks`, THE Check_Command SHALL end with the code 0.
5. WHEN the Verdict is `incomplete` or `does not check`, or the Check_Command gives a Refusal or says that no Lean was found, THE Check_Command SHALL end with a code other than 0.
6. WHEN the path names the Runner_File, THE Check_Command SHALL pass it by: it SHALL print a line that says that `Run.lean` is not checked, SHALL NOT read it and SHALL NOT run the Lean_Program, and SHALL end with the code 0.
7. IF no path is given, or more than one is given, THEN THE Check_Command SHALL print a line of usage and end with a code other than 0.
8. THE Check_Command SHALL be the script `proof:check` in the scripts block of `package.json`, and SHALL write no file.
9. THE test suite SHALL test criteria 1 to 7 by running the Check_Command as a separate process from a folder inside a Case_Folder with a relative path, and from another folder, with the Fixtures of Requirement 9 and with the Runner_File.

### Requirement 15: Test the server on a real Lean, apart from `npm test`

**User Story:** As a maintainer, I want the tests that run Lean to stand apart from `npm test`, so that the project's main test run needs no Lean.

**Source:** the brief of this spec. `.kiro/steering/working-agreement.md`, "Tests" and "Done means".

#### Acceptance Criteria

1. THE test suite SHALL make each Case_Folder inside a folder that the repository's `.gitignore` names (for the design to choose), never outside the project, and SHALL remove it after the case, so that no test writes under `proof/`, under `data/` or under the Power_Folder.
2. THE test suite SHALL copy a Fixture into the `proof` folder of a Case_Folder for each case, and SHALL NOT run any test against the repository's own `proof/`.
3. THE Power_Folder SHALL hold, beside the test, one Fixture for each case of Requirements 6 and 9 and for the two further cases of criterion 9 of this requirement, so that every case of the brief has a file.
4. THE Proof_Test_Script SHALL be the script `test:proof-kit` in the scripts block of `package.json`, and SHALL run the tests of the Power_Folder with Node's own test runner, and SHALL NOT be run by the script `test`.
5. THE Proof_Test_Script SHALL fail, and not skip, when a Lean_Program is not found (Requirement 7.11).
6. THE name of each test of this spec SHALL carry the number of the Requirement and of the criterion that the test checks.
7. THE test suite SHALL NOT weaken, skip or delete a test to make it pass, and SHALL report the failing input where a test fails.
8. THE test suite SHALL add no package, SHALL make no network call, and SHALL open no file under `data/accounts/`.
9. THE test suite SHALL hold the two further cases that the brief does not list and that Requirement 9 needs: the Fixture that rests on `native_decide`, and a Fixture that uses a theorem inside a namespace with its `#print axioms` line.

### Requirement 16: Scan the proof folder for the private names, in `npm test`

**User Story:** As a maintainer, I want `npm test` to fail when a file under `proof/` holds the name of the keys file or of the accounts folder, so that a proof file never carries them even though the tool is not run.

**Source:** the brief of this spec. `.kiro/steering/working-agreement.md`, "Scope".

#### Acceptance Criteria

1. THE Keys_Scan_Test SHALL walk every file under the repository's `proof/` folder, at any depth, the Runner_File included, and SHALL fail when the text of any file holds a Refused_Text, matched by the rule of the Glossary (ignoring case, either slash).
2. WHEN a file holds a Refused_Text, THE Keys_Scan_Test SHALL name the file and the line in its failure message, and SHALL NOT print the line's other text.
3. WHEN the repository has no `proof/` folder, THE Keys_Scan_Test SHALL pass and SHALL say in its name or its output that no folder was found; it SHALL NOT make the folder.
4. THE Keys_Scan_Test SHALL use the Refused_Texts of the Check_Module (one list) and not a second list.
5. THE Keys_Scan_Test SHALL be a Vitest example test under `tests/`, and SHALL run in `npm test`.
6. THE test suite SHALL test the scan itself on a made-up folder, in an ignored folder of the repository, with a folder that holds each Refused_Text, and each of the spellings `Data/Accounts`, `data\accounts` and `KEYS.CSV`, in a file at depth one and at depth two, a folder that holds none, and an empty folder, and SHALL NOT run these tests against `proof/`.

### Requirement 17: Keep to the project's limits and report the status honestly

**User Story:** As a maintainer, I want this spec to change only what the plan lets it change and to call the power working only when it has been seen working, so that nothing runs ahead of its check.

**Source:** the brief of this spec. `.kiro/steering/working-agreement.md`, "Scope" and "Honesty".

#### Acceptance Criteria

1. THE System SHALL change nothing under `.github/workflows`.
2. THE System SHALL, besides new files, change only the scripts block of `package.json`, and SHALL add to it only the scripts `proof:check` and `test:proof-kit`.
3. THE System SHALL add no dependency; IF a package seems needed, THEN THE System SHALL name it and its version and wait for the maintainer's yes.
4. THE System SHALL NOT edit `docs/research/`, and SHALL NOT open `data/accounts/keys.csv`.
5. THE System SHALL describe the Check_Server, the Lean_Check_Tool, the Prove_Prompt, the Skill and the Check_Command, in every text it writes outside the tests, as "not run" until the Walk of criterion 6 is recorded.
6. THE Walk SHALL be made after the tests pass, in Kiro, by importing the Power_Folder, starting the server in the imported copy, and calling the Lean_Check_Tool on a made-up file in the Proof_Folder of a made-up project, and SHALL save its report under `docs/kiro/evidence/`.
7. THE Walk SHALL record whether Kiro started the server from the imported copy with the argument `server/server.mjs`, the Verdict that the tool gave, and the Lean_Program it used, in `docs/kiro/log.md`.
8. THE Walk SHALL NOT be a gate of `npm test`, and the test suite SHALL run no Kiro and no browser.
9. THE last task of this spec SHALL run `npm test` and `npm run test:proof-kit`, record their results, and stop for the Walk; the closing run of `npm run accept` is not part of this spec.
10. THE System SHALL name no person in any file that this spec writes.
