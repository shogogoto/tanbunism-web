import { type MemoSelection, selectionReducer } from "./selectionState";

const initial = (): MemoSelection => ({
  selected: new Set(["manual"]),
  layers: [],
});

it("undoes only the last added layer, keeping the original saved/manual selection", () => {
  let state = initial();
  state = selectionReducer(state, {
    type: "expand",
    selected: new Set(["manual", "one"]),
  });
  state = selectionReducer(state, {
    type: "expand",
    selected: new Set(["manual", "one", "two"]),
  });
  state = selectionReducer(state, { type: "undo" });
  expect(state.selected).toEqual(new Set(["manual", "one"]));
  state = selectionReducer(state, { type: "undo" });
  expect(state).toEqual(initial());
  expect(selectionReducer(state, { type: "undo" })).toBe(state);
});

it("does not add a history step for a no-op expansion", () => {
  const original = initial();
  expect(
    selectionReducer(original, {
      type: "expand",
      selected: new Set(["manual"]),
    }),
  ).toBe(original);
});

it("preserves separately supplemented definitions when undoing a related layer", () => {
  let state = selectionReducer(initial(), {
    type: "expand",
    selected: new Set(["manual", "related"]),
  });
  state = selectionReducer(state, {
    type: "definitions",
    selected: new Set(["manual", "related", "definition"]),
  });
  state = selectionReducer(state, { type: "undo" });
  expect(state.selected).toEqual(new Set(["manual", "definition"]));
});

it("resets history after manual changes, so undo never removes hand-picked sentences", () => {
  let state = selectionReducer(initial(), {
    type: "expand",
    selected: new Set(["manual", "related"]),
  });
  state = selectionReducer(state, {
    type: "manual",
    selected: new Set(["manual", "related", "picked"]),
  });
  expect(state.layers).toEqual([]);
  expect(selectionReducer(state, { type: "undo" })).toBe(state);
});
