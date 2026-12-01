import { Bookmark as BookmarkIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "~/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
} from "~/shared/components/ui/dialog";
import BookmarkEditor from "./BookmarkEditor";
import { useBookmarks } from "./BookmarkProvider";
import { type BookmarkKind, sameId } from "./api";

export default function BookmarkButton({
  kind,
  targetId,
}: { kind: BookmarkKind; targetId: string }) {
  const context = useBookmarks();
  const [open, setOpen] = useState(false);
  if (!context?.enabled) return null;
  const saved = context.feed?.bookmarks.find(
    (item) => item.kind === kind && sameId(item.target_id, targetId),
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={saved ? "ブックマークを編集" : "ブックマークに保存"}
          title={saved ? "ブックマークを編集" : "ブックマークに保存"}
          disabled={context.loading || context.busy}
        >
          <BookmarkIcon
            className="size-4"
            fill={saved ? "currentColor" : "none"}
          />
          <span className="sr-only">ブックマーク</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <BookmarkEditor
          key={`${kind}:${targetId}:${open}`}
          kind={kind}
          targetId={targetId}
          bookmark={saved}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
