import { Copy, Download, FileOutput } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import ClippingSaveButton from "~/features/clippings/ClippingSaveButton";
import type { Clipping } from "~/features/clippings/api";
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
import { downloadMemo } from "./download";
import {
  MAX_SELECTED,
  memoCandidates,
  withReferencedDefinitions,
} from "./selection";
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
        <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-6xl">
          {open && <MemoExportPanel />}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function MemoExportPanel({
  onSaved,
}: { onSaved?: (saved: Clipping) => void } = {}) {
  const { graph, uids, terms, rootId, resource_info, metadataSentenceIds } =
    useResourceDetail();
  const candidates = useMemo(
    () => memoCandidates(graph, rootId, uids, terms, metadataSentenceIds),
    [graph, rootId, uids, terms, metadataSentenceIds],
  );
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [title, setTitle] = useState(
    resource_info.resource.name.replace(/^#+\s*/u, "").slice(0, 120),
  );
  const [query, setQuery] = useState("");
  const [actionError, setActionError] = useState<string>();
  const { result, error, busy, preview } = useMemoReconstruction(
    rootId,
    selected,
    title,
  );
  const filtered = candidates.filter((item) =>
    `${item.name} ${item.text}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setActionError(undefined);
      toast.success("メモをコピーしました");
    } catch {
      setActionError("コピーできませんでした。テキスト保存をご利用ください。");
    }
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>読書メモを書き出す</DialogTitle>
        <DialogDescription>
          単文を選び、階層と関係を保ったメモに再構成します。元のリソースは変更しません。
        </DialogDescription>
      </DialogHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto md:grid md:grid-cols-2 md:items-start">
        <section className="shrink-0 space-y-3" aria-label="単文の選択">
          <Input
            aria-label="単文を検索"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="用語・本文を検索"
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm">
              選択 {selected.size} / {MAX_SELECTED}
            </span>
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
              onClick={() =>
                setSelected(
                  withReferencedDefinitions(graph, selected, candidates),
                )
              }
            >
              参照先の定義を追加
            </Button>
          </div>
          <div className="max-h-[35dvh] overflow-y-auto rounded-md border md:max-h-[55dvh]">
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
                  onChange={(event) =>
                    setSelected((current) => {
                      const next = new Set(current);
                      if (event.target.checked) next.add(item.id);
                      else next.delete(item.id);
                      return next;
                    })
                  }
                />
                <span className="min-w-0 break-words text-sm">
                  {item.name && <strong>{item.name}: </strong>}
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
          <Button
            disabled={!selected.size || !title.trim() || busy}
            onClick={() => void preview()}
          >
            {busy ? "再構成中…" : "再構成"}
          </Button>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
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
              <Textarea
                readOnly
                aria-label="再構成したメモ"
                className="min-h-64 max-h-[45dvh] font-mono leading-relaxed"
                value={result.text}
              />
            </>
          ) : (
            <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
              単文を選んで「再構成」を押してください。
            </p>
          )}
        </section>
      </div>
      {actionError && (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      )}
      <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t pt-3">
        <ClippingSaveButton
          onSaved={onSaved}
          draft={
            result && !busy
              ? {
                  resource_id: rootId,
                  selected_ids: [...selected],
                  title,
                  text: result.text,
                }
              : undefined
          }
        />
        <Button
          variant="outline"
          disabled={!result || busy}
          onClick={() => void copy()}
        >
          <Copy className="size-4" />
          コピー
        </Button>
        <Button
          disabled={!result || busy}
          onClick={() => {
            if (!result) return;
            try {
              downloadMemo(result.text);
            } catch {
              setActionError("保存できませんでした。コピーをご利用ください。");
            }
          }}
        >
          <Download className="size-4" />
          テキスト保存
        </Button>
      </div>
    </>
  );
}
