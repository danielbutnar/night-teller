// Task 6.3: Properties 6 to 9 of the Check_Server, on separate server processes.
// Covers R3.2, R3.3, R3.6, R3.7, R3.9, R3.11, R4.5, R10.1, R10.2, R10.3, R10.6.
//
// Property 6 runs the real Lean named by LEAN_BIN (or found by requireLean()) on
// a small set of candidates. No stand-in for Lean. One server process serves a
// whole batch in Properties 7, 8 and 9; Property 6 starts fresh processes
// because it compares with them.
// Expected values are written in this file.

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import fc from "fast-check";
import {
  PROJECT_ROOT,
  makeCaseFolder,
  copyFixture,
  removeCaseFolder,
  requireLean,
} from "./test-helpers.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.join(HERE, "server.mjs");
const POWER_FOLDER = path.resolve(HERE, "..");
const WAIT_MS = 240000;
const TEST_MS = 3600000;

// ---- helpers ---------------------------------------------------------------

function startServer(cwd, env = process.env) {
  const child = spawn(process.execPath, [SERVER], { cwd, env, stdio: ["pipe", "pipe", "pipe"] });
  const state = { child, stdoutLines: [], stderr: "", waiters: new Map(), nextId: 1, exited: null };
  let buf = "";
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      state.stdoutLines.push(line);
      let msg = null;
      try {
        msg = JSON.parse(line);
      } catch {
        /* checked by the tests that read stdoutLines */
      }
      if (msg && msg.id !== undefined && msg.id !== null && state.waiters.has(msg.id)) {
        state.waiters.get(msg.id)(msg);
        state.waiters.delete(msg.id);
      }
    }
  });
  child.stderr.on("data", (c) => {
    state.stderr += c;
  });
  state.exitPromise = new Promise((resolve) => {
    child.on("exit", (code, signal) => {
      state.exited = { code, signal };
      resolve(state.exited);
    });
  });
  return state;
}

