import { Link } from "react-router";
import PublicArticleError from "~/features/articles/PublicArticleError";
import { publicArticlePath } from "~/features/articles/api";
import { loadPublicArticles } from "~/features/articles/public.server";
import type { Route } from "./+types/articles-public";

export async function loader({ request }: Route.LoaderArgs) {
  const page = Number(new URL(request.url).searchParams.get("page") ?? "1");
  if (!Number.isInteger(page) || page < 1 || page > 5001)
    throw new Response("Not found", { status: 404 });
  return { articles: await loadPublicArticles(page, request.signal), page };
}
export function headers() {
  return { "Cache-Control": "no-store" };
}
export function meta({ loaderData: data }: Route.MetaArgs) {
  return [
    { title: "公開記事 | Tanbunism" },
    ...(!data ? [{ name: "robots", content: "noindex" }] : []),
  ];
}
export default function PublicArticlesRoute({
  loaderData: { articles, page },
}: Route.ComponentProps) {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">公開記事</h1>
        <Link to="/articles" className="text-sm underline">
          自分のArticleを書く
        </Link>
      </header>
      <ul className="divide-y">
        {articles.map((article) => (
          <li key={article.uid} className="space-y-2 py-5">
            <Link
              to={publicArticlePath(article.uid)}
              className="break-words text-lg font-semibold underline"
            >
              {article.title}
            </Link>
            <p className="text-sm text-muted-foreground">
              {article.author_name}
            </p>
          </li>
        ))}
      </ul>
      {articles.length === 0 && <p>公開記事はありません。</p>}
      <nav aria-label="記事一覧のページ" className="flex gap-4">
        {page > 1 && (
          <Link to={`?page=${page - 1}`} className="underline">
            前へ
          </Link>
        )}
        {articles.length === 20 && page < 5001 && (
          <Link to={`?page=${page + 1}`} className="underline">
            次へ
          </Link>
        )}
      </nav>
    </main>
  );
}
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <PublicArticleError error={error} />;
}
