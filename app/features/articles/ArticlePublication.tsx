import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/shared/components/ui/alert-dialog";
import { Button } from "~/shared/components/ui/button";
import ArticleContent from "./ArticleContent";
import { type Article, importedDefinitions, publicArticlePath } from "./api";

export default function ArticlePublication({
  article,
  dirty,
  busy,
  onChange,
}: {
  article?: Article;
  dirty: boolean;
  busy: boolean;
  onChange: (publish: boolean) => Promise<void>;
}) {
  const [confirm, setConfirm] = useState<"publish" | "unpublish">();
  const published = Boolean(article?.published_at);
  const current =
    published && article?.published_revision === article?.revision;
  return (
    <section aria-label="公開設定" className="space-y-3 rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">{published ? "公開中" : "非公開"}</span>
        <Button
          variant="outline"
          disabled={busy || dirty || !article?.text.trim()}
          onClick={() => setConfirm("publish")}
        >
          {published ? "公開内容を更新" : "公開する"}
        </Button>
        {published && article && (
          <>
            <Button variant="outline" asChild>
              <a
                href={publicArticlePath(article.uid)}
                target="_blank"
                rel="noopener noreferrer"
              >
                公開記事を見る
              </a>
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => setConfirm("unpublish")}
            >
              非公開に戻す
            </Button>
          </>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {dirty
          ? "変更を保存してから公開してください。"
          : published && !current
            ? "下書きの変更は、公開内容を更新するまで公開されません。"
            : "公開するのはタイトル・本文と公開プロフィールです。参考資料は自動公開しません。"}
      </p>
      <AlertDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => {
          if (!open) setConfirm(undefined);
        }}
      >
        <AlertDialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "publish"
                ? "この内容を公開しますか？"
                : "Articleを非公開に戻しますか？"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "publish"
                ? "タイトル・本文と公開プロフィールを誰でも閲覧でき、検索エンジンの対象になります。下に表示したimportの参照定義も公開します。他の参考資料やResource全体は公開しません。"
                : "公開URLから読めなくなります。下書きは残ります。検索結果や第三者が保存した内容はすぐには消えない場合があります。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {confirm === "publish" && article && (
            <div className="max-h-[45dvh] overflow-auto rounded-md border p-4">
              <ArticleContent
                title={article.title}
                text={article.text}
                definitions={importedDefinitions(article.imports)}
                imports={article.imports}
              />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>戻る</AlertDialogCancel>
            <Button
              disabled={busy}
              onClick={async () => {
                await onChange(confirm === "publish");
                setConfirm(undefined);
              }}
            >
              {confirm === "publish" ? "この内容で公開する" : "非公開にする"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
