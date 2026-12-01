/** Expansion history is transient. Manual selections never belong to an undo layer. */
export type MemoSelection = {
  selected: ReadonlySet<string>;
  layers: ReadonlySet<string>[];
};

type SelectionAction =
  | { type: "manual" | "expand" | "definitions"; selected: ReadonlySet<string> }
  | { type: "undo" };

export function selectionReducer(
  state: MemoSelection,
  action: SelectionAction,
): MemoSelection {
  if (action.type === "undo") {
    const layer = state.layers.at(-1);
    if (!layer) return state;
    return {
      selected: new Set([...state.selected].filter((id) => !layer.has(id))),
      layers: state.layers.slice(0, -1),
    };
  }
  if (action.type === "manual")
    return { selected: action.selected, layers: [] };
  if (action.type === "definitions")
    return { ...state, selected: action.selected };
  const added = new Set(
    [...action.selected].filter((id) => !state.selected.has(id)),
  );
  return added.size
    ? { selected: action.selected, layers: [...state.layers, added] }
    : state;
}
