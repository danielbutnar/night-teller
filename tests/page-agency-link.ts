// Shared checks for the one anchor the Page may hold (spec: bus-reach, Requirement 9, criteria 3, 6, 8, 9, 10, 11).
// Not a test file. The Agency_Link is an anchor whose href is exactly AGENCY_LINK_HREF, and it is allowed only where
// the output holds a Trip. Every other anchor, every other href, and the Agency_Link without a Trip is a finding.
// The address is written here, not read from the code under test.
import { allElements, FakeElement } from './page-fake-dom.js';

export const AGENCY_LINK_HREF = 'https://www.rtcsnv.com/';

// What account-terms Req 7.1, 7.2 forbid, found in markup or in code (comments already removed).
// With inlineSvg (account-terms Req 7 as amended by designed-screen, for the built modules only): an svg element and url()
// that holds only a fragment starting with # are allowed, because the picture is inline SVG built by the app. Every other
// url(), every .svg file name and every other element is still a finding.
export function linkFindings(text: string, opts: { inlineSvg?: boolean } = {}): string[] {
  const svg = opts.inlineSvg === true;
  const subject = withoutFontFaceAddresses(svg ? text.replace(FRAGMENT_URL, '') : text);
  const elements = svg
    ? /<\s*(a|img|image|picture|object|embed|iframe)\b|<\s*link\b[^>]*\bicon\b/i
    : /<\s*(a|img|image|picture|svg|object|embed|iframe)\b|<\s*link\b[^>]*\bicon\b/i;
  const created = svg
    ? /createElement\s*\(\s*["'`]\s*(a|img|link|image|picture|object|embed|iframe)\s*["'`]/i
    : /createElement\s*\(\s*["'`]\s*(a|img|link|image|picture|svg|object|embed|iframe)\s*["'`]/i;
  const checks: Array<[string, RegExp]> = [
    ["anchor or image or icon-link markup", elements],
    ["href", /\bhref\b/i],
    ["src or action naming a scheme or a host", /\b(src|action)\s*=\s*["']?\s*([a-z][a-z0-9+.-]*:|\/\/)/i],
    ["src, srcset or action attribute set by code", /\bsetAttribute\s*\(\s*["'`]\s*(src|srcset|action)\b|\.(src|srcset|action)\s*=[^=]/i],
    ["createElement of a link or image element", created],
    ["image file reference", svg ? /\.(png|jpe?g|gif|ico|webp|bmp|avif)\b|\.svg(?=["'`?#]|$)/i : /\.(png|jpe?g|gif|svg|ico|webp|bmp|avif)\b/i],
    ["style that loads an address", /\burl\s*\(|@import\b/i],
  ];
  return checks.filter(([, re]) => re.test(subject)).map(([name]) => name);
}

// url() that holds only a fragment: optional space and quote, then #, then no ) or quote.
const FRAGMENT_URL = /\burl\(\s*\\?["']?#[^)"'\\\s]*\\?["']?\s*\)/gi;

// designed-screen Requirement 22.11: an @font-face rule whose every url() is a relative address of a font file under
// data/fonts/ (the page's own origin) is taken out before the scan. Any other @font-face rule stays, so its address is found.
const FONT_FACE_RULE = /@font-face\s*\{[^}]*\}/gi;
const ANY_URL = /\burl\(\s*["']?([^)"']*?)["']?\s*\)/gi;
const FONT_ADDRESS = /^data\/fonts\/(?:[A-Za-z0-9_-][A-Za-z0-9._-]*\/)*[A-Za-z0-9_-][A-Za-z0-9._-]*\.(?:woff2?|ttf|otf)$/;
function withoutFontFaceAddresses(text: string): string {
  return text.replace(FONT_FACE_RULE, (rule) => {
    const addresses = [...rule.matchAll(ANY_URL)].map((m) => m[1] as string);
    return addresses.length > 0 && addresses.every((a) => FONT_ADDRESS.test(a)) ? '' : rule;
  });
}

// The three forms the one allowed anchor takes in text. Each is removed once, so a second one is still found.
const AGENCY_ANCHOR_MARKUP =
  /<a\s+href\s*=\s*["']https:\/\/www\.rtcsnv\.com\/["'](?:\s+(?:target|rel)\s*=\s*["'][^"']*["'])*\s*>[^<]*<\/a>/i;
const AGENCY_CREATE_ANCHOR = /createElement\s*\(\s*["'`]a["'`]\s*\)/;
const AGENCY_SET_HREF =
  /setAttribute\s*\(\s*["'`]href["'`]\s*,\s*(?:AGENCY_LINK_HREF|["'`]https:\/\/www\.rtcsnv\.com\/["'`])\s*\)/;

// Whether a text (a built module) is code that handles a Trip.
export function textHoldsTrip(text: string): boolean {
  return /\btrips?\b/i.test(text);
}

// Findings in markup or code text. With holdsTrip, the Agency_Link is taken out once before the scan.
export function textAnchorFindings(text: string, opts: { holdsTrip: boolean; inlineSvg?: boolean }): string[] {
  return linkFindings(withoutAgencyLink(text, opts.holdsTrip), { inlineSvg: opts.inlineSvg === true });
}

// The text with the first Agency_Link taken out, when it holds a Trip; unchanged otherwise.
export function withoutAgencyLink(text: string, holdsTrip: boolean): string {
  let rest = text;
  if (holdsTrip) {
    for (const re of [AGENCY_ANCHOR_MARKUP, AGENCY_CREATE_ANCHOR, AGENCY_SET_HREF]) rest = rest.replace(re, '');
  }
  return rest;
}

const ANCHOR_ATTRIBUTES = new Set(['href', 'target', 'rel']);

// Findings in a rendered tree (the made-up document). The caller says whether the output holds a Trip.
export function domAnchorFindings(root: FakeElement, opts: { holdsTrip: boolean }): string[] {
  const out: string[] = [];
  const all = allElements(root);
  const anchors = all.filter((e) => e.tagName === 'a');
  if (anchors.length > 0 && !opts.holdsTrip) out.push('anchor where the output holds no Trip');
  if (anchors.length > 1) out.push('more than one anchor');
  for (const a of anchors) {
    if (a.attributes['href'] !== AGENCY_LINK_HREF) out.push('anchor whose href is not the Agency_Link');
    for (const name of Object.keys(a.attributes)) {
      if (!ANCHOR_ATTRIBUTES.has(name)) out.push(`anchor attribute ${name}`);
    }
    if (a.children.some((c) => c instanceof FakeElement)) out.push('anchor holding an element');
  }
  for (const el of all) {
    if (el.tagName === 'a') continue;
    if ('href' in el || 'href' in el.attributes) out.push(`href on <${el.tagName}>`);
  }
  return out;
}
