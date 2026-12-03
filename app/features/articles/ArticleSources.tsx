import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { useAuth } from "~/features/auth/AuthProvider";
import { type BookmarkFeed, bookmarkRequest } from "~/features/bookmarks/api";
import {
  type ClippingSummary,
  clippingRequest,
} from "~/features/clippings/api";
import { Button } from "~/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/shared/components/ui/dialog";
import { Input } from "~/shared/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "~/shared/components/ui/sheet";
import { matchesSearchText } from "~/shared/lib/searchText";
import {
  type ArticleSource,
  type ArticleSourceRef,
  articleRequest,
  sourceKey,
} from "./api";

export default function ArticleSources({
  sources,
  onChange,
  disabled,
}: {
  sources: ArticleSource[];
  onChange: (sources: ArticleSource[]) => void;
  disabled: boolean;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" disabled={disabled}>
          参考資料 ({sources.length})
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>参考資料</SheetTitle>
          <SheetDescription>
            本文とは別に保存します。参考資料は自動公開されません。
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 overflow-y-auto px-4 pb-6">
          <SourceContents
            sources={sources}
            onChange={onChange}
            disabled={disabled}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function SourceContents({
  sources,
  onChange,
  disabled,
}: {
  sources: ArticleSource[];
  onChange: (sources: ArticleSource[]) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="引用・参照資料" className="min-w-0 space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">引用・参照資料</h2>
        <Button
          size="sm"
          variant="outline"
          disabled={disabled || sources.length >= 20}
          onClick={() => setOpen(true)}
        >
          素材を追加
        </Button>
      </header>
      {sources.length === 0 && (
        <p className="text-sm text-muted-foreground">
          切り抜きやブックマークから素材を集め、自分の文章とは分けて保存します。
        </p>
      )}
      {sources.map((source) => (
        <article
          key={sourceKey(source)}
          className="min-w-0 space-y-2 rounded-md border p-3"
        >
          <div className="flex items-start justify-between gap-2">
            <a
              className="min-w-0 break-words font-medium underline"
              href={source.href}
              target="_blank"
              rel="noreferrer"
            >
              {source.title}
            </a>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`${source.title}を素材から外す`}
              disabled={disabled}
              onClick={() =>
                onChange(
                  sources.filter(
                    (item) => sourceKey(item) !== sourceKey(source),
                  ),
                )
              }
            >
              ×
            </Button>
          </div>
          <p className="break-words text-xs text-muted-foreground">
            出典: {source.resource_name}
          </p>
          {source.text && (
            <pre className="max-h-64 max-w-full overflow-auto whitespace-pre rounded border bg-muted/30 p-3 font-mono text-sm">
              {source.text}
            </pre>
          )}
        </article>
      ))}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[85dvh] flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>素材を追加</DialogTitle>
            <DialogDescription>
              本人の切り抜き・ブックマークから選びます。元の資料は変更しません。
            </DialogDescription>
          </DialogHeader>
          {open && (
            <SourcePicker
              selected={sources}
              onSelect={(source) => {
                onChange([...sources, source]);
                setOpen(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function SourcePicker({
  selected,
  onSelect,
}: { selected: ArticleSource[]; onSelect: (source: ArticleSource) => void }) {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const lock = useRef(false);
  const controller = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => controller.current?.abort(), []);
  const clippings = useSWR(
    user ? ["article-clippings", user.uid] : null,
    () => clippingRequest<ClippingSummary[]>(),
    { errorRetryCount: 0 },
  );
  const bookmarks = useSWR(
    user ? ["article-bookmarks", user.uid] : null,
    () => bookmarkRequest<BookmarkFeed>(),
    { errorRetryCount: 0 },
  );
  const matches = [
    ...(clippings.data ?? []).map((item) => ({
      kind: "clipping" as const,
      uid: item.uid,
      title: item.title,
      subtitle: item.resource_name,
      available: true,
    })),
    ...(bookmarks.data?.bookmarks ?? []).map((item) => ({
      kind: "bookmark" as const,
      uid: item.uid,
      title: item.title,
      subtitle: "ブックマーク",
      available: item.available,
    })),
  ].filter((row) => matchesSearchText(`${row.title} ${row.subtitle}`, query));
  const rows = matches.slice(0, 100);
  async function select(ref: ArticleSourceRef) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(undefined);
    try {
      controller.current = new AbortController();
      const source = await articleRequest<ArticleSource>(
        "/sources",
        "POST",
        ref,
        controller.current.signal,
      );
      if (!controller.current.signal.aborted) onSelect(source);
    } catch (cause) {
      if (!controller.current?.signal.aborted)
        setError(
          cause instanceof Error
            ? cause.message
            : "素材を取得できませんでした。",
        );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="min-h-0 space-y-3 overflow-auto">
      <Input
        aria-label="素材を検索"
        placeholder="タイトル・出典を検索"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {(clippings.isLoading || bookmarks.isLoading) && (
        <output>素材を読み込み中…</output>
      )}
      {(clippings.error || bookmarks.error) && (
        <p role="alert">
          素材の一覧を取得できませんでした。閉じてから開き直してください。
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {matches.length > rows.length && (
        <p className="text-sm text-muted-foreground">
          先頭100件を表示しています。検索して絞り込んでください。
        </p>
      )}
      <ul className="divide-y">
        {rows.map((row) => (
          <li key={sourceKey(row)}>
            <Button
              variant="ghost"
              className="h-auto w-full flex-col items-start whitespace-normal p-3 text-left"
              disabled={
                busy ||
                !row.available ||
                selected.some((item) => sourceKey(item) === sourceKey(row))
              }
              onClick={() => void select({ kind: row.kind, uid: row.uid })}
            >
              <span className="break-words">{row.title}</span>
              <span className="text-xs text-muted-foreground">
                {row.subtitle}
              </span>
            </Button>
          </li>
        ))}
      </ul>
      {!clippings.isLoading && !bookmarks.isLoading && rows.length === 0 && (
        <p>素材がありません。先に切り抜きやブックマークを保存してください。</p>
      )}
    </div>
  );
}
