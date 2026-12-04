/-
  Model of the closed-branches rule.

  Sources, and the only sources: the two files that both builds received.
    * docs/kiro/briefs/closed-branches.md
    * tests/acceptance/closed-branches/closed-branches.test.ts
  No code of either build and no spec of either build was read for this model.

  What the model holds, in plain words:
    * A site is a bank branch with a number, its bank, and its distance from
      the typed postcode, a whole number in one unit.
    * A register event has a site, a change code and an EFFDATE kept as a
      list of characters. A closing is an event with the code 721. Its date is
      the first ten characters of the EFFDATE.
    * A site is closed when at least one closing event names its number.
      A site that the data also records as open is therefore closed.
    * The struck-out list holds one entry for each closing event of a bank of
      the table within reach: the site and its closing date.
    * The offered list holds the sites of the input that belong to a bank of
      the table, are within reach, and are not closed.
    * The counts are the length of the struck-out list and, for each year (the
      first four characters of the date), how many entries have that year.

  What the model leaves out:
    * the drawing of the page: that an entry is shown inside an element that
      strikes it out, and where its date stands on the screen;
    * the saved register file and the accounts table: events and sites are
      given by the input, nothing is read from a file;
    * how a distance is computed, and whether a distance exactly equal to the
      reach is within it. The sources do not say. The model takes "within"
      as "at most", and a case at exactly the reach is not counted for or
      against a build;
    * whether two closing events of one site are merged into one entry or
      counted twice, and whether a later opening undoes a closing. The sources
      do not say. The model keeps one entry for each closing event, and a
      case of that kind is not counted for or against a build;
    * any order of the lists, the street names, the postcode, and the
      accounts themselves.

  A theorem about this model is about the model. It is not about either build.
-/

abbrev Text := List Char

structure Site where
  id : Nat
  bank : Nat
  dist : Nat
  deriving DecidableEq, Repr

structure Event where
  site : Site
  code : Nat
  effdate : Text
  deriving DecidableEq, Repr

/-- The code of a closing event, "Branch Closing". -/
def closingCode : Nat := 721

/-- An event is a closing when its code is 721. -/
def isClosing (e : Event) : Bool := decide (e.code = closingCode)

/-- The date part of an EFFDATE: its first ten characters. -/
def datePart (s : Text) : Text := s.take 10

/-- The year of a date: its first four characters. -/
def yearOfDate (d : Text) : Text := d.take 4

/-- Within reach, taken as at most the reach. -/
def inReach (d reach : Nat) : Bool := decide (d ≤ reach)

/-- A site number is closed when some closing event names it. -/
def closedId (events : List Event) (i : Nat) : Bool :=
  events.any (fun e => isClosing e && decide (e.site.id = i))

/-- The closing events of a bank of the table within reach. -/
def closingsInReach (banks : List Nat) (reach : Nat) (events : List Event) : List Event :=
  events.filter (fun e => isClosing e && decide (e.site.bank ∈ banks) && inReach e.site.dist reach)

/-- The struck-out list: each closing within reach with its date. -/
def struckOut (banks : List Nat) (reach : Nat) (events : List Event) : List (Site × Text) :=
  (closingsInReach banks reach events).map (fun e => (e.site, datePart e.effdate))

/-- The offered list: sites of the table within reach that are not closed. -/
def offered (banks : List Nat) (reach : Nat) (events : List Event) (sites : List Site) :
    List Site :=
  sites.filter (fun s => decide (s.bank ∈ banks) && inReach s.dist reach && !closedId events s.id)

/-- How many closed branches lie within reach. -/
def closedCount (banks : List Nat) (reach : Nat) (events : List Event) : Nat :=
  (struckOut banks reach events).length

/-- The year of each entry of the struck-out list. -/
def closedYears (banks : List Nat) (reach : Nat) (events : List Event) : List Text :=
  (struckOut banks reach events).map (fun p => yearOfDate p.2)

