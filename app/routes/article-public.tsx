import PublicArticleError from "~/features/articles/PublicArticleError";
import PublicArticleView from "~/features/articles/PublicArticleView";
import { publicArticlePath } from "~/features/articles/api";
import { articleBody } from "~/features/articles/articlePresentation";
import { loadPublicArticle } from "~/features/articles/public.server";
import type { Route } from "./+types/article-public";

export async function loader({ params, request }: Route.LoaderArgs) {
  const article = await loadPublicArticle(params.id, request.signal);
  return {
    article,
    canonical: new URL(publicArticlePath(article.uid), request.url).href,
  };
}

export function headers() {
  return { "Cache-Control": "no-store" };
}

export function meta({ loaderData: data }: Route.MetaArgs) {
  if (!data)
    return [
      { title: "公開記事 | Tanbunism" },
      { name: "robots", content: "noindex" },
    ];
  const description = articleBody(data.article.text)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  return [
    { title: `${data.article.title} | Tanbunism` },
    { name: "description", content: description },
    { name: "author", content: data.article.author_name },
    { tagName: "link", rel: "canonical", href: data.canonical },
    { property: "og:type", content: "article" },
    { property: "og:title", content: data.article.title },
    { property: "og:description", content: description },
    { property: "og:url", content: data.canonical },
  ];
}

export default function PublicArticleRoute({
  loaderData,
}: Route.ComponentProps) {
  return <PublicArticleView article={loaderData.article} />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <PublicArticleError error={error} />;
}
