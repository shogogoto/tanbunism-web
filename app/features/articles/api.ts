import { API_BASE_URL, requestJson } from "~/shared/lib/requestJson";

export type ArticleSourceRef = {
  kind: "clipping" | "bookmark" | "term";
  uid: string;
};
export type ArticleTermCandidate = {
  name: string;
  sentence_id: string;
  definition: string;
  resource_id: string;
  resource_name: string;
};
export type ArticleSource = ArticleSourceRef & {
  title: string;
  text: string;
  href: string;
  resource_name: string;
  resource_id: string | null;
};
export type ArticleSummary = {
  uid: string;
  title: string;
  revision: number;
  created: number;
  updated: number;
  published_revision?: number | null;
  published_at?: number | null;
};
export type Article = ArticleSummary & {
  text: string;
  sources: ArticleSource[];
};
export type PublicArticleSummary = {
  uid: string;
  title: string;
  published_at: number;
  author_name: string;
  author_username: string | null;
};
export type PublicArticle = PublicArticleSummary & { text: string };

export function publicArticlePath(uid: string): string {
  return `/articles/${encodeURIComponent(uid)}`;
}
export type ArticleDraft = {
  title: string;
  text: string;
  sources: ArticleSourceRef[];
};
export type ArticleAnalysis = {
  diagnostics: {
    code: string;
    message: string;
    severity: string;
    source_range: { line: number };
  }[];
  statistics: {
    term_count: number | null;
    node_count: number | null;
    relation_count: number | null;
  };
};

export function articleRequest<T>(
  path = "",
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  return requestJson<T>(
    `${API_BASE_URL}/articles${path}`,
    {
      method,
      cache: "no-store",
      signal,
      ...(body === undefined
        ? {}
        : {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
    },
    { errorMessage: "Articleを取得・保存できませんでした。" },
  );
}

export function sourceKey(source: ArticleSourceRef): string {
  return `${source.kind}:${source.uid.replaceAll("-", "").toLowerCase()}`;
}

export function articleDraft(
  title: string,
  text: string,
  sources: ArticleSourceRef[],
): ArticleDraft {
  return {
    title,
    text,
    sources: sources.map(({ kind, uid }) => ({ kind, uid })),
  };
}
