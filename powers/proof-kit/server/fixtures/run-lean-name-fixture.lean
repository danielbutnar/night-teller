-- Runner file fixture: the tests copy it as Run.lean (and as run.lean, RUN.LEAN). It is never checked.
def main : IO Unit := do
  let line ← (← IO.getStdin).getLine
  (← IO.getStdout).putStr line
