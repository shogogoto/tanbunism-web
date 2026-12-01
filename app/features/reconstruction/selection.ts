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

/** Only one semantic hop. References are handled separately as dependencies. */
export function withRelatedSentences(
  graph: Graph,
  selected: ReadonlySet<string>,
  candidates: MemoCandidate[],
) {
  return expandSelection(
    selected,
    candidates,
    relationIndex(
      graph,
      selected,
      candidates,
      new Set(["to", "example", "anti", "similar"]),
      true,
    ),
    false,
  );
}

/** Follow definitions recursively, never the other sentences using those terms. */
export function withReferencedDefinitions(
  graph: Graph,
  selected: ReadonlySet<string>,
  candidates: MemoCandidate[],
) {
  return expandSelection(
    selected,
    candidates,
    relationIndex(graph, selected, candidates, new Set(["resolved"]), false),
    true,
  );
}

function relationIndex(
  graph: Graph,
  selected: ReadonlySet<string>,
  candidates: MemoCandidate[],
  types: ReadonlySet<string>,
  bidirectional: boolean,
) {
  const allowed = new Set([...selected, ...candidates.map((item) => item.id)]);
  const related = new Map<string, Set<string>>();
  const canonical = (id: string) =>
    succ(graph, id, eqEdgeType("quoterm"))[0] ?? id;
  graph.forEachEdge((_, attributes, source, target) => {
    if (!types.has(attributes.etype)) return;
    const a = canonical(source);
    const b = canonical(target);
    if (!allowed.has(a) || !allowed.has(b)) return;
    if (!related.has(a)) related.set(a, new Set());
    related.get(a)?.add(b);
    if (bidirectional) {
      if (!related.has(b)) related.set(b, new Set());
      related.get(b)?.add(a);
    }
  });
  return related;
}

function expandSelection(
  selected: ReadonlySet<string>,
  candidates: MemoCandidate[],
  related: ReadonlyMap<string, ReadonlySet<string>>,
  recursive: boolean,
) {
  const result = new Set(selected);
  const rank = new Map(candidates.map((item, index) => [item.id, index]));
  const queue = [...selected];
  for (let index = 0; index < queue.length; index++) {
    const targets = [...(related.get(queue[index]) ?? [])].sort(
      (a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0),
    );
    for (const id of targets) {
      if (result.has(id)) continue;
      if (result.size >= MAX_SELECTED) return result;
      result.add(id);
      if (recursive) queue.push(id);
    }
  }
  return result;
}
