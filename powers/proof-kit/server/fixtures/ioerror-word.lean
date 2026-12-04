-- EXPECT: checks
-- Words that only contain a refused word: IOError Systematic unsafely
def IOErrorCount : Nat := 1
def Systematic : Nat := 2
def unsafelyCount : Nat := 3

theorem superstring_fixture : IOErrorCount + Systematic = unsafelyCount := rfl
#print axioms superstring_fixture
