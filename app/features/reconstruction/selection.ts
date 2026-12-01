import type Graph from "graphology";
import type {
  ResourceDetailTerms,
  ResourceDetailUids,
} from "~/shared/generated/fastAPI.schemas";
import { eqEdgeType, succ } from "~/shared/lib/network";

export const MAX_SELECTED = 100;
export type MemoCandidate = {
  id: string;
  text: string;
  name: string;
  depth: number;
};

/** Source order is BELOW followed by SIBLING, not the order of a JSON object. */
export function memoCandidates(
  graph: Graph,
  root: string,
  nodes: ResourceDetailUids,
  terms: ResourceDetailTerms,
  metadata: ReadonlySet<string> = new Set(),
): MemoCandidate[] {
  const result: MemoCandidate[] = [];
  const visited = new Set<string>();
  const stack: [string, number][] = [[root, -1]];
  function visit() {
    while (stack.length) {
      const entry = stack.pop();
      if (!entry) break;
      const [id, depth] = entry;
      if (visited.has(id)) continue;
      visited.add(id);
      const value = nodes[id];
      const text =
        typeof value === "string" ? value : (value as { n?: string })?.n;
      if (
        id !== root &&
        text &&
        !/^\s*[#@]/u.test(text) &&
        !metadata.has(id) &&
        !succ(graph, id, eqEdgeType("quoterm")).length &&
        !(typeof value === "object" && value && "start" in value)
      ) {
        result.push({
          id,
          text,
          name: [...new Set([...(terms[id]?.names ?? []), terms[id]?.alias])]
            .filter(Boolean)
            .join(", "),
          depth: Math.max(0, depth),
        });
      }
      for (const sibling of [
        ...succ(graph, id, eqEdgeType("sibling")),
      ].reverse()) {
        stack.push([sibling, depth]);
      }
      for (const child of [...succ(graph, id, eqEdgeType("below"))].reverse()) {
        stack.push([child, depth + 1]);
      }
    }
  }
  visit();
  for (const id of Object.keys(nodes).sort()) {
    stack.push([id, 0]);
    visit();
  }
  return result;
}

/** One hop per click. Semantic links, not the whole outline or resource. */
export function withRelatedSentences(
  graph: Graph,
  selected: ReadonlySet<string>,
  candidates: MemoCandidate[],
) {
  const result = new Set(selected);
  const related = new Set<string>();
  const canonical = (id: string) =>
    succ(graph, id, eqEdgeType("quoterm"))[0] ?? id;
  const relations = new Set(["resolved", "to", "example", "anti", "similar"]);
  graph.forEachEdge((_, attributes, source, target) => {
    if (!relations.has(attributes.etype)) return;
    const a = canonical(source);
    const b = canonical(target);
    if (selected.has(a)) related.add(b);
    if (selected.has(b)) related.add(a);
  });
  // Source order makes additions at the limit deterministic; only local candidates qualify.
  for (const { id } of candidates) {
    if (result.size >= MAX_SELECTED) break;
    if (related.has(id)) result.add(id);
  }
  return result;
}
