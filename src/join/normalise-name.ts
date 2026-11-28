// Name normaliser for the account join (spec: account-join, Requirement 3).
// Generic legal forms only; no word that tells one institution from another.

/** The legal-tail list Daniel approved at the design review. */
export const LEGAL_TAILS: readonly string[] = [
  'National Association',
  'N.A.',
  'N A',
  'Incorporated',
  'Inc.',
  'Inc',
  'Corporation',
  'Corp.',
  'Corp',
  'Company',
  'Co.',
  'Co',
  'FSB',
  'F.S.B.',
  'SSB',
  'S.S.B.',
];

// Lower-case; drop periods and apostrophes; any other non-alphanumeric run is a space.
function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[.'\u2019]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(' ')
    .filter((t) => t.length > 0);
}

const TAIL_TOKENS: readonly string[][] = LEGAL_TAILS.map(tokens);

function endsWith(words: string[], tail: string[]): boolean {
  if (tail.length === 0 || tail.length > words.length) return false;
  const offset = words.length - tail.length;
  return tail.every((t, i) => words[offset + i] === t);
}

export function normaliseName(name: string): string {
  const words = tokens(name);
  for (;;) {
    const tail = TAIL_TOKENS.find((t) => endsWith(words, t));
    if (!tail) break;
    words.length -= tail.length;
  }
  return words.join(' ');
}
