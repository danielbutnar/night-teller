---
name: prove-in-lean
description: Use this skill when asked to prove a property of a function of this project in Lean. It gives the steps to write a model, state theorems, check them with the lean_check tool, and compare the model with the real function.
---

# Prove a property of a function in Lean

Status: seen working in Kiro's command line on 4 December 2026 (K2).

Follow the steps in order.

1. Read the function and its spec first.
   - Take the function's intent from the spec, the design and the code.
   - Use no outside file for the intent.
2. Write the model in a file under `proof/`.
   - Keep the structure of the source.
   - Begin the file with a header that names the source file and the lines it models.
3. State the intent as theorems.
   - Put one comment line in plain words above each theorem.
4. Give each theorem one concrete witness.
   - It is one input that meets all of the theorem's assumptions.
   - Check it in Lean, so that no theorem is empty of content.
5. Use only Lean's own core library.
6. Write no `sorry`, no `admit` and no axiom of this project's own.
7. Write one `#print axioms` line for each theorem.
8. A proof file reads no file and runs no IO.
9. Check the file with the `lean_check` tool after every change.
   - Give the file's full path.
   - Never check with a shell command.
10. Write a differential test.
    - It runs the same generated inputs, aimed at the boundaries, through the model and through this project's own function.
    - The model runs by way of the runner.
11. The runner's text, the part with `main`, lies in `proof/Run.lean`.
    - It is the one Lean text that may use IO.
    - It has no import and no Lean project file.
    - It does not check by itself.
    - It reads only standard input and writes only standard output.
    - Never give it to the `lean_check` tool.
12. The test command joins the model's text and the runner's text.
    - It writes them to a temporary file outside this repository and runs Lean on that file.
13. The differential test writes its result to a file.
    - The fields are `cases`, `agree` and `firstMismatch`.
    - The test fails on the first difference.
14. When a proof is stuck at an input that breaks the property, do not force it.
    - State that input as a theorem named `bug_` followed by the property.
    - Check that theorem in Lean.
    - Write a small script that runs that input on the real, unmodified code.
    - Report what the script shows.
15. Stop after eight failed checks of a file.
    - Say which theorem did not go through.
    - Say what Lean said.
16. Never weaken a theorem to make it pass.

## What a proof says

A theorem is about the model. It is not about the real function.

The differential test ties the model to the code only as far as the inputs it ran.

Say this in every report. Write no sentence that says a model proves the real function.
