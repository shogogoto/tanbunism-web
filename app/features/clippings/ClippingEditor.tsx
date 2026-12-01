import { useRef, useState } from "react";
import { toast } from "sonner";
import { downloadMemo } from "~/features/reconstruction/download";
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
import { Textarea } from "~/shared/components/ui/textarea";
import { type Clipping, clippingRequest } from "./api";

export default function ClippingEditor({
  clipping,
  onSaved,
  onDeleted,
}: {
  clipping: Clipping;
  onSaved: (saved: Clipping) => void;
  onDeleted: () => void;
}) {
  const [title, setTitle] = useState(clipping.title);
  const [text, setText] = useState(clipping.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const locked = useRef(false);
  const changed = title !== clipping.title || text !== clipping.text;
  async function change(remove = false) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(undefined);
    try {
      if (remove) {
        await clippingRequest<void>(
          `/${clipping.uid}?revision=${clipping.revision}`,
          "DELETE",
        );
        onDeleted();
        toast.success("切り抜きを削除しました");
      } else {
        const saved = await clippingRequest<Clipping>(
          `/${clipping.uid}`,
          "PUT",
          { title, text, revision: clipping.revision },
        );
        onSaved(saved);
        toast.success("切り抜きを更新しました");
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "保存できませんでした。",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      aria-label="切り抜きの編集"
      className="min-w-0 space-y-3 rounded-lg border p-4"
    >
      <p className="text-sm text-muted-foreground">
        出典: {clipping.resource_name} ·{" "}
        {new Date(clipping.updated).toLocaleDateString("ja-JP")}
      </p>
      <Label htmlFor="clipping-title">タイトル</Label>
      <Input
        id="clipping-title"
        value={title}
        maxLength={120}
        disabled={busy}
        onChange={(event) => setTitle(event.target.value)}
      />
      <Label htmlFor="clipping-text">本文</Label>
      <Textarea
        id="clipping-text"
        value={text}
        maxLength={64000}
        disabled={busy}
        className="min-h-80 max-h-[60dvh] font-mono leading-relaxed"
        onChange={(event) => setText(event.target.value)}
      />
      {!changed && clipping.warnings.length > 0 && (
        <div role="alert" className="text-sm text-amber-700">
          {clipping.warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={!changed || busy || !title.trim() || !text.trim()}
          onClick={() => void change()}
        >
          変更を保存
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              toast.success("コピーしました");
            } catch {
              setError(
                "コピーできませんでした。テキスト保存をご利用ください。",
              );
            }
          }}
        >
          コピー
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            try {
              downloadMemo(text);
            } catch {
              setError("テキストを保存できませんでした。");
            }
          }}
        >
          テキスト保存
        </Button>
        <Button
          variant="destructive"
          disabled={busy}
          onClick={() => setConfirmDelete(true)}
        >
          削除
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        ここでの編集は元の読書メモには反映されません。
      </p>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>切り抜きを削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              「{clipping.title}」を削除します。元の読書メモは残ります。
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>キャンセル</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => void change(true)}
            >
              削除する
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
