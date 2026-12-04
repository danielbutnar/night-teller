-- EXPECT: checks
-- Lean prints an unused-variable warning for the argument m, a line the result leaves out.
def keepFirst (n m : Nat) : Nat := n

theorem keep_first_fixture (n m : Nat) : keepFirst n m = n := rfl
#print axioms keep_first_fixture
