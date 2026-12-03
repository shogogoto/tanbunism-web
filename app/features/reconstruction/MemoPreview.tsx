import { useId } from "react";
import { cn } from "~/shared/lib/utils";
import { MAX_SELECTED } from "./selection";
import type { ReconstructedMemo } from "./useMemoReconstruction";

const uidKey = (uid: string) => uid.replaceAll("-", "").toLowerCase();

/** The server owns ordering, indentation and relation notation; this only selects. */
export default function MemoPreview({
  memo,
  selected,
  availableIds,
  onToggle,
  busy,
}: {
  memo: ReconstructedMemo;
  selected: ReadonlySet<string>;
  availableIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
  busy: boolean;
}) {
  const base = useId();
  const sourceIds = new Map([...availableIds].map((id) => [uidKey(id), id]));
  return (
    <div
      aria-label="完成プレビュー"
      aria-busy={busy}
      className="max-h-[55dvh] overflow-auto rounded-md border p-3"
    >
      <div className="min-w-max space-y-0.5 font-mono text-sm leading-relaxed">
        {memo.lines.map((line, index) => {
          const source = line.source_id
            ? sourceIds.get(uidKey(line.source_id))
            : undefined;
          const id = `${base}-${index}`;
          const included = !!source && selected.has(source);
          return (
            <div
              key={`${line.source_id}-${index}`}
              className={cn(
                "flex items-start gap-2 rounded px-1 hover:bg-muted",
                line.source_id &&
                  !included &&
                  "text-muted-foreground line-through",
              )}
            >
              {line.source_id ? (
                <input
                  id={`${id}-check`}
                  type="checkbox"
                  aria-label={`出力行 ${index + 1} を含める`}
                  aria-describedby={id}
                  className="sticky left-0 mt-1 shrink-0"
                  checked={included}
                  disabled={
                    !source || (!included && selected.size >= MAX_SELECTED)
                  }
                  onChange={() => {
                    if (source) onToggle(source);
                  }}
                />
              ) : (
                <span className="w-3 shrink-0" />
              )}
              <span id={id} className="whitespace-pre">
                {line.source_id ? (
                  <label htmlFor={`${id}-check`} className="cursor-pointer">
                    {line.text}
                  </label>
                ) : (
                  line.text
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