/-- Each distinct year of the list with how many entries have it, the fuel being the list length. -/
def tally {α : Type} [DecidableEq α] : Nat → List α → List (α × Nat)
  | 0, _ => []
  | _ + 1, [] => []
  | n + 1, y :: t =>
    (y, ((y :: t).filter (fun z => decide (z = y))).length) ::
      tally n ((y :: t).filter (fun z => !decide (z = y)))

/-- How many closed branches lie within reach in each year. -/
def closedByYear (banks : List Nat) (reach : Nat) (events : List Event) : List (Text × Nat) :=
  tally (closedYears banks reach events).length (closedYears banks reach events)

/-- A site of the made-up inputs. -/
def site (i b d : Nat) : Site := { id := i, bank := b, dist := d }

/-- An event of the made-up inputs. -/
def ev (i b d code : Nat) (s : String) : Event :=
  { site := site i b d, code := code, effdate := s.toList }

-- A closed branch is never offered: no offered site has the number of a closing event.
theorem closedNeverOffered (banks : List Nat) (reach : Nat) (events : List Event)
    (sites : List Site) (e : Event) (he : e ∈ events) (hc : isClosing e = true) :
    ∀ s ∈ offered banks reach events sites, s.id ≠ e.site.id := by
  intro s hs hid
  have hc2 : closedId events s.id = true := by
    unfold closedId
    rw [List.any_eq_true]
    exact ⟨e, he, by simp [hc, hid]⟩
  have h2 := (List.mem_filter.mp hs).2
  rw [hc2] at h2
  simp at h2

-- Witness: site 5 has a closing, site 6 has none, and only site 6 is offered.
example :
    (let e1 := ev 5 1 3 721 "2011-10-07T00:00:00"
     let out := offered [1] 10 [e1] [site 5 1 3, site 6 1 4]
     isClosing e1 && decide (out = [site 6 1 4]) && out.all (fun s => s.id != e1.site.id)) = true := by
  decide

#print axioms closedNeverOffered

-- A closed branch is listed only with its closing date: each entry is a closing event's site and the date part of that event's EFFDATE.
theorem struckEntryHasItsDate (banks : List Nat) (reach : Nat) (events : List Event)
    (x : Site × Text) (hx : x ∈ struckOut banks reach events) :
    ∃ e ∈ events, isClosing e = true ∧ x = (e.site, datePart e.effdate) := by
  unfold struckOut closingsInReach at hx
  rw [List.mem_map] at hx
  obtain ⟨e, he, rfl⟩ := hx
  have h1 := List.mem_filter.mp he
  have h2 := h1.2
  simp only [Bool.and_eq_true] at h2
  exact ⟨e, h1.1, h2.1.1, rfl⟩

-- Witness: one closing at site 5 gives one entry carrying the first ten characters of its EFFDATE.
example :
    (let e1 := ev 5 1 3 721 "2011-10-07T00:00:00"
     let out := struckOut [1] 10 [e1]
     decide (out = [(site 5 1 3, "2011-10-07".toList)])) = true := by
  decide

#print axioms struckEntryHasItsDate

-- Nothing beyond the reach is offered: every offered site is at most the reach away.
theorem offeredWithinReach (banks : List Nat) (reach : Nat) (events : List Event)
    (sites : List Site) :
    ∀ s ∈ offered banks reach events sites, s.dist ≤ reach := by
  intro s hs
  have h := (List.mem_filter.mp hs).2
  simp only [Bool.and_eq_true, inReach, decide_eq_true_eq] at h
  exact h.1.2

-- Witness: sites at 3 and 5 are offered with reach 5, the site at 6 is not.
example :
    (let out := offered [1] 5 [] [site 1 1 3, site 2 1 5, site 3 1 6]
     decide (out = [site 1 1 3, site 2 1 5]) && out.all (fun s => decide (s.dist ≤ 5))
       && !(out.contains (site 3 1 6))) = true := by
  decide

#print axioms offeredWithinReach

-- Every closing of a bank of the table within reach is shown, whatever the year of its date.
theorem closingsAllShown (banks : List Nat) (reach : Nat) (events : List Event)
    (e : Event) (he : e ∈ events) (hc : isClosing e = true) (hb : e.site.bank ∈ banks)
    (hd : e.site.dist ≤ reach) :
    (e.site, datePart e.effdate) ∈ struckOut banks reach events := by
  unfold struckOut closingsInReach
  rw [List.mem_map]
  exact ⟨e, List.mem_filter.mpr ⟨he, by simp [hc, hb, hd, inReach]⟩, rfl⟩

