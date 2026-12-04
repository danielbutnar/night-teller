// The tokens of the designed screen (designed-screen Requirement 1, criteria 3 and 5).
// This is the only file of src/ that holds a colour literal. One or more tokens stand for each row of the table
// "Tokens that change" of docs/research/ui-3d.md and of the table "Tokens" of docs/research/ui.md. The comment above
// each token names its table row. A figure with an opacity is a number beside its colour, so a colour is never typed twice
// to carry a transparency. Pure, no DOM.

export const TOKENS = {
  // ui-3d.md row: Sky and ground
  ground: '#0f1420',
  // ui-3d.md row: Sky and ground
  skyTop: '#0b0f19',
  // ui-3d.md row: Sky and ground
  skyMiddle: '#181c28',
  // ui-3d.md row: Sky and ground
  skyMiddleStop: 0.7,
  // ui-3d.md row: Sky and ground
  skyBelowHorizonPx: 30,

  // ui-3d.md row: Top bar and small print
  barGround: '#12151d',
  // ui-3d.md row: Top bar and small print
  barEdge: '#2b3342',
  // ui-3d.md row: Top bar and small print
  barText: '#f3ead8',
  // ui-3d.md row: Top bar and small print
  barTextSecondary: '#a9a394',
  // ui-3d.md row: Top bar and small print
  smallPrintText: '#a9a394',
  // ui-3d.md row: Top bar and small print
  markLight: '#f3ead8',
  // ui-3d.md row: Top bar and small print
  markWindow: '#ffc857',

  // ui-3d.md row: List panel
  listGround: '#12161f',
  // ui-3d.md row: List panel
  listGroundOpacity: 0.95,
  // ui-3d.md row: List panel
  listEdge: '#2b3342',
  // ui-3d.md row: List panel
  bankName: '#f3ead8',
  // ui-3d.md row: List panel
  rowSecondLine: '#a9a394',
  // ui-3d.md row: List panel
  rowDivider: '#2b3342',

  // ui-3d.md row: Controls on dark
  controlGround: '#1b212c',
  // ui-3d.md row: Controls on dark
  controlBorder: '#465064',
  // ui-3d.md row: Controls on dark
  controlText: '#d9d3c4',
  // ui-3d.md row: Controls on dark
  controlChosen: '#ffc857',
  // ui-3d.md row: Controls on dark
  controlChosenInk: '#141b22',

  // ui-3d.md row: A row's minutes
  minutesSquareGround: '#ffc857',
  // ui-3d.md row: A row's minutes
  minutesSquareInk: '#141b22',
  // ui-3d.md row: A row's minutes
  minutesSquareWidth: 46,
  // ui-3d.md row: A row's minutes
  minutesSquareHeight: 40,
  // ui-3d.md row: A row's minutes
  minutesSquareRadius: 6,

  // ui-3d.md row: The open row
  openRowGround: '#ffc857',
  // ui-3d.md row: The open row
  openRowInk: '#141b22',
  // ui-3d.md row: The open row
  openRowSquare: '#141b22',
  // ui-3d.md row: The open row
  openRowSquareFigure: '#ffc857',

  // ui-3d.md row: A row out of reach
  outRowSquare: '#39414f',
  // ui-3d.md row: A row out of reach
  outRowFigure: '#a9b2bf',
  // ui-3d.md row: A row out of reach
  outRowName: '#8b94a1',

  // ui-3d.md row: The open row when it is out of reach
  openOutRowGround: '#ffc857',
  // ui-3d.md row: The open row when it is out of reach
  openOutRowInk: '#141b22',
  // ui-3d.md row: The open row when it is out of reach
  openOutSquare: '#141b22',
  // ui-3d.md row: The open row when it is out of reach
  openOutSquareFigure: '#ffc857',
  // ui-3d.md row: The open row when it is out of reach
  openOutFlag: '#8792a1',

  // ui-3d.md row: The closed strip on dark
  stripSentence: '#c9c3b4',
  // ui-3d.md row: The closed strip on dark
  stripCount: '#f3ead8',
  // ui-3d.md row: The closed strip on dark
  stripBar: '#5a6474',
  // ui-3d.md row: The closed strip on dark
  stripFigure: '#f3ead8',
  // ui-3d.md row: The closed strip on dark
  stripLabel: '#a9a394',
  // ui-3d.md row: The closed strip on dark
  stripPickedGround: '#3a1c1a',
  // ui-3d.md row: The closed strip on dark
  stripPickedBar: '#ff6a5c',
  // ui-3d.md row: The closed strip on dark
  stripPickedText: '#ff8a7c',
  // ui-3d.md row: The closed strip on dark
  stripAllGround: '#f3ead8',
  // ui-3d.md row: The closed strip on dark
  stripAllInk: '#141b22',

  // ui-3d.md row: The open account
  sheetGround: '#ffffff',
  // ui-3d.md row: The open account
  sheetText: '#141b22',

  // ui-3d.md row: Parks
  park: '#121d1a',

  // ui-3d.md row: Building, well in reach
  wellRoof: '#6b5232',
  // ui-3d.md row: Building, well in reach
  wellWallLit: '#8a6a35',
  // ui-3d.md row: Building, well in reach
  wellWallDark: '#3d3024',
  // ui-3d.md row: Building, well in reach
  wellRoofEdge: '#c9983f',
  // ui-3d.md row: Building, well in reach
  wellRoofEdgeOpacity: 0.55,
  // ui-3d.md row: Building, well in reach
  wellRoofEdgeRangeM: 1500,
  // ui-3d.md row: Building, well in reach
  wellRoofEdgeWidth: 1,

  // ui-3d.md row: Building, in the last five minutes of the limit
  lastRoof: '#4a3d2c',
  // ui-3d.md row: Building, in the last five minutes of the limit
  lastWallLit: '#5a4a30',
  // ui-3d.md row: Building, in the last five minutes of the limit
  lastWallDark: '#2e261e',

  // ui-3d.md row: Building, out of reach
  outRoof: '#1c222e',
  // ui-3d.md row: Building, out of reach
  outWallLit: '#161b25',
  // ui-3d.md row: Building, out of reach
  outWallDark: '#11151d',

  // ui-3d.md row: Street, out of reach, by class (large, middle, small)
  streetOutLarge: '#2a3140',
  // ui-3d.md row: Street, out of reach, by class (large, middle, small)
  streetOutMiddle: '#232a37',
  // ui-3d.md row: Street, out of reach, by class (large, middle, small)
  streetOutSmall: '#1b212c',

  // ui-3d.md row: Street, in reach, by class
  streetInLarge: '#ffb637',
  // ui-3d.md row: Street, in reach, by class
  streetInMiddle: '#e8a233',
  // ui-3d.md row: Street, in reach, by class
  streetInSmall: '#b98230',
  // ui-3d.md row: Street, in reach, by class
  streetWellOpacity: 0.9,
  // ui-3d.md row: Street, in reach, by class
  streetLastOpacity: 0.42,
  // ui-3d.md row: Street, in reach, by class
  streetFarBandFactor: 0.6,

  // ui-3d.md row: Streets well in reach, underlay
  underlayColour: '#ffb637',
  // ui-3d.md row: Streets well in reach, underlay
  underlayWidthFactor: 0.75,
  // ui-3d.md row: Streets well in reach, underlay
  underlaySoftenPx: 3,
  // ui-3d.md row: Streets well in reach, underlay
  underlayOpacity: 0.22,

  // ui-3d.md row: A branch in reach
  branchInRoof: '#ffe2a0',
  // ui-3d.md row: A branch in reach
  branchInWallLit: '#f0b040',
  // ui-3d.md row: A branch in reach
  branchInWallDark: '#b07a1e',
  // ui-3d.md row: A branch in reach
  branchInOutline: '#fff3d0',
  // ui-3d.md row: A branch in reach
  branchInOutlineWidth: 1.5,
  // ui-3d.md row: A branch in reach
  branchPool: '#ffb637',
  // ui-3d.md row: A branch in reach
  branchPoolOpacity: 0.55,

  // ui-3d.md row: A branch of the list out of reach
  branchOutRoof: '#5d6573',
  // ui-3d.md row: A branch of the list out of reach
  branchOutWallLit: '#474e5a',
  // ui-3d.md row: A branch of the list out of reach
  branchOutWallDark: '#3a4049',
  // ui-3d.md row: A branch of the list out of reach
  branchOutLine: '#8792a1',
  // ui-3d.md row: A branch of the list out of reach
  branchOutLineWidth: 2,
  // ui-3d.md row: A branch of the list out of reach
  branchOutMark: '#8792a1',

  // ui-3d.md row: A closed branch
  closedRoof: '#232833',
  // ui-3d.md row: A closed branch
  closedWallLit: '#181c24',
  // ui-3d.md row: A closed branch
  closedWallDark: '#141820',
  // ui-3d.md row: A closed branch
  closedOutline: '#a8483f',
  // ui-3d.md row: A closed branch
  closedOutlineWidth: 1.2,
  // ui-3d.md row: A closed branch
  closedStub: '#a8483f',
  // ui-3d.md row: A closed branch
  closedStubOpacity: 0.85,
  // ui-3d.md row: A closed branch
  closedStubHeight: 22,
  // ui-3d.md row: A closed branch
  closedStubFootWidth: 6,
  // ui-3d.md row: A closed branch
  closedStubTopWidth: 4,
  // ui-3d.md row: A closed branch
  closedCross: '#ff6a5c',
  // ui-3d.md row: A closed branch
  closedCrossSize: 12,
  // ui-3d.md row: A closed branch
  closedCrossStroke: 3,
  // ui-3d.md row: A closed branch
  closedCrossHaloStroke: 6.5,

  // ui-3d.md row: The beam over a branch in reach
  beamColour: '#ffd067',
  // ui-3d.md row: The beam over a branch in reach
  beamFootOpacity: 0.95,
  // ui-3d.md row: The beam over a branch in reach
  beamTopOpacity: 0.14,
  // ui-3d.md row: The beam over a branch in reach
  beamFootWidth: 12,
  // ui-3d.md row: The beam over a branch in reach
  beamTopWidth: 4,
  // ui-3d.md row: The beam over a branch in reach
  beamOpenFootWidth: 16,
  // ui-3d.md row: The beam over a branch in reach
  beamOpenTopWidth: 6,
  // ui-3d.md row: The beam over a branch in reach
  beamCore: '#fff6dc',
  // ui-3d.md row: The beam over a branch in reach
  beamCoreOpacity: 0.9,
  // ui-3d.md row: The beam over a branch in reach
  beamCoreWidth: 2,

  // ui-3d.md row: The bus
  busLine: '#ffffff',
  // ui-3d.md row: The bus
  busLineWidth: 5,
  // ui-3d.md row: The bus
  busUnderlay: '#ffb637',
  // ui-3d.md row: The bus
  busUnderlayWidth: 12,
  // ui-3d.md row: The bus
  busUnderlayOpacity: 0.35,
  // ui-3d.md row: The bus
  stopRadiusM: 15,
  // ui-3d.md row: The bus
  stopEdge: '#ffffff',
  // ui-3d.md row: The bus
  stopEdgeWidth: 2.6,

  // ui-3d.md row: A walk
  walkDash: '#fff3d6',
  // ui-3d.md row: A walk
  walkWidth: 4,
  // ui-3d.md row: A walk
  walkOn: 2,
  // ui-3d.md row: A walk
  walkOff: 10,

  // ui-3d.md row: The start
  startDisc: '#fff3d6',
  // ui-3d.md row: The start
  startDiscRadiusM: 26,
  // ui-3d.md row: The start
  startRing: '#ffb637',
  // ui-3d.md row: The start
  startRingWidth: 5,
  // ui-3d.md row: The start
  startPool: '#ffe6b0',
  // ui-3d.md row: The start
  startPoolOpacity: 0.75,

  // ui-3d.md row: Flags and badges
  badgeGround: '#ffc94d',
  // ui-3d.md row: Flags and badges
  badgeInk: '#141b22',
  // ui-3d.md row: Flags and badges
  badgeRadius: 6,
  // ui-3d.md row: Flags and badges
  badgeEdgeWidth: 2,
  // ui-3d.md row: Flags and badges
  startFlagGround: '#fff3d6',
  // ui-3d.md row: Flags and badges
  startFlagText: '#14161c',
  // ui-3d.md row: Flags and badges
  startFlagRadius: 4,
  // ui-3d.md row: Flags and badges
  closedFlagGround: '#2a1716',
  // ui-3d.md row: Flags and badges
  closedFlagName: '#ffffff',
  // ui-3d.md row: Flags and badges
  closedFlagDate: '#f0c9c2',
  // ui-3d.md row: Flags and badges
  closedFlagRadius: 4,

  // ui-3d.md row: Labels of the stops and of the ring
  labelChipOpacity: 0.84,
  // ui-3d.md row: Labels of the stops and of the ring
  labelChipRadius: 4,
  // ui-3d.md row: Labels of the stops and of the ring
  stopLabelText: '#f3ead8',
  // ui-3d.md row: Labels of the stops and of the ring
  ringLabelText: '#c9c3b4',

  // ui-3d.md row: The reach on foot
  ringColour: '#ffe2a8',
  // ui-3d.md row: The reach on foot
  ringOpacity: 0.5,
  // ui-3d.md row: The reach on foot
  ringWidth: 1.6,
  // ui-3d.md row: The reach on foot
  ringOn: 2,
  // ui-3d.md row: The reach on foot
  ringOff: 7,

  // ui.md row: Page
  page: '#ffffff',
  // ui.md row: Text
  text: '#141b22',
  // ui.md row: Text
  textSecondary: '#4a555c',
  // ui.md row: Lines between rows
  lineBetweenRows: '#d5dbd8',
  // ui.md row: Lines between rows
  controlBorderLight: '#7d8a84',
  // ui.md row: Lines between rows
  hoverLight: '#edf1ef',
  // ui.md row: What can be pressed on the white sheet: the card's two buttons
  cardButtonBorder: '#141b22',
  // ui.md row: What can be pressed on the white sheet: the card's two buttons
  cardButtonText: '#141b22',
  // ui.md row: What can be pressed on the white sheet: the card's two buttons
  cardButtonHover: '#eef0ef',
  // ui.md row: What can be pressed on the white sheet: the card's two buttons
  onInk: '#ffffff',
  // ui.md row: A branch in reach, on the fallback map
  fallbackAmber: '#ffc857',
  // ui.md row: A branch in reach, on the fallback map
  fallbackBadgeInk: '#141b22',
  // ui.md row: The bus, on the card's line of steps and in print
  busInk: '#141b22',
  // ui.md row: The bus, on the fallback map
  busFallback: '#ffc857',
  // ui.md row: Closed, and a picked year, on a light surface
  closedLight: '#b3261e',
  // ui.md row: Closed, and a picked year, on a light surface
  closedLightGround: '#fbeceb',
  // ui.md row: The fallback map, in night colours: ground, parks, small, middle and large streets
  fallbackGround: '#18202c',
  // ui.md row: The fallback map, in night colours: ground, parks, small, middle and large streets
  fallbackPark: '#1e3529',
  // ui.md row: The fallback map, in night colours: ground, parks, small, middle and large streets
  fallbackStreetSmall: '#2a3547',
  // ui.md row: The fallback map, in night colours: ground, parks, small, middle and large streets
  fallbackStreetMiddle: '#38465d',
  // ui.md row: The fallback map, in night colours: ground, parks, small, middle and large streets
  fallbackStreetLarge: '#566986',
  // ui.md row: The fallback map, in night colours: ground, parks, small, middle and large streets
  fallbackLabel: '#eef1f5',
  // ui.md row: The fallback map, in night colours: ground, parks, small, middle and large streets
  fallbackStreetName: '#aab4c2',
  // ui.md row: The fallback map, in night colours: ground, parks, small, middle and large streets
  fallbackCross: '#dbe1ea',
  // ui.md row: The fallback map's marks
  fallbackStartLabelGround: '#ffffff',
  // ui.md row: The fallback map's marks
  fallbackStartLabelInk: '#141b22',
  // ui.md row: The fallback map's marks
  fallbackWalkDots: '#eef1f5',
  // ui.md row: The fallback map's marks
  fallbackPickedCross: '#ff8a7c',
  // ui.md row: The fallback map's marks
  fallbackPickedDate: '#ff9c8f',
  // ui.md row: The fallback map's marks
  fallbackPickedName: '#eef1f5',
  // ui.md row: The fallback map's marks
  fallbackBadgeSize: 30,
  // ui.md row: The fallback map's marks
  fallbackOpenBadgeSize: 40,
  // ui.md row: The fallback map's marks
  fallbackBadgeEdge: 2,
  // ui.md row: The fallback map's marks
  fallbackOpenBadgeEdge: 3,
  // ui.md row: The fallback map's marks
  fallbackBadgeOut: '#8792a1',
  // ui.md row: Radii
  radiusSmall: 3,
  // ui.md row: Radii
  radiusMiddle: 6,
  // ui.md row: Radii
  radiusLarge: 10,
  // ui.md row: Headline
  fontDisplay: "'Barlow Semi Condensed', sans-serif",
  // ui.md row: Headline
  headlineSize: 27,
  // ui.md row: Headline
  headlineLine: 31,
  // ui.md row: Minutes
  minutesRowSize: 24,
  // ui.md row: Minutes
  minutesBadgeSize: 19,
  // ui.md row: Bank names, small headings
  headingSizeMin: 19,
  // ui.md row: Bank names, small headings
  headingSizeMax: 22,
  // ui.md row: Body
  fontBody: "'Barlow', sans-serif",
  // ui.md row: Body
  bodySize: 17,
  // ui.md row: Body
  bodyLine: 23,
  // ui.md row: Body
  textSizeMin: 16,
} as const;

export type TokenName = keyof typeof TOKENS;

// The colour names, for the functions that take a colour token (a name, never a literal).
export type ColourToken = {
  [K in TokenName]: (typeof TOKENS)[K] extends `#${string}` ? K : never;
}[TokenName];

function parseHex(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) throw new Error(`not a six-digit colour: ${hex}`);
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

const two = (n: number): string => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');

// A colour mixed from two tokens: `share` of the second, the rest of the first (share clamped to 0..1).
// The result is derived from tokens; it is not a new raw value.
export function mixTokens(a: ColourToken, b: ColourToken, share: number): string {
  const t = Math.max(0, Math.min(1, share));
  const ca = parseHex(TOKENS[a]);
  const cb = parseHex(TOKENS[b]);
  return `#${two(ca[0] + (cb[0] - ca[0]) * t)}${two(ca[1] + (cb[1] - ca[1]) * t)}${two(ca[2] + (cb[2] - ca[2]) * t)}`;
}
