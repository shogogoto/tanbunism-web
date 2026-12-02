import {
  Bookmark as BookmarkIcon,
  Folder,
  FolderPlus,
  Pencil,
} from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useAuth } from "~/features/auth/AuthProvider";
import { Badge } from "~/shared/components/ui/badge";
import { Button } from "~/shared/components/ui/button";
import { Dialog, DialogContent } from "~/shared/components/ui/dialog";
import { Input } from "~/shared/components/ui/input";
import { NativeSelect } from "~/shared/components/ui/native-select";
import { matchesSearchText } from "~/shared/lib/searchText";
import BookmarkEditor from "./BookmarkEditor";
import { useBookmarks } from "./BookmarkProvider";
import BookmarkedQuiz from "./BookmarkedQuiz";
import FolderEditor from "./FolderEditor";
import { type Bookmark, kindLabels } from "./api";
import { folderRows } from "./folders";

export default function BookmarkPage() {
  const context = useBookmarks();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const selected = params.get("folder") ?? "all";
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [editing, setEditing] = useState<Bookmark>();
  const [folderDialog, setFolderDialog] = useState<"create" | "edit">();
  if (!context)
    return <p role="alert">ブックマーク画面を初期化できませんでした。</p>;
  const { feed, loading, busy, error } = context;
  const selectedFolder = feed?.folders.find((item) => item.uid === selected);
  const bookmarks = (feed?.bookmarks ?? []).filter(
    (item) =>
      (selected === "all" ||
        (selected === "none"
          ? item.folder_id === null
          : item.folder_id === selected)) &&
      (kind === "all" || item.kind === kind) &&
      matchesSearchText(`${item.title}\n${item.note}`, query),
  );
  function selectFolder(value: string) {
    setParams((current) => {
      current.set("folder", value);
      return current;
    });
  }
  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <BookmarkIcon />
          ブックマーク
        </h1>
        <Button
          variant="outline"
          size="sm"
          disabled={busy || !feed}
          onClick={() => setFolderDialog("create")}
        >
          <FolderPlus className="size-4" />
          新しいフォルダ
        </Button>
      </header>
      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 p-3 text-sm text-destructive"
        >
          {error}
          <Button
            variant="ghost"
            size="sm"
            onClick={context.refresh}
            disabled={busy}
          >
            再読み込み
          </Button>
        </div>
      )}
      {loading && <output>ブックマークを読み込み中…</output>}
      {feed && (
        <div className="grid gap-5 md:grid-cols-[13rem_minmax(0,1fr)]">
          <nav
            aria-label="ブックマークフォルダ"
            className="min-w-0 space-y-1 rounded-lg border p-2 self-start"
          >
            {[
              { value: "all", label: "すべて" },
              { value: "none", label: "未分類" },
            ].map((item) => (
              <Button
                key={item.value}
                variant={selected === item.value ? "secondary" : "ghost"}
                className="w-full justify-start"
                aria-current={selected === item.value ? "page" : undefined}
                onClick={() => selectFolder(item.value)}
              >
                {item.label}
              </Button>
            ))}
            {folderRows(feed.folders).map(({ folder, depth }) => (
              <Button
                key={folder.uid}
                variant={selected === folder.uid ? "secondary" : "ghost"}
                className="w-full justify-start"
                style={{ paddingLeft: `${12 + Math.min(depth, 7) * 12}px` }}
                aria-current={selected === folder.uid ? "page" : undefined}
                onClick={() => selectFolder(folder.uid)}
              >
                <Folder className="size-4 shrink-0" />
                <span className="truncate">{folder.name}</span>
              </Button>
            ))}
          </nav>
          <section
            className="min-w-0 space-y-4"
            aria-label="保存したブックマーク"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto font-semibold">
                {selectedFolder?.name ??
                  (selected === "none" ? "未分類" : "すべて")}
              </h2>
              {selectedFolder && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFolderDialog("edit")}
                  disabled={busy}
                >
                  <Pencil className="size-4" />
                  フォルダを編集
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Input
                aria-label="ブックマークを検索"
                placeholder="内容・メモを検索"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="min-w-40 flex-1"
              />
              <NativeSelect
                aria-label="対象の種類"
                value={kind}
                onChange={(event) => setKind(event.target.value)}
              >
                <option value="all">すべての種類</option>
                {Object.entries(kindLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <p className="text-sm text-muted-foreground">
              {bookmarks.length}件
            </p>
            {bookmarks.length === 0 && (
              <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                まだブックマークがありません。クイズ・単文・リソースの栞ボタンから保存できます。
              </p>
            )}
            <ul className="space-y-3">
              {bookmarks.map((item) => (
                <li key={item.uid} className="rounded-lg border p-4 space-y-2">
                  <div className="flex items-start gap-2">
                    <Badge variant="secondary" className="shrink-0">
                      {kindLabels[item.kind]}
                    </Badge>
                    {item.available && item.href ? (
                      <Link
                        to={item.href}
                        className="min-w-0 flex-1 break-words font-medium hover:underline"
                      >
                        {item.title}
                      </Link>
                    ) : (
                      <span className="min-w-0 flex-1 text-muted-foreground">
                        {item.title}
                      </span>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`${item.title}のブックマークを編集`}
                      onClick={() => setEditing(item)}
                      disabled={busy}
                    >
                      <Pencil className="size-4" />
                    </Button>
                  </div>
                  {item.note && (
                    <p className="whitespace-pre-wrap break-words text-sm">
                      {item.note}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {feed.folders.find(
                      (folder) => folder.uid === item.folder_id,
                    )?.name ?? "未分類"}{" "}
                    · {new Date(item.created).toLocaleDateString("ja-JP")}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(undefined);
        }}
      >
        <DialogContent>
          {editing && (
            <BookmarkEditor
              key={editing.uid}
              kind={editing.kind}
              targetId={editing.target_id}
              bookmark={editing}
              onDone={() => setEditing(undefined)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(folderDialog)}
        onOpenChange={(open) => {
          if (!open) setFolderDialog(undefined);
        }}
      >
        <DialogContent>
          {folderDialog && (
            <FolderEditor
              key={`${folderDialog}:${selected}`}
              folder={folderDialog === "edit" ? selectedFolder : undefined}
              initialParent={selectedFolder?.uid}
              onDone={() => {
                setFolderDialog(undefined);
                if (folderDialog === "edit") selectFolder("all");
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      {params.get("quiz") && user && (
        <BookmarkedQuiz
          key={`${user.uid}:${params.get("quiz")}`}
          userId={user.uid}
          quizId={params.get("quiz") ?? ""}
          onClose={() =>
            setParams((current) => {
              current.delete("quiz");
              return current;
            })
          }
        />
      )}
    </div>
  );
}
