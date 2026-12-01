import type { BookmarkFolder } from "./api";

/** One hierarchy traversal shared by the list and parent/folder selectors. */
export function folderRows(folders: BookmarkFolder[], exclude?: string) {
  const result: { folder: BookmarkFolder; depth: number; label: string }[] = [];
  const visited = new Set<string>();
  function walk(parent: string | null, depth: number) {
    for (const folder of folders.filter((row) => row.parent_id === parent)) {
      if (folder.uid === exclude || visited.has(folder.uid)) continue;
      visited.add(folder.uid);
      result.push({
        folder,
        depth,
        label: `${"　".repeat(depth)}${folder.name}`,
      });
      walk(folder.uid, depth + 1);
    }
  }
  walk(null, 0);
  return result;
}
