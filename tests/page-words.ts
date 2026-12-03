// Not a test file. The one home of the page's word lists and naming rule (account-terms Req 5.5, 6.3).
// "safe" is added to FORBIDDEN_CLAIMS only (Req 6.3).
export const FORBIDDEN_CLAIMS: RegExp[] = [/\bevery\b/i, /eligib/i, /\bqualif/i, /recommend/i, /\bbest\b/i, /\bapproved?\b/i, /\bwalking\b/i, /\bdoor\b/i, /\bwill accept/i, /\bsafe\b/i];

export const claims = [/eligible/i, /qualif/i, /will accept/i, /you should/i, /we recommend/i, /best account/i, /asked for/i, /office(s)? (has|have) answered/i];

export const BANNED_WORDS = ['free', 'no fee', 'no minimum', 'certified', 'guaranteed', 'every account', 'all banks', 'door to door'];

// Every "account" or "accounts" word must have "low-cost " right before it.
// One exact occurrence of the Standards_Phrase is removed before the scan (account-terms Req 5.3, 9.14); no other rule.
export function bare(s: string): string[] {
  const out: string[] = [];
  const t = s.replace('national account standards', '');
  const re = /\baccounts?\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    if (t.slice(Math.max(0, m.index - 9), m.index).toLowerCase() !== 'low-cost ') out.push(s);
  }
  return out;
}
