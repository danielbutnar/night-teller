import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
  scripts: Record<string, string>;
};

describe("package.json scripts", () => {
  it("the `accept` script is exactly `node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs`", () => {
    // Requirements 16.7, 16.10. Fails until task 18.2 chains the report.
    expect(pkg.scripts.accept).toBe(
      "node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs",
    );
  });

  it("the scripts `fetch:offices` and `fetch:gazetteer` exist and run the two fetch scripts", () => {
    // Requirements 11.1, 12.1.
    expect(pkg.scripts["fetch:offices"]).toBe("node scripts/fetch-offices.mjs");
    expect(pkg.scripts["fetch:gazetteer"]).toBe("node scripts/fetch-gazetteer.mjs");
  });
});
