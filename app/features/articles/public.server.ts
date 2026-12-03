import { API_BASE_URL } from "~/shared/lib/requestJson";
import type { PublicArticle, PublicArticleSummary } from "./api";

/** Anonymous, uncached requests: never forward a reader's cookies to the API. */
async function publicRequest<T>(path: string, signal: AbortSignal): Promise<T> {
  try {
    const response = await fetch(`${API_BASE_URL}/articles/public${path}`, {
      credentials: "omit",
      cache: "no-store",
      signal,
      headers: { Accept: "application/json" },
    });
    if (response.status === 404 || response.status === 422)
      throw new Response("公開記事が見つかりません。", { status: 404 });
    if (!response.ok) throw new Error("Public article API unavailable");
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof Response) throw error;
    throw new Response(
      "公開記事を取得できませんでした。時間を置いて再度お試しください。",
      { status: 503 },
    );
  }
}

export function loadPublicArticle(uid: string, signal: AbortSignal) {
  return publicRequest<PublicArticle>(`/${encodeURIComponent(uid)}`, signal);
}

export function loadPublicArticles(page: number, signal: AbortSignal) {
  return publicRequest<PublicArticleSummary[]>(
    `?limit=20&offset=${(page - 1) * 20}`,
    signal,
  );
}
