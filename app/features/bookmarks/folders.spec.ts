import { folderRows } from "./folders";

it("orders descendants and excludes a moved folder's entire subtree", () => {
  const folders = [
    { uid: "parent", name: "親", parent_id: null },
    { uid: "child", name: "子", parent_id: "parent" },
    { uid: "leaf", name: "孫", parent_id: "child" },
    { uid: "other", name: "別", parent_id: null },
  ];
  expect(folderRows(folders).map(({ folder }) => folder.uid)).toEqual([
    "parent",
    "child",
    "leaf",
    "other",
  ]);
  expect(folderRows(folders, "child").map(({ folder }) => folder.uid)).toEqual([
    "parent",
    "other",
  ]);
});
