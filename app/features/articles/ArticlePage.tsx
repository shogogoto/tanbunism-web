import { FilePenLine, Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import useSWR from "swr";
import { useAuth } from "~/features/auth/AuthProvider";
import { Button } from "~/shared/components/ui/button";
import { Input } from "~/shared/components/ui/input";
import { matchesSearchText } from "~/shared/lib/searchText";
import ArticleEditor from "./ArticleEditor";
import { type Article, type ArticleSummary, articleRequest } from "./api";

export default function ArticlePage() {
  const { user } = useAuth();
  return user ? <AccountArticles key={user.uid} userId={user.uid} /> : null;
}

function AccountArticles({ userId }: { userId: string }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string>();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const list = useSWR(
    ["articles", userId],
    () => articleRequest<ArticleSummary[]>(),
    { errorRetryCount: 0 },
  );
  const detail = useSWR(
    selected ? ["article", userId, selected] : null,
    () => articleRequest<Article>(`/${encodeURIComponent(selected ?? "")}`),
    {
      errorRetryCount: 0,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateOnMount: true,
    },
  );
  const visible = (list.data ?? []).filter((item) =>
    matchesSearchText(item.title, query),
  );
  function close() {
    setCreating(false);
    setEditing(false);
    setSelected(undefined);
  }
  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <FilePenLine />
          Article
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to="/articles/public">公開記事を読む</Link>
          </Button>
          <Button
            disabled={editing || creating}
            onClick={() => {
              setSelected(undefined);
              setCreating(true);
            }}
          >
            <Plus className="size-4" />
            新しいArticle
          </Button>
        </div>
      </header>
      <p className="text-sm text-muted-foreground">
        読書メモから素材を集め、自分の考えを組み立てる作業場です。下書きは本人だけが閲覧できます。
      </p>
      {list.error && (
        <p role="alert">
          一覧を取得できませんでした。
          <Button variant="ghost" onClick={() => void list.mutate()}>
            再読み込み
          </Button>
        </p>
      )}
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <section aria-label="Article一覧" className="min-w-0 space-y-3">
          <Input
            aria-label="Articleを検索"
            placeholder="タイトルを検索"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {list.isLoading && <output>Articleを読み込み中…</output>}
          <ul className="max-h-[55dvh] space-y-2 overflow-auto">
            {visible.map((item) => (
              <li key={item.uid}>
                <Button
                  variant={selected === item.uid ? "secondary" : "outline"}
                  className="h-auto w-full flex-col items-start whitespace-normal p-3 text-left"
                  disabled={editing || creating}
                  onClick={() => {
                    setSelected(item.uid);
                    setEditing(true);
                  }}
                >
                  <span className="break-words">{item.title}</span>
                  {item.published_at && (
                    <span className="text-xs text-muted-foreground">
                      公開中
                    </span>
                  )}
                  <time className="text-xs text-muted-foreground">
                    {new Date(item.updated).toLocaleDateString("ja-JP")}
                  </time>
                </Button>
              </li>
            ))}
          </ul>
          {list.data && visible.length === 0 && (
            <p className="text-sm text-muted-foreground">
              下書きがありません。
            </p>
          )}
        </section>
        <div className="min-w-0">
          {detail.isLoading && !creating && (
            <output>下書きを読み込み中…</output>
          )}
          {detail.error && !creating && (
            <div role="alert">
              下書きを取得できませんでした。
              <Button variant="ghost" onClick={close}>
                閉じる
              </Button>
            </div>
          )}
          {(creating || (editing && detail.data?.uid === selected)) && (
            <ArticleEditor
              key={`${userId}:${creating ? "new" : selected}`}
              initial={creating ? undefined : detail.data}
              onClose={close}
              onDeleted={() => {
                close();
                void list.mutate();
              }}
              onSaved={(saved) => {
                void list.mutate();
                if (!creating) void detail.mutate(saved, { revalidate: false });
              }}
            />
          )}
          {!creating && !editing && (
            <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
              Articleを選ぶか、新しい下書きを作成してください。
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
