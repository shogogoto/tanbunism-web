import { Link, isRouteErrorResponse } from "react-router";

export default function PublicArticleError({ error }: { error: unknown }) {
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="mx-auto max-w-4xl space-y-4 p-6">
      <h1 className="text-xl font-semibold">
        {missing
          ? "公開記事が見つかりません"
          : "公開記事を取得できませんでした"}
      </h1>
      <p>
        {missing
          ? "記事が存在しないか、非公開になっています。"
          : "時間を置いて再度お試しください。"}
      </p>
      <Link to="/articles/public" className="underline">
        公開記事一覧へ
      </Link>
    </main>
  );
}
