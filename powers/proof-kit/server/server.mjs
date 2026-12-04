// Check_Server: the MCP server `lean-check`. Plain Node, no package.
// JSON-RPC 2.0, one message per line, on stdin and stdout. Its own messages go to stderr only.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { checkPath } from './check-module.mjs';

// Every file of the power is found from this file's own place.
const serverDir = path.dirname(fileURLToPath(import.meta.url));

function log(message) {
  process.stderr.write(`[lean-check] ${message}\n`);
}

function readVersion() {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(serverDir, '..', 'plugin.json'), 'utf8'));
    if (typeof manifest.version === 'string') return manifest.version;
  } catch (err) {
    log(`could not read the version from plugin.json: ${err?.message ?? err}`);
  }
  return '0.0.0';
}

const SERVER_NAME = 'lean-check';
const SERVER_VERSION = readVersion();
const PROTOCOL_VERSION = '2024-11-05';

const TOOL = {
  name: 'lean_check',
  description:
    "Checks a Lean 4 file at its full path and gives a verdict (checks / incomplete / does not check) that does not rest on Lean's exit code. Give the file's full path.",
  inputSchema: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'The full path of the Lean file to check.' },
    },
    required: ['path'],
  },
};

const PROMPT = {
  name: 'prove_function',
  description: 'Starts a Lean proof of one property of a function of this project, following the prove-in-lean skill.',
  arguments: [
    { name: 'function_name', description: 'The name of the function to prove a property of.', required: true },
    { name: 'file', description: 'The source file that holds the function.', required: true },
  ],
};

const COVERAGE =
  'This verdict covers the file as it was read at this call. It says nothing about what the theorems mean.';

function promptText(functionName, file) {
  return (
    `Follow the steps of the prove-in-lean skill to prove a property of the function \`${functionName}\` in the file \`${file}\`.\n` +
    "The Lean file you write under `proof/` is checked with the `lean_check` tool, given the file's full path — never with a shell command."
  );
}

function toolResult(text, isError) {
  return { content: [{ type: 'text', text }], isError };
}

function formatChecked(result) {
  if (result.kind === 'refused') return toolResult(`Refused: ${result.reason}`, true);
  if (result.kind === 'no-lean') return toolResult(result.reason, true);
  const lines = [`Verdict: ${result.verdict}`];
  if (result.reasons.length > 0) {
    lines.push('Reasons:');
    for (const r of result.reasons) lines.push(r);
  }
  lines.push('Error lines:', result.sections.errorLines);
  lines.push('Axiom lines:', result.sections.axiomLines);
  lines.push('Eval output:', result.sections.evalOutput);
  lines.push(COVERAGE);
  return toolResult(lines.join('\n'), result.verdict !== 'checks');
}

class RpcError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

async function handle(method, params) {
  switch (method) {
    case 'initialize':
      return {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {}, prompts: {} },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
      };
    case 'tools/list':
      return { tools: [TOOL] };
    case 'tools/call': {
      if (!isObject(params) || params.name !== TOOL.name) {
        throw new RpcError(-32602, `unknown tool: ${isObject(params) ? String(params.name) : 'none given'}`);
      }
      const args = isObject(params.arguments) ? params.arguments : {};
      if (typeof args.path !== 'string') {
        return toolResult('The argument "path" is required and must be a string: the full path of the Lean file.', true);
      }
      try {
        return formatChecked(await checkPath(args.path));
      } catch (err) {
        log(`check failed: ${err?.stack ?? err}`);
        return toolResult(`The check failed: ${err?.message ?? err}`, true);
      }
    }
    case 'prompts/list':
      return { prompts: [PROMPT] };
    case 'prompts/get': {
      if (!isObject(params) || params.name !== PROMPT.name) {
        throw new RpcError(-32602, `unknown prompt: ${isObject(params) ? String(params.name) : 'none given'}`);
      }
      const args = isObject(params.arguments) ? params.arguments : {};
      for (const name of ['function_name', 'file']) {
        if (typeof args[name] !== 'string') {
          throw new RpcError(-32602, `the argument "${name}" is required and must be a string`);
        }
      }
      return {
        description: PROMPT.description,
        messages: [{ role: 'user', content: { type: 'text', text: promptText(args.function_name, args.file) } }],
      };
    }
    default:
      throw new RpcError(-32601, `method not found: ${method}`);
  }
}

function send(message) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
}

async function onLine(line) {
  if (line.trim().length === 0) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    send({ id: null, error: { code: -32700, message: 'Parse error: the line is not valid JSON' } });
    return;
  }
  if (!isObject(msg) || typeof msg.method !== 'string') {
    // A response or something else that is not a request: nothing to answer unless it has an id.
    if (isObject(msg) && 'id' in msg && 'method' in msg) {
      send({ id: msg.id, error: { code: -32600, message: 'Invalid Request' } });
    } else if (!isObject(msg) || !('result' in msg || 'error' in msg)) {
      send({ id: null, error: { code: -32600, message: 'Invalid Request' } });
    }
    return;
  }
  const isNotification = !('id' in msg);
  try {
    const result = await handle(msg.method, msg.params);
    if (!isNotification) send({ id: msg.id, result });
  } catch (err) {
    if (isNotification) return;
    if (err instanceof RpcError) {
      send({ id: msg.id, error: { code: err.code, message: err.message } });
    } else {
      log(`internal error: ${err?.stack ?? err}`);
      send({ id: msg.id, error: { code: -32603, message: 'Internal error' } });
    }
  }
}

const pending = new Set();
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const p = onLine(line).catch((err) => log(`unexpected failure: ${err?.stack ?? err}`));
  pending.add(p);
  p.finally(() => pending.delete(p));
});
rl.on('close', () => {
  // Answer every call that is still running; the process then ends by itself.
  Promise.all([...pending]).then(() => log('stdin closed; ending'));
});
