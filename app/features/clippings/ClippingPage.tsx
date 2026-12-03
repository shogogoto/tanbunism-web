import { Plus, Scissors } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import useSWR from "swr";
import { useAuth } from "~/features/auth/AuthProvider";
import { memoExportDialogClassName } from "~/features/reconstruction/layout";
import { Button } from "~/shared/components/ui/button";
import { Dialog, DialogContent } from "~/shared/components/ui/dialog";
import { Input } from "~/shared/components/ui/input";
import { matchesSearchText } from "~/shared/lib/searchText";
import ClippingEditor from "./ClippingEditor";
import NewClipping from "./NewClipping";
import { type Clipping, type ClippingSummary, clippingRequest } from "./api";

export default function ClippingPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const selected = params.get("clip");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const {
    data: list,
    error,
    isLoading,
    mutate,
  } = useSWR(
    user ? ["clippings", user.uid] : null,
    () => clippingRequest<ClippingSummary[]>(),
    { errorRetryCount: 1 },
  );
  const detail = useSWR(
    user && selected ? ["clipping", user.uid, selected] : null,
    () => clippingRequest<Clipping>(`/${encodeURIComponent(selected ?? "")}`),
    {
      errorRetryCount: 0,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    },
  );
  const visible = (list ?? []).filter((item) =>
    matchesSearchText(`${item.title} ${item.resource_name}`, query),
  );
  return (
    <div
      className="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6"
      key={user?.uid}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Scissors />
          切り抜き
        </h1>
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-4" />
          新しい切り抜き
        </Button>
      </header>
      {error && (
        <div role="alert">
          切り抜きを取得できませんでした。
          <Button variant="ghost" onClick={() => void mutate()}>
            再読み込み
          </Button>
        </div>
      )}
      {isLoading && <output>切り抜きを読み込み中…</output>}
      <div className="grid items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <section className="min-w-0 space-y-3" aria-label="保存した切り抜き">
          <Input
            aria-label="切り抜きを検索"
            placeholder="タイトル・出典を検索"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <ul className="max-h-[65dvh] space-y-2 overflow-auto">
            {visible.map((item) => (
              <li key={item.uid}>
                <Button
                  variant={selected === item.uid ? "secondary" : "outline"}
                  className="h-auto w-full flex-col items-start gap-1 whitespace-normal p-3 text-left"
                  onClick={() => setParams({ clip: item.uid })}
                >
                  <span className="break-words font-medium">{item.title}</span>
                  <span className="break-words text-xs text-muted-foreground">
                    {item.resource_name}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
          {list && visible.length === 0 && (
            <p className="text-sm text-muted-foreground">
              切り抜きがありません。
            </p>
          )}
        </section>
        <div className="min-w-0">
          {detail.isLoading && <output>本文を読み込み中…</output>}
          {detail.error && <p role="alert">切り抜きを取得できませんでした。</p>}
          {selected && detail.data?.uid === selected && (
            <ClippingEditor
              key={`${user?.uid}:${detail.data.uid}:${detail.data.revision}`}
              clipping={detail.data}
              onSaved={(saved) => {
                void detail.mutate(saved, { revalidate: false });
                void mutate();
              }}
              onDeleted={() => {
                setParams({});
                void mutate();
              }}
            />
          )}
          {!selected && (
            <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
              保存した切り抜きを選ぶか、新しく作成してください。
            </p>
          )}
        </div>
      </div>
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent
          className={memoExportDialogClassName}
          aria-describedby={undefined}
        >
          {creating && (
            <NewClipping
              onSaved={(saved) => {
                setCreating(false);
                setParams({ clip: saved.uid });
                void mutate();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
