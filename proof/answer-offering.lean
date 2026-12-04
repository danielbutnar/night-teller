/-
  Model of the offering rule of `computeAnswer` in `src/answer/answer.ts`.

  Source: file `src/answer/answer.ts`, function `computeAnswer`. The model
  stands for steps 3 to 6 of that function's own comments, which are lines 109
  to 159 of `src/answer/answer.ts`:
    step 3  the Nearest_Office of each institution, among its open
            full-service offices only (smallest distance, ties by the
            smaller office number);
    step 4  one Candidate_Account per institution: its Tied_Row with the
            lowest row number (lines 120 to 131 of `src/answer/answer.ts`);
    step 5  keep a candidate only when its Nearest_Office is within the Reach;
    step 6  nearest first, ties by the smaller CERT; take the first five.

  What the model leaves out, in plain words:
    * the floating-point computation of `distanceKm`. A distance here is an
      opaque whole number given by the input, not a computed great-circle
      value;
    * the `REACH_ROUNDING_ALLOWANCE` tolerance of the Reach comparison. "Within
      reach" here is a plain less-than-or-equal with no tolerance.

  A theorem about this model is about the model. It is not about the real
  function.
-/

structure OfficeModel where
  cert : Int
  officeNumber : Int
  openFullService : Bool
  dist : Int
  deriving Repr, DecidableEq

structure TiedRowModel where
  cert : Int
  rowId : Int
  deriving Repr, DecidableEq

/-- A candidate is a tied row chosen by `candidateStep`. -/
abbrev CandidateModel := TiedRowModel

/-- The Reach, understood as greater than zero; that check is out of scope here. -/
abbrev ReachModel := Int

/-- Add one row to the accumulated candidates: one entry per cert, the lowest `rowId` wins. -/
def insertCandidate (acc : List TiedRowModel) (r : TiedRowModel) : List TiedRowModel :=
  match acc with
  | [] => [r]
  | a :: t =>
    if a.cert == r.cert then
      (if r.rowId < a.rowId then r :: t else a :: t)
    else
      a :: insertCandidate t r

/-- Step 4: for each cert present in the rows, exactly one result, the row with the lowest `rowId`.
    The input may hold any number of rows for one cert, in any order. -/
def candidateStep (rows : List TiedRowModel) : List CandidateModel :=
  rows.foldl insertCandidate []

/-- Is `o` nearer than `b`: smaller distance, or equal distance and smaller office number. -/
def nearer (o b : OfficeModel) : Bool :=
  decide (o.dist < b.dist) || (decide (o.dist = b.dist) && decide (o.officeNumber < b.officeNumber))

/-- Step 3: the Nearest_Office of one cert among its open full-service offices. -/
def nearestOffice (offices : List OfficeModel) (cert : Int) : Option OfficeModel :=
  offices.foldl
    (fun acc o =>
      if o.cert == cert && o.openFullService then
        match acc with
        | none => some o
        | some b => if nearer o b then some o else some b
      else acc)
    none

/-- Step 5: the candidate has a Nearest_Office and its distance is at most the Reach (no tolerance). -/
def withinReach (offices : List OfficeModel) (reach : ReachModel) (c : CandidateModel) : Bool :=
  match nearestOffice offices c.cert with
  | none => false
  | some o => decide (o.dist ≤ reach)

/-- Step 6: the sort key, the distance of the Nearest_Office and then the cert. -/
def rankKey (offices : List OfficeModel) (c : CandidateModel) : Int × Int :=
  match nearestOffice offices c.cert with
  | none => (0, c.cert)
  | some o => (o.dist, c.cert)

/-- Key order: smaller first component, then smaller second component. -/
def keyLe (a b : Int × Int) : Bool :=
  decide (a.1 < b.1) || (decide (a.1 = b.1) && decide (a.2 ≤ b.2))

/-- Insert into a list already sorted by `key`, after entries that are not later than it. -/
def insertSorted (key : CandidateModel → Int × Int) (x : CandidateModel) :
    List CandidateModel → List CandidateModel
  | [] => [x]
  | y :: t => if keyLe (key y) (key x) then y :: insertSorted key x t else x :: y :: t

/-- Insertion sort by `key`. -/
def sortByKey (key : CandidateModel → Int × Int) (l : List CandidateModel) : List CandidateModel :=
  l.foldr (insertSorted key) []

/-- Steps 4 to 6: candidate step, reach filter, order by rank key, first five. -/
def offeredModel (offices : List OfficeModel) (rows : List TiedRowModel) (reach : ReachModel) :
    List CandidateModel :=
  ((sortByKey (rankKey offices) ((candidateStep rows).filter (withinReach offices reach)))).take 5