-- Witness: closings dated 1999, 2011 and 2024 are all shown, and the one beyond the reach is not.
example :
    (let es := [ev 1 1 2 721 "1999-01-02T00:00:00", ev 2 1 4 721 "2011-10-07T00:00:00",
                ev 3 1 9 721 "2024-12-31T00:00:00", ev 4 1 11 721 "2020-11-02T00:00:00"]
     let out := struckOut [1] 10 es
     (es.take 3).all (fun e => isClosing e && decide ((e.site, datePart e.effdate) ∈ out))
       && decide (out.length = 3)) = true := by
  decide

#print axioms closingsAllShown

-- An event is a closing exactly when its code is 721.
theorem closingIffCode721 (e : Event) : isClosing e = true ↔ e.code = 721 := by
  unfold isClosing closingCode
  exact ⟨fun h => of_decide_eq_true h, fun h => decide_eq_true h⟩

-- Witness: an event with code 721 is a closing and one with code 722 is not.
example :
    (isClosing (ev 1 1 1 721 "") && !(isClosing (ev 1 1 1 722 ""))) = true := by
  decide

#print axioms closingIffCode721

-- The date of a closing is the date part of its EFFDATE: when the first ten characters are a date, the date part is that date.
theorem datePartIsFirstTen (d r : Text) (h : d.length = 10) : datePart (d ++ r) = d := by
  unfold datePart
  exact List.take_left' h

-- Witness: the EFFDATE "2011-10-07T00:00:00" has the date part "2011-10-07".
example :
    (let d := "2011-10-07".toList
     let r := "T00:00:00".toList
     decide (d.length = 10) && decide (datePart (d ++ r) = d)) = true := by
  decide

#print axioms datePartIsFirstTen

-- Events with a code other than 721 give no entry at all.
theorem otherCodesNoEntry (banks : List Nat) (reach : Nat) (events : List Event)
    (h : ∀ e ∈ events, isClosing e = false) : struckOut banks reach events = [] := by
  unfold struckOut closingsInReach
  have hf : events.filter (fun e => isClosing e && decide (e.site.bank ∈ banks) && inReach e.site.dist reach) = [] := by
    rw [List.filter_eq_nil_iff]
    intro e he
    simp [h e he]
  rw [hf]
  rfl

-- Witness: two events with the codes 722 and 100 at a bank of the table within reach give an empty list.
example :
    (let es := [ev 1 1 2 722 "2011-10-07T00:00:00", ev 2 1 3 100 "2012-01-01T00:00:00"]
     es.all (fun e => !isClosing e) && (struckOut [1] 10 es).isEmpty) = true := by
  decide

#print axioms otherCodesNoEntry

-- The count of closed branches within reach is the number of closing events of the table's banks within reach.
theorem closedCountIsClosings (banks : List Nat) (reach : Nat) (events : List Event) :
    closedCount banks reach events = (closingsInReach banks reach events).length := by
  simp [closedCount, struckOut]

-- Witness: three closings within reach, one beyond it and one other event give the count 3.
example :
    (let es := [ev 1 1 2 721 "1999-01-02T00:00:00", ev 2 1 4 721 "2011-10-07T00:00:00",
                ev 3 1 9 721 "2011-12-31T00:00:00", ev 4 1 11 721 "2020-11-02T00:00:00",
                ev 5 1 1 722 "2020-11-02T00:00:00"]
     decide (closedCount [1] 10 es = 3) && decide ((closingsInReach [1] 10 es).length = 3)) = true := by
  decide

#print axioms closedCountIsClosings

-- Counting a list in groups of equal items: the item's count and the count of the others add up to the length.
theorem filterLenAdd {α : Type} [DecidableEq α] (a : α) (t : List α) :
    (t.filter (fun z => decide (z = a))).length + (t.filter (fun z => !decide (z = a))).length
      = t.length := by
  induction t with
  | nil => simp
  | cons b t ih =>
    by_cases h : b = a <;> simp [List.filter_cons, h] <;> omega

