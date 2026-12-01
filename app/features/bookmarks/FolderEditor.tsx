import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "~/shared/components/ui/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/shared/components/ui/dialog";
import { Input } from "~/shared/components/ui/input";
import { Label } from "~/shared/components/ui/label";
import { NativeSelect } from "~/shared/components/ui/native-select";
import { useBookmarks } from "./BookmarkProvider";
import type { BookmarkFolder } from "./api";
import { folderRows } from "./folders";

export default function FolderEditor({
  folder,
  initialParent = "",
  onDone,
}: { folder?: BookmarkFolder; initialParent?: string; onDone: () => void }) {
  const context = useBookmarks();
  const [name, setName] = useState(folder?.name ?? "");
  const [parent, setParent] = useState(folder?.parent_id ?? initialParent);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const id = useId();
  if (!context) return null;
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (
      await context?.change(
        folder ? `/folders/${folder.uid}` : "/folders",
        folder ? "PUT" : "POST",
        { name: name.trim(), parent_id: parent || null },
      )
    ) {
      toast.success("フォルダを保存しました");
      onDone();
    }
  }
  return (
    <form onSubmit={(event) => void save(event)} className="space-y-4">
      <DialogHeader>
        <DialogTitle>
          {confirmDelete
            ? "フォルダを削除"
            : folder
              ? "フォルダを編集"
              : "フォルダを作成"}
        </DialogTitle>
        <DialogDescription>
          {confirmDelete
            ? "中のブックマークとメモは未分類に残し、子フォルダは最上位へ移動します。"
            : "名前や親フォルダを指定できます。"}
        </DialogDescription>
      </DialogHeader>
      {!confirmDelete && (
        <>
          <div className="space-y-2">
            <Label htmlFor={`${id}-name`}>フォルダ名</Label>
            <Input
              id={`${id}-name`}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={100}
              disabled={context.busy}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-parent`}>親フォルダ</Label>
            <NativeSelect
              id={`${id}-parent`}
              value={parent}
              onChange={(event) => setParent(event.target.value)}
              className="w-full"
              disabled={context.busy}
            >
              <option value="">最上位</option>
              {folderRows(context.feed?.folders ?? [], folder?.uid).map(
                ({ folder: item, label }) => (
                  <option key={item.uid} value={item.uid}>
                    {label}
                  </option>
                ),
              )}
            </NativeSelect>
          </div>
        </>
      )}
      {context.error && (
        <p role="alert" className="text-sm text-destructive">
          {context.error}
        </p>
      )}
      <DialogFooter>
        {confirmDelete ? (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmDelete(false)}
              disabled={context.busy}
            >
              戻る
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={context.busy}
              onClick={async () => {
                if (
                  folder &&
                  (await context.change(`/folders/${folder.uid}`, "DELETE"))
                ) {
                  toast.success("フォルダを削除しました");
                  onDone();
                }
              }}
            >
              削除する
            </Button>
          </>
        ) : (
          <>
            {folder && (
              <Button
                type="button"
                variant="destructive"
                disabled={context.busy}
                onClick={() => setConfirmDelete(true)}
              >
                削除
              </Button>
            )}
            <Button type="submit" disabled={context.busy || !name.trim()}>
              保存
            </Button>
          </>
        )}
      </DialogFooter>
    </form>
  );
}