-- A candidate whose bank has no open full-service office is never in the offered list.
theorem noOpenOfficeNotOffered (offices : List OfficeModel) (rows : List TiedRowModel)
    (reach : ReachModel) (c : CandidateModel)
    (h : ∀ o ∈ offices, o.cert = c.cert → o.openFullService = false) :
    c ∉ offeredModel offices rows reach := by
  intro hc
  have hins : ∀ (key : CandidateModel → Int × Int) (y x : CandidateModel)
      (l : List CandidateModel), x ∈ insertSorted key y l → x = y ∨ x ∈ l := by
    intro key y x l
    induction l with
    | nil => intro hx; simp [insertSorted] at hx; exact Or.inl hx
    | cons a t ih =>
      intro hx
      unfold insertSorted at hx
      split at hx
      · simp at hx
        rcases hx with hx | hx
        · exact Or.inr (by simp [hx])
        · rcases ih hx with h1 | h1
          · exact Or.inl h1
          · exact Or.inr (by simp [h1])
      · simp at hx
        rcases hx with hx | hx | hx
        · exact Or.inl hx
        · exact Or.inr (by simp [hx])
        · exact Or.inr (by simp [hx])
  have hsort : ∀ (key : CandidateModel → Int × Int) (x : CandidateModel)
      (l : List CandidateModel), x ∈ sortByKey key l → x ∈ l := by
    intro key x l
    induction l with
    | nil => intro hx; simp [sortByKey] at hx
    | cons y t ih =>
      intro hx
      have hx' : x ∈ insertSorted key y (sortByKey key t) := by
        simpa [sortByKey] using hx
      rcases hins key y x _ hx' with h1 | h1
      · simp [h1]
      · exact List.mem_cons_of_mem _ (ih h1)
  have hnone : nearestOffice offices c.cert = none := by
    unfold nearestOffice
    have key : ∀ (l : List OfficeModel),
        (∀ o ∈ l, o.cert = c.cert → o.openFullService = false) →
        ∀ acc : Option OfficeModel,
        l.foldl
          (fun acc o =>
            if o.cert == c.cert && o.openFullService then
              match acc with
              | none => some o
              | some b => if nearer o b then some o else some b
            else acc) acc = acc := by
      intro l
      induction l with
      | nil => intro _ acc; rfl
      | cons x t ih =>
        intro hl acc
        have hx : (x.cert == c.cert && x.openFullService) = false := by
          by_cases hc' : x.cert = c.cert
          · have h2 := hl x (by simp) hc'
            simp [h2]
          · simp [hc']
        simp only [List.foldl_cons]
        simp only [hx]
        simpa using ih (fun o ho => hl o (List.mem_cons_of_mem _ ho)) acc
    exact key offices h none
  unfold offeredModel at hc
  have h1 := hsort _ c _ (List.mem_of_mem_take hc)
  have h2 := (List.mem_filter.mp h1).2
  simp [withinReach, hnone] at h2

-- Witness: bank 7 has only a closed office, and its row is not offered.
#eval
  let offices : List OfficeModel := [{ cert := 7, officeNumber := 1, openFullService := false, dist := 1 }]
  let rows : List TiedRowModel := [{ cert := 7, rowId := 1 }]
  let c : CandidateModel := { cert := 7, rowId := 1 }
  (offices.all (fun o => o.cert != c.cert || !o.openFullService),
   rows.contains c, !((offeredModel offices rows 5).contains c))

example :
    (let offices : List OfficeModel := [{ cert := 7, officeNumber := 1, openFullService := false, dist := 1 }]
     let rows : List TiedRowModel := [{ cert := 7, rowId := 1 }]
     let c : CandidateModel := { cert := 7, rowId := 1 }
     offices.all (fun o => o.cert != c.cert || !o.openFullService) && rows.contains c
       && !((offeredModel offices rows 5).contains c)) = true := by decide

#print axioms noOpenOfficeNotOffered

-- A candidate whose nearest open office is farther than the reach is never in the offered list.
theorem outOfReachNotOffered (offices : List OfficeModel) (rows : List TiedRowModel)
    (reach : ReachModel) (c : CandidateModel) (o : OfficeModel)
    (ho : nearestOffice offices c.cert = some o) (hd : reach < o.dist) :
    c ∉ offeredModel offices rows reach := by
  intro hc
  have hins : ∀ (key : CandidateModel → Int × Int) (y x : CandidateModel)
      (l : List CandidateModel), x ∈ insertSorted key y l → x = y ∨ x ∈ l := by
    intro key y x l
    induction l with
    | nil => intro hx; simp [insertSorted] at hx; exact Or.inl hx
    | cons a t ih =>
      intro hx
      unfold insertSorted at hx
      split at hx
      · simp at hx
        rcases hx with hx | hx
        · exact Or.inr (by simp [hx])
        · rcases ih hx with h1 | h1
          · exact Or.inl h1
          · exact Or.inr (by simp [h1])
      · simp at hx
        rcases hx with hx | hx | hx
        · exact Or.inl hx
        · exact Or.inr (by simp [hx])
        · exact Or.inr (by simp [hx])
  have hsort : ∀ (key : CandidateModel → Int × Int) (x : CandidateModel)
      (l : List CandidateModel), x ∈ sortByKey key l → x ∈ l := by
    intro key x l
    induction l with
    | nil => intro hx; simp [sortByKey] at hx
    | cons y t ih =>
      intro hx
      have hx' : x ∈ insertSorted key y (sortByKey key t) := by
        simpa [sortByKey] using hx
      rcases hins key y x _ hx' with h1 | h1
      · simp [h1]
      · exact List.mem_cons_of_mem _ (ih h1)
  unfold offeredModel at hc
  have h1 := hsort _ c _ (List.mem_of_mem_take hc)
  have h2 := (List.mem_filter.mp h1).2
  simp [withinReach, ho] at h2
  have hd' : (reach : Int) < o.dist := hd
  have h2' : o.dist ≤ (reach : Int) := h2
  exact absurd h2' (Int.not_le.mpr hd')

-- Witness: bank 8 has an open office at distance 9, the reach is 5, and its row is not offered.
#eval
  let offices : List OfficeModel := [{ cert := 8, officeNumber := 2, openFullService := true, dist := 9 }]
  let rows : List TiedRowModel := [{ cert := 8, rowId := 4 }]
  let c : CandidateModel := { cert := 8, rowId := 4 }
  (match nearestOffice offices c.cert with
   | none => false
   | some o => decide (5 < o.dist),
   rows.contains c, !((offeredModel offices rows 5).contains c))

example :
    (let offices : List OfficeModel := [{ cert := 8, officeNumber := 2, openFullService := true, dist := 9 }]
     let rows : List TiedRowModel := [{ cert := 8, rowId := 4 }]
     let c : CandidateModel := { cert := 8, rowId := 4 }
     (match nearestOffice offices c.cert with
      | none => false
      | some o => decide (5 < o.dist)) && rows.contains c
       && !((offeredModel offices rows 5).contains c)) = true := by decide

#print axioms outOfReachNotOffered

-- Every offered candidate comes from the candidate step and is one of the input rows.
theorem offeredFromStepAndRows (offices : List OfficeModel) (rows : List TiedRowModel)
    (reach : ReachModel) (c : CandidateModel)
    (hc : c ∈ offeredModel offices rows reach) :
    c ∈ candidateStep rows ∧ c ∈ rows := by
  have hins : ∀ (key : CandidateModel → Int × Int) (y x : CandidateModel)
      (l : List CandidateModel), x ∈ insertSorted key y l → x = y ∨ x ∈ l := by
    intro key y x l
    induction l with
    | nil => intro hx; simp [insertSorted] at hx; exact Or.inl hx
    | cons a t ih =>
      intro hx
      unfold insertSorted at hx
      split at hx
      · simp at hx
        rcases hx with hx | hx
        · exact Or.inr (by simp [hx])
        · rcases ih hx with h1 | h1
          · exact Or.inl h1
          · exact Or.inr (by simp [h1])
      · simp at hx
        rcases hx with hx | hx | hx
        · exact Or.inl hx
        · exact Or.inr (by simp [hx])
        · exact Or.inr (by simp [hx])
  have hsort : ∀ (key : CandidateModel → Int × Int) (x : CandidateModel)
      (l : List CandidateModel), x ∈ sortByKey key l → x ∈ l := by
    intro key x l
    induction l with
    | nil => intro hx; simp [sortByKey] at hx
    | cons y t ih =>
      intro hx
      have hx' : x ∈ insertSorted key y (sortByKey key t) := by
        simpa [sortByKey] using hx
      rcases hins key y x _ hx' with h1 | h1
      · simp [h1]
      · exact List.mem_cons_of_mem _ (ih h1)
  have hic : ∀ (r x : TiedRowModel) (acc : List TiedRowModel),
      x ∈ insertCandidate acc r → x = r ∨ x ∈ acc := by
    intro r x acc
    induction acc with
    | nil => intro hx; simp [insertCandidate] at hx; exact Or.inl hx
    | cons a t ih =>
      intro hx
      unfold insertCandidate at hx
      split at hx
      · split at hx
        · simp at hx
          rcases hx with hx | hx
          · exact Or.inl hx
          · exact Or.inr (by simp [hx])
        · simp at hx
          rcases hx with hx | hx
          · exact Or.inr (by simp [hx])
          · exact Or.inr (by simp [hx])
      · simp at hx
        rcases hx with hx | hx
        · exact Or.inr (by simp [hx])
        · rcases ih hx with h1 | h1
          · exact Or.inl h1
          · exact Or.inr (by simp [h1])
  have hfold : ∀ (rs acc : List TiedRowModel) (x : TiedRowModel),
      x ∈ rs.foldl insertCandidate acc → x ∈ acc ∨ x ∈ rs := by
    intro rs
    induction rs with
    | nil => intro acc x hx; exact Or.inl hx
    | cons r t ih =>
      intro acc x hx
      simp only [List.foldl_cons] at hx
      rcases ih _ x hx with h1 | h1
      · rcases hic r x acc h1 with h2 | h2
        · exact Or.inr (by simp [h2])
        · exact Or.inl h2
      · exact Or.inr (List.mem_cons_of_mem _ h1)
  have hstep : ∀ x : TiedRowModel, x ∈ candidateStep rows → x ∈ rows := by
    intro x hx
    unfold candidateStep at hx
    rcases hfold rows [] x hx with h1 | h1
    · simp at h1
    · exact h1
  unfold offeredModel at hc
  have h1 := hsort _ c _ (List.mem_of_mem_take hc)
  have h2 := (List.mem_filter.mp h1).1
  exact ⟨h2, hstep c h2⟩

