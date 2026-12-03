import { describe, expect, it } from "vitest";
import { memoEditorRows } from "./editorRows";
import type { ReconstructedMemo } from "./useMemoReconstruction";

const candidates = [
  { id: "a", text: "科学の{方法}", name: "用語", depth: 0 },
  { id: "b", text: "補足", name: "", depth: 1 },
  { id: "c", text: "結論", name: "", depth: 0 },
];
const memo: ReconstructedMemo = {
  text: "# title\n用語: 科学の{方法}\n  -> 結論\n",
  lines: [
    { text: "# title", source_id: null },
    { text: "用語: 科学の{方法}", source_id: "a" },
    { text: "  -> 結論", source_id: "c" },
  ],
  warnings: [],
  valid: true,
};
describe("unified memo editor rows", () => {
  it("includes every candidate even before any selection, preserving source depth", () => {
    expect(memoEditorRows(candidates).map((row) => row.text)).toEqual([
      "用語: 科学の{方法}",
      "  補足",
      "結論",
    ]);
  });
  it("weaves missing candidates without altering exported order or notation", () => {
    const rows = memoEditorRows(candidates, memo);
    expect(rows.map((row) => row.source_id)).toEqual([null, "a", "b", "c"]);
    expect(
      rows.filter((row) => row.source_id !== "b").map((row) => row.text),
    ).toEqual(memo.lines.map((line) => line.text));
    expect(memo.lines).toHaveLength(3);
  });
  it("searches term names and across embedded markers, without changing export data", () => {
    expect(
      memoEditorRows(candidates, memo, "科学の方法").map(
        (row) => row.source_id,
      ),
    ).toEqual(["a"]);
    expect(
      memoEditorRows(candidates, memo, "用語").map((row) => row.source_id),
    ).toEqual(["a"]);
    expect(memoEditorRows(candidates, memo, "ない")).toEqual([]);
    expect(memo.text).toContain("結論");
  });
  it("does not identify distinct sentences by their text", () => {
    const rows = memoEditorRows([
      { ...candidates[0], id: "one" },
      { ...candidates[0], id: "two" },
    ]);
    expect(rows.map((row) => row.source_id)).toEqual(["one", "two"]);
  });
  it("inserts each candidate once even when exported sources repeat", () => {
    const repeated = {
      ...memo,
      lines: [...memo.lines, { text: "  <- `用語`", source_id: "a" }],
    };
    const rows = memoEditorRows(candidates, repeated);
    expect(rows.filter((row) => row.source_id === "b")).toHaveLength(1);
    expect(rows.filter((row) => row.source_id === "a")).toHaveLength(2);
    expect(memoEditorRows(candidates, repeated, "科学の方法")).toHaveLength(2);
  });
});
