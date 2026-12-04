// The page's loading step. Pure: it gets the outcome of each file's read and opens no file.
import { readRuleText, RULE_FILE_PATH } from './rule.js';

export const FILE_ORDER: readonly string[] = [
  'data/accounts/accounts.csv',
  'data/accounts/trade-names.csv',
  RULE_FILE_PATH,
  'data/cache/fdic-institutions.json',
  'data/cache/fdic-institutions.note.json',
  'data/cache/fdic-offices.json',
  'data/cache/fdic-offices.note.json',
  'data/cache/census-gazetteer.txt',
  'data/cache/census-gazetteer.note.json',
  'data/cache/fdic-closings.json',
  'data/cache/fdic-closings.note.json',
];

// The first nine files decide whether the page loads. The last two (spec: closed-branches) never do.
export const CORE_FILES: readonly string[] = FILE_ORDER.slice(0, 9);
export const CLOSINGS_FILES: readonly string[] = FILE_ORDER.slice(9);

export type LoadResult =
  | { ok: true; byPath: Map<string, string> }
  | { ok: false; path: string; message: string };

function failure(path: string): { ok: false; path: string; message: string } {
  const what =
    path === RULE_FILE_PATH
      ? 'is missing, unreadable or holds no text'
      : 'is missing or unreadable';
  return {
    ok: false,
    path,
    message: `The file ${path} ${what}, so the low-cost accounts cannot be listed.`,
  };
}

/**
 * Walks CORE_FILES (the first nine of FILE_ORDER) and names the first file whose read failed.
 * A file with no entry counts as missing; a Rule_File with no text counts as failed.
 */
export function firstFailure(attempts: Map<string, string | Error>): LoadResult {
  const byPath = new Map<string, string>();
  for (const path of CORE_FILES) {
    const attempt = attempts.get(path);
    if (typeof attempt !== 'string') return failure(path);
    if (path === RULE_FILE_PATH && !readRuleText(attempt).ok) return failure(path);
    byPath.set(path, attempt);
  }
  return { ok: true, byPath };
}
