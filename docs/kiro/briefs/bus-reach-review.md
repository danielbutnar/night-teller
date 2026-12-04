The review of the three documents, from the project's plan. Change the requirements, the design and the tasks to match it, in one pass, and keep everything else as it is.

1. Your four open points.
   a. The modules src/timetable/trips-file.ts and src/timetable/trips-build.ts are accepted. Add them, and src/timetable/settings.ts, to the design's file layout.
   b. The words change, not the rule. The Count_Sentence becomes "3 of the 5 low-cost accounts in reach are within 30 minutes by bus." (its second sentence stays "1 has no trip computed here." or "2 have no trip computed here."), and the No_Trips_Sentence ends "and only to the low-cost accounts within 10 km." Change them in the glossary, the design and the tests. Task 10.3 then holds the new strings to the naming check, with no stop for a decision.
   c. Yes to pages.yml. Add to Requirement 12 that .github/workflows/pages.yml copies data/derived/trips.json into the site folder when that file is in the repository, and copies nothing and does not fail while it is not, and that its site check fails if the site folder holds any file under data/derived/ other than trips.json. Add a task for it, test first: a test that reads pages.yml as text and finds both, seen to fail, then the edit, changing nothing else.
   d. Yes: add the timetable round trip of Requirement 1.8 to the design as Property 17, and name it in task 5.3.

2. A second amendment, beside the one to plain-screen. The account-terms spec's Requirement 7, criteria 1 and 5, say that the Built_Page holds no anchor element and no href, and tests/page-build.test.ts checks them by scanning index.html and the built modules as text (the test named "account-terms Req 7.1, 7.2"). Once dom.js builds the Agency_Link, that scan fails. Amend those two criteria as Requirement 9.9 amends plain-screen (the Agency_Link as the one anchor and the one href allowed, and no other; a dated note naming bus-reach) in task 1.1, and that test in task 1.2. Extend Requirement 9.9 and the design's section on the amendment to say so.

3. Task 1.2's list of files, checked here by reading the tests. Besides the files it names, tests/page-render-rule.property.test.ts checks that the rule's own element holds no link and no href; read it too, and change it only if it searches more than that element. The test named "account-terms Req 7.1, 7.2" in tests/page-build.test.ts scans the built modules' text (point 2). Every other match of "href" under tests/ is an address-bar or URL-object property, a hostile cell text of the generators, or a comment of the made-up document, and needs no change.

4. The tasks name a person in ten places. Name no one; say what happens and where:
   - the Overview: "The timetable file data/timetables/rtcsnv/google_transit.zip is put in place outside Kiro", "are made outside the tasks", and "It is copied into docs/kiro/log.md outside the tasks";
   - task 10.3: as point 1b;
   - task 14.2: "This folder is not frozen by this spec.";
   - task 18.1: "only trips.json is ever committed, outside the tasks";
   - task 19.1: "If a test fails, stop and report it.";
   - task 20: "put in place outside Kiro" and "until its line in .gitignore is changed outside the tasks";
   - task 21: "Until the Walk and the Hand_Check made outside Kiro are recorded".

5. The demonstration path. This spec serves its steps 2, 3, 5, 8 and 9, not 7 to 9 (step 7 is the printed sheet). Say so in the Overview. Let the Walk of task 21 cover the Postcode 89115 as well as 89169, so that step 5's sentence (none within 30 minutes, and the quickest) is seen, and let its report name steps 2, 3 and 5.

6. The design, to match the tasks: drop the sentence that scripts/dev-server.mjs is unchanged by this spec (task 11.2 adds its one SERVED entry); show the Agency_Credit once, with the list, and not once per Trip (as task 11.8 has it); and name package.json's trips script and the report's place in npm run accept (tasks 13.8 and 14.5).

7. Task 15.1's test that committed files hold no row of the real timetable: it searches src/, tests/ and docs/ for lines in the shape of a GTFS file's header or row, and is shown failing on a planted made-up row.
