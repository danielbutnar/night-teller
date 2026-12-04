import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const text = readFileSync(".github/workflows/checks.yml", "utf8");
const lines = text.split(/\r?\n/).map((line) => line.trim());

describe(".github/workflows/checks.yml", () => {
  it("bus-reach Req 12.6: `.github/workflows/checks.yml` runs `npm run build` and `npm test`, and has no step that fetches or copies a timetable", () => {
    // Requirements 12.6, 12.3, 12.4. Fails until the workflow gains `npm run build`.
    const runs = lines
      .filter((line) => /^-?\s*run:/.test(line))
      .map((line) => line.replace(/^-?\s*run:\s*/, ""));

    expect(runs).toContain("npm run build");
    expect(runs).toContain("npm test");

    const forbidden =
      /timetable|gtfs|google_transit|\bcurl\b|\bwget\b|\bfetch\b|fetch:|Invoke-WebRequest|\bcp\b|\bcopy\b|\bscp\b|\brsync\b/i;
    for (const line of lines) {
      expect(line, `no timetable fetch or copy in: ${line}`).not.toMatch(forbidden);
    }
    expect(lines.some((line) => /^-?\s*uses:\s*actions\/(download|upload)-artifact/.test(line))).toBe(false);
  });
});
