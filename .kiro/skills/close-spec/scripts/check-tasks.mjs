// Usage: node check-tasks.mjs <spec>
// Lists unticked tasks in .kiro/specs/<spec>/tasks.md. Exit 0 only if none.
import { readFileSync } from "node:fs";

const spec = process.argv[2];
if (!spec || !/^[\w.-]+$/.test(spec)) {
  console.error("usage: node check-tasks.mjs <spec>");
  process.exit(2);
}

const lines = readFileSync(`.kiro/specs/${spec}/tasks.md`, "utf8").split("\n");
const open = lines.filter((l) => /^\s*- \[ \]/.test(l));
const done = lines.filter((l) => /^\s*- \[[xX]\]/.test(l));
console.log(`${done.length} ticked, ${open.length} open`);
for (const l of open) console.log(l.trim());
process.exit(open.length ? 1 : 0);
