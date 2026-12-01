import { API_BASE_URL, requestJson } from "~/shared/lib/requestJson";

export type BookmarkKind = "quiz" | "tanbun" | "resource";
export type BookmarkFolder = {
  uid: string;
  name: string;
  parent_id: string | null;
};
export type Bookmark = {
  uid: string;
  kind: BookmarkKind;
  target_id: string;
  folder_id: string | null;
  note: string;
  created: number;
  updated: number;
  title: string;
  href: string | null;
  available: boolean;
};
export type BookmarkFeed = { bookmarks: Bookmark[]; folders: BookmarkFolder[] };
export const kindLabels: Record<BookmarkKind, string> = {
  quiz: "クイズ",
  tanbun: "単文",
  resource: "リソース",
};

export function bookmarkRequest<T>(
  path = "",
  method = "GET",
  body?: unknown,
): Promise<T> {
  return requestJson<T>(
    `${API_BASE_URL}/bookmarks${path}`,
    {
      method,
      cache: "no-store",
      ...(body === undefined
        ? {}
        : {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
    },
    { errorMessage: "ブックマークを更新できませんでした。" },
  );
}

export function targetPath(kind: BookmarkKind, id: string) {
  return `/${kind}/${encodeURIComponent(id)}`;
}

export function sameId(a: string, b: string) {
  return (
    a.replaceAll("-", "").toLowerCase() === b.replaceAll("-", "").toLowerCase()
  );
}
