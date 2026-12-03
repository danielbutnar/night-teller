# Bugfix Requirements Document

## Introduction

Found on the published page on 3 December (2026), at step 2 of the demonstration. If the Page's script is not running when the form is submitted, pressing Enter sends the form as a plain GET, and the postcode and the reach go to the server in the query and into the address bar (`?postcode=89169&reach=10`). On the first load after the deploy, one module answered 503 once, so `dom.js` never attached its submit handler. A slow network or a browser with scripts off does the same.

This breaks Requirement 12, criteria 2 and 6, of `plain-screen` (nothing typed is sent to any address, its own origin included; nothing typed is written to the address bar). The cause is that the two inputs of `index.html` carry `name` attributes, so a plain submit sends them. The script reads both boxes by id (`readBoxes` in `src/page/dom.ts`) and does not need the names.

The fix is `plain-screen` Requirement 12, criteria 11 and 12 (added first, as the spec conventions ask): the two boxes carry no `name` attribute.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN the form is submitted while the Page's script is not running THEN the system sends the text of the Postcode_Box and the value of the Reach_Box to the server in the query of a GET request to its own origin.

1.2 WHEN the form is submitted while the Page's script is not running THEN the system writes the text of the Postcode_Box and the value of the Reach_Box into the address bar (`?postcode=89169&reach=10`).

### Expected Behavior (Correct)

2.1 WHEN the form is submitted while the Page's script is not running THEN the system SHALL send no field that the user typed in any request (plain-screen Requirement 12, criteria 2 and 11).

2.2 WHEN the form is submitted while the Page's script is not running THEN the system SHALL write nothing that the user typed into the address bar (plain-screen Requirement 12, criteria 6 and 11).

### Unchanged Behavior (Regression Prevention)

3.1 WHEN the Page's script is running and the form is submitted THEN the system SHALL CONTINUE TO read the Postcode_Box and the Reach_Box by id and show the Answer without loading another page and without changing the address (plain-screen Requirement 1, criterion 8).

3.2 WHEN the Page is shown THEN the system SHALL CONTINUE TO hold the same ids, labels, type, value 10 and submit button in `index.html` (plain-screen Requirement 1, criteria 1 to 3 and 6).

3.3 WHEN the Page is shown THEN the system SHALL CONTINUE TO hold on either input none of `required`, `pattern`, `min`, `max` and `step` (plain-screen Requirement 9, criterion 10).
