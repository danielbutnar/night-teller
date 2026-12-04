/-
  Runner of experiment 1b's differential test, for the model proof/closed-branches.lean.
  It is not a model and it is not checked on its own: the script scripts/1b/diff.mjs joins
  the text of the model file in front of this text, and Lean runs the joined text once.

  Input: standard input only, one case per line, whole numbers separated by spaces:
    number of banks of the table, then the banks,
    the reach,
    number of events, then seven numbers per event
      (site number, bank, dist, change code, year, month, day).
  The EFFDATE of an event is the date written YYYY-MM-DD followed by "T00:00:00".

  Output: standard output only, one line per case, three parts separated by " | ":
    the struck-out list as "site:date" entries in the model's order,
    the count of closed branches within reach,
    the counts by year as "year:count" entries in the model's order;
  or the word ERR when the line cannot be read as a case.
-/

/-- Read the whole numbers of one line; any other character ends a number. -/
def runParse : List Char → Option Nat → List Nat → List Nat
  | [], cur, acc => (match cur with | some v => v :: acc | none => acc).reverse
  | c :: t, cur, acc =>
    if c.isDigit then
      runParse t (some ((cur.getD 0) * 10 + (c.toNat - 48))) acc
    else
      runParse t none (match cur with | some v => v :: acc | none => acc)

/-- A whole number written with at least `k` digits, zeros in front. -/
def runPad (k n : Nat) : String :=
  let s := toString n
  String.ofList (List.replicate (k - s.length) '0') ++ s

/-- The EFFDATE text of a date. -/
def runEffdate (y m d : Nat) : Text :=
  (runPad 4 y ++ "-" ++ runPad 2 m ++ "-" ++ runPad 2 d ++ "T00:00:00").toList

/-- Events from groups of seven numbers, at most `k` of them. -/
def runEvents : Nat → List Nat → List Event
  | 0, _ => []
  | k + 1, i :: b :: d :: c :: y :: m :: dd :: t =>
    { site := { id := i, bank := b, dist := d }, code := c, effdate := runEffdate y m dd } :: runEvents k t
  | _, _ => []

/-- One case from its numbers, or nothing when the numbers do not fit the layout. -/
def runDecode (xs : List Nat) : Option (List Nat × Nat × List Event) :=
  match xs with
  | [] => none
  | nb :: r1 =>
    let banks := r1.take nb
    match r1.drop nb with
    | reach :: ne :: r2 =>
      if r1.length < nb || r2.length != 7 * ne then none
      else some (banks, reach, runEvents ne r2)
    | _ => none

/-- The answer line of one case. -/
def runAnswer (banks : List Nat) (reach : Nat) (events : List Event) : String :=
  let struck := (struckOut banks reach events).map (fun p => toString p.1.id ++ ":" ++ String.ofList p.2)
  let years := (closedByYear banks reach events).map (fun p => String.ofList p.1 ++ ":" ++ toString p.2)
  " ".intercalate struck ++ " | " ++ toString (closedCount banks reach events) ++ " | " ++ " ".intercalate years

def main : IO Unit := do
  let stdin ← IO.getStdin
  let stdout ← IO.getStdout
  let mut done := false
  while !done do
    let line ← stdin.getLine
    if line.isEmpty then
      done := true
    else
      match runDecode (runParse line.toList none []) with
      | some (banks, reach, events) => stdout.putStrLn (runAnswer banks reach events)
      | none => stdout.putStrLn "ERR"
  stdout.flush
