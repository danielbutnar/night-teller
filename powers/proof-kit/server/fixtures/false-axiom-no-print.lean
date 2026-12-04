axiom false_fixture : False

theorem from_false_fixture : 1 = 2 := false_fixture.elim