-- Witness: two banks, three input rows (two of bank 9), and every offered row is in the step and the input.
#eval
  let offices : List OfficeModel :=
    [{ cert := 9, officeNumber := 1, openFullService := true, dist := 2 },
     { cert := 10, officeNumber := 1, openFullService := true, dist := 3 }]
  let rows : List TiedRowModel :=
    [{ cert := 9, rowId := 3 }, { cert := 10, rowId := 1 }, { cert := 9, rowId := 2 }]
  let out := offeredModel offices rows 5
  (out.length, out.all (fun c => (candidateStep rows).contains c && rows.contains c))

example :
    (let offices : List OfficeModel :=
       [{ cert := 9, officeNumber := 1, openFullService := true, dist := 2 },
        { cert := 10, officeNumber := 1, openFullService := true, dist := 3 }]
     let rows : List TiedRowModel :=
       [{ cert := 9, rowId := 3 }, { cert := 10, rowId := 1 }, { cert := 9, rowId := 2 }]
     let out := offeredModel offices rows 5
     decide (out.length = 2)
       && out.all (fun c => (candidateStep rows).contains c && rows.contains c)) = true := by decide

#print axioms offeredFromStepAndRows

-- At most five candidates are offered, whatever the offices, rows and reach.
theorem offeredAtMostFive (offices : List OfficeModel) (rows : List TiedRowModel)
    (reach : ReachModel) :
    (offeredModel offices rows reach).length ≤ 5 := by
  unfold offeredModel
  exact List.length_take_le _ _

-- Witness: seven banks each with an open office within the reach of 10, so seven candidates qualify and five are offered.
#eval
  let offices : List OfficeModel :=
    [{ cert := 21, officeNumber := 1, openFullService := true, dist := 1 },
     { cert := 22, officeNumber := 1, openFullService := true, dist := 2 },
     { cert := 23, officeNumber := 1, openFullService := true, dist := 3 },
     { cert := 24, officeNumber := 1, openFullService := true, dist := 4 },
     { cert := 25, officeNumber := 1, openFullService := true, dist := 5 },
     { cert := 26, officeNumber := 1, openFullService := true, dist := 6 },
     { cert := 27, officeNumber := 1, openFullService := true, dist := 7 }]
  let rows : List TiedRowModel :=
    [{ cert := 21, rowId := 1 }, { cert := 22, rowId := 2 }, { cert := 23, rowId := 3 },
     { cert := 24, rowId := 4 }, { cert := 25, rowId := 5 }, { cert := 26, rowId := 6 },
     { cert := 27, rowId := 7 }]
  (((candidateStep rows).filter (withinReach offices 10)).length,
   (offeredModel offices rows 10).length)

example :
    (let offices : List OfficeModel :=
       [{ cert := 21, officeNumber := 1, openFullService := true, dist := 1 },
        { cert := 22, officeNumber := 1, openFullService := true, dist := 2 },
        { cert := 23, officeNumber := 1, openFullService := true, dist := 3 },
        { cert := 24, officeNumber := 1, openFullService := true, dist := 4 },
        { cert := 25, officeNumber := 1, openFullService := true, dist := 5 },
        { cert := 26, officeNumber := 1, openFullService := true, dist := 6 },
        { cert := 27, officeNumber := 1, openFullService := true, dist := 7 }]
     let rows : List TiedRowModel :=
       [{ cert := 21, rowId := 1 }, { cert := 22, rowId := 2 }, { cert := 23, rowId := 3 },
        { cert := 24, rowId := 4 }, { cert := 25, rowId := 5 }, { cert := 26, rowId := 6 },
        { cert := 27, rowId := 7 }]
     decide (((candidateStep rows).filter (withinReach offices 10)).length = 7)
       && decide ((offeredModel offices rows 10).length = 5)) = true := by decide

#print axioms offeredAtMostFive

