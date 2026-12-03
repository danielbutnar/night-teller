// The page's reader for the rule text. Pure: it gets the file's text and opens no file.

export const RULE_HEADING = 'What "low-cost" means here';

export const RULE_FILE_PATH = 'data/accounts/low-cost-rule.txt';

export type RuleRead =
  | { ok: true; ruleText: string }
  | { ok: false; message: string };

/**
 * Returns the text with one final line break (\r\n or \n) removed and nothing else changed.
 * Empty or whitespace-only text gives ok: false with a message naming the file.
 */
export function readRuleText(fileText: string): RuleRead {
  if (fileText.trim() === '') {
    return { ok: false, message: `${RULE_FILE_PATH} holds no text.` };
  }
  let ruleText = fileText;
  if (ruleText.endsWith('\r\n')) ruleText = ruleText.slice(0, -2);
  else if (ruleText.endsWith('\n')) ruleText = ruleText.slice(0, -1);
  return { ok: true, ruleText };
}
