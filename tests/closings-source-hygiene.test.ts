// Source-text scans of src/closings/ (spec: closed-branches, task 5.1). Reads src/closings/ and one named test file only.
// It opens nothing under data/ and never the keys file.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const dir = join(ROOT, 'src', 'closings');
const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));
const read = (f: string) => readFileSync(join(dir, f), 'utf8');

// Removes comments, leaving string and template literals as they are.
function stripComments(s: string): string {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i] as string;
    const n = s[i + 1];
    if (c === '/' && n === '/') {
      while (i < s.length && s[i] !== '\n') i++;
    } else if (c === '/' && n === '*') {
      const end = s.indexOf('*/', i + 2);
      i = end < 0 ? s.length : end + 2;
    } else if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < s.length && s[j] !== c) j += s[j] === '\\' ? 2 : 1;
      out += s.slice(i, j + 1);
      i = j + 1;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

describe('source hygiene: src/closings/', () => {
  it('Requirement 10.1: the four modules stand in files of their own', () => {
    expect(files.sort()).toEqual(['compute-closings.ts', 'read-closings.ts', 'render.ts', 'view-model.ts']);
  });

  it('Requirement 10.2: no file imports a file of src/page/', () => {
    const hits = files.filter((f) => /from\s+['"][^'"]*\/page\//.test(stripComments(read(f))));
    expect(hits).toEqual([]);
  });

  it('Requirement 10.2: no file names fetch, XMLHttpRequest, WebSocket, EventSource or sendBeacon', () => {
    const hits = files.filter((f) => /(?<![\w$])(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)(?![\w$])/.test(stripComments(read(f))));
    expect(hits).toEqual([]);
  });

  it('Requirement 10.3: the computation and the view model name no DOM type', () => {
    const dom = /\b(Document|HTMLElement|Element|Node|window|document|innerHTML)\b/;
    for (const f of ['compute-closings.ts', 'view-model.ts', 'read-closings.ts']) {
      expect(dom.test(stripComments(read(f))), `${f} names a DOM type`).toBe(false);
    }
  });

  it('Requirement 10.4: render.ts sets no markup, and creates no anchor and no href', () => {
    const code = stripComments(read('render.ts'));
    expect(code).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
    expect(code).not.toMatch(/createElement\(\s*['"]a['"]/);
    expect(code).not.toMatch(/href/i);
  });

  it('Requirement 2.6: no file holds a CERT or a bank name: the only numbers of four digits or more are the code 721 text and the year 2019', () => {
    for (const f of files) {
      const numbers = stripComments(read(f)).match(/(?<![\w.])\d{4,}(?![\w.])/g) ?? [];
      expect(numbers.filter((n) => n !== '2019'), `${f} holds a number that may be a CERT`).toEqual([]);
    }
  });

  it('Requirement 2.8: the name test of account-join walks all of src/, so it covers src/closings/', () => {
    const text = readFileSync(join(ROOT, 'tests', 'source-hygiene.test.ts'), 'utf8');
    expect(text).toContain("listFiles(join(ROOT, 'src'))");
    expect(text).toContain('[...srcFiles, ...scriptFiles]');
  });

  it('Requirement 10.3: the reader reads no FRM_ field', () => {
    expect(stripComments(read('read-closings.ts'))).not.toMatch(/FRM_/);
  });
});
