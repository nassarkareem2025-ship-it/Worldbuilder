// The one place shared, mutable application state lives. Other modules read and write
// these properties instead of declaring their own globals.
export const state = {
  TAB: null,
  TMETA: null,
  spacesRaw: null,
  cards: [],
  focusId: null,
  view: "work",
  modes: {},
  q: "",
  tmr: {},
  sim: undefined,
  zTop: 10,
  spaces: { active: null, list: [], docTabs: [], split: false },
  docs: [],
  boards: { maps: [], canvases: [], trash: [] },
  curDoc: null,
};

export const zmap = {};
export const curSpace = () =>
  state.spaces.list.find((s) => s.id === state.spaces.active) || state.spaces.list[0];
export const S = {
  get open() {
    return curSpace().open;
  },
  set open(v) {
    curSpace().open = v;
  },
};
export const byId = (id) => state.cards.find((c) => c.id === id);
