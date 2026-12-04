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

// The strings of the bus-reach words that the System writes: the fixed texts, the Headline in its three forms for each limit
// (it replaced the Count_Sentence and the Smallest_Minutes sentence, designed-screen Requirement 22), the No_Trip_Line for
// one and for two accounts, and the No_Trips_Sentence for several Reaches. One home, so the word checks scan the same list.
import {
  AGENCY_LINE,
  AGENCY_NAME,
  NO_TRIPS_SENTENCE,
  TRIP_ABSENT_TEXT,
  WALK_OFFER_WORDS,
  noTripLineText,
} from '../src/page/view-model.js';
import { headline } from '../src/page/screen-model.js';

export function tripsStrings(): string[] {
  const out: string[] = [WALK_OFFER_WORDS, TRIP_ABSENT_TEXT, AGENCY_NAME, AGENCY_LINE];
  for (const limit of [15, 30, 45]) for (let n = 0; n <= 20; n++) out.push(headline(n, limit));
  for (const n of [1, 2, 5]) out.push(noTripLineText(n) as string);
  for (const reach of [1, 5, 7, 10, 25]) out.push(NO_TRIPS_SENTENCE(reach));
  return out;
}
