import { useId, useRef } from "react";
import { Label } from "~/shared/components/ui/label";
import { Textarea } from "~/shared/components/ui/textarea";
import type { ArticleImport, ArticleSource } from "./api";
import { useTermCompletion } from "./useTermCompletion";

export default function ArticleTextEditor({
  text,
  sources,
  onChange,
  onSourcesChange,
  imports = [],
  onImportsChange,
  disabled = false,
}: {
  text: string;
  sources: ArticleSource[];
  onChange: (text: string) => void;
  onSourcesChange: (sources: ArticleSource[]) => void;
  imports?: ArticleImport[];
  onImportsChange?: (imports: ArticleImport[]) => void;
  disabled?: boolean;
}) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const completion = useTermCompletion({
    text,
    sources,
    imports,
    disabled,
    onInsert: (next, refs, cursor, bindings) => {
      onChange(next);
      onSourcesChange(refs);
      onImportsChange?.(bindings);
      requestAnimationFrame(() => {
        // Do not steal focus if the user has already opened a panel or another input.
        if (
          textarea.current === document.activeElement &&
          textarea.current?.value === next
        )
          textarea.current?.setSelectionRange(cursor, cursor);
      });
    },
  });
  const syncSelection = (input: HTMLTextAreaElement) =>
    completion.setSelection({
      start: input.selectionStart,
      end: input.selectionEnd,
    });
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor="article-text">自分の文章</Label>
      <Textarea
        ref={textarea}
        disabled={disabled}
        id="article-text"
        rows={18}
        wrap="off"
        className="min-h-80 max-w-full overflow-auto whitespace-pre font-mono text-sm"
        maxLength={100000}
        placeholder={"主題: 考えたこと\n  -> そこから言えること"}
        value={text}
        aria-autocomplete="list"
        aria-controls={completion.open ? id : undefined}
        aria-activedescendant={
          completion.open && completion.rows.length
            ? `${id}-${completion.index}`
            : undefined
        }
        onChange={(event) => {
          onChange(event.target.value);
          syncSelection(event.target);
        }}
        onSelect={(event) => syncSelection(event.currentTarget)}
        onBlur={() => completion.dismiss()}
        onCompositionStart={() => completion.setComposing(true)}
        onCompositionEnd={(event) => {
          completion.setComposing(false);
          syncSelection(event.currentTarget);
        }}
        onKeyDown={(event) => {
          if (
            event.nativeEvent.isComposing ||
            completion.composing ||
            event.keyCode === 229 ||
            !completion.open
          )
            return;
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            completion.dismiss();
          } else if (
            completion.rows.length &&
            ["ArrowDown", "ArrowUp"].includes(event.key)
          ) {
            event.preventDefault();
            completion.setIndex(
              (index) =>
                (index +
                  (event.key === "ArrowDown" ? 1 : -1) +
                  completion.rows.length) %
                completion.rows.length,
            );
          } else if (event.key === "Enter" && completion.rows.length) {
            event.preventDefault();
            void completion.choose(completion.rows[completion.index]);
          }
        }}
      />
      {completion.open && (
        <section
          aria-label="用語補完"
          className="space-y-2 rounded-md border bg-popover p-2 text-popover-foreground"
        >
          <p className="text-xs text-muted-foreground">
            用語名で前方一致検索 · ↑↓で選択、Enterで挿入、Escで閉じる
          </p>
          {!completion.query && (
            <p className="text-sm">{"{ の後に用語名を入力してください。"}</p>
          )}
          {completion.loading && <output>用語を検索中…</output>}
          {completion.error && (
            <p role="alert" className="text-sm text-destructive">
              {completion.error}
            </p>
          )}
          <div
            id={id}
            // biome-ignore lint/a11y/useSemanticElements: Rich suggestions are controlled by the textarea, not a native select.
            role="listbox"
            tabIndex={-1}
            aria-label="用語候補"
            className="max-h-60 overflow-auto"
          >
            {completion.rows.map((candidate, index) => (
              <div
                key={`${candidate.sentence_id}:${candidate.name}`}
                role="presentation"
              >
                <button
                  type="button"
                  // biome-ignore lint/a11y/useSemanticElements: Rich option includes definition and source; focus remains in the textarea.
                  role="option"
                  id={`${id}-${index}`}
                  aria-selected={index === completion.index}
                  tabIndex={-1}
                  className="w-full space-y-1 rounded p-2 text-left text-sm hover:bg-accent aria-selected:bg-accent"
                  disabled={
                    completion.applying || /[{}\r\n]/.test(candidate.name)
                  }
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => void completion.choose(candidate)}
                >
                  <span className="block break-words font-semibold">
                    {candidate.name}
                  </span>
                  <span className="block break-words text-xs text-muted-foreground">
                    {candidate.resource_name}
                  </span>
                  <span className="block break-words text-xs">
                    {candidate.definition}
                  </span>
                </button>
              </div>
            ))}
          </div>
          {completion.query &&
            !completion.loading &&
            !completion.error &&
            !completion.rows.length && (
              <p className="text-sm">候補がありません。</p>
            )}
          {completion.applying && <output>定義と出典を取得中…</output>}
        </section>
      )}
    </div>
  );
}
