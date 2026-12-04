import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
  scripts: Record<string, string>;
};

describe("package.json scripts", () => {
  it("the `accept` script is exactly `node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs`", () => {
    // Requirements 16.7, 16.10. Fails until task 18.2 chains the report.
    expect(pkg.scripts.accept).toBe(
      "node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs && node tests/acceptance/bus-reach/run.mjs",
    );
  });

  it("the scripts `fetch:offices` and `fetch:gazetteer` exist and run the two fetch scripts", () => {
    // Requirements 11.1, 12.1.
    expect(pkg.scripts["fetch:offices"]).toBe("node scripts/fetch-offices.mjs");
    expect(pkg.scripts["fetch:gazetteer"]).toBe("node scripts/fetch-gazetteer.mjs");
  });

  it("bus-reach Req 11.1: `scripts.accept` also runs `tests/acceptance/bus-reach/run.mjs`, after the two commands it runs now", () => {
    // Requirements 11.1, 11.6. Fails until task 14.5 chains the bus-reach report.
    expect(pkg.scripts.accept).toBe(
      "node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs && node tests/acceptance/bus-reach/run.mjs",
    );
  });

  it("bus-reach Req 6.1: `package.json` has `scripts.trips` that runs `scripts/trips.mjs`", () => {
    // Requirement 6.1. Fails until task 13.8 adds the script.
    expect(pkg.scripts.trips).toBe("node scripts/trips.mjs");
  });
});
