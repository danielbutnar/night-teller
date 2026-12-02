// Usage: node run-checks.mjs <spec>
// Runs npm test and npm run accept. Saves npm test's output (no colour codes)
// to docs/kiro/evidence/<spec>-npm-test-<date>.txt. Exit 0 only if both pass.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const spec = process.argv[2];
if (!spec || !/^[\w.-]+$/.test(spec)) {
  console.error("usage: node run-checks.mjs <spec>");
  process.exit(2);
}

const env = { ...process.env, CI: "1", NO_COLOR: "1" };
delete env.FORCE_COLOR;
const strip = (s) => s.replace(/\u001b\[[0-9;]*[A-Za-z]/g, "");
const run = (cmd) =>
  spawnSync(cmd, { shell: true, encoding: "utf8", env, maxBuffer: 64 * 1024 * 1024 });

const test = run("npm test");
const text = strip(`${test.stdout ?? ""}${test.stderr ?? ""}`);
const date = new Date().toISOString().slice(0, 10);
mkdirSync("docs/kiro/evidence", { recursive: true });
const file = `docs/kiro/evidence/${spec}-npm-test-${date}.txt`;
writeFileSync(file, `npm test, exit code ${test.status}, ${new Date().toISOString()}\n\n${text}`);
console.log(`npm test exit code ${test.status}; output saved to ${file}`);

const hits = text
  .split("\n")
  .filter((l) => /propert|numRuns|counterexample|Tests |Test Files|^# (pass|fail)/i.test(l));
console.log(hits.length ? hits.join("\n") : "No property or case counts found in the output.");

const accept = run("npm run accept");
console.log(strip(`${accept.stdout ?? ""}${accept.stderr ?? ""}`));
console.log(`npm run accept exit code ${accept.status}`);

process.exit(test.status === 0 && accept.status === 0 ? 0 : 1);
