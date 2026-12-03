import { useId } from "react";
import { cn } from "~/shared/lib/utils";
import type { MemoEditorRow } from "./editorRows";
import { MAX_SELECTED } from "./selection";

/** The server owns ordering, indentation and relation notation; this only selects. */
export default function MemoPreview({
  rows,
  selected,
  onToggle,
  busy,
}: {
  rows: MemoEditorRow[];
  selected: ReadonlySet<string>;
  onToggle: (id: string) => void;
  busy: boolean;
}) {
  const base = useId();
  return (
    <div
      aria-label="完成プレビュー"
      aria-busy={busy}
      className="h-[45dvh] overflow-auto rounded-md border p-3 [scrollbar-gutter:stable]"
    >
      <div className="min-w-max space-y-0.5 font-mono text-sm leading-relaxed">
        {rows.map((line, index) => {
          const source = line.source_id;
          const id = `${base}-${index}`;
          const included = !!source && selected.has(source);
          return (
            <div
              key={`${line.source_id}-${index}`}
              className={cn(
                "flex items-start gap-2 rounded px-1 hover:bg-muted",
                line.source_id && !included && "text-muted-foreground",
              )}
            >
              {line.source_id ? (
                <input
                  id={`${id}-check`}
                  type="checkbox"
                  aria-label={line.label}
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
        {!rows.length && (
          <p className="text-muted-foreground">一致する単文がありません。</p>
        )}
      </div>
    </div>
  );
}
