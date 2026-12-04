import { describe, it, expect } from 'vitest';
import {
  buildViewModel,
  shownCell,
  EMPTY_CELL_TEXT,
  DISCLAIMER,
  WHO_HEADING,
  DISTANCE_SENTENCE,
  STANDARDS_HEADING,
  TERMS_NOT_READ_TEXT,
} from '../src/page/view-model.js';
import { RULE_HEADING } from '../src/page/rule.js';
import { computeAnswer, INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE } from '../src/answer/answer.js';
import type { Answer, RejectedRequest } from '../src/answer/answer.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import { makeRow, makeListed, makeListedAnswer, normalTerms, PAGE_DATES, PAGE_LEFT_OUT } from './page-generators.js';
import { claims, FORBIDDEN_CLAIMS, bare, tripsStrings } from './page-words.js';

const RULE = 'made-up rule text';

// Every string held anywhere in a value.
function allStrings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => allStrings(x, out));
  else if (v !== null && typeof v === 'object') Object.values(v).forEach((x) => allStrings(x, out));
  return out;
}
const dump = (v: unknown): string => allStrings(v).join('\n');

// Separate calculation of the Shown_Cell rule.
const expectCell = (raw: string): string => (/^\s*$/.test(raw) ? EMPTY_CELL_TEXT : raw);

const asListed = (vm: ReturnType<typeof buildViewModel>) => {
  if (vm.kind !== 'listed') throw new Error('expected a listed view, got ' + vm.kind);
  return vm;
};

// Pairs of (AccountRow key, view field) for the ten Shown_Cells (account-terms adds the standards pair).
const CELLS = [
  ['bankNameOnPage', 'bankName'],
  ['accountName', 'accountName'],
  ['monthlyFee', 'monthlyFee'],
  ['feeWaivedHow', 'feeWaivedHow'],
  ['openingDeposit', 'openingDeposit'],
  ['overdraftRule', 'overdraftRule'],
  ['pageSaysMeetsStandards', 'standards'],
  ['whoMayOpenOnPage', 'whoMayOpen'],
  ['pageAddress', 'pageAddress'],
  ['dateRead', 'dateRead'],
] as const;

// The terms cells sit under `terms` (account-terms); the others sit on the account itself.
const TERMS_KEYS = new Set(['monthlyFee', 'feeWaivedHow', 'openingDeposit', 'overdraftRule', 'whoMayOpen', 'standards']);
const viewCell = (account: object, key: string): { label: string; text: string } => {
  if (TERMS_KEYS.has(key)) {
    const t = normalTerms(account) as Record<string, { label: string; text: string }> | undefined;
    if (t === undefined) throw new Error('expected a normal row for ' + key);
    return t[key];
  }
  return (account as Record<string, { label: string; text: string }>)[key];
};

const three = (): { rows: AccountRow[]; answer: Answer } => {
  const rows = [makeRow(1), makeRow(2), makeRow(3)];
  return { rows, answer: makeListedAnswer([makeListed(rows[1], 1.2), makeListed(rows[0], 3.4), makeListed(rows[2], 5.6)]) };
};

const statements: Answer[] = [
  {
    kind: 'none-nearby',
    statement: 'no low-cost account of the table is at a bank with an open full-service branch within 10 km of 00001',
    sourceDates: PAGE_DATES,
    leftOut: PAGE_LEFT_OUT,
  },
  {
    kind: 'postcode-not-in-gazetteer',
    statement: '00002 is not in the Census gazetteer this app holds (read GAZETTEER-DATE-C3)',
    sourceDates: PAGE_DATES,
    leftOut: PAGE_LEFT_OUT,
  },
];
const rejects: RejectedRequest[] = [{ kind: 'invalid-postcode' }, { kind: 'invalid-reach' }];

