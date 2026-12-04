-- EXPECT: does not check
partial def spin (n : Nat) : Nat := spin (n + 1)

#eval spin 0
