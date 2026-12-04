import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  type Article,
  type ArticleImport,
  type ArticleSource,
  articleDraft,
  articleRequest,
} from "./api";

/** A private editor's mutable draft, separate from SWR's server snapshot. */
export function useArticleDraft(
  initial: Article | undefined,
  onSaved: (article: Article) => void,
  onDeleted: () => void,
) {
  const [title, setTitle] = useState(initial?.title ?? "新しいArticle");
  const [text, setText] = useState(initial?.text ?? "");
  const [sources, setSources] = useState<ArticleSource[]>(
    initial?.sources ?? [],
  );
  const [stored, setStored] = useState(initial);
  const [imports, setImports] = useState<ArticleImport[]>(
    initial?.imports ?? [],
  );
  const [baseline, setBaseline] = useState(
    initial
      ? JSON.stringify(
          articleDraft(
            initial.title,
            initial.text,
            initial.sources,
            initial.imports,
          ),
        )
      : "",
  );
  const draft = articleDraft(title, text, sources, imports);
  const key = JSON.stringify(draft);
  const dirty = key !== baseline;
  const lock = useRef(false);
  const active = useRef(true);
  const attempt = useRef<{ key: string; uid: string } | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save() {
    if (lock.current || !title.trim() || !dirty) return;
    if (!attempt.current || attempt.current.key !== key)
      attempt.current = { key, uid: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const saved = stored
        ? await articleRequest<Article>(`/${stored.uid}`, "PUT", {
            ...draft,
            revision: stored.revision,
          })
        : await articleRequest<Article>("", "POST", {
            ...draft,
            uid: attempt.current.uid,
          });
      if (!active.current) return;
      setStored(saved);
      setTitle(saved.title);
      setText(saved.text);
      setSources(saved.sources);
      setImports(saved.imports ?? []);
      setBaseline(
        JSON.stringify(
          articleDraft(saved.title, saved.text, saved.sources, saved.imports),
        ),
      );
      toast.success("Articleを保存しました");
      onSaved(saved);
    } catch (cause) {
      if (active.current)
        setError(
          cause instanceof Error ? cause.message : "保存できませんでした。",
        );
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  async function remove() {
    if (!stored || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await articleRequest<void>(
        `/${stored.uid}?revision=${stored.revision}`,
        "DELETE",
      );
      if (active.current) {
        toast.success("Articleを削除しました");
        onDeleted();
      }
    } catch (cause) {
      if (active.current)
        setError(
          cause instanceof Error ? cause.message : "削除できませんでした。",
        );
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  async function setPublication(publish: boolean) {
    if (!stored || lock.current || (publish && dirty)) return;
    lock.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const path = `/${stored.uid}/publication`;
      const saved = publish
        ? await articleRequest<Article>(path, "POST", {
            revision: stored.revision,
            ...(stored.imports?.some((item) => item.definitions.length)
              ? { include_imported_definitions: true }
              : {}),
          })
        : await articleRequest<Article>(
            `${path}?revision=${stored.revision}`,
            "DELETE",
          );
      if (!active.current) return;
      setStored(saved);
      toast.success(
        publish ? "Articleを公開しました" : "Articleを非公開にしました",
      );
      onSaved(saved);
    } catch (cause) {
      if (active.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "公開設定を変更できませんでした。",
        );
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  return {
    title,
    setTitle,
    text,
    setText,
    sources,
    imports,
    setImports,
    setSources,
    stored,
    dirty,
    busy,
    error,
    save,
    remove,
    setPublication,
  };
}
