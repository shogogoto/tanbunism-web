import AuthGuard from "~/features/auth/AuthGuard";
import BookmarkPage from "~/features/bookmarks/BookmarkPage";

export function meta() {
  return [{ title: "ブックマーク | Tanbunism" }];
}

export default function BookmarksRoute() {
  return (
    <AuthGuard>
      <BookmarkPage />
    </AuthGuard>
  );
}
