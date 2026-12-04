// Task 6.2: the protocol of the Check_Server, spoken to a separate process.
// Covers R4.1-R4.7, R3.2, R3.3, R3.4, R3.8, R3.9, R3.10, R3.11, R5.10, R9.7, R9.8, R10.2-R10.5.
//
// Every test starts server.mjs as its own child process, with a working folder
// that is not the Power_Folder (a Case_Folder, or the project root).
// Tests that give a verdict run the real Lean named by LEAN_BIN (or found by
// requireLean()). No stand-in for Lean.
//
// R3.8, what cannot be observed: the server is started in a different folder
// and answers (observed). That Lean runs with the Project_Top as its working
// folder cannot be seen from outside: Lean prints the path as given and a
// file that checks prints nothing about its working folder, and a proof file
// may not read a file or run IO. So this test shows only that the verdict is
// the same whatever folder the server was started in; the working-folder
// claim itself is not observed here.
//
// Expected values are written in this file, not taken from the server's output.

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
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
const TEST_MS = 300000;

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
        /* checked by the R3.2 test */
      }
      if (msg && msg.id !== undefined && state.waiters.has(msg.id)) {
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

async function inCase(fn) {
  const folder = makeCaseFolder();
  try {
    return await fn(folder);
  } finally {
    removeCaseFolder(folder);
  }
}

const callTool = (state, args) => request(state, "tools/call", { name: "lean_check", arguments: args });
const textOf = (msg) => msg.result.content.map((c) => c.text).join("\n");

// ---- R4: initialize, tools, prompts -----------------------------------------

test("R4.1: initialize answers with the name lean-check, a version, and the capabilities tools and prompts", { timeout: TEST_MS }, async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(POWER_FOLDER, "plugin.json"), "utf8"));
  await withServer(PROJECT_ROOT, async (s) => {
    const msg = await request(s, "initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "test", version: "0" },
    });
    assert.equal(msg.jsonrpc, "2.0");
    assert.equal(msg.error, undefined);
    assert.equal(msg.result.serverInfo.name, "lean-check");
    assert.equal(typeof msg.result.serverInfo.version, "string");
    assert.equal(msg.result.serverInfo.version, manifest.version);
    assert.ok("tools" in msg.result.capabilities, "capabilities must hold tools");
    assert.ok("prompts" in msg.result.capabilities, "capabilities must hold prompts");
  });
});

test("R4.2 and R4.3: tools/list gives exactly one tool, lean_check, with one required string argument path whose description says full path", { timeout: TEST_MS }, async () => {
  await withServer(PROJECT_ROOT, async (s) => {
    const msg = await request(s, "tools/list", {});
    assert.equal(msg.result.tools.length, 1);
    const tool = msg.result.tools[0];
    assert.equal(tool.name, "lean_check");
    assert.equal(tool.inputSchema.type, "object");
    assert.deepEqual(Object.keys(tool.inputSchema.properties), ["path"]);
    assert.equal(tool.inputSchema.properties.path.type, "string");
    assert.deepEqual(tool.inputSchema.required, ["path"]);
    assert.match(tool.description, /full path/i);
  });
});

test("R4.4: prompts/list gives exactly one prompt, prove_function, with two required arguments", { timeout: TEST_MS }, async () => {
  await withServer(PROJECT_ROOT, async (s) => {
    const msg = await request(s, "prompts/list", {});
    assert.equal(msg.result.prompts.length, 1);
    const prompt = msg.result.prompts[0];
    assert.equal(prompt.name, "prove_function");
    const names = prompt.arguments.map((a) => a.name).sort();
    assert.deepEqual(names, ["file", "function_name"]);
    for (const a of prompt.arguments) assert.equal(a.required, true, `argument ${a.name} must be required`);
  });
});

test("R4.5: a call with no path, or a path that is not a string, is an error result that names path", { timeout: TEST_MS }, async () => {
  await withServer(PROJECT_ROOT, async (s) => {
    for (const args of [{}, { path: 42 }, { path: null }, { path: ["x"] }, { path: { a: 1 } }, { path: true }]) {
      const msg = await callTool(s, args);
      assert.equal(msg.error, undefined, `args ${JSON.stringify(args)}: must be a tool result, not a JSON-RPC error`);
      assert.equal(msg.result.isError, true, `args ${JSON.stringify(args)}: isError must be true`);
      assert.match(textOf(msg), /path/, `args ${JSON.stringify(args)}: text must name path`);
    }
  });
});