describe('page view model', () => {
  it('Req 3.1, 3.2, 3.4, 3.5: a listed Answer gives the bank, the account, the branch, the five terms cells, the page address and the date read, each under a label', () => {
    const { rows, answer } = three();
    const vm = asListed(buildViewModel(answer, rows, RULE, 'P', 'R'));
    if (answer.kind !== 'listed') throw new Error();
    answer.listed.forEach((la, i) => {
      const row = rows.find((r) => r.row === la.row)!;
      const v = vm.accounts[i];
      for (const [rowKey, viewKey] of CELLS) {
        expect(viewCell(v, viewKey).text).toBe(expectCell(row[rowKey]));
        expect(viewCell(v, viewKey).label.length).toBeGreaterThan(0);
      }
      expect(vm.accounts[i].branchAddress).toEqual({
        street: la.nearestOffice.address,
        city: la.nearestOffice.city,
        zip: la.nearestOffice.zip,
      });
    });
    const labels = CELLS.map(([, k]) => viewCell(vm.accounts[0], k).label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('Req 3.6: the source of the terms and the page address is labelled "the bank\'s own website"', () => {
    const { rows, answer } = three();
    const vm = asListed(buildViewModel(answer, rows, RULE, 'P', 'R'));
    expect(dump(vm).toLowerCase()).toContain("the bank's own website");
  });

  it('Req 3.7, 3.13: cells with end spaces, doubled spaces, case, a dollar sign and "$5 or $0" are unchanged', () => {
    const odd = ['  lead and trail  ', 'two  spaces  inside', 'MiXeD CaSe', '$5 or $0', '$', ' $25 '];
    const rows = [
      makeRow(1, {
        bankNameOnPage: odd[0],
        accountName: odd[1],
        monthlyFee: odd[3],
        feeWaivedHow: odd[2],
        pageSaysMeetsStandards: odd[1],
        openingDeposit: odd[4],
        overdraftRule: odd[5],
        whoMayOpenOnPage: odd[0],
        pageAddress: odd[1],
        dateRead: odd[2],
      }),
    ];
    const vm = asListed(buildViewModel(makeListedAnswer([makeListed(rows[0], 1)]), rows, RULE, 'P', 'R'));
    for (const [rowKey, viewKey] of CELLS) expect(viewCell(vm.accounts[0], viewKey).text).toBe(rows[0][rowKey]);
  });

  it('Req 3.3, 3.9: the distance is the Answer\'s own distance rounded to one decimal, in the Answer\'s order, with no "walking" or "door to door"', () => {
    const rows = [makeRow(1), makeRow(2), makeRow(3)];
    // Order given by the Answer (not sorted by the rounded text): 3.14, 0.96, 12.26
    const answer = makeListedAnswer([makeListed(rows[2], 3.14), makeListed(rows[0], 0.96), makeListed(rows[1], 12.26)]);
    const vm = asListed(buildViewModel(answer, rows, RULE, 'P', 'R'));
    expect(vm.accounts.map((a) => a.bankDistanceKm)).toEqual(['3.1', '1.0', '12.3']);
    expect(vm.accounts.map((a) => a.pageAddress.text)).toEqual([rows[2].pageAddress, rows[0].pageAddress, rows[1].pageAddress]);
    expect(DISTANCE_SENTENCE).toContain('straight line');
    expect(DISTANCE_SENTENCE).toContain('Census gazetteer');
    const text = (dump(vm) + DISTANCE_SENTENCE).toLowerCase();
    expect(text).not.toContain('walking');
    expect(text).not.toContain('door to door');
    expect(dump(vm).split(DISTANCE_SENTENCE).length - 1).toBeLessThanOrEqual(1);
  });

  it('Req 3.10, 3.11, 3.12: page_says_meets_standards is found, legal_name_on_page and other branch facts are not found in the view model', () => {
    const { rows, answer } = three();
    const vm = asListed(buildViewModel(answer, rows, RULE, 'P', 'R'));
    const s = dump(vm);
    for (const r of rows) {
      expect(s).toContain(r.pageSaysMeetsStandards);
      expect(s).not.toContain(r.legalNameOnPage);
    }
    for (const n of ['424201', '987001', '36.123456', '115.654321']) expect(s).not.toContain(n);
    expect(Object.keys(vm.accounts[0]).sort()).toEqual(
      ['accountName', 'bankDistanceKm', 'bankName', 'branchAddress', 'dateRead', 'pageAddress', 'terms'].sort(),
    );
    expect(Object.keys(vm.accounts[0].branchAddress).sort()).toEqual(['city', 'street', 'zip']);
  });

  it('Req 3.14, 3.15: a non-zero Left_Out_Count and Untied or rejected rows are not found', () => {
    const listedRows = [makeRow(1), makeRow(2)];
    const untied = makeRow(8, { accountName: 'UNTIED-ACCOUNT-MARK', bankNameOnPage: 'UNTIED-BANK-MARK' });
    const rejectedRow = makeRow(9, { accountName: 'REJECTED-ACCOUNT-MARK', bankNameOnPage: 'REJECTED-BANK-MARK' });
    const answer = makeListedAnswer([makeListed(listedRows[0], 1), makeListed(listedRows[1], 2)]);
    const vm = asListed(buildViewModel(answer, [...listedRows, untied, rejectedRow], RULE, 'P', 'R'));
    expect(vm.accounts).toHaveLength(2);
    const s = dump(vm);
    for (const t of ['UNTIED-ACCOUNT-MARK', 'UNTIED-BANK-MARK', 'REJECTED-ACCOUNT-MARK', 'REJECTED-BANK-MARK', '7919', '4243']) {
      expect(s).not.toContain(t);
    }
  });

  it('Req 4.1, 4.2, 4.3, 4.5, 4.6: each Shown_Cell in turn empty, or whitespace only, shows the Empty_Cell_Text under its label; a longer text holding it is unchanged', () => {
    for (const blank of ['', '  \t \n']) {
      for (const [target] of CELLS) {
        const rows = [makeRow(1, { [target]: blank })];
        const vm = asListed(buildViewModel(makeListedAnswer([makeListed(rows[0], 1)]), rows, RULE, 'P', 'R'));
        const v = vm.accounts[0];
        // account-terms Req 3 / 9.8: a blank pageAddress or dateRead makes the row an Unread_Row;
        // its terms cells are not asserted here (the Terms_Not_Read_Text takes their place).
        const isUnread = target === 'pageAddress' || target === 'dateRead';
        expect(v.terms.unread).toBe(isUnread);
        for (const [rowKey, viewKey] of CELLS) {
          if (isUnread && TERMS_KEYS.has(viewKey)) continue;
          if (rowKey === target) {
            expect(viewCell(v, viewKey).text).toBe(EMPTY_CELL_TEXT);
            expect(viewCell(v, viewKey).label.length).toBeGreaterThan(0);
          } else {
            expect(viewCell(v, viewKey).text).toBe(rows[0][rowKey]);
          }
        }
      }
    }
    const longer = `see: ${EMPTY_CELL_TEXT}, and more`;
    // A longer text holding the Empty_Cell_Text is unchanged, in a terms cell, in the Standards_Cell
    // and in the two cells that decide Unread: none of them makes the row Unread.
    for (const target of ['overdraftRule', 'pageSaysMeetsStandards', 'pageAddress', 'dateRead'] as const) {
      const rows = [makeRow(1, { [target]: longer })];
      const vm = asListed(buildViewModel(makeListedAnswer([makeListed(rows[0], 1)]), rows, RULE, 'P', 'R'));
      const v = vm.accounts[0];
      expect(v.terms.unread).toBe(false);
      for (const [rowKey, viewKey] of CELLS) expect(viewCell(v, viewKey).text).toBe(rows[0][rowKey]);
    }
    const rows = [makeRow(1, { overdraftRule: longer })];
    const vm = asListed(buildViewModel(makeListedAnswer([makeListed(rows[0], 1)]), rows, RULE, 'P', 'R'));
    expect(normalTerms(vm.accounts[0])!.overdraftRule.text).toBe(longer);
    expect(EMPTY_CELL_TEXT).toBe("not stated on the bank's page");
    expect(shownCell('lbl', '')).toEqual({ label: 'lbl', text: EMPTY_CELL_TEXT });
    expect(shownCell('lbl', ' ')).toEqual({ label: 'lbl', text: EMPTY_CELL_TEXT });
    expect(shownCell('lbl', ' a ')).toEqual({ label: 'lbl', text: ' a ' });
  });

  it('Req 5.1, 5.2, 5.4, 5.5: who_may_open_on_page stands under WHO_HEADING unchanged, and does not change the order', () => {
    const whos = ['Anyone with a free ID', '', 'only  people  aged 18'];
    const rows = whos.map((w, i) => makeRow(i + 1, { whoMayOpenOnPage: w }));
    const answer = makeListedAnswer([makeListed(rows[2], 1), makeListed(rows[1], 2), makeListed(rows[0], 3)]);
    const vm = asListed(buildViewModel(answer, rows, RULE, 'P', 'R'));
    expect(WHO_HEADING).toBe("Who may open it, as the bank's page says");
    expect(vm.accounts.map((a) => normalTerms(a)!.whoMayOpen.label)).toEqual([WHO_HEADING, WHO_HEADING, WHO_HEADING]);
    expect(vm.accounts.map((a) => normalTerms(a)!.whoMayOpen.text)).toEqual([whos[2], EMPTY_CELL_TEXT, whos[0]]);
    expect(vm.accounts.map((a) => a.accountName.text)).toEqual([rows[2].accountName, rows[1].accountName, rows[0].accountName]);
  });

  it('Req 8.1, 8.2, 8.5: the three Source_Dates are carried, each in its own named field, for a list, none nearby and a postcode not in the gazetteer', () => {
    const { rows, answer } = three();
    for (const a of [answer, ...statements]) {
      const vm = buildViewModel(a, rows, RULE, 'P', 'R');
      if (vm.kind === 'rejected' || vm.kind === 'load-error') throw new Error('unexpected kind');
      expect(vm.sourceDates).toEqual({
        registerReadAt: 'REGISTER-DATE-A1',
        officesReadAt: 'OFFICES-DATE-B2',
        gazetteerReadAt: 'GAZETTEER-DATE-C3',
      });
    }
  });

  it('Req 8.3, 8.4: date_read stands beside each account, unchanged and not reformatted', () => {
    const rows = [makeRow(1, { dateRead: '3 Dec 2026 ' }), makeRow(2, { dateRead: '2026-12-03' })];
    const vm = asListed(buildViewModel(makeListedAnswer([makeListed(rows[0], 1), makeListed(rows[1], 2)]), rows, RULE, 'P', 'R'));
    expect(vm.accounts.map((a) => a.dateRead.text)).toEqual(['3 Dec 2026 ', '2026-12-03']);
  });

  it('Req 9.1, 9.2, 9.8, 15.3: statements are carried as the Answer gives them, with no account, no Disclaimer, no Rule_Heading and no Rule_Text', () => {
    const { rows } = three();
    for (const a of statements) {
      if (a.kind === 'listed') throw new Error();
      const vm = buildViewModel(a, rows, 'RULE-TEXT-MARK', 'P', 'R');
      expect(vm.kind).toBe('statement');
      if (vm.kind !== 'statement') continue;
      expect(vm.statement).toBe(a.statement);
      expect(vm.showDisclaimer).toBe(false);
      expect('accounts' in vm).toBe(false);
      const s = dump(vm);
      expect(s).not.toContain('RULE-TEXT-MARK');
      expect(s).not.toContain(RULE_HEADING);
      expect(s).not.toContain(DISCLAIMER);
    }
  });

  it('Req 9.3, 9.4, 9.5: invalid postcode gives its message, invalid reach gives its message, both invalid give the postcode message only', () => {
    const { rows } = three();
    const p = buildViewModel({ kind: 'invalid-postcode' }, rows, 'RULE-TEXT-MARK', INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
    const r = buildViewModel({ kind: 'invalid-reach' }, rows, 'RULE-TEXT-MARK', INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
    expect(p).toMatchObject({ kind: 'rejected', message: INVALID_POSTCODE_MESSAGE, showDisclaimer: false });
    expect(r).toMatchObject({ kind: 'rejected', message: INVALID_REACH_MESSAGE, showDisclaimer: false });
    // Both wrong: computeAnswer checks the postcode first and returns before it touches the other inputs.
    const both = computeAnswer('abc', -1, undefined as never, new Map(), [], [], PAGE_DATES, PAGE_LEFT_OUT);
    const vm = buildViewModel(both, rows, 'RULE-TEXT-MARK', INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
    expect(vm).toMatchObject({ kind: 'rejected', message: INVALID_POSTCODE_MESSAGE });
    expect(dump(vm)).not.toContain(INVALID_REACH_MESSAGE);
    expect(dump(vm)).not.toContain('RULE-TEXT-MARK');
  });

  it('Req 7.1, 7.4: a listed view of one account and of five carries showDisclaimer true, and the other kinds do not', () => {
    for (const n of [1, 5]) {
      const rows = Array.from({ length: n }, (_, i) => makeRow(i + 1));
      const vm = buildViewModel(makeListedAnswer(rows.map((r, i) => makeListed(r, i + 1))), rows, RULE, 'P', 'R');
      expect(vm.kind).toBe('listed');
      expect(vm.showDisclaimer).toBe(true);
    }
    for (const a of [...statements, ...rejects]) {
      expect(buildViewModel(a, [], RULE, 'P', 'R').showDisclaimer).toBe(false);
    }
    expect(DISCLAIMER).toBe('This app is not endorsed by, sponsored by or affiliated with any bank it names.');
  });

  it('Req 15.1, 15.3: only the listed kind carries the Rule_Heading and the Rule_Text, unchanged, even with a Banned_Word', () => {
    const ruleText = 'free  money, "certified"\nsecond line  ';
    const { rows, answer } = three();
    const vm = asListed(buildViewModel(answer, rows, ruleText, 'P', 'R'));
    expect(vm.ruleHeading).toBe('What "low-cost" means here');
    expect(vm.ruleText).toBe(ruleText);
    for (const a of [...statements, ...rejects]) {
      const o = buildViewModel(a, rows, ruleText, 'P', 'R');
      expect(dump(o)).not.toContain('second line');
      expect(dump(o)).not.toContain(RULE_HEADING);
    }
  });

  // Strings the System writes: labels, headings, sentences, statements, messages. Not cells, not the Rule_Text.
  const systemStrings = (): string[] => {
    const { rows, answer } = three();
    const vm = asListed(buildViewModel(answer, rows, 'RULE-TEXT-MARK', 'P', 'R'));
    const labels = CELLS.map(([, k]) => viewCell(vm.accounts[0], k).label);
    const out = [DISCLAIMER, WHO_HEADING, DISTANCE_SENTENCE, EMPTY_CELL_TEXT, RULE_HEADING, vm.ruleHeading, STANDARDS_HEADING, TERMS_NOT_READ_TEXT, ...labels];
    for (const a of statements) if (a.kind !== 'listed') out.push(a.statement);
    return out;
  };

  it('Req 11.1, 11.3, 11.4, 11.5, 5.3, 9.7: System-written strings hold no Banned_Word, no "every" or "all banks", no claim of eligibility or advice', () => {
    const banned = [/\bfree\b/i, /no fee/i, /no minimum/i, /certified/i, /guaranteed/i, /every/i, /all banks/i, /door to door/i];
    for (const s of [...systemStrings(), INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE]) {
      for (const re of [...banned, ...claims]) expect(s, `"${s}" vs ${re}`).not.toMatch(re);
    }
  });

  it('bus-reach Req 7.10, 7.13, 7.19, 7.20: the trips words hold no Banned_Word, no claim, no forbidden claim and no bare "account"', () => {
    const banned = [/\bfree\b/i, /no fee/i, /no minimum/i, /certified/i, /guaranteed/i, /every/i, /all banks/i, /door to door/i];
    for (const s of tripsStrings()) {
      for (const re of [...banned, ...claims, ...FORBIDDEN_CLAIMS]) expect(s, `"${s}" vs ${re}`).not.toMatch(re);
      expect(bare(s), s).toEqual([]);
    }
  });

  it('Req 11.2, 11.9: a made-up account name and fee cell holding Banned_Words appear unchanged', () => {
    const rows = [makeRow(1, { accountName: 'Free Checking, guaranteed', monthlyFee: 'no fee, no minimum, certified' })];
    const vm = asListed(buildViewModel(makeListedAnswer([makeListed(rows[0], 1)]), rows, RULE, 'P', 'R'));
    expect(vm.accounts[0].accountName.text).toBe('Free Checking, guaranteed');
    expect(normalTerms(vm.accounts[0])!.monthlyFee.text).toBe('no fee, no minimum, certified');
  });

  it('Req 11.2, 11.9: a made-up Standards_Cell holding Banned_Words appears unchanged', () => {
    const text = 'free, no fee, no minimum, certified, guaranteed, will accept';
    const rows = [makeRow(1, { pageSaysMeetsStandards: text })];
    const vm = asListed(buildViewModel(makeListedAnswer([makeListed(rows[0], 1)]), rows, RULE, 'P', 'R'));
    expect(normalTerms(vm.accounts[0])!.standards.text).toBe(text);
  });

  it('account-terms Req 6.1, 6.2: the Standards_Heading and the Terms_Not_Read_Text say nothing of eligibility, acceptance, advice, safety, approval or guarantee, for every kind of Answer and message', () => {
    const { rows, answer } = three();
    const strings = [STANDARDS_HEADING, TERMS_NOT_READ_TEXT, INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE];
    for (const a of [answer, ...statements, ...rejects]) {
      const vm = buildViewModel(a, rows, RULE, INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
      if (vm.kind === 'statement') strings.push(vm.statement);
      if (vm.kind === 'rejected') strings.push(vm.message);
    }
    const unreadRows = [makeRow(7, { pageAddress: '' })];
    const unread = asListed(buildViewModel(makeListedAnswer([makeListed(unreadRows[0], 1)]), unreadRows, RULE, 'P', 'R'));
    const t = unread.accounts[0].terms;
    expect(t.unread).toBe(true);
    if (t.unread) strings.push(t.termsNotReadText);
    for (const s of strings) {
      for (const re of [...claims, ...FORBIDDEN_CLAIMS, /guarantee/i, /approv/i, /\bsafe/i, /accept/i, /advice|advise/i]) {
        expect(s, `"${s}" vs ${re}`).not.toMatch(re);
      }
    }
  });

  it('Req 11.11, 11.12: every "account" the System writes has "low-cost " before it, and the scan fails without it', () => {
    const bad = (s: string): boolean => bare(s).length > 0;
    expect(bad("the account's name")).toBe(true);
    expect(bad("the low-cost account's name")).toBe(false);
    expect(bad('is the national account standards met by this account?')).toBe(true);
    for (const s of systemStrings()) expect(bad(s), s).toBe(false);
    const { rows, answer } = three();
    const vm = asListed(buildViewModel(answer, rows, RULE, 'P', 'R'));
    expect(vm.accounts[0].pageAddress.label).toBe("the address of the low-cost account's page");
    expect(vm.accounts[0].accountName.label).toMatch(/low-cost account/);
  });

  it('Req 3.8: a made-up fee $5 and deposit $25 are shown as typed, with nothing added or classified', () => {
    const rows = [makeRow(1, { monthlyFee: '$5', openingDeposit: '$25' })];
    const vm = asListed(buildViewModel(makeListedAnswer([makeListed(rows[0], 1)]), rows, RULE, 'P', 'R'));
    expect(normalTerms(vm.accounts[0])!.monthlyFee.text).toBe('$5');
    expect(normalTerms(vm.accounts[0])!.openingDeposit.text).toBe('$25');
    expect(dump(vm)).not.toContain('$30');
    expect(dump(vm)).not.toMatch(/\$(?!5\b|25\b)\d+/);
  });
});
