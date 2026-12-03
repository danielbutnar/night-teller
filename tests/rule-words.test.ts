import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// The one test that opens the Rule_File, by its path alone (Requirement 14.6).
// It prints neither the file's text nor any line of it.

const ROOT = process.cwd();
const RULE_FILE = "data/accounts/low-cost-rule.txt";
const FOLDERS = ["src", "tests", "scripts"];

function listFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

describe("rule words", () => {
  it("Req 15.8: no non-empty line of the Rule_File appears in any file of src/, tests/ or scripts/, or in index.html", () => {
    const ruleText = readFileSync(join(ROOT, RULE_FILE), "utf8");
    const lines = ruleText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    // Never print the lines: the guard states only a count.
    expect(lines.length > 0, "the Rule_File holds no non-empty line").toBe(true);

    const files = [
      ...FOLDERS.flatMap((f) => listFiles(join(ROOT, f))),
      join(ROOT, "index.html"),
    ];
    const offenders: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      if (lines.some((line) => text.includes(line))) {
        offenders.push(relative(ROOT, file).replaceAll("\\", "/"));
      }
    }
    // Only file names are reported, never a line.
    expect(offenders, "files holding a line of the Rule_File").toEqual([]);
  });
});