test("R4.6: an unknown tool and an unknown prompt give a JSON-RPC error", { timeout: TEST_MS }, async () => {
  await withServer(PROJECT_ROOT, async (s) => {
    const tool = await request(s, "tools/call", { name: "no_such_tool", arguments: {} });
    assert.equal(tool.result, undefined);
    assert.equal(typeof tool.error.code, "number");
    assert.equal(typeof tool.error.message, "string");
    const prompt = await request(s, "prompts/get", { name: "no_such_prompt", arguments: {} });
    assert.equal(prompt.result, undefined);
    assert.equal(typeof prompt.error.code, "number");
    assert.equal(typeof prompt.error.message, "string");
  });
});

// ---- R3: framing, stderr, process behaviour --------------------------------

test("R3.2, R3.3 and R3.9: every stdout line is a JSON-RPC 2.0 message; the server's own messages are on stderr; bad input is answered and reading goes on", { timeout: TEST_MS }, async () => {
  await withServer(PROJECT_ROOT, async (s) => {
    await request(s, "initialize", {});
    s.child.stdin.write("this is not json\n");
    const unknown = await request(s, "no/such/method", {});
    assert.equal(unknown.error.code, -32601);
    await request(s, "tools/list", {});
    // Wait until the parse-error answer has been read, then close.
    const deadline = Date.now() + 10000;
    while (!s.stdoutLines.some((l) => l.includes("-32700")) && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 25));
    }
    s.child.stdin.end();
    await s.exitPromise;

    assert.ok(s.stdoutLines.length >= 4, "expected at least four answers");
    for (const line of s.stdoutLines) {
      const msg = JSON.parse(line); // throws if a line is not JSON
      assert.equal(msg.jsonrpc, "2.0", `line is not JSON-RPC 2.0: ${line}`);
      assert.ok("result" in msg || "error" in msg, `line has neither result nor error: ${line}`);
      assert.ok("id" in msg, `line has no id: ${line}`);
    }
    const parseError = s.stdoutLines.map((l) => JSON.parse(l)).find((m) => m.error && m.error.code === -32700);
    assert.ok(parseError, "a line that is not JSON must be answered with -32700");
    // The server's own message (it logs when stdin closes) is on stderr and not on stdout.
    assert.match(s.stderr, /\[lean-check\]/);
    assert.ok(!s.stdoutLines.some((l) => l.includes("[lean-check]")), "no log line on stdout");
  });
});

test("R3.10: the process ends when stdin closes", { timeout: TEST_MS }, async () => {
  const s = startServer(PROJECT_ROOT);
  try {
    await request(s, "tools/list", {});
    assert.equal(s.exited, null, "the server must still run before stdin closes");
    s.child.stdin.end();
    const timer = setTimeout(() => s.child.kill(), 20000);
    const result = await s.exitPromise;
    clearTimeout(timer);
    assert.equal(result.signal, null, "the server must end by itself, not be killed");
    assert.equal(result.code, 0);
  } finally {
    await stopServer(s);
  }
});

// ---- verdicts through the tool, on the real Lean ---------------------------

test("R9.7, R9.8 and R3.4/R3.11: checks is not an error; the files of the Case_Folder and the Power_Folder are the same before and after the call", { timeout: TEST_MS }, async () => {
  requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, "clean-checks.lean");
    const caseBefore = snapshot(folder);
    const powerBefore = snapshot(POWER_FOLDER);
    await withServer(PROJECT_ROOT, async (s) => {
      const msg = await callTool(s, { path: file });
      assert.equal(msg.error, undefined);
      assert.equal(msg.result.isError, false);
      assert.match(textOf(msg), /^Verdict: checks$/m);
    });
    assert.deepEqual(snapshot(folder), caseBefore, "Case_Folder changed during a call");
    assert.deepEqual(snapshot(POWER_FOLDER), powerBefore, "Power_Folder changed during a call");
  });
});

test("R9.7: incomplete (clean-no-print.lean: one theorem, no #print axioms line) is an error result and names the theorem", { timeout: TEST_MS }, async () => {
  requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, "clean-no-print.lean");
    await withServer(PROJECT_ROOT, async (s) => {
      const msg = await callTool(s, { path: file });
      assert.equal(msg.result.isError, true);
      const text = textOf(msg);
      assert.match(text, /^Verdict: incomplete$/m);
      assert.ok(text.includes("no_print_fixture"), "the text must name the theorem of the fixture");
    });
  });
});

test("R9.7: does not check (has-error.lean: `n + 1 = n` by rfl) is an error result", { timeout: TEST_MS }, async () => {
  requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, "has-error.lean");
    await withServer(PROJECT_ROOT, async (s) => {
      const msg = await callTool(s, { path: file });
      assert.equal(msg.result.isError, true);
      assert.match(textOf(msg), /^Verdict: does not check$/m);
    });
  });
});