-- Witness: in the list 1, 2, 1, 3 the item 1 counts 2 and the others count 2, which is 4.
example :
    (let t := [1, 2, 1, 3]
     decide ((t.filter (fun z => decide (z = 1))).length + (t.filter (fun z => !decide (z = 1))).length
       = t.length)) = true := by
  decide

#print axioms filterLenAdd

-- Dropping the item a does not change how many times a different item y stands in the list.
theorem filterNeFilterEq {α : Type} [DecidableEq α] (a y : α) (hne : y ≠ a) (t : List α) :
    (t.filter (fun z => !decide (z = a))).filter (fun z => decide (z = y))
      = t.filter (fun z => decide (z = y)) := by
  induction t with
  | nil => simp
  | cons b t ih =>
    by_cases hb : b = a <;> by_cases hy : b = y <;> simp_all [List.filter_cons]

-- Witness: from 1, 2, 3, 2 take away the item 1, and the items equal to 2 stay the same.
example :
    (let t := [1, 2, 3, 2]
     decide ((2 : Nat) ≠ 1)
       && decide ((t.filter (fun z => !decide (z = 1))).filter (fun z => decide (z = 2))
            = t.filter (fun z => decide (z = 2)))) = true := by
  decide

#print axioms filterNeFilterEq

-- The counts of the years add up to the length of the list, given enough fuel.
theorem tallySum {α : Type} [DecidableEq α] :
    ∀ (n : Nat) (l : List α), l.length ≤ n → ((tally n l).map Prod.snd).sum = l.length := by
  intro n
  induction n with
  | zero =>
    intro l hl
    cases l with
    | nil => simp [tally]
    | cons a t => simp at hl
  | succ n ih =>
    intro l hl
    cases l with
    | nil => simp [tally]
    | cons a t =>
      have hr : (a :: t).filter (fun z => !decide (z = a)) = t.filter (fun z => !decide (z = a)) := by
        simp [List.filter_cons]
      have hc : ((a :: t).filter (fun z => decide (z = a))).length
          = (t.filter (fun z => decide (z = a))).length + 1 := by
        simp [List.filter_cons]
      have hle : (t.filter (fun z => !decide (z = a))).length ≤ n := by
        have := List.length_filter_le (fun z => !decide (z = a)) t
        simp at hl
        omega
      have h1 := ih (t.filter (fun z => !decide (z = a))) hle
      have h2 := filterLenAdd a t
      simp only [tally, List.map_cons, List.sum_cons]
      rw [hc, hr, h1]
      simp only [List.length_cons]
      omega

-- Witness: the list 2011, 2011, 2018 is counted as 2 and 1, which adds up to 3.
example :
    (let l := ["2011", "2011", "2018"]
     decide (tally l.length l = [("2011", 2), ("2018", 1)])
       && decide (((tally l.length l).map Prod.snd).sum = l.length)) = true := by
  decide

#print axioms tallySum

-- Each item of the list appears in the count with exactly the number of times it stands in the list.
theorem tallyMem {α : Type} [DecidableEq α] :
    ∀ (n : Nat) (l : List α), l.length ≤ n → ∀ y, y ∈ l →
      (y, (l.filter (fun z => decide (z = y))).length) ∈ tally n l := by
  intro n
  induction n with
  | zero =>
    intro l hl y hy
    cases l with
    | nil => simp at hy
    | cons a t => simp at hl
  | succ n ih =>
    intro l hl y hy
    cases l with
    | nil => simp at hy
    | cons a t =>
      by_cases ha : y = a
      · subst ha
        simp [tally]
      · have hyt : y ∈ t := by
          simp at hy
          rcases hy with h | h
          · exact absurd h ha
          · exact h
        have hle : (t.filter (fun z => !decide (z = a))).length ≤ n := by
          have := List.length_filter_le (fun z => !decide (z = a)) t
          simp at hl
          omega
        have hmem : y ∈ t.filter (fun z => !decide (z = a)) :=
          List.mem_filter.mpr ⟨hyt, by simp [ha]⟩
        have h1 := ih _ hle y hmem
        rw [filterNeFilterEq a y ha t] at h1
        have hr : (a :: t).filter (fun z => !decide (z = a)) = t.filter (fun z => !decide (z = a)) := by
          simp [List.filter_cons]
        have hc : ((a :: t).filter (fun z => decide (z = y))) = t.filter (fun z => decide (z = y)) := by
          simp [List.filter_cons, Ne.symm ha]
        simp only [tally]
        rw [hr, hc]
        exact List.mem_cons_of_mem _ h1

