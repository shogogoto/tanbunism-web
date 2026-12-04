import { useState } from "react";
import { useBlocker } from "react-router";
import { toast } from "sonner";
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
import { Input } from "~/shared/components/ui/input";
import { Label } from "~/shared/components/ui/label";
import ArticleAnalysis from "./ArticleAnalysis";
import ArticlePublication from "./ArticlePublication";
import ArticleSources from "./ArticleSources";
import ArticleTextEditor from "./ArticleTextEditor";
import type { Article } from "./api";
import { useArticleDraft } from "./useArticleDraft";

export default function ArticleEditor({
  initial,
  onSaved,
  onDeleted,
  onClose,
}: {
  initial?: Article;
  onSaved: (article: Article) => void;
  onDeleted: () => void;
  onClose: () => void;
}) {
  const draft = useArticleDraft(initial, onSaved, onDeleted);
  const [confirm, setConfirm] = useState<"delete" | "close">();
  const blocker = useBlocker(draft.dirty || draft.busy);
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft.text);
      toast.success("本文をコピーしました");
    } catch {
      toast.error("コピーできませんでした。本文を選択してコピーしてください。");
    }
  }
  return (
    <section
      aria-label="Articleの編集"
      className="min-w-0 space-y-4 rounded-lg border p-4"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">下書きの編集</h2>
        <span className="text-xs text-muted-foreground">
          {draft.dirty ? "未保存の変更があります" : "保存済み"}
        </span>
      </header>
      <fieldset disabled={draft.busy} className="min-w-0 space-y-4">
        <ArticlePublication
          article={draft.stored}
          dirty={draft.dirty}
          busy={draft.busy}
          onChange={draft.setPublication}
        />
        <div className="space-y-2">
          <Label htmlFor="article-title">タイトル</Label>
          <Input
            id="article-title"
            maxLength={120}
            value={draft.title}
            onChange={(event) => draft.setTitle(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!draft.title.trim() || !draft.dirty}
            onClick={() => void draft.save()}
          >
            {draft.busy ? "保存中…" : "下書きを保存"}
          </Button>
          <Button
            variant="outline"
            disabled={!draft.text}
            onClick={() => void copy()}
          >
            本文をコピー
          </Button>
          <Button
            variant="ghost"
            onClick={() => (draft.dirty ? setConfirm("close") : onClose())}
          >
            閉じる
          </Button>
          <ArticleSources
            sources={draft.sources}
            onChange={draft.setSources}
            disabled={draft.busy}
          />
          {draft.stored && (
            <Button variant="destructive" onClick={() => setConfirm("delete")}>
              削除
            </Button>
          )}
        </div>
        {draft.error && (
          <p role="alert" className="text-sm text-destructive">
            {draft.error}
          </p>
        )}
        <div className="min-w-0">
          <div className="min-w-0 space-y-3">
            <ArticleTextEditor
              imports={draft.imports}
              onImportsChange={draft.setImports}
              disabled={draft.busy}
              text={draft.text}
              sources={draft.sources}
              onChange={draft.setText}
              onSourcesChange={draft.setSources}
            />
            <p className="text-xs text-muted-foreground">
              {
                "{用語名 で補完できます。ResourceをA・B・C…の別名で自動importし、{A.用語}で参照します。"
              }
            </p>
            <ArticleAnalysis
              title={draft.title}
              text={draft.text}
              imports={draft.imports}
              articleId={draft.stored?.uid}
            />
          </div>
        </div>
      </fieldset>
      <AlertDialog
        open={Boolean(confirm) || blocker.state === "blocked"}
        onOpenChange={(open) => {
          if (!open) {
            setConfirm(undefined);
            if (blocker.state === "blocked") blocker.reset();
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "delete"
                ? "Articleを削除しますか？"
                : "未保存の変更を破棄しますか？"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "delete"
                ? "このArticleと公開版を削除します。元の資料や切り抜きは残ります。"
                : "保存していない文章や素材の変更は失われます。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={draft.busy}>戻る</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={draft.busy}
              onClick={() => {
                if (confirm === "delete") void draft.remove();
                else if (blocker.state === "blocked") blocker.proceed();
                else onClose();
                setConfirm(undefined);
              }}
            >
              {confirm === "delete" ? "削除する" : "破棄する"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
