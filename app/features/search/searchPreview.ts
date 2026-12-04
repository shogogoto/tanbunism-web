import type { PublicArticleSummary } from "~/features/articles/api";
import { articleRequest } from "~/features/articles/api";
import { type QuizSearchItem, searchQuizzes } from "./QuizSearch";
import { type SearchSlice, searchType } from "./StandardSearch";
import type { SearchSettings, SearchType } from "./settings";

export const PREVIEW_LIMIT = 5;
export const previewTypes = [
  "knowledge",
  "resource",
  "article",
  "quiz",
  "user",
] as const;
export const searchLabels: Record<SearchType, string> = {
  knowledge: "知識",
  resource: "リソース",
  article: "記事",
  quiz: "クイズ",
  user: "ユーザー",
};
export type SearchPreview =
  | SearchSlice
  | { type: "quiz"; data: QuizSearchItem[]; total: number }
  | { type: "article"; data: PublicArticleSummary[]; has_more: boolean };

/** Request one extra row to detect continuation; never load a full result page for the overview. */
export async function searchPreview(
  type: SearchType,
  query: string,
  settings: SearchSettings,
  signal: AbortSignal,
): Promise<SearchPreview> {
  const size = PREVIEW_LIMIT + 1;
  if (type === "article") {
    const result = await articleRequest<{
      data: PublicArticleSummary[];
      has_more: boolean;
    }>(
      `/public/search?${new URLSearchParams({ q: query, limit: String(size), offset: "0" })}`,
      "GET",
      undefined,
      signal,
    );
    return { type, ...result };
  }
  if (type === "quiz")
    return { type, ...(await searchQuizzes(query, 1, size, signal)) };
  return searchType(type, query, 1, settings, signal, size);
}

export function previewHasMore(result: SearchPreview): boolean {
  return (
    result.data.length > PREVIEW_LIMIT ||
    (result.type === "article" ? result.has_more : result.total > PREVIEW_LIMIT)
  );
}

export function focusedSearchPath(
  params: URLSearchParams,
  type: SearchType,
): string {
  const next = new URLSearchParams(params);
  next.set("type", type);
  next.delete("types");
  next.delete("page");
  return `/search?${next}`;
}
