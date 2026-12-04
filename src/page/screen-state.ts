// The screen's one state and its reducer (designed-screen design, "Shared state"; Requirements 2 and 6). Pure: no DOM,
// no clock, no network. The picture modules and the page's panels read this one state.
// Status: not run. Nothing here has run on the page in this repository.
import type { View, Way, YearPick } from '../picture/picture-types.js';

export type { View, Way, YearPick };

export type LimitMinutes = 15 | 30 | 45;

export interface ScreenState {
  postcode: string; // as submitted
  reachRaw: string; // the reach field's text as submitted; first value: the Trips_Record's reach
  // The row keys of the answer last submitted, in list order. A press for a key not in this list is ignored.
  rowKeys: number[];
  way: Way; // first value: 'bus' ("On foot or by bus")
  limitMinutes: LimitMinutes; // first value: 30
  openRowKey: number | null; // the row open in the list
  view: View; // first value: 'this-trip'
  yearPick: YearPick; // first value: 'all'
}

export type ScreenAction =
  | { type: 'new-answer'; postcode: string; reachRaw: string; rowKeys: number[] }
  | { type: 'set-way'; way: Way }
  | { type: 'set-limit'; minutes: LimitMinutes }
  | { type: 'open-row'; rowKey: number }
  | { type: 'badge-pressed'; rowKey: number }
  | { type: 'set-view'; view: View }
  | { type: 'pick-year'; year: YearPick };

// Requirement 2.5: the first values. The reach text is the Trips_Record's reach, whatever it is.
export function firstState(tripsReachKm: number): ScreenState {
  return {
    postcode: '',
    reachRaw: String(tripsReachKm),
    rowKeys: [],
    way: 'bus',
    limitMinutes: 30,
    openRowKey: null,
    view: 'this-trip',
    yearPick: 'all',
  };
}

// Requirements 2.7 to 2.11, 6.4, 6.5. Returns a new state and never changes the one it is given.
export function reduce(state: ScreenState, action: ScreenAction): ScreenState {
  switch (action.type) {
    case 'new-answer':
      return {
        ...state,
        postcode: action.postcode,
        reachRaw: action.reachRaw,
        rowKeys: [...action.rowKeys],
        openRowKey: action.rowKeys.length > 0 ? action.rowKeys[0]! : null,
        view: 'this-trip',
        yearPick: 'all',
      };
    case 'set-way':
      return { ...state, way: action.way };
    case 'set-limit':
      return { ...state, limitMinutes: action.minutes };
    case 'open-row':
    case 'badge-pressed':
      // A press for a row that the answer does not hold changes nothing (Requirement 6.5).
      return state.rowKeys.includes(action.rowKey) ? { ...state, openRowKey: action.rowKey } : state;
    case 'set-view':
      return { ...state, view: action.view };
    case 'pick-year':
      return { ...state, yearPick: action.year, view: 'wider-area' };
  }
}
