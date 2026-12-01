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
          name: terms[id]?.names?.join(", ") ?? "",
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

/** Only local definitions are offered. Never cross resource boundaries. */
export function withReferencedDefinitions(
  graph: Graph,
  selected: ReadonlySet<string>,
  candidates: MemoCandidate[],
) {
  const allowed = new Set(candidates.map((item) => item.id));
  const result = new Set(selected);
  const queue = [...selected];
  for (let i = 0; i < queue.length; i++) {
    for (const target of succ(graph, queue[i], eqEdgeType("resolved"))) {
      if (!allowed.has(target) || result.has(target)) continue;
      if (result.size >= MAX_SELECTED) return result;
      result.add(target);
      queue.push(target);
    }
  }
  return result;
}
