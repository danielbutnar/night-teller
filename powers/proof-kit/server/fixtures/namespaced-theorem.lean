namespace Fixture.Inner

theorem swap_add (a b : Nat) : a + b = b + a := Nat.add_comm a b
#print axioms swap_add

end Fixture.Inner
