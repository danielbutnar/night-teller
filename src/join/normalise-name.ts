// Name normaliser (spec: account-join, Requirement 3). The tail list is the one Daniel approved.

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

function plain(s: string): string {
  return s
    .toLowerCase()
    .replace(/[.'\u2019]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// Tails after punctuation is gone, longest first.
const TAILS = [...new Set(LEGAL_TAILS.map(plain))].sort((a, b) => b.length - a.length);

export function normaliseName(name: string): string {
  let n = plain(name);
  for (;;) {
    let cut = false;
    for (const t of TAILS) {
      if (n === t) return '';
      if (n.endsWith(' ' + t)) {
        n = n.slice(0, n.length - t.length - 1).trim();
        cut = true;
        break;
      }
    }
    if (!cut) return n;
  }
}
