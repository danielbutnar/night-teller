import { describe, expect, it } from "vitest";
import {
  AGENCY_LINE,
  AGENCY_LINK_HREF,
  AGENCY_NAME,
  NO_TRIPS_SENTENCE,
  WALK_OFFER_WORDS,
  noTripLineText,
} from "../src/page/view-model.js";
import { headline } from "../src/page/screen-model.js";
import * as viewModel from "../src/page/view-model.js";

// Expected strings are written literally from the Glossary of the bus-reach requirements.

// Changed 4 December 2026 by the spec designed-screen (Requirement 22, criterion 4): the Count_Sentence and the
// Smallest_Minutes sentence, and their tests, are removed; the Headline replaces them, and the No_Trip_Line stays.
describe("bus-reach Req 7.10 (amended): the Headline replaces the Count_Sentence", () => {
  it("has the three forms of ui.md, with the count and the limit filled in", () => {
    expect(headline(3, 30)).toBe("3 low-cost accounts at branches you can reach in 30 minutes");
    expect(headline(1, 15)).toBe("1 low-cost account at a branch you can reach in 15 minutes");
    expect(headline(0, 45)).toBe("No low-cost account at a branch you can reach in 45 minutes");
  });

  it("leaves no Count_Sentence and no Smallest_Minutes sentence in the module", () => {
    expect("countSentence" in viewModel).toBe(false);
    expect("smallestMinutesSentence" in viewModel).toBe(false);
  });
});

describe("bus-reach Req 7.10 (amended): the No_Trip_Line", () => {
  it("one account with no trip: `1 has no trip computed here.`", () => {
    expect(noTripLineText(1)).toBe("1 has no trip computed here.");
  });

  it("two accounts with no trip: `2 have no trip computed here.`", () => {
    expect(noTripLineText(2)).toBe("2 have no trip computed here.");
  });

  it("no account without a trip: no line", () => {
    expect(noTripLineText(0)).toBeNull();
  });
});

describe("bus-reach Req 7.7, 7.19: the Walk_Offer_Words", () => {
  it("are exactly `No bus is faster.`", () => {
    expect(WALK_OFFER_WORDS).toBe("No bus is faster.");
  });
});

describe("bus-reach Req 7.13, 7.20: the No_Trips_Sentence", () => {
  it("names both conditions, with the Reach 10", () => {
    expect(NO_TRIPS_SENTENCE(10)).toBe(
      "No trip is computed for this postcode: trips are computed only where a stop of the timetable lies within 10 km of the postcode's centre, and only to the low-cost accounts within 10 km.",
    );
  });

  it("takes a Reach of the Trips_Record that is not 10", () => {
    expect(NO_TRIPS_SENTENCE(7)).toBe(
      "No trip is computed for this postcode: trips are computed only where a stop of the timetable lies within 7 km of the postcode's centre, and only to the low-cost accounts within 7 km.",
    );
  });
});

describe("bus-reach Req 9.2, 9.3, 9.5: the agency's words", () => {
  it("the Agency_Name is as the Glossary gives it", () => {
    expect(AGENCY_NAME).toBe("Regional Transportation Commission of Southern Nevada (RTC)");
  });

  it("the Agency_Link address is as the Glossary gives it", () => {
    expect(AGENCY_LINK_HREF).toBe("https://www.rtcsnv.com/");
  });

  it("the Agency_Line is as the Glossary gives it", () => {
    expect(AGENCY_LINE).toBe(
      "This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.",
    );
  });
});
