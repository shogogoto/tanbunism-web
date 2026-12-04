import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArticleSearchResults } from "~/features/articles/ArticleSearch";
import { Button } from "~/shared/components/ui/button";
import { QuizSearchResults } from "./QuizSearch";
import { KnowledgeResult, ResourceResult, UserResult } from "./StandardSearch";
import {
  PREVIEW_LIMIT,
  type SearchPreview,
  focusedSearchPath,
  previewHasMore,
  previewTypes,
  searchLabels,
  searchPreview,
} from "./searchPreview";
import { type SearchType, readSearchSettings } from "./settings";

type SectionState = { result?: SearchPreview; error?: string };
type OverviewState = Partial<Record<SearchType, SectionState>>;

export default function SearchOverview() {
  const [params] = useSearchParams();
  const paramsKey = params.toString();
  const settings = useMemo(
    () => readSearchSettings(new URLSearchParams(paramsKey)),
    [paramsKey],
  );
  const query = params.get("q") ?? "";
  const [state, setState] = useState<OverviewState>({});
  const controllers = useRef(new Map<SearchType, AbortController>());
  const load = useCallback(
    (type: SearchType) => {
      controllers.current.get(type)?.abort();
      const controller = new AbortController();
      controllers.current.set(type, controller);
      setState((current) => ({ ...current, [type]: {} }));
      void searchPreview(type, query, settings, controller.signal)
        .then((result) => {
          if (!controller.signal.aborted)
            setState((current) => ({ ...current, [type]: { result } }));
        })
        .catch((cause) => {
          if (!controller.signal.aborted)
            setState((current) => ({
              ...current,
              [type]: {
                error:
                  cause instanceof Error
                    ? cause.message
                    : "検索できませんでした。",
              },
            }));
        });
    },
    [query, settings],
  );
  useEffect(() => {
    for (const type of previewTypes) load(type);
    const pending = controllers.current;
    return () => {
      for (const controller of pending.values()) controller.abort();
    };
  }, [load]);
  const finished = previewTypes.every(
    (type) => state[type]?.result || state[type]?.error,
  );
  const empty =
    finished &&
    previewTypes.every((type) => state[type]?.result?.data.length === 0);
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-2 py-4 sm:px-3">
      {empty && (
        <p className="py-12 text-center text-muted-foreground">
          検索結果はありません
        </p>
      )}
      {previewTypes.map((type) => {
        const section = state[type];
        const result = section?.result;
        if (result?.data.length === 0) return null;
        return (
          <section
            key={type}
            aria-label={`${searchLabels[type]}の検索結果`}
            className="min-w-0 space-y-2"
          >
            <header className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{searchLabels[type]}</h2>
              {result && previewHasMore(result) && (
                <Link
                  to={focusedSearchPath(params, type)}
                  aria-label={`${searchLabels[type]}をもっと見る`}
                  className="shrink-0 text-sm underline"
                >
                  もっと見る
                </Link>
              )}
            </header>
            {!result && !section?.error && (
              <output className="text-sm text-muted-foreground">検索中…</output>
            )}
            {section?.error && (
              <div role="alert" className="rounded-md border p-3 text-sm">
                {section.error}
                <Button
                  variant="ghost"
                  onClick={() => {
                    load(type);
                  }}
                >
                  再読み込み
                </Button>
              </div>
            )}
            {result && <PreviewResults result={result} query={query} />}
          </section>
        );
      })}
    </div>
  );
}

function PreviewResults({
  result,
  query,
}: { result: SearchPreview; query: string }) {
  const limit = PREVIEW_LIMIT;
  if (result.type === "article")
    return <ArticleSearchResults items={result.data.slice(0, limit)} />;
  if (result.type === "quiz")
    return <QuizSearchResults items={result.data.slice(0, limit)} />;
  return (
    <div className="divide-y border-y sm:border-x">
      {result.type === "knowledge"
        ? result.data
            .slice(0, limit)
            .map((value) => (
              <KnowledgeResult
                key={value.uid}
                value={value}
                query={query}
                info={result.resourceInfos[value.resource_uid]}
                pageRank={result.pagerankScores?.[value.uid]}
              />
            ))
        : result.type === "resource"
          ? result.data
              .slice(0, limit)
              .map((value) => (
                <ResourceResult
                  key={value.resource.uid}
                  value={value}
                  query={query}
                />
              ))
          : result.data
              .slice(0, limit)
              .map((value) => (
                <UserResult key={value.user.uid} value={value} query={query} />
              ))}
    </div>
  );
}