test("R3.8: a server started in a different folder answers and gives the verdict for a file of another project (the Lean working folder is not observable from outside; see the header)", { timeout: TEST_MS }, async () => {
  requireLean();
  const startFolder = makeCaseFolder(); // a folder that is neither the Power_Folder nor the project of the file
  try {
    await inCase(async (project) => {
      const file = copyFixture(project, "clean-checks.lean");
      const startBefore = snapshot(startFolder);
      await withServer(startFolder, async (s) => {
        const list = await request(s, "tools/list", {});
        assert.equal(list.result.tools[0].name, "lean_check");
        const msg = await callTool(s, { path: file });
        assert.equal(msg.result.isError, false);
        assert.match(textOf(msg), /^Verdict: checks$/m);
      });
      assert.deepEqual(snapshot(startFolder), startBefore, "the folder the server started in was changed");
    });
  } finally {
    removeCaseFolder(startFolder);
  }
});

// ---- R5.10: refusals --------------------------------------------------------

test("R5.10: a refusal is an error result with the reason as text", { timeout: TEST_MS }, async () => {
  await inCase(async (folder) => {
    // A file that exists but lies outside any proof folder of a project.
    const outside = path.join(folder, "outside.lean");
    fs.writeFileSync(outside, "theorem t : True := trivial\n");
    await withServer(PROJECT_ROOT, async (s) => {
      const notInProof = await callTool(s, { path: outside });
      assert.equal(notInProof.error, undefined);
      assert.equal(notInProof.result.isError, true);
      assert.match(textOf(notInProof), /not in the proof folder of a project/);

      const relative = await callTool(s, { path: "proof/x.lean" });
      assert.equal(relative.result.isError, true);
      assert.match(textOf(relative), /not a full path/);

      const notLean = await callTool(s, { path: path.join(folder, "proof", "x.txt") });
      assert.equal(notLean.result.isError, true);
      assert.match(textOf(notLean), /does not end in `?\.lean`?/);
    });
  });
});

// ---- R10: the prompt --------------------------------------------------------

function expectedPrompt(functionName, file) {
  return (
    `Follow the steps of the prove-in-lean skill to prove a property of the function \`${functionName}\` in the file \`${file}\`.\n` +
    "The Lean file you write under `proof/` is checked with the `lean_check` tool, given the file's full path — never with a shell command."
  );
}

test("R10.2 and R10.3: prompts/get gives one user message with the function and the file as given, names the skill, and names lean_check with the full path", { timeout: TEST_MS }, async () => {
  await withServer(PROJECT_ROOT, async (s) => {
    const functionName = "nearestBranch";
    const file = "src/distance/great-circle.ts";
    const msg = await request(s, "prompts/get", {
      name: "prove_function",
      arguments: { function_name: functionName, file },
    });
    assert.equal(msg.error, undefined);
    assert.equal(msg.result.messages.length, 1);
    const m = msg.result.messages[0];
    assert.equal(m.role, "user");
    assert.equal(m.content.type, "text");
    assert.equal(m.content.text, expectedPrompt(functionName, file));
    assert.ok(m.content.text.includes(functionName));
    assert.ok(m.content.text.includes(file));
    assert.ok(m.content.text.includes("prove-in-lean"));
    assert.ok(m.content.text.includes("lean_check"));
    assert.match(m.content.text, /full path/);
  });
});

test("R10.4: a missing or non-string argument is a JSON-RPC error that names the argument", { timeout: TEST_MS }, async () => {
  await withServer(PROJECT_ROOT, async (s) => {
    const cases = [
      [{ file: "a.ts" }, "function_name"],
      [{ function_name: "f" }, "file"],
      [{ function_name: 5, file: "a.ts" }, "function_name"],
      [{ function_name: "f", file: ["a.ts"] }, "file"],
      [{}, "function_name"],
    ];
    for (const [args, named] of cases) {
      const msg = await request(s, "prompts/get", { name: "prove_function", arguments: args });
      assert.equal(msg.result, undefined, `args ${JSON.stringify(args)} must be an error`);
      assert.equal(typeof msg.error.code, "number");
      assert.ok(msg.error.message.includes(named), `the error for ${JSON.stringify(args)} must name ${named}: ${msg.error.message}`);
    }
  });
});

test("R10.5: the prompt reads no file and runs no program: a file name that does not exist is echoed, and nothing changes on disk", { timeout: TEST_MS }, async () => {
  await inCase(async (folder) => {
    const before = snapshot(folder);
    const powerBefore = snapshot(POWER_FOLDER);
    const file = path.join(folder, "proof", "does-not-exist.lean");
    await withServer(folder, async (s) => {
      const msg = await request(s, "prompts/get", {
        name: "prove_function",
        arguments: { function_name: "f", file },
      });
      assert.equal(msg.error, undefined);
      assert.equal(msg.result.messages[0].content.text, expectedPrompt("f", file));
    });
    assert.deepEqual(snapshot(folder), before);
    assert.deepEqual(snapshot(POWER_FOLDER), powerBefore);
  });
});
