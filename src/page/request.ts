// The page's request text handling (spec: plain-screen, task 3.2). Pure.
// Validation itself stays in the answer module; it is re-exported here, not rewritten.
export {
  validatePostcodeText,
  validateReach,
  INVALID_POSTCODE_MESSAGE,
  INVALID_REACH_MESSAGE,
} from '../answer/answer.js';

// Removes only spaces, tabs and line breaks at the two ends. Nothing inside, no other character.
export function trimPostcodeText(raw: string): string {
  return raw.replace(/^[ \t\r\n]+/, '').replace(/[ \t\r\n]+$/, '');
}

// An empty text is NaN (Number('') would be 0); anything else is Number(raw).
export function parseReachInput(raw: string): number {
  if (raw === '') return Number.NaN;
  return Number(raw);
}