-- When no bank of the input rows has an open office within the reach, nothing is offered.
theorem nothingReachableNothingOffered (offices : List OfficeModel) (rows : List TiedRowModel)
    (reach : ReachModel)
    (h : ∀ r ∈ rows, ¬ ∃ o ∈ offices, o.cert = r.cert ∧ o.openFullService = true ∧ o.dist ≤ reach) :
    offeredModel offices rows reach = [] := by
  have hins : ∀ (key : CandidateModel → Int × Int) (y x : CandidateModel)
      (l : List CandidateModel), x ∈ insertSorted key y l → x = y ∨ x ∈ l := by
    intro key y x l
    induction l with
    | nil => intro hx; simp [insertSorted] at hx; exact Or.inl hx
    | cons a t ih =>
      intro hx
      unfold insertSorted at hx
      split at hx
      · simp at hx
        rcases hx with hx | hx
        · exact Or.inr (by simp [hx])
        · rcases ih hx with h1 | h1
          · exact Or.inl h1
          · exact Or.inr (by simp [h1])
      · simp at hx
        rcases hx with hx | hx | hx
        · exact Or.inl hx
        · exact Or.inr (by simp [hx])
        · exact Or.inr (by simp [hx])
  have hsort : ∀ (key : CandidateModel → Int × Int) (x : CandidateModel)
      (l : List CandidateModel), x ∈ sortByKey key l → x ∈ l := by
    intro key x l
    induction l with
    | nil => intro hx; simp [sortByKey] at hx
    | cons y t ih =>
      intro hx
      have hx' : x ∈ insertSorted key y (sortByKey key t) := by
        simpa [sortByKey] using hx
      rcases hins key y x _ hx' with h1 | h1
      · simp [h1]
      · exact List.mem_cons_of_mem _ (ih h1)
  have hic : ∀ (r x : TiedRowModel) (acc : List TiedRowModel),
      x ∈ insertCandidate acc r → x = r ∨ x ∈ acc := by
    intro r x acc
    induction acc with
    | nil => intro hx; simp [insertCandidate] at hx; exact Or.inl hx
    | cons a t ih =>
      intro hx
      unfold insertCandidate at hx
      split at hx
      · split at hx
        · simp at hx
          rcases hx with hx | hx
          · exact Or.inl hx
          · exact Or.inr (by simp [hx])
        · simp at hx
          rcases hx with hx | hx
          · exact Or.inr (by simp [hx])
          · exact Or.inr (by simp [hx])
      · simp at hx
        rcases hx with hx | hx
        · exact Or.inr (by simp [hx])
        · rcases ih hx with h1 | h1
          · exact Or.inl h1
          · exact Or.inr (by simp [h1])
  have hfold : ∀ (rs acc : List TiedRowModel) (x : TiedRowModel),
      x ∈ rs.foldl insertCandidate acc → x ∈ acc ∨ x ∈ rs := by
    intro rs
    induction rs with
    | nil => intro acc x hx; exact Or.inl hx
    | cons r t ih =>
      intro acc x hx
      simp only [List.foldl_cons] at hx
      rcases ih _ x hx with h1 | h1
      · rcases hic r x acc h1 with h2 | h2
        · exact Or.inr (by simp [h2])
        · exact Or.inl h2
      · exact Or.inr (List.mem_cons_of_mem _ h1)
  have hstep : ∀ x : TiedRowModel, x ∈ candidateStep rows → x ∈ rows := by
    intro x hx
    unfold candidateStep at hx
    rcases hfold rows [] x hx with h1 | h1
    · simp at h1
    · exact h1
  have hnear : ∀ (k : Int) (l : List OfficeModel), (∀ p ∈ l, p ∈ offices) →
      ∀ acc : Option OfficeModel,
      (∀ o, acc = some o → o ∈ offices ∧ o.cert = k ∧ o.openFullService = true) →
      ∀ o, l.foldl
          (fun acc o =>
            if o.cert == k && o.openFullService then
              match acc with
              | none => some o
              | some b => if nearer o b then some o else some b
            else acc) acc = some o →
        o ∈ offices ∧ o.cert = k ∧ o.openFullService = true := by
    intro k l
    induction l with
    | nil => intro _ acc hacc o ho; exact hacc o ho
    | cons x t ih =>
      intro hl acc hacc o ho
      simp only [List.foldl_cons] at ho
      refine ih (fun p hp => hl p (List.mem_cons_of_mem _ hp)) _ ?_ o ho
      intro q hq
      have hxm : x ∈ offices := hl x (by simp)
      by_cases hc1 : x.cert = k
      · by_cases hc2 : x.openFullService = true
        · cases acc with
          | none =>
            have hq' : x = q := by simpa [hc1, hc2] using hq
            subst hq'
            exact ⟨hxm, hc1, hc2⟩
          | some b =>
            by_cases hn : nearer x b = true
            · have hq' : x = q := by simpa [hc1, hc2, hn] using hq
              subst hq'
              exact ⟨hxm, hc1, hc2⟩
            · have hq' : b = q := by simpa [hc1, hc2, hn] using hq
              subst hq'
              exact hacc _ rfl
        · have hq' : acc = some q := by simpa [hc2] using hq
          exact hacc q hq'
      · have hq' : acc = some q := by simpa [hc1] using hq
        exact hacc q hq'
  cases hres : offeredModel offices rows reach with
  | nil => rfl
  | cons c t =>
    exfalso
    have hc : c ∈ offeredModel offices rows reach := by
      rw [hres]; simp
    unfold offeredModel at hc
    have h1 := hsort _ c _ (List.mem_of_mem_take hc)
    have h2 := (List.mem_filter.mp h1).2
    have hcrow : c ∈ rows := hstep c (List.mem_filter.mp h1).1
    unfold withinReach at h2
    cases hn : nearestOffice offices c.cert with
    | none => simp [hn] at h2
    | some o =>
      simp [hn] at h2
      obtain ⟨hom, hoc, hoo⟩ := hnear c.cert offices (fun p hp => hp) none
        (by intro o ho; simp at ho) o (by unfold nearestOffice at hn; exact hn)
      exact h c hcrow ⟨o, hom, hoc, hoo, h2⟩

-- Witness: two rows of bank 31, whose only open office is at distance 9 with reach 5, and nothing is offered.
#eval
  let offices : List OfficeModel :=
    [{ cert := 31, officeNumber := 3, openFullService := true, dist := 9 },
     { cert := 32, officeNumber := 1, openFullService := false, dist := 1 }]
  let rows : List TiedRowModel :=
    [{ cert := 31, rowId := 5 }, { cert := 31, rowId := 6 }, { cert := 32, rowId := 7 }]
  (rows.length,
   rows.all (fun r => offices.all (fun o => o.cert != r.cert || !o.openFullService || decide (5 < o.dist))),
   (offeredModel offices rows 5).isEmpty)

example :
    (let offices : List OfficeModel :=
       [{ cert := 31, officeNumber := 3, openFullService := true, dist := 9 },
        { cert := 32, officeNumber := 1, openFullService := false, dist := 1 }]
     let rows : List TiedRowModel :=
       [{ cert := 31, rowId := 5 }, { cert := 31, rowId := 6 }, { cert := 32, rowId := 7 }]
     decide (rows.length = 3)
       && rows.all (fun r => offices.all (fun o => o.cert != r.cert || !o.openFullService || decide (5 < o.dist)))
       && (offeredModel offices rows 5).isEmpty) = true := by decide

#print axioms nothingReachableNothingOffered

/-- Every pair of consecutive entries is in key order: the earlier key is not after the later one. -/
def orderedBy (key : CandidateModel → Int × Int) : List CandidateModel → Bool
  | [] => true
  | [_] => true
  | a :: b :: t => keyLe (key a) (key b) && orderedBy key (b :: t)

