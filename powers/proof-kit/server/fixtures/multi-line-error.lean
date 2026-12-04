theorem multi_line_error_fixture (p q : Prop) (hp : p) (hq : q) : p ∧ q := by
  constructor
  · exact hp
