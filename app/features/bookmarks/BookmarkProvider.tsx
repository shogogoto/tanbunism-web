import {
  type PropsWithChildren,
  createContext,
  useContext,
  useRef,
  useState,
} from "react";
import useSWR from "swr";
import { type BookmarkFeed, bookmarkRequest } from "./api";

type Context = {
  enabled: boolean;
  feed: BookmarkFeed | undefined;
  loading: boolean;
  busy: boolean;
  error: string | undefined;
  refresh: () => void;
  change: (path: string, method: string, body?: unknown) => Promise<boolean>;
};
const BookmarkContext = createContext<Context | null>(null);

export function BookmarkProvider({
  userId,
  children,
}: PropsWithChildren<{ userId?: string }>) {
  return (
    <AccountBookmarks key={userId ?? "guest"} userId={userId}>
      {children}
    </AccountBookmarks>
  );
}

function AccountBookmarks({
  userId,
  children,
}: PropsWithChildren<{ userId?: string }>) {
  const {
    data,
    error: loadError,
    isLoading,
    mutate,
  } = useSWR<BookmarkFeed>(
    userId ? ["bookmarks", userId] : null,
    () => bookmarkRequest<BookmarkFeed>(),
    { errorRetryCount: 1, keepPreviousData: false },
  );
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  // Account-keyed provider keeps old responses and drafts out of the new account.
  async function change(path: string, method: string, body?: unknown) {
    if (!userId || locked.current) return false;
    locked.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const feed = await bookmarkRequest<BookmarkFeed>(path, method, body);
      await mutate(feed, { revalidate: false });
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "保存できませんでした。",
      );
      // A failed response may already have committed. Re-read, never repeat the write.
      await mutate().catch(() => undefined);
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <BookmarkContext.Provider
      value={{
        enabled: Boolean(userId),
        feed: data,
        loading: isLoading,
        busy,
        error:
          error ?? (loadError instanceof Error ? loadError.message : undefined),
        refresh: () => {
          void mutate().catch(() => undefined);
        },
        change,
      }}
    >
      {children}
    </BookmarkContext.Provider>
  );
}

/** Optional so reusable content previews remain usable without account UI. */
export function useBookmarks() {
  return useContext(BookmarkContext);
}
