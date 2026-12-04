-- EXPECT: checks
def double (n : Nat) : Nat := n + n

#eval double 21

theorem double_eq (n : Nat) : double n = n + n := rfl
#print axioms double_eq
