import { FileOutput } from "lucide-react";
import { useMemo, useReducer, useState } from "react";
import ClippingSaveButton from "~/features/clippings/ClippingSaveButton";
import CopyClipping from "~/features/clippings/CopyClipping";
import ImageClipping from "~/features/clippings/ImageClipping";
import type { Clipping } from "~/features/clippings/api";
import { defaultClippingTitle } from "~/features/clippings/title";
import { useResourceDetail } from "~/features/resource/detail/Context";
import { Button } from "~/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/shared/components/ui/dialog";
import { Input } from "~/shared/components/ui/input";
import { Label } from "~/shared/components/ui/label";
import { Textarea } from "~/shared/components/ui/textarea";
import { matchesSearchText } from "~/shared/lib/searchText";
import MemoPreview from "./MemoPreview";
import { memoExportDialogClassName } from "./layout";
import {
  MAX_SELECTED,
  memoCandidates,
  withReferencedDefinitions,
  withRelatedSentences,
} from "./selection";
import { selectionReducer } from "./selectionState";
import { useMemoReconstruction } from "./useMemoReconstruction";

export default function MemoExport() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <FileOutput className="size-4" />
        メモを書き出す
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={memoExportDialogClassName}>
          {open && <MemoExportPanel />}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function MemoExportPanel({
  onSaved,
  initial,
}: { onSaved?: (saved: Clipping) => void; initial?: Clipping } = {}) {
  const { graph, uids, terms, rootId, metadataSentenceIds } =
    useResourceDetail();
  const candidates = useMemo(
    () => memoCandidates(graph, rootId, uids, terms, metadataSentenceIds),
    [graph, rootId, uids, terms, metadataSentenceIds],
  );
  const availableIds = useMemo(
    () => new Set(candidates.map((item) => item.id)),
    [candidates],
  );
  const [selection, dispatch] = useReducer(
    selectionReducer,
    initial,
    (value) => ({
      selected: new Set(
        (value?.selected_ids ?? []).filter((id) => availableIds.has(id)),
      ),
      layers: [],
    }),
  );
  const { selected, layers } = selection;
  const setSelected = (next: ReadonlySet<string>) =>
    dispatch({ type: "manual", selected: next });
  const [title, setTitle] = useState(
    () => initial?.title ?? defaultClippingTitle(),
  );
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(!initial);
  const [includeTitle, setIncludeTitle] = useState(
    initial?.include_title ?? /^#\s/u.test(initial?.text ?? ""),
  );
  const [includeHeadings, setIncludeHeadings] = useState(
    initial?.include_headings ?? /^\s*#{2,6}\s/mu.test(initial?.text ?? ""),
  );
  const missing = (initial?.selected_ids ?? []).filter(
    (id) => !availableIds.has(id),
  ).length;
  const [relatedLimit, setRelatedLimit] = useState(false);
  const { result, preview, error, busy } = useMemoReconstruction(
    rootId,
    selected,
    title,
    includeTitle,
    includeHeadings,
  );
  const filtered = candidates.filter((item) =>
    matchesSearchText(`${item.name} ${item.text}`, query),
  );
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {initial ? "切り抜きの選択を編集" : "読書メモを書き出す"}
        </DialogTitle>
        <DialogDescription>
          完成プレビューのチェックで単文を選びます。元のリソースは変更しません。
        </DialogDescription>
      </DialogHeader>
      {missing > 0 && (
        <p role="alert" className="text-sm text-amber-700">
          保存時の単文が{missing}
          件見つかりません。元のリソースが変更されています。選択を確認してから保存してください。
        </p>
      )}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
        <section className="shrink-0 space-y-3" aria-label="単文の選択">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm">
              選択 {selected.size} / {MAX_SELECTED}
            </span>
            {adding && (
              <Button
                variant="ghost"
                size="sm"
                disabled={
                  !filtered.length ||
                  new Set([...selected, ...filtered.map((item) => item.id)])
                    .size > MAX_SELECTED
                }
                onClick={() =>
                  setSelected(
                    new Set([...selected, ...filtered.map((item) => item.id)]),
                  )
                }
              >
                表示中を選択
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              disabled={!selected.size}
              onClick={() => setSelected(new Set())}
            >
              解除
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!selected.size || selected.size >= MAX_SELECTED}
              title="使っている用語の定義と、その定義が必要とする用語だけを補います"
              onClick={() => {
                const next = withReferencedDefinitions(
                  graph,
                  selected,
                  candidates,
                );
                setRelatedLimit(next.size >= MAX_SELECTED);
                dispatch({ type: "definitions", selected: next });
              }}
            >
              定義を補う
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!selected.size || selected.size >= MAX_SELECTED}
              title="前提・帰結・具体例・対比・類似を一段だけ追加します"
              onClick={() => {
                const next = withRelatedSentences(graph, selected, candidates);
                setRelatedLimit(next.size >= MAX_SELECTED);
                dispatch({ type: "expand", selected: next });
              }}
            >
              関連の追加
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={!layers.length}
              title="直前の関連追加で増えた単文だけを外します。手動変更後は履歴をリセットします"
              onClick={() => dispatch({ type: "undo" })}
            >
              関連を一段戻す
            </Button>
          </div>
          {relatedLimit && selected.size >= MAX_SELECTED && (
            <output className="block text-sm text-amber-700">
              選択上限の100件に達しました。追加できていない関連が残っている可能性があります。
            </output>
          )}
          <details
            open={adding}
            onToggle={(event) => setAdding(event.currentTarget.open)}
            className="rounded-md border"
          >
            <summary className="cursor-pointer px-3 py-2 text-sm font-medium">
              単文を追加・選び直す
            </summary>
            <div className="p-3">
              <Input
                aria-label="単文を検索"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="用語・本文を検索"
              />
            </div>
            <div className="max-h-[30dvh] overflow-y-auto">
              {filtered.map((item) => (
                <label
                  key={item.id}
                  className="flex cursor-pointer items-start gap-2 border-b p-3 last:border-b-0 hover:bg-muted"
                  style={{
                    paddingLeft: `${12 + Math.min(item.depth, 4) * 10}px`,
                  }}
                >
                  <input
                    type="checkbox"
                    className="mt-1 shrink-0"
                    checked={selected.has(item.id)}
                    disabled={
                      !selected.has(item.id) && selected.size >= MAX_SELECTED
                    }
                    onChange={(event) => {
                      const next = new Set(selected);
                      if (event.target.checked) next.add(item.id);
                      else next.delete(item.id);
                      setSelected(next);
                    }}
                  />
                  <span className="min-w-0 break-words text-sm">
                    {item.name && (
                      <>
                        <strong>{item.name}:</strong>{" "}
                      </>
                    )}
                    {item.text}
                  </span>
                </label>
              ))}
              {!filtered.length && (
                <p className="p-3 text-sm text-muted-foreground">
                  対象の単文がありません。
                </p>
              )}
            </div>
          </details>
        </section>
        <section
          className="min-w-0 shrink-0 space-y-3"
          aria-label="再構成プレビュー"
        >
          <Label htmlFor="memo-export-title">タイトル</Label>
          <Input
            id="memo-export-title"
            value={title}
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
          />
          <div className="flex flex-wrap gap-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeTitle}
                onChange={(event) => setIncludeTitle(event.target.checked)}
              />
              タイトルを本文に含める
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeHeadings}
                onChange={(event) => setIncludeHeadings(event.target.checked)}
              />
              小見出しを含める
            </label>
          </div>
          {busy && (
            <output className="block text-sm text-muted-foreground">
              再構成中…
            </output>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {preview && (
            <MemoPreview
              memo={preview}
              selected={selected}
              availableIds={availableIds}
              busy={busy}
              onToggle={(id) => {
                const next = new Set(selected);
                if (next.has(id)) next.delete(id);
                else if (next.size < MAX_SELECTED) next.add(id);
                setSelected(next);
              }}
            />
          )}
          {result ? (
            <>
              {result.warnings.length > 0 && (
                <div
                  role="alert"
                  className="rounded-md border border-amber-500 p-3 text-sm"
                >
                  <p>{result.valid ? "補足" : "未解決の参照などがあります"}</p>
                  <ul className="list-disc pl-5">
                    {result.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </div>
              )}
              <details className="rounded-md border">
                <summary className="cursor-pointer px-3 py-2 text-sm">
                  文字列を確認
                </summary>
                <Textarea
                  readOnly
                  wrap="off"
                  aria-label="再構成したメモ"
                  className="min-h-64 max-h-[45dvh] max-w-full overflow-auto whitespace-pre font-mono leading-relaxed"
                  value={result.text}
                />
              </details>
            </>
          ) : (
            <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
              {busy
                ? "選択した単文からメモを再構成しています。"
                : "単文を選ぶと、メモが自動で再構成されます。"}
            </p>
          )}
        </section>
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t pt-3">
        <ClippingSaveButton
          initial={initial}
          onSaved={onSaved}
          draft={
            result && !busy
              ? {
                  resource_id: rootId,
                  selected_ids: [...selected],
                  title,
                  text: result.text,
                  include_title: includeTitle,
                  include_headings: includeHeadings,
                }
              : undefined
          }
        />
        <CopyClipping text={result?.text} disabled={busy} />
        <ImageClipping text={result?.text} title={title} disabled={busy} />
      </div>
    </>
  );
}
