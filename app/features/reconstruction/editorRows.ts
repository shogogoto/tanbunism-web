import { matchesSearchText } from "~/shared/lib/searchText";
import type { MemoCandidate } from "./selection";
import type { ReconstructedMemo } from "./useMemoReconstruction";

export type MemoEditorRow = {
  text: string;
  source_id: string | null;
  label: string;
};
const uidKey = (id: string) => id.replaceAll("-", "").toLowerCase();
const candidateLabel = (candidate: MemoCandidate) =>
  candidate.name ? `${candidate.name}: ${candidate.text}` : candidate.text;

/** Keep the exported rows intact; weave display-only candidates before their next anchor. */
export function memoEditorRows(
  candidates: MemoCandidate[],
  memo?: ReconstructedMemo,
  query = "",
): MemoEditorRow[] {
  const byId = new Map(
    candidates.map((candidate) => [uidKey(candidate.id), candidate]),
  );
  const output = (memo?.lines ?? []).map((line) => {
    const candidate = line.source_id
      ? byId.get(uidKey(line.source_id))
      : undefined;
    return {
      text: line.text,
      source_id: candidate?.id ?? null,
      label: candidate ? candidateLabel(candidate) : line.text,
    };
  });
  const represented = new Set(
    output.flatMap((line) => (line.source_id ? [line.source_id] : [])),
  );
  const before = new Map<string | null, MemoEditorRow[]>();
  let anchor: string | null = null;
  for (const candidate of [...candidates].reverse()) {
    if (represented.has(candidate.id)) {
      anchor = candidate.id;
      continue;
    }
    const bucket = before.get(anchor) ?? [];
    bucket.push({
      source_id: candidate.id,
      text: `${"  ".repeat(candidate.depth)}${candidateLabel(candidate)}`,
      label: candidateLabel(candidate),
    });
    before.set(anchor, bucket);
  }
  const rows: MemoEditorRow[] = [];
  for (const line of output) {
    const additions = line.source_id ? before.get(line.source_id) : undefined;
    if (additions) {
      rows.push(...additions.reverse());
      before.delete(line.source_id);
    }
    rows.push(line);
  }
  rows.push(...(before.get(null) ?? []).reverse());
  if (!query.trim()) return rows;
  const matched = new Set(
    rows
      .filter((row) => matchesSearchText(`${row.label} ${row.text}`, query))
      .map((row) => row.source_id),
  );
  return rows.filter((row) => row.source_id && matched.has(row.source_id));
}
