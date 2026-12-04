theorem and_swap_fixture (p q : Prop) (h : p ∧ q) : q ∧ p := ⟨h.2, h.1⟩
#print axioms and_swap_fixture

theorem add_zero_fixture (n : Nat) : n + 0 = n := Nat.add_zero n
#print axioms add_zero_fixture
