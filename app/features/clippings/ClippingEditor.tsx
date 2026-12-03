import { useRef, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { MemoExportPanel } from "~/features/reconstruction/MemoExport";
import { memoExportDialogClassName } from "~/features/reconstruction/layout";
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
import { Dialog, DialogContent } from "~/shared/components/ui/dialog";
import ClippingSource from "./ClippingSource";
import CopyClipping from "./CopyClipping";
import ImageClipping from "./ImageClipping";
import { type Clipping, clippingRequest } from "./api";

/** Saved snapshots are read-only; editing always goes through sentence selection. */
export default function ClippingEditor({
  clipping,
  onSaved,
  onDeleted,
}: {
  clipping: Clipping;
  onSaved: (saved: Clipping) => void;
  onDeleted: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const locked = useRef(false);
  async function remove() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await clippingRequest<void>(
        `/${clipping.uid}?revision=${clipping.revision}`,
        "DELETE",
      );
      onDeleted();
      toast.success("切り抜きを削除しました");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "削除できませんでした。",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      aria-label="切り抜きの内容"
      className="min-w-0 space-y-3 rounded-lg border p-4"
    >
      <p className="text-sm text-muted-foreground">
        出典:{" "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          to={`/resource/${clipping.resource_id}`}
        >
          {clipping.resource_name}
        </Link>{" "}
        · {new Date(clipping.updated).toLocaleDateString("ja-JP")}
      </p>
      <h2 className="min-w-0 break-words font-semibold">{clipping.title}</h2>
      <fieldset
        aria-label="切り抜きの操作"
        className="flex min-w-0 items-center gap-2"
      >
        <Button
          size="sm"
          disabled={busy}
          onClick={() => setEditing(true)}
          title="単文の選択を編集"
        >
          編集
        </Button>
        <CopyClipping size="sm" text={clipping.text} disabled={busy} />
        <ImageClipping
          size="sm"
          text={clipping.text}
          title={clipping.title}
          disabled={busy}
        />
        <Button
          size="sm"
          variant="destructive"
          disabled={busy}
          onClick={() => setConfirmDelete(true)}
        >
          削除
        </Button>
      </fieldset>
      <pre
        aria-label="本文"
        className="max-h-[55dvh] min-h-48 max-w-full overflow-auto whitespace-pre rounded-md border p-3 font-mono text-sm leading-relaxed"
      >
        {clipping.text}
      </pre>
      {clipping.warnings.length > 0 && (
        <div role="alert" className="text-sm text-amber-700">
          {[...new Set(clipping.warnings)].map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent
          className={memoExportDialogClassName}
          aria-describedby={undefined}
        >
          {editing && (
            <ClippingSource resourceId={clipping.resource_id}>
              <MemoExportPanel
                initial={clipping}
                onSaved={(saved) => {
                  setEditing(false);
                  onSaved(saved);
                }}
              />
            </ClippingSource>
          )}
        </DialogContent>
      </Dialog>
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
              onClick={() => void remove()}
            >
              削除する
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
