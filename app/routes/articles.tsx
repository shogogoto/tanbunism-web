import ArticlePage from "~/features/articles/ArticlePage";
import AuthGuard from "~/features/auth/AuthGuard";

export function meta() {
  return [{ title: "Article | Tanbunism" }];
}
export default function ArticlesRoute() {
  return (
    <AuthGuard>
      <ArticlePage />
    </AuthGuard>
  );
}
