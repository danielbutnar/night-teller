-- EXPECT: checks
-- The #eval below prints a text of 5000 letters a (inside quotes), longer than the Output_Limit.
#eval String.ofList (List.replicate 5000 'a')

theorem long_output_fixture (n : Nat) : n + 0 = n := Nat.add_zero n
#print axioms long_output_fixture
