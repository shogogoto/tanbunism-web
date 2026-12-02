import { useEffect, useState } from "react";
import { type ArticleAnalysis as Analysis, articleRequest } from "./api";

export default function ArticleAnalysis({
  title,
  text,
}: { title: string; text: string }) {
  const key = JSON.stringify([title, text]);
  const [result, setResult] = useState<{
    key: string;
    data?: Analysis;
    error?: string;
  }>();
  useEffect(() => {
    if (!title.trim() || !text.trim()) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await articleRequest<Analysis>(
          "/analysis",
          "POST",
          { title, text, sources: [] },
          controller.signal,
        );
        if (!controller.signal.aborted) setResult({ key, data });
      } catch (cause) {
        if (!controller.signal.aborted)
          setResult({
            key,
            error:
              cause instanceof Error ? cause.message : "検査できませんでした。",
          });
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, title, text]);
  if (!text.trim()) return null;
  const current = result?.key === key ? result : undefined;
  return (
    <section
      aria-label="本文の検査"
      className="space-y-2 rounded-md border p-3 text-sm"
    >
      <h3 className="font-medium">単文形式の検査</h3>
      {!current && <output>検査中…</output>}
      {current?.error && <p role="alert">{current.error}</p>}
      {current?.data && (
        <>
          <p>
            {current.data.statistics.term_count ?? "—"} 用語 ·{" "}
            {current.data.statistics.relation_count ?? "—"} 関係
          </p>
          {current.data.diagnostics.length === 0 ? (
            <p>構文上の問題はありません。</p>
          ) : (
            <ul className="space-y-1 text-amber-700 dark:text-amber-400">
              {current.data.diagnostics.map((issue, index) => (
                <li key={`${issue.code}:${index}`}>{issue.message}</li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            引用資料とは別に本文だけを検査します。書きかけでも保存できます。
          </p>
        </>
      )}
    </section>
  );
}
