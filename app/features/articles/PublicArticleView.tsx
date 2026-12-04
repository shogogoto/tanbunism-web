import { Link } from "react-router";
import ArticleContent from "./ArticleContent";
import type { PublicArticle } from "./api";

export default function PublicArticleView({
  article,
}: { article: PublicArticle }) {
  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-8">
      <Link to="/articles/public" className="text-sm underline">
        公開記事一覧
      </Link>
      <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
        {article.author_username ? (
          <Link
            to={`/user/${encodeURIComponent(article.author_username)}`}
            className="underline"
          >
            {article.author_name}
          </Link>
        ) : (
          <span>{article.author_name}</span>
        )}
        <time dateTime={new Date(article.published_at).toISOString()}>
          公開更新日{" "}
          {new Date(article.published_at).toLocaleDateString("ja-JP", {
            timeZone: "Asia/Tokyo",
          })}
        </time>
      </div>
      <ArticleContent
        title={article.title}
        text={article.text}
        definitions={article.definitions}
        imports={article.imports}
      />
    </main>
  );
}