-- Witness: in 2011, 2011, 2018 the year 2018 is counted once and the year 2011 twice.
example :
    (let l := ["2011", "2011", "2018"]
     decide (("2018", (l.filter (fun z => decide (z = "2018"))).length) ∈ tally l.length l)
       && decide (("2011", (l.filter (fun z => decide (z = "2011"))).length) ∈ tally l.length l)
       && decide ("2018" ∈ l)) = true := by
  decide

#print axioms tallyMem

-- The counts of the years add up to the count of closed branches within reach.
theorem yearCountsAddUp (banks : List Nat) (reach : Nat) (events : List Event) :
    ((closedByYear banks reach events).map Prod.snd).sum = closedCount banks reach events := by
  unfold closedByYear
  rw [tallySum _ _ (Nat.le_refl _)]
  simp [closedYears, closedCount]

-- Witness: closings in 2011 twice and 2018 once give the counts 2 and 1, which add up to the count 3.
example :
    (let es := [ev 1 1 2 721 "2011-01-02T00:00:00", ev 2 1 4 721 "2011-10-07T00:00:00",
                ev 3 1 9 721 "2018-12-31T00:00:00", ev 4 1 11 721 "2020-11-02T00:00:00"]
     decide (closedByYear [1] 10 es = [("2011".toList, 2), ("2018".toList, 1)])
       && decide (closedCount [1] 10 es = 3)
       && decide (((closedByYear [1] 10 es).map Prod.snd).sum = closedCount [1] 10 es)) = true := by
  decide

#print axioms yearCountsAddUp

-- Each closing of a bank of the table within reach is counted in its own year, with the number of entries of that year.
theorem yearCountIsRight (banks : List Nat) (reach : Nat) (events : List Event)
    (e : Event) (he : e ∈ events) (hc : isClosing e = true) (hb : e.site.bank ∈ banks)
    (hd : e.site.dist ≤ reach) :
    (yearOfDate (datePart e.effdate),
      ((closedYears banks reach events).filter
        (fun z => decide (z = yearOfDate (datePart e.effdate)))).length)
      ∈ closedByYear banks reach events := by
  have hm := closingsAllShown banks reach events e he hc hb hd
  have hy : yearOfDate (datePart e.effdate) ∈ closedYears banks reach events :=
    List.mem_map.mpr ⟨_, hm, rfl⟩
  exact tallyMem _ _ (Nat.le_refl _) _ hy

-- Witness: the closing dated 2018 is counted once and the closing dated 2011 is counted twice.
example :
    (let es := [ev 1 1 2 721 "2011-01-02T00:00:00", ev 2 1 4 721 "2011-10-07T00:00:00",
                ev 3 1 9 721 "2018-12-31T00:00:00"]
     let e1 := ev 3 1 9 721 "2018-12-31T00:00:00"
     let e2 := ev 1 1 2 721 "2011-01-02T00:00:00"
     decide (e1 ∈ es) && decide (e2 ∈ es)
       && decide (("2018".toList, 1) ∈ closedByYear [1] 10 es)
       && decide (("2011".toList, 2) ∈ closedByYear [1] 10 es)) = true := by
  decide

#print axioms yearCountIsRight

-- Not stated: that an entry of the struck-out list is drawn inside an element that strikes it out, with its date beside it. The model holds lists, not a page, so the drawing is outside it.
-- Not stated: that the saved register file holds the four closings of the test at the postcode 89169. The model takes its events from the input, and the contents of the saved file are not an input of the model.