function request(state, method, params) {
  const id = state.nextId++;
  const p = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no answer to ${method} in ${WAIT_MS} ms`)), WAIT_MS);
    state.waiters.set(id, (msg) => {
      clearTimeout(timer);
      resolve(msg);
    });
  });
  state.child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
  return p;
}

// Sends one raw line and waits until the server has written one more line.
async function sendRaw(state, line) {
  const before = state.stdoutLines.length;
  state.child.stdin.write(`${line}\n`);
  const deadline = Date.now() + WAIT_MS;
  while (state.stdoutLines.length <= before) {
    if (Date.now() > deadline) throw new Error(`no answer to a raw line in ${WAIT_MS} ms`);
    await new Promise((r) => setTimeout(r, 2));
  }
  return JSON.parse(state.stdoutLines[before]);
}

async function stopServer(state) {
  if (state.exited === null) {
    state.child.stdin.end();
    const timer = setTimeout(() => state.child.kill(), 20000);
    await state.exitPromise;
    clearTimeout(timer);
  }
}

async function withServer(cwd, fn, env) {
  const state = startServer(cwd, env);
  try {
    return await fn(state);
  } finally {
    await stopServer(state);
  }
}

function snapshot(folder) {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        out.push({ path: path.relative(folder, full), dir: true });
        walk(full);
      } else {
        const data = fs.readFileSync(full);
        out.push({
          path: path.relative(folder, full),
          size: data.length,
          hash: crypto.createHash("sha256").update(data).digest("hex"),
        });
      }
    }
  };
  walk(folder);
  return out;
}

function assertAllJsonRpc(state, label) {
  for (const line of state.stdoutLines) {
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      assert.fail(`${label}: a stdout line is not JSON: ${JSON.stringify(line)}`);
    }
    assert.equal(msg.jsonrpc, "2.0", `${label}: not JSON-RPC 2.0: ${line}`);
    assert.ok("result" in msg || "error" in msg, `${label}: neither result nor error: ${line}`);
    assert.ok("id" in msg, `${label}: no id: ${line}`);
  }
  assert.ok(!state.stdoutLines.some((l) => l.includes("[lean-check]")), `${label}: a log line is on stdout`);
}

const callTool = (state, args) => request(state, "tools/call", { name: "lean_check", arguments: args });

// ---- Property 6 -------------------------------------------------------------

// Feature: proof-kit, Property 6: The server's answer to a call does not depend on call history or concurrency
// Validates: Requirements 3.6, 3.7, 3.11 (and 3.2, 3.3 for the lines it reads)
test("Property 6 (R3.6, R3.7, R3.11): a call's answer is the same after other calls and beside a second server process; Case_Folder and Power_Folder are byte-for-byte the same", { timeout: TEST_MS }, async () => {
  requireLean();
  const folder = makeCaseFolder();
  try {
    // Candidates spanning accepted and refused shapes, with the verdict line
    // each must give, written here from the fixture's own text.
    const checks = copyFixture(folder, "clean-checks.lean"); // a clean theorem with #print axioms
    const incomplete = copyFixture(folder, "clean-no-print.lean"); // a clean theorem, no #print axioms
    const broken = copyFixture(folder, "has-error.lean"); // `n + 1 = n` by rfl
    const refusedWord = copyFixture(folder, "io-word.lean"); // holds the Word IO
    const runner = copyFixture(folder, "run-lean-name-fixture.lean", { name: "Run.lean" });
    const candidates = [
      { path: checks, isError: false, expect: /^Verdict: checks$/m },
      { path: incomplete, isError: true, expect: /^Verdict: incomplete$/m },
      { path: broken, isError: true, expect: /^Verdict: does not check$/m },
      { path: refusedWord, isError: true, expect: /^Refused: .*\bIO\b/ },
      { path: runner, isError: true, expect: /^Refused: .*Run\.lean/ },
      { path: "proof/relative.lean", isError: true, expect: /^Refused: .*not a full path/ },
      { path: path.join(folder, "proof", "missing.lean"), isError: true, expect: /^Refused: .*no such file/ },
    ];

    const caseBefore = snapshot(folder);
    const powerBefore = snapshot(POWER_FOLDER);

    // Each candidate alone on a freshly started server.
    const alone = [];
    for (const c of candidates) {
      const answer = await withServer(PROJECT_ROOT, async (s) => callTool(s, { path: c.path }));
      assert.equal(answer.error, undefined);
      assert.equal(answer.result.isError, c.isError, `alone: isError for ${c.path}`);
      const text = answer.result.content.map((x) => x.text).join("\n");
      assert.match(text, c.expect, `alone: text for ${c.path}`);
      alone.push(answer.result);
    }

    const runSequence = async (s, indices, label) => {
      for (const i of indices) {
        const answer = await callTool(s, { path: candidates[i].path });
        assert.deepEqual(answer.result, alone[i], `${label}: call for candidate ${i} (${candidates[i].path}) differs from the answer given alone`);
      }
    };

    const sequence = fc.array(fc.integer({ min: 0, max: candidates.length - 1 }), { minLength: 1, maxLength: 3 });
    await fc.assert(
      fc.asyncProperty(sequence, sequence, async (seqA, seqB) => {
        // Two server processes at once, each running its own sequence, one call at a time.
        const a = startServer(PROJECT_ROOT);
        const b = startServer(PROJECT_ROOT);
        try {
          await Promise.all([runSequence(a, seqA, "server A"), runSequence(b, seqB, "server B")]);
          assertAllJsonRpc(a, "server A");
          assertAllJsonRpc(b, "server B");
        } finally {
          await Promise.all([stopServer(a), stopServer(b)]);
        }
      }),
      { numRuns: 100 },
    );

    assert.deepEqual(snapshot(folder), caseBefore, "Case_Folder changed");
    assert.deepEqual(snapshot(POWER_FOLDER), powerBefore, "Power_Folder changed");
  } finally {
    removeCaseFolder(folder);
  }
});

// ---- Property 7 -------------------------------------------------------------

const KNOWN_METHODS = new Set(["initialize", "tools/list", "tools/call", "prompts/list", "prompts/get"]);

const notJsonLine = fc
  .oneof(
    fc.string(),
    fc.string({ minLength: 1 }).map((s) => `{${s}`),
    fc.constantFrom("{", "}", "[", "{\"a\":", "nope", "'single'", "{\"jsonrpc\":\"2.0\",", "tools/list", "\u00e9\u65e5\u672c", "undefined", "NaN"),
  )
  .filter((s) => !/[\r\n]/.test(s) && s.trim().length > 0)
  .filter((s) => {
    try {
      JSON.parse(s);
      return false;
    } catch {
      return true;
    }
  });

const unknownMethod = fc
  .oneof(fc.string(), fc.constantFrom("", "ping", "tools/List", "initialized", "notifications/initialized", "resources/list", "tools/", "INITIALIZE"))
  .filter((m) => !KNOWN_METHODS.has(m));

const requestId = fc.oneof(fc.integer({ min: 0, max: 1000000 }), fc.string({ minLength: 1 }));

// Feature: proof-kit, Property 7: Malformed input never stops the server and always yields a shaped JSON-RPC error
// Validates: Requirements 3.9, 3.2, 3.3
test("Property 7 (R3.9, R3.2, R3.3): a line that is not JSON or an unknown method gets exactly one -32700 or -32601 error, nothing else on stdout, and a valid initialize still works", { timeout: TEST_MS }, async () => {
  await withServer(PROJECT_ROOT, async (s) => {
    await fc.assert(
      fc.asyncProperty(fc.boolean(), notJsonLine, unknownMethod, requestId, async (useBadJson, badLine, method, id) => {
        const linesBefore = s.stdoutLines.length;
        let answer;
        if (useBadJson) {
          answer = await sendRaw(s, badLine);
          assert.equal(answer.error.code, -32700, `line ${JSON.stringify(badLine)}`);
        } else {
          answer = await sendRaw(s, JSON.stringify({ jsonrpc: "2.0", id, method, params: {} }));
          assert.equal(answer.error.code, -32601, `method ${JSON.stringify(method)}`);
          assert.deepEqual(answer.id, id);
        }
        assert.equal(answer.jsonrpc, "2.0");
        assert.equal(answer.result, undefined);
        assert.equal(typeof answer.error.message, "string");

        // Still alive and correct on a valid initialize.
        const init = await request(s, "initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "t", version: "0" } });
        assert.equal(init.error, undefined);
        assert.equal(init.result.serverInfo.name, "lean-check");

        // Exactly two lines were written for these two inputs: the error and the initialize answer.
        assert.equal(s.stdoutLines.length - linesBefore, 2, "extra or missing lines on stdout");
        assert.equal(s.exited, null, "the server process ended");
      }),
      { numRuns: 100 },
    );
    assertAllJsonRpc(s, "Property 7");
  });
});

// ---- Property 8 -------------------------------------------------------------

const notAString = fc.oneof(
  fc.integer(),
  fc.double({ noNaN: true, noDefaultInfinity: true }),
  fc.boolean(),
  fc.constant(null),
  fc.array(fc.oneof(fc.string(), fc.integer()), { maxLength: 3 }),
  fc.dictionary(fc.string({ maxLength: 4 }), fc.oneof(fc.string(), fc.integer()), { maxKeys: 3 }),
);

// Feature: proof-kit, Property 8: A non-string or absent path argument is always refused by name, never run
// Validates: Requirements 4.5
test("Property 8 (R4.5): a non-string or absent path is an error result that names path and starts no Lean (the server's LEAN_BIN names a missing program)", { timeout: TEST_MS }, async () => {
  const missing = path.join(PROJECT_ROOT, "data", "derived", "proof-kit-tests", "no-such-lean-program");
  assert.ok(!fs.existsSync(missing), "the made-up Lean program must not exist");
  const env = { ...process.env, LEAN_BIN: missing };
  const folder = makeCaseFolder();
  try {
    const good = copyFixture(folder, "clean-checks.lean");
    await withServer(PROJECT_ROOT, async (s) => {
      // Control: with a valid path, a Lean start is attempted and the answer is about Lean.
      const control = await callTool(s, { path: good });
      assert.equal(control.result.isError, true);
      assert.match(control.result.content[0].text, /no Lean was found/i);

      await fc.assert(
        fc.asyncProperty(fc.oneof(notAString.map((v) => ({ present: true, v })), fc.constant({ present: false })), fc.boolean(), async ({ present, v }, omitArguments) => {
          const params = { name: "lean_check" };
          if (!omitArguments || present) params.arguments = present ? { path: v } : {};
          const answer = await request(s, "tools/call", params);
          assert.equal(answer.error, undefined);
          assert.equal(answer.result.isError, true);
          const text = answer.result.content.map((c) => c.text).join("\n");
          assert.match(text, /\bpath\b/);
          assert.doesNotMatch(text, /no Lean was found|LEAN_BIN|looked at|Verdict:/i);
        }),
        { numRuns: 100 },
      );
      assertAllJsonRpc(s, "Property 8");
    }, env);
  } finally {
    removeCaseFolder(folder);
  }
});

// ---- Property 9 -------------------------------------------------------------

const piece = fc.constantFrom("", "`", "``", "```", "*", "_", "#", "[", "]", "(", ")", ">", "|", "\\", "~", "-", " ", "\n", "\u00e9", "\u65e5\u672c\u8a9e", "\u{1F600}", "\u0627\u0644", "$", "{", "}", "<b>");
const awkwardString = fc.oneof(
  fc.constant(""),
  fc.string(),
  fc.array(piece, { maxLength: 8 }).map((a) => a.join("")),
);

// Feature: proof-kit, Property 9: The prompt message always carries its two arguments verbatim
// Validates: Requirements 10.1, 10.2, 10.3, 10.6
test("Property 9 (R10.1, R10.2, R10.3, R10.6): the prompt message holds both strings exactly as given, plus lean_check and proof/", { timeout: TEST_MS }, async () => {
  await withServer(PROJECT_ROOT, async (s) => {
    await fc.assert(
      fc.asyncProperty(awkwardString, awkwardString, async (functionName, file) => {
        const answer = await request(s, "prompts/get", { name: "prove_function", arguments: { function_name: functionName, file } });
        assert.equal(answer.error, undefined);
        assert.equal(answer.result.messages.length, 1);
        const m = answer.result.messages[0];
        assert.equal(m.role, "user");
        assert.equal(m.content.type, "text");
        const text = m.content.text;
        assert.ok(text.includes(functionName), "function_name is not verbatim in the message");
        assert.ok(text.includes(file), "file is not verbatim in the message");
        assert.ok(text.includes("lean_check"), "no lean_check");
        assert.ok(text.includes("proof/"), "no proof/");
      }),
      { numRuns: 100 },
    );
    assertAllJsonRpc(s, "Property 9");
  });
});
