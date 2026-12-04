/-
  Runner of the differential test. It is not a model and it is not checked on
  its own: the differential-test script joins the text of the model file in
  front of this text, and Lean runs the joined text once.

  Input: standard input only, one case per line, whole numbers separated by
  spaces, each list led by its length:
    number of offices, then four numbers per office
      (cert, office number, open full-service 1 or 0, dist),
    number of rows, then two numbers per row (cert, row id),
    the reach.
  Any number of rows may stand for one cert.

  Output: standard output only, one line per case: the row ids of the offered
  list in order, separated by spaces (an empty line when nothing is offered),
  or the word ERR when the line cannot be read as a case.
-/

/-- Read the whole numbers of one line; any other character ends a number. -/
def parseGo : List Char → Option (Bool × Int) → List Int → List Int
  | [], cur, acc =>
    (match cur with
     | some (neg, v) => (if neg then -v else v) :: acc
     | none => acc).reverse
  | c :: t, cur, acc =>
    if c.isDigit then
      let d : Int := ((c.toNat - 48 : Nat) : Int)
      match cur with
      | some (neg, v) => parseGo t (some (neg, v * 10 + d)) acc
      | none => parseGo t (some (false, d)) acc
    else if c == '-' then
      parseGo t (some (true, 0)) (match cur with
        | some (neg, v) => (if neg then -v else v) :: acc
        | none => acc)
    else
      parseGo t none (match cur with
        | some (neg, v) => (if neg then -v else v) :: acc
        | none => acc)

def parseInts (line : String) : List Int :=
  parseGo line.toList none []

/-- Offices from groups of four numbers, at most `k` of them. -/
def chunkOffices : Nat → List Int → List OfficeModel
  | 0, _ => []
  | k + 1, a :: b :: c :: d :: t =>
    { cert := a, officeNumber := b, openFullService := decide (c ≠ 0), dist := d } :: chunkOffices k t
  | _, _ => []

/-- Rows from groups of two numbers, at most `k` of them. -/
def chunkRows : Nat → List Int → List TiedRowModel
  | 0, _ => []
  | k + 1, a :: b :: t => { cert := a, rowId := b } :: chunkRows k t
  | _, _ => []

/-- One case from its numbers, or nothing when the numbers do not fit the layout. -/
def decodeCase (xs : List Int) : Option (List OfficeModel × List TiedRowModel × Int) :=
  match xs with
  | [] => none
  | no :: r1 =>
    let n := no.toNat
    let r2 := r1.drop (4 * n)
    match r2 with
    | [] => none
    | nr :: r3 =>
      let m := nr.toNat
      let r4 := r3.drop (2 * m)
      match r4 with
      | [reach] =>
        if no < 0 || nr < 0 || r1.length < 4 * n || r3.length < 2 * m then none
        else some (chunkOffices n r1, chunkRows m r3, reach)
      | _ => none

def main : IO Unit := do
  let stdin ← IO.getStdin
  let stdout ← IO.getStdout
  let mut done := false
  while !done do
    let line ← stdin.getLine
    if line.isEmpty then
      done := true
    else
      match decodeCase (parseInts line) with
      | some (offices, rows, reach) =>
        stdout.putStrLn (" ".intercalate ((offeredModel offices rows reach).map (fun c => toString c.rowId)))
      | none => stdout.putStrLn "ERR"
  stdout.flush
