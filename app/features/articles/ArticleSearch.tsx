import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Button } from "~/shared/components/ui/button";
import {
  type PublicArticleSummary,
  articleRequest,
  publicArticlePath,
} from "./api";

type Results = { data: PublicArticleSummary[]; has_more: boolean };

/** Public results stay in memory only, so withdrawn articles are not persisted in search caches. */
export default function ArticleSearch({ query }: { query: string }) {
  const [offset, setOffset] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Results>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: explicit retry starts a fresh read
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(undefined);
    articleRequest<Results>(
      `/public/search?${new URLSearchParams({ q: query, limit: "20", offset: String(offset) })}`,
      "GET",
      undefined,
      controller.signal,
    )
      .then((value) => {
        if (!controller.signal.aborted) setResult(value);
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error
              ? cause.message
              : "記事を取得できませんでした。",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, offset, attempt]);
  return (
    <section
      aria-label="記事の検索結果"
      className="mx-auto w-full max-w-5xl space-y-4 p-4"
    >
      <p className="text-sm text-muted-foreground">
        公開記事のタイトル・本文を検索
      </p>
      {loading && <output>記事を検索中…</output>}
      {error && (
        <div role="alert">
          {error}
          <Button
            variant="outline"
            onClick={() => setAttempt((value) => value + 1)}
          >
            再読み込み
          </Button>
        </div>
      )}
      {!loading && !error && result && (
        <>
          {result.data.length === 0 && <p>該当する公開記事はありません。</p>}
          <ArticleSearchResults items={result.data} />
          <nav aria-label="記事のページ" className="flex items-center gap-3">
            <Button
              variant="outline"
              disabled={offset === 0}
              onClick={() => setOffset((value) => Math.max(0, value - 20))}
            >
              前へ
            </Button>
            <span>{offset / 20 + 1}ページ</span>
            <Button
              variant="outline"
              disabled={!result.has_more}
              onClick={() => setOffset((value) => value + 20)}
            >
              次へ
            </Button>
          </nav>
        </>
      )}
    </section>
  );
}

export function ArticleSearchResults({
  items,
}: { items: PublicArticleSummary[] }) {
  return (
    <ul className="space-y-3">
      {items.map((article) => (
        <li key={article.uid} className="rounded-lg border p-4">
          <Link
            data-hotkey-item
            to={publicArticlePath(article.uid)}
            className="break-words text-lg font-semibold underline"
          >
            {article.title}
          </Link>
          <div className="mt-2 flex flex-wrap gap-3 text-sm text-muted-foreground">
            <span>{article.author_name}</span>
            <time>
              {new Date(article.published_at).toLocaleDateString("ja-JP")}
            </time>
          </div>
        </li>
      ))}
    </ul>
  );
}