-- The offered list is ordered nearest first, ties by the smaller cert: each entry's rank key is not after the next entry's (consecutive pairs, by the helper definition orderedBy).
theorem offeredOrderedByRank (offices : List OfficeModel) (rows : List TiedRowModel)
    (reach : ReachModel) :
    orderedBy (rankKey offices) (offeredModel offices rows reach) = true := by
  have htot : ∀ a b : Int × Int, keyLe a b = true ∨ keyLe b a = true := by
    intro a b
    obtain ⟨a1, a2⟩ := a
    obtain ⟨b1, b2⟩ := b
    simp only [keyLe, Bool.or_eq_true, Bool.and_eq_true, decide_eq_true_eq]
    omega
  have htrans : ∀ a b c : Int × Int, keyLe a b = true → keyLe b c = true →
      keyLe a c = true := by
    intro a b c hab hbc
    obtain ⟨a1, a2⟩ := a
    obtain ⟨b1, b2⟩ := b
    obtain ⟨c1, c2⟩ := c
    simp only [keyLe, Bool.or_eq_true, Bool.and_eq_true, decide_eq_true_eq] at hab hbc ⊢
    omega
  have hins : ∀ (key : CandidateModel → Int × Int) (y x : CandidateModel)
      (l : List CandidateModel), x ∈ insertSorted key y l → x = y ∨ x ∈ l := by
    intro key y x l
    induction l with
    | nil => intro hx; simp [insertSorted] at hx; exact Or.inl hx
    | cons a t ih =>
      intro hx
      unfold insertSorted at hx
      split at hx
      · simp at hx
        rcases hx with hx | hx
        · exact Or.inr (by simp [hx])
        · rcases ih hx with h1 | h1
          · exact Or.inl h1
          · exact Or.inr (by simp [h1])
      · simp at hx
        rcases hx with hx | hx | hx
        · exact Or.inl hx
        · exact Or.inr (by simp [hx])
        · exact Or.inr (by simp [hx])
  have hsortd : ∀ (key : CandidateModel → Int × Int) (y : CandidateModel)
      (l : List CandidateModel),
      orderedBy key l = true → orderedBy key (insertSorted key y l) = true := by
    intro key y l
    induction l with
    | nil => intro _; simp [insertSorted, orderedBy]
    | cons a t ih =>
      intro ho
      unfold insertSorted
      split
      · rename_i hle
        cases t with
        | nil => simp [insertSorted, orderedBy, hle]
        | cons b t' =>
          have hab : keyLe (key a) (key b) = true := by
            simp only [orderedBy, Bool.and_eq_true] at ho
            exact ho.1
          have hrest : orderedBy key (b :: t') = true := by
            simp only [orderedBy, Bool.and_eq_true] at ho
            exact ho.2
          have ih' := ih hrest
          by_cases hb : keyLe (key b) (key y) = true
          · have hr : insertSorted key y (b :: t') = b :: insertSorted key y t' := by
              simp [insertSorted, hb]
            rw [hr] at ih' ⊢
            simp only [orderedBy, Bool.and_eq_true]
            exact ⟨hab, ih'⟩
          · have hb' : keyLe (key b) (key y) = false := by simpa using hb
            have hyb : keyLe (key y) (key b) = true := by
              rcases htot (key b) (key y) with h | h
              · rw [h] at hb'; exact absurd hb' (by simp)
              · exact h
            have hr : insertSorted key y (b :: t') = y :: b :: t' := by
              simp [insertSorted, hb']
            rw [hr]
            simp only [orderedBy, Bool.and_eq_true]
            exact ⟨hle, hyb, hrest⟩
      · rename_i hn
        have hn' : keyLe (key a) (key y) = false := by simpa using hn
        have hya : keyLe (key y) (key a) = true := by
          rcases htot (key a) (key y) with h | h
          · rw [h] at hn'; exact absurd hn' (by simp)
          · exact h
        simp only [orderedBy, Bool.and_eq_true]
        exact ⟨hya, ho⟩
  have hsorted : ∀ (key : CandidateModel → Int × Int) (l : List CandidateModel),
      orderedBy key (sortByKey key l) = true := by
    intro key l
    induction l with
    | nil => simp [sortByKey, orderedBy]
    | cons y t ih =>
      have hs : sortByKey key (y :: t) = insertSorted key y (sortByKey key t) := rfl
      rw [hs]
      exact hsortd key y _ ih
  have htake : ∀ (key : CandidateModel → Int × Int) (l : List CandidateModel) (n : Nat),
      orderedBy key l = true → orderedBy key (l.take n) = true := by
    intro key l
    induction l with
    | nil => intro n _; simp [orderedBy]
    | cons a t ih =>
      intro n ho
      cases n with
      | zero => simp [orderedBy]
      | succ n =>
        cases t with
        | nil => simp [orderedBy]
        | cons b t' =>
          have hab : keyLe (key a) (key b) = true := by
            simp only [orderedBy, Bool.and_eq_true] at ho
            exact ho.1
          have hrest : orderedBy key (b :: t') = true := by
            simp only [orderedBy, Bool.and_eq_true] at ho
            exact ho.2
          cases n with
          | zero => simp [orderedBy]
          | succ m =>
            have h3 : orderedBy key (b :: List.take m t') = true := by
              simpa using ih (m + 1) hrest
            show orderedBy key (a :: b :: List.take m t') = true
            simp only [orderedBy, Bool.and_eq_true]
            exact ⟨hab, h3⟩
  unfold offeredModel
  exact htake _ _ 5 (hsorted _ _)

-- Witness: banks 40 and 41 tie at distance 4 and bank 42 is at distance 2, so the order is 42, 40, 41, and each consecutive pair is in key order.
#eval
  let offices : List OfficeModel :=
    [{ cert := 41, officeNumber := 1, openFullService := true, dist := 4 },
     { cert := 40, officeNumber := 1, openFullService := true, dist := 4 },
     { cert := 42, officeNumber := 1, openFullService := true, dist := 2 }]
  let rows : List TiedRowModel :=
    [{ cert := 41, rowId := 1 }, { cert := 40, rowId := 2 }, { cert := 42, rowId := 3 }]
  let out := offeredModel offices rows 5
  (out.map (fun c => c.cert), out.length,
   (out.zip out.tail).all (fun p => keyLe (rankKey offices p.1) (rankKey offices p.2)))

example :
    (let offices : List OfficeModel :=
       [{ cert := 41, officeNumber := 1, openFullService := true, dist := 4 },
        { cert := 40, officeNumber := 1, openFullService := true, dist := 4 },
        { cert := 42, officeNumber := 1, openFullService := true, dist := 2 }]
     let rows : List TiedRowModel :=
       [{ cert := 41, rowId := 1 }, { cert := 40, rowId := 2 }, { cert := 42, rowId := 3 }]
     let out := offeredModel offices rows 5
     (out.map (fun c => c.cert) == [42, 40, 41]) && decide (out.length = 3)
       && (out.zip out.tail).all (fun p => keyLe (rankKey offices p.1) (rankKey offices p.2))) = true := by
  decide

#print axioms offeredOrderedByRank

/-- No cert appears twice in the list of entries: each cert is counted at most once. -/
def distinctCerts (l : List CandidateModel) : Prop :=
  ∀ n : Int, (l.map (fun c => c.cert)).count n ≤ 1

-- Two accounts of one bank are never both offered: no cert appears twice in the result, whatever the offices, rows (any number per cert) and reach.
theorem offeredCertsDistinct (offices : List OfficeModel) (rows : List TiedRowModel)
    (reach : ReachModel) :
    distinctCerts (offeredModel offices rows reach) := by
  have hsplit1 : ∀ (x : Int) (t : List Int), (∀ n : Int, (x :: t).count n ≤ 1) →
      x ∉ t ∧ (∀ n : Int, t.count n ≤ 1) := by
    intro x t h
    constructor
    · intro hm
      have h1 := h x
      have h2 : t.count x ≠ 0 := fun h0 => (List.count_eq_zero.mp h0) hm
      rw [List.count_cons_self] at h1
      omega
    · intro n
      exact Nat.le_trans ((List.Sublist.cons x (List.Sublist.refl t)).count_le n) (h n)
  have hsplit2 : ∀ (x : Int) (t : List Int), x ∉ t → (∀ n : Int, t.count n ≤ 1) →
      ∀ n : Int, (x :: t).count n ≤ 1 := by
    intro x t hx ht n
    have h1 := ht n
    by_cases h : x = n
    · have h0 : t.count n = 0 := List.count_eq_zero.mpr (h ▸ hx)
      simp [h, h0]
    · simp [h, h1]
  have hic : ∀ (r x : TiedRowModel) (acc : List TiedRowModel),
      x ∈ insertCandidate acc r → x = r ∨ x ∈ acc := by
    intro r x acc
    induction acc with
    | nil => intro hx; simp [insertCandidate] at hx; exact Or.inl hx
    | cons a t ih =>
      intro hx
      unfold insertCandidate at hx
      split at hx
      · split at hx
        · simp at hx
          rcases hx with hx | hx
          · exact Or.inl hx
          · exact Or.inr (by simp [hx])
        · simp at hx
          rcases hx with hx | hx
          · exact Or.inr (by simp [hx])
          · exact Or.inr (by simp [hx])
      · simp at hx
        rcases hx with hx | hx
        · exact Or.inr (by simp [hx])
        · rcases ih hx with h1 | h1
          · exact Or.inl h1
          · exact Or.inr (by simp [h1])
  have hicn : ∀ (r : TiedRowModel) (acc : List TiedRowModel),
      (∀ n : Int, (acc.map (fun c => c.cert)).count n ≤ 1) →
      ∀ n : Int, ((insertCandidate acc r).map (fun c => c.cert)).count n ≤ 1 := by
    intro r acc
    induction acc with
    | nil =>
      intro _
      have h0 : insertCandidate [] r = [r] := rfl
      rw [h0]
      exact hsplit2 r.cert [] (by simp) (fun n => by simp)
    | cons a t ih =>
      intro hn
      obtain ⟨ha, ht⟩ := hsplit1 a.cert (t.map (fun c : TiedRowModel => c.cert)) (by simpa using hn)
      unfold insertCandidate
      split
      · rename_i hc
        have hc' : a.cert = r.cert := by simpa using hc
        split
        · exact hsplit2 r.cert (t.map (fun c => c.cert)) (by rw [← hc']; exact ha) ht
        · exact hsplit2 a.cert (t.map (fun c => c.cert)) ha ht
      · rename_i hc
        have hc' : a.cert ≠ r.cert := by simpa using hc
        refine hsplit2 a.cert ((insertCandidate t r).map (fun c => c.cert)) ?_ (ih ht)
        intro hm
        obtain ⟨x, hx, hxe⟩ := List.mem_map.mp hm
        rcases hic r x t hx with h1 | h1
        · rw [h1] at hxe
          exact hc' hxe.symm
        · exact ha (List.mem_map.mpr ⟨x, h1, hxe⟩)
  have hfn : ∀ (rs acc : List TiedRowModel),
      (∀ n : Int, (acc.map (fun c => c.cert)).count n ≤ 1) →
      ∀ n : Int, ((rs.foldl insertCandidate acc).map (fun c => c.cert)).count n ≤ 1 := by
    intro rs
    induction rs with
    | nil => intro acc h; exact h
    | cons r t ih =>
      intro acc h
      simp only [List.foldl_cons]
      exact ih _ (hicn r acc h)
  have hpi : ∀ (key : CandidateModel → Int × Int) (y : CandidateModel)
      (l : List CandidateModel), List.Perm (insertSorted key y l) (y :: l) := by
    intro key y l
    induction l with
    | nil => exact List.Perm.refl _
    | cons a t ih =>
      unfold insertSorted
      split
      · exact (List.Perm.cons a ih).trans (List.Perm.swap y a t)
      · exact List.Perm.refl _
  have hps : ∀ (key : CandidateModel → Int × Int) (l : List CandidateModel),
      List.Perm (sortByKey key l) l := by
    intro key l
    induction l with
    | nil => exact List.Perm.refl _
    | cons y t ih =>
      have hs : sortByKey key (y :: t) = insertSorted key y (sortByKey key t) := rfl
      rw [hs]
      exact (hpi key y _).trans (List.Perm.cons y ih)
  have hstep : ∀ n : Int, ((candidateStep rows).map (fun c => c.cert)).count n ≤ 1 := by
    unfold candidateStep
    exact hfn rows [] (fun n => by simp)
  have hfil : ∀ n : Int, (((candidateStep rows).filter (withinReach offices reach)).map
      (fun c => c.cert)).count n ≤ 1 := fun n =>
    Nat.le_trans ((List.Sublist.map _ List.filter_sublist).count_le n) (hstep n)
  have hsorted : ∀ n : Int, ((sortByKey (rankKey offices)
      ((candidateStep rows).filter (withinReach offices reach))).map
      (fun c => c.cert)).count n ≤ 1 := fun n =>
    Nat.le_trans (Nat.le_of_eq ((List.Perm.map (fun c : CandidateModel => c.cert) (hps _ _)).count_eq n)) (hfil n)
  unfold distinctCerts offeredModel
  intro n
  exact Nat.le_trans ((List.Sublist.map _ (List.take_sublist ..)).count_le n) (hsorted n)

-- Witness: the input holds two rows of bank 50 and one of bank 51, and the result holds one row of bank 50.
#eval
  let offices : List OfficeModel :=
    [{ cert := 50, officeNumber := 1, openFullService := true, dist := 2 },
     { cert := 51, officeNumber := 1, openFullService := true, dist := 3 }]
  let rows : List TiedRowModel :=
    [{ cert := 50, rowId := 8 }, { cert := 51, rowId := 9 }, { cert := 50, rowId := 7 }]
  let out := offeredModel offices rows 5
  ((rows.filter (fun r => r.cert == 50)).length,
   (out.filter (fun c => c.cert == 50)).length,
   out.map (fun c => c.rowId))

example :
    (let offices : List OfficeModel :=
       [{ cert := 50, officeNumber := 1, openFullService := true, dist := 2 },
        { cert := 51, officeNumber := 1, openFullService := true, dist := 3 }]
     let rows : List TiedRowModel :=
       [{ cert := 50, rowId := 8 }, { cert := 51, rowId := 9 }, { cert := 50, rowId := 7 }]
     let out := offeredModel offices rows 5
     decide ((rows.filter (fun r => r.cert == 50)).length = 2)
       && decide ((out.filter (fun c => c.cert == 50)).length = 1)
       && (out.map (fun c => c.rowId) == [7, 9])) = true := by decide

#print axioms offeredCertsDistinct

-- Offering is monotone in the reach: what is offered at a smaller reach is still offered at a larger one.
theorem offeredMonotoneInReach (offices : List OfficeModel) (rows : List TiedRowModel)
    (r1 r2 : ReachModel) (h : r1 ≤ r2) (c : CandidateModel)
    (hc : c ∈ offeredModel offices rows r1) :
    c ∈ offeredModel offices rows r2 := by
  have h' : (r1 : Int) ≤ (r2 : Int) := h
  have hk : ∀ a b : Int × Int, b.1 < a.1 → keyLe a b = false := by
    intro a b hab
    obtain ⟨a1, a2⟩ := a
    obtain ⟨b1, b2⟩ := b
    have hab' : b1 < a1 := hab
    cases ht : keyLe (a1, a2) (b1, b2) with
    | false => rfl
    | true =>
      simp only [keyLe, Bool.or_eq_true, Bool.and_eq_true, decide_eq_true_eq] at ht
      omega
  have hk2 : ∀ a b : Int × Int, a.1 < b.1 → keyLe a b = true := by
    intro a b hab
    obtain ⟨a1, a2⟩ := a
    obtain ⟨b1, b2⟩ := b
    have hab' : a1 < b1 := hab
    simp only [keyLe, Bool.or_eq_true, Bool.and_eq_true, decide_eq_true_eq]
    omega
  have hins : ∀ (key : CandidateModel → Int × Int) (y x : CandidateModel)
      (l : List CandidateModel), x ∈ insertSorted key y l → x = y ∨ x ∈ l := by
    intro key y x l
    induction l with
    | nil => intro hx; simp [insertSorted] at hx; exact Or.inl hx
    | cons a t ih =>
      intro hx
      unfold insertSorted at hx
      split at hx
      · simp at hx
        rcases hx with hx | hx
        · exact Or.inr (by simp [hx])
        · rcases ih hx with h1 | h1
          · exact Or.inl h1
          · exact Or.inr (by simp [h1])
      · simp at hx
        rcases hx with hx | hx | hx
        · exact Or.inl hx
        · exact Or.inr (by simp [hx])
        · exact Or.inr (by simp [hx])
  have hsort : ∀ (key : CandidateModel → Int × Int) (x : CandidateModel)
      (l : List CandidateModel), x ∈ sortByKey key l → x ∈ l := by
    intro key x l
    induction l with
    | nil => intro hx; simp [sortByKey] at hx
    | cons y t ih =>
      intro hx
      have hx' : x ∈ insertSorted key y (sortByKey key t) := by
        simpa [sortByKey] using hx
      rcases hins key y x _ hx' with h1 | h1
      · simp [h1]
      · exact List.mem_cons_of_mem _ (ih h1)
  have hL1 : ∀ (key : CandidateModel → Int × Int) (x : CandidateModel)
      (Q : List CandidateModel), (∀ y ∈ Q, keyLe (key y) (key x) = false) →
      ∀ P : List CandidateModel, insertSorted key x (P ++ Q) = insertSorted key x P ++ Q := by
    intro key x Q hQ P
    induction P with
    | nil =>
      cases Q with
      | nil => simp [insertSorted]
      | cons y q =>
        have hy := hQ y (by simp)
        simp [insertSorted, hy]
    | cons a P' ih =>
      by_cases hle : keyLe (key a) (key x) = true
      · simp [insertSorted, hle, ih]
      · simp [insertSorted, hle]
  have hL2 : ∀ (key : CandidateModel → Int × Int) (x : CandidateModel)
      (P : List CandidateModel), (∀ y ∈ P, keyLe (key y) (key x) = true) →
      ∀ Q : List CandidateModel, insertSorted key x (P ++ Q) = P ++ insertSorted key x Q := by
    intro key x P hP Q
    induction P with
    | nil => simp
    | cons a P' ih =>
      have ha := hP a (by simp)
      have ih' := ih (fun y hy => hP y (by simp [hy]))
      simp [insertSorted, ha, ih']
  have hdist1 : ∀ (r : ReachModel) (x : CandidateModel),
      withinReach offices r x = true → (rankKey offices x).1 ≤ r := by
    intro r x hx
    unfold withinReach at hx
    unfold rankKey
    cases hn : nearestOffice offices x.cert with
    | none => simp [hn] at hx
    | some o =>
      simp [hn] at hx ⊢
      exact hx
  have hdist2 : ∀ x : CandidateModel, withinReach offices r2 x = true →
      ¬ withinReach offices r1 x = true → r1 < (rankKey offices x).1 := by
    intro x hx h1
    unfold withinReach at hx h1
    unfold rankKey
    cases hn : nearestOffice offices x.cert with
    | none => simp [hn] at hx
    | some o =>
      simp [hn] at hx h1 ⊢
      omega
  have hmono : ∀ x : CandidateModel, withinReach offices r1 x = true →
      withinReach offices r2 x = true := by
    intro x hx
    unfold withinReach at hx ⊢
    cases hn : nearestOffice offices x.cert with
    | none => simp [hn] at hx
    | some o =>
      simp [hn] at hx ⊢
      exact Int.le_trans hx h'
  have hS1b : ∀ (l : List CandidateModel) (y : CandidateModel),
      y ∈ sortByKey (rankKey offices) (l.filter (withinReach offices r1)) →
      (rankKey offices y).1 ≤ r1 := by
    intro l y hy
    have h1 := hsort _ y _ hy
    exact hdist1 r1 y (List.mem_filter.mp h1).2
  have hinv : ∀ l : List CandidateModel, ∃ B : List CandidateModel,
      sortByKey (rankKey offices) (l.filter (withinReach offices r2)) =
        sortByKey (rankKey offices) (l.filter (withinReach offices r1)) ++ B ∧
      ∀ y ∈ B, r1 < (rankKey offices y).1 := by
    intro l
    induction l with
    | nil => exact ⟨[], by simp [sortByKey], by simp⟩
    | cons x t ih =>
      obtain ⟨B, hS, hB⟩ := ih
      have hs : ∀ (z : CandidateModel) (m : List CandidateModel),
          sortByKey (rankKey offices) (z :: m) =
            insertSorted (rankKey offices) z (sortByKey (rankKey offices) m) :=
        fun _ _ => rfl
      by_cases h1x : withinReach offices r1 x = true
      · have h2x := hmono x h1x
        rw [List.filter_cons_of_pos h1x, List.filter_cons_of_pos h2x, hs, hs, hS]
        refine ⟨B, ?_, hB⟩
        apply hL1
        intro y hy
        exact hk _ _ (Int.lt_of_le_of_lt (hdist1 r1 x h1x) (hB y hy))
      · by_cases h2x : withinReach offices r2 x = true
        · rw [List.filter_cons_of_neg h1x, List.filter_cons_of_pos h2x, hs, hS]
          have hxr := hdist2 x h2x h1x
          refine ⟨insertSorted (rankKey offices) x B, ?_, ?_⟩
          · apply hL2
            intro y hy
            exact hk2 _ _ (Int.lt_of_le_of_lt (hS1b t y hy) hxr)
          · intro y hy
            rcases hins _ x y B hy with h3 | h3
            · rw [h3]; exact hxr
            · exact hB y h3
        · rw [List.filter_cons_of_neg h1x, List.filter_cons_of_neg h2x]
          exact ⟨B, hS, hB⟩
  unfold offeredModel at hc ⊢
  obtain ⟨B, hS, _⟩ := hinv (candidateStep rows)
  rw [hS, List.take_append]
  exact List.mem_append_left _ hc

-- Witness: banks 60 and 61 are at distance 1 and 3; with reach 2 one is offered, with reach 4 both, and everything offered at 2 is offered at 4.
#eval
  let offices : List OfficeModel :=
    [{ cert := 60, officeNumber := 1, openFullService := true, dist := 1 },
     { cert := 61, officeNumber := 1, openFullService := true, dist := 3 }]
  let rows : List TiedRowModel := [{ cert := 61, rowId := 2 }, { cert := 60, rowId := 1 }]
  (decide ((2 : Int) ≤ 4),
   (offeredModel offices rows 2).length,
   (offeredModel offices rows 4).length,
   (offeredModel offices rows 2).all (fun c => (offeredModel offices rows 4).contains c))

example :
    (let offices : List OfficeModel :=
       [{ cert := 60, officeNumber := 1, openFullService := true, dist := 1 },
        { cert := 61, officeNumber := 1, openFullService := true, dist := 3 }]
     let rows : List TiedRowModel := [{ cert := 61, rowId := 2 }, { cert := 60, rowId := 1 }]
     decide ((2 : Int) ≤ 4)
       && decide ((offeredModel offices rows 2).length = 1)
       && decide ((offeredModel offices rows 4).length = 2)
       && (offeredModel offices rows 2).all (fun c => (offeredModel offices rows 4).contains c)) = true := by
  decide

#print axioms offeredMonotoneInReach

-- Order independence of the offered result (bounded check only, not a proved statement).
-- Property: for any reordering of the office list and any reordering of the row list, the
-- offered result holds the same entries, read as a set; the order inside the result follows
-- the rank-key rule proved above. This file proves nothing of it. It only runs the model on
-- every reordering of the rows and on chosen reorderings of the offices of two fixed inputs,
-- and prints how many (offices, rows, reach) triples it covered and whether all agreed.

/-- All ways to put `x` into a list. -/
def insertAt {α : Type} (x : α) : List α → List (List α)
  | [] => [[x]]
  | y :: t => (x :: y :: t) :: (insertAt x t).map (fun p => y :: p)

/-- All reorderings of a list. -/
def perms {α : Type} : List α → List (List α)
  | [] => [[]]
  | x :: t => (perms t).flatMap (insertAt x)

/-- The rotations of a list, each starting at a different place. -/
def rotations {α : Type} (l : List α) : List (List α) :=
  (List.range l.length).map (fun i => l.drop i ++ l.take i)

/-- Same entries in both lists, whatever their order. -/
def sameAsSet (a b : List CandidateModel) : Bool :=
  a.all (fun x => b.contains x) && b.all (fun x => a.contains x)

/-- Run the model on every given office order, every row order and every reach; give the count and whether all agree with the base order. -/
def orderCheck (offices : List OfficeModel) (rows : List TiedRowModel)
    (officeOrders : List (List OfficeModel)) (reaches : List Int) : Nat × Bool :=
  let triples := officeOrders.flatMap (fun po =>
    (perms rows).flatMap (fun pr => reaches.map (fun r => (po, pr, r))))
  (triples.length,
   triples.all (fun t => sameAsSet (offeredModel t.1 t.2.1 t.2.2) (offeredModel offices rows t.2.2)))

-- Input A: a tie of two offices of one bank, a closed office, two rows of one bank; all office orders and all row orders.
-- Input B: six banks, so the take-5 step cuts, seven rows (two of one bank); rotations of the offices and all row orders.
-- The line prints (count A, all agree A, count B, all agree B).
#eval
  let officesA : List OfficeModel :=
    [{ cert := 1, officeNumber := 1, openFullService := true, dist := 2 },
     { cert := 1, officeNumber := 2, openFullService := true, dist := 2 },
     { cert := 2, officeNumber := 1, openFullService := true, dist := 1 },
     { cert := 3, officeNumber := 1, openFullService := false, dist := 1 }]
  let rowsA : List TiedRowModel :=
    [{ cert := 1, rowId := 5 }, { cert := 1, rowId := 3 }, { cert := 2, rowId := 4 }, { cert := 3, rowId := 9 }]
  let officesB : List OfficeModel :=
    [{ cert := 1, officeNumber := 1, openFullService := true, dist := 3 },
     { cert := 2, officeNumber := 1, openFullService := true, dist := 1 },
     { cert := 3, officeNumber := 1, openFullService := true, dist := 2 },
     { cert := 4, officeNumber := 1, openFullService := true, dist := 1 },
     { cert := 5, officeNumber := 1, openFullService := true, dist := 3 },
     { cert := 6, officeNumber := 1, openFullService := true, dist := 2 }]
  let rowsB : List TiedRowModel :=
    [{ cert := 1, rowId := 1 }, { cert := 2, rowId := 2 }, { cert := 3, rowId := 3 },
     { cert := 4, rowId := 4 }, { cert := 5, rowId := 5 }, { cert := 6, rowId := 6 },
     { cert := 1, rowId := 7 }]
  let a := orderCheck officesA rowsA (perms officesA) [0, 1, 2, 3]
  let b := orderCheck officesB rowsB (rotations officesB) [2, 3]
  (a.1, a.2, b.1, b.2)
