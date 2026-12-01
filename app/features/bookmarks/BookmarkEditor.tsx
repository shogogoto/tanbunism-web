import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "~/shared/components/ui/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/shared/components/ui/dialog";
import { Label } from "~/shared/components/ui/label";
import { NativeSelect } from "~/shared/components/ui/native-select";
import { Textarea } from "~/shared/components/ui/textarea";
import { useBookmarks } from "./BookmarkProvider";
import { type Bookmark, type BookmarkKind, targetPath } from "./api";
import { folderRows } from "./folders";

export default function BookmarkEditor({
  kind,
  targetId,
  bookmark,
  onDone,
}: {
  kind: BookmarkKind;
  targetId: string;
  bookmark?: Bookmark;
  onDone: () => void;
}) {
  const context = useBookmarks();
  const [folder, setFolder] = useState(bookmark?.folder_id ?? "");
  const [note, setNote] = useState(bookmark?.note ?? "");
  const id = useId();
  if (!context) return null;
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (
      await context?.change(targetPath(kind, targetId), "PUT", {
        folder_id: folder || null,
        note,
      })
    ) {
      toast.success("ブックマークを保存しました");
      onDone();
    }
  }
  return (
    <form onSubmit={(event) => void save(event)} className="space-y-4">
      <DialogHeader>
        <DialogTitle>ブックマーク</DialogTitle>
        <DialogDescription>
          気になった理由や、後で考えたいことを残せます。
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor={`${id}-folder`}>フォルダ</Label>
        <NativeSelect
          id={`${id}-folder`}
          value={folder}
          onChange={(event) => setFolder(event.target.value)}
          className="w-full"
          disabled={context.busy}
        >
          <option value="">未分類</option>
          {folderRows(context.feed?.folders ?? []).map(
            ({ folder: item, label }) => (
              <option key={item.uid} value={item.uid}>
                {label}
              </option>
            ),
          )}
        </NativeSelect>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-note`}>メモ（任意）</Label>
        <Textarea
          id={`${id}-note`}
          value={note}
          maxLength={2000}
          onChange={(event) => setNote(event.target.value)}
          disabled={context.busy}
        />
      </div>
      {context.error && (
        <p role="alert" className="text-sm text-destructive">
          {context.error}
        </p>
      )}
      <DialogFooter>
        {bookmark && (
          <Button
            type="button"
            variant="destructive"
            disabled={context.busy}
            onClick={async () => {
              if (await context.change(targetPath(kind, targetId), "DELETE")) {
                toast.success("ブックマークを解除しました");
                onDone();
              }
            }}
          >
            解除
          </Button>
        )}
        <Button
          type="submit"
          disabled={context.busy || context.loading || !context.feed}
        >
          {context.busy ? "保存中…" : "保存"}
        </Button>
      </DialogFooter>
    </form>
  );
}
