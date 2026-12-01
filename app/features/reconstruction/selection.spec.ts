import { toGraph } from "~/shared/lib/network";
import {
  MAX_SELECTED,
  memoCandidates,
  withReferencedDefinitions,
  withRelatedSentences,
} from "./selection";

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
  expect(withReferencedDefinitions(graph, new Set(["a"]), candidates)).toEqual(
    new Set(["a"]),
  );
  expect(withRelatedSentences(graph, selected, candidates)).toEqual(selected);
});

it("includes definitions used by newly added sentences and stops reference cycles", () => {
  const g = graph.copy();
  g.addDirectedEdge("c", "b", { etype: "resolved" });
  g.addDirectedEdge("a", "c", { etype: "resolved" });
  const candidates = memoCandidates(
    g,
    "root",
    { a: "定義", b: "{用語}の説明", c: "関連文" },
    {},
  );
  expect(withReferencedDefinitions(g, new Set(["c"]), candidates)).toEqual(
    new Set(["a", "b", "c"]),
  );
});

it("includes definition names, synonyms and aliases in candidate labels", () => {
  const candidates = memoCandidates(
    graph,
    "root",
    { a: "保持する働き" },
    {
      a: { names: ["記憶", "memory"], alias: "M" },
    },
  );
  expect(candidates[0].name).toBe("記憶, memory, M");
});

it("adds just one semantic hop, without following references or their users", () => {
  const g = toGraph({
    directed: true,
    multigraph: true,
    graph: {},
    nodes: [
      "root",
      "center",
      "premise",
      "conclusion",
      "example",
      "general",
      "opposite",
      "similar",
      "reference",
      "referrer",
      "quote",
      "child",
      "sibling",
      "distant",
      "foreign",
    ].map((id) => ({ id })),
    edges: [
      { key: 0, source: "premise", target: "center", type: "to" },
      { key: 0, source: "center", target: "conclusion", type: "to" },
      { key: 0, source: "center", target: "example", type: "example" },
      { key: 0, source: "general", target: "center", type: "example" },
      { key: 0, source: "opposite", target: "center", type: "anti" },
      { key: 0, source: "center", target: "similar", type: "similar" },
      { key: 0, source: "center", target: "reference", type: "resolved" },
      { key: 0, source: "referrer", target: "center", type: "resolved" },
      { key: 0, source: "quote", target: "center", type: "quoterm" },
      { key: 0, source: "example", target: "quote", type: "to" },
      { key: 0, source: "center", target: "child", type: "below" },
      { key: 0, source: "center", target: "sibling", type: "sibling" },
      { key: 0, source: "example", target: "distant", type: "to" },
      { key: 0, source: "center", target: "foreign", type: "to" },
    ],
  });
  const ids = [
    "center",
    "premise",
    "conclusion",
    "example",
    "general",
    "opposite",
    "similar",
    "reference",
    "referrer",
    "child",
    "sibling",
    "distant",
  ];
  const candidates = ids.map((id) => ({ id, text: id, name: "", depth: 0 }));
  const original = new Set(["center"]);
  const expanded = withRelatedSentences(g, original, candidates);
  expect(expanded).toEqual(new Set(ids.slice(0, 7)));
  expect([...original]).toEqual(["center"]);
  expect(withRelatedSentences(g, expanded, candidates).has("distant")).toBe(
    true,
  );
});

it("supplements recursive outgoing definitions without including reverse references or semantic neighbours", () => {
  const g = toGraph({
    directed: true,
    multigraph: true,
    graph: {},
    nodes: [
      "selected",
      "definition",
      "dependency",
      "other-user",
      "conclusion",
      "quote",
    ].map((id) => ({ id })),
    edges: [
      { key: 0, source: "selected", target: "quote", type: "resolved" },
      { key: 0, source: "quote", target: "definition", type: "quoterm" },
      { key: 0, source: "definition", target: "dependency", type: "resolved" },
      { key: 0, source: "dependency", target: "definition", type: "resolved" },
      { key: 0, source: "other-user", target: "definition", type: "resolved" },
      { key: 0, source: "dependency", target: "conclusion", type: "to" },
    ],
  });
  const candidates = [
    "selected",
    "definition",
    "dependency",
    "other-user",
    "conclusion",
  ].map((id) => ({ id, text: id, name: "", depth: 0 }));
  expect(
    withReferencedDefinitions(g, new Set(["selected"]), candidates),
  ).toEqual(new Set(["selected", "definition", "dependency"]));
});

it("caps additions at the selection limit without mutating the original", () => {
  const g = graph.copy();
  const ids = Array.from(
    { length: MAX_SELECTED + 10 },
    (_, i) => `related-${i}`,
  );
  for (const id of ids) {
    g.addNode(id);
    g.addDirectedEdge("a", id, { etype: "to" });
  }
  const selected = new Set(["a"]);
  const candidates = ids.map((id) => ({ id, text: id, name: "", depth: 0 }));
  const result = withRelatedSentences(g, selected, candidates);
  expect(result.size).toBe(MAX_SELECTED);
  expect(result.has(ids[MAX_SELECTED - 2])).toBe(true);
  expect(result.has(ids[MAX_SELECTED - 1])).toBe(false);
  expect(selected.size).toBe(1);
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
