// Not a test file. The one home of the page's two claim lists (account-terms Req 5.5, 6.3).
// "safe" is added to FORBIDDEN_CLAIMS only (Req 6.3).
export const FORBIDDEN_CLAIMS: RegExp[] = [/\bevery\b/i, /eligib/i, /\bqualif/i, /recommend/i, /\bbest\b/i, /\bapproved?\b/i, /\bwalking\b/i, /\bdoor\b/i, /\bwill accept/i, /\bsafe\b/i];

export const claims = [/eligible/i, /qualif/i, /will accept/i, /you should/i, /we recommend/i, /best account/i, /asked for/i, /office(s)? (has|have) answered/i];
