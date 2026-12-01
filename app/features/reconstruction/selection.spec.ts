import { toGraph } from "~/shared/lib/network";
import { memoCandidates, withReferencedDefinitions } from "./selection";

const graph = toGraph({
  directed: true,
  multigraph: true,
  graph: {},
  nodes: ["root", "a", "b", "c", "quote"].map((id) => ({ id })),
  edges: [
    { key: 0, source: "root", target: "a", type: "below" },
    { key: 0, source: "a", target: "b", type: "sibling" },
    { key: 0, source: "a", target: "c", type: "below" },
    { key: 0, source: "b", target: "a", type: "resolved" },
    { key: 0, source: "quote", target: "a", type: "quoterm" },
  ],
});

it("uses source order and indentation, not JSON object order; excludes quote occurrences", () => {
  const result = memoCandidates(
    graph,
    "root",
    {
      b: "二",
      c: "詳細",
      a: "一",
      root: "# 元",
      quote: { n: "引用" },
    } as never,
    {},
  );
  expect(result.map(({ id, depth }) => [id, depth])).toEqual([
    ["a", 0],
    ["c", 1],
    ["b", 0],
  ]);
});

it("adds only referenced local candidates and does not mutate the selection", () => {
  const selected = new Set(["b"]);
  const candidates = memoCandidates(
    graph,
    "root",
    { b: "二", a: "一", c: "詳細" },
    {},
  );
  expect([...withReferencedDefinitions(graph, selected, candidates)]).toEqual([
    "b",
    "a",
  ]);
  expect([...selected]).toEqual(["b"]);
  expect([...withReferencedDefinitions(graph, selected, [])]).toEqual(["b"]);
});

it("terminates on corrupt outline cycles and skips metadata", () => {
  const cyclic = graph.copy();
  cyclic.addDirectedEdge("b", "a", { etype: "sibling" });
  const candidates = memoCandidates(
    cyclic,
    "root",
    { a: "一", b: "@author someone", c: "詳細" },
    {},
  );
  expect(candidates.map((item) => item.id)).toEqual(["a", "c"]);
});
