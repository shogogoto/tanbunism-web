import { useEffect, useRef, useState } from "react";
import {
  type ArticleImport,
  type ArticleSource,
  type ArticleTermCandidate,
  articleRequest,
  sourceKey,
} from "./api";
import { completeImportedTerm } from "./articleImports";
import { termContext } from "./termCompletion";

/** Only a brace triggers lookup; state, cache and in-flight work belong to this editor. */
export function useTermCompletion({
  text,
  sources,
  imports = [],
  onInsert,
  disabled = false,
}: {
  text: string;
  sources: ArticleSource[];
  imports?: ArticleImport[];
  disabled?: boolean;
  onInsert: (
    text: string,
    sources: ArticleSource[],
    cursor: number,
    imports: ArticleImport[],
  ) => void;
}) {
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [composing, setComposing] = useState(false);
  const [dismissed, setDismissed] = useState<string>();
  const [result, setResult] = useState<{
    query: string;
    rows: ArticleTermCandidate[];
    error?: string;
  }>();
  const [index, setIndex] = useState(0);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<string>();
  const cache = useRef(new Map<string, ArticleTermCandidate[]>());
  const active = useRef(true);
  const lock = useRef(false);
  const pending = useRef<AbortController | undefined>(undefined);
  const context =
    composing || disabled
      ? undefined
      : termContext(text, selection.start, selection.end);
  const key = context
    ? JSON.stringify([text, context.start, context.end])
    : undefined;
  const open = key !== undefined && key !== dismissed;
  const typed = open ? context?.query : undefined;
  const qualifier = /^([A-Z]+)\.(.*)$/.exec(typed ?? "");
  const scoped = qualifier
    ? imports.find((item) => item.alias === qualifier[1])?.resource_id
    : undefined;
  const query = scoped && qualifier ? qualifier[2] : typed;
  const requestKey = JSON.stringify([query, scoped]);
  const current = result?.query === requestKey ? result : undefined;
  const latest = useRef({ text, sources, imports, key, open });
  latest.current = { text, sources, imports, key, open };
  useEffect(() => {
    setDismissed((previous) => (previous !== key ? undefined : previous));
  }, [key]);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      pending.current?.abort();
    };
  }, []);
  useEffect(() => {
    setIndex(0);
    setApplyError(undefined);
    if (!query) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const cached = cache.current.get(requestKey);
      if (cached) {
        setResult({ query: requestKey, rows: cached });
        return;
      }
      try {
        const rows = await articleRequest<ArticleTermCandidate[]>(
          `/terms?q=${encodeURIComponent(query)}&limit=12${scoped ? `&resource_id=${encodeURIComponent(scoped)}` : ""}`,
          "GET",
          undefined,
          controller.signal,
        );
        if (controller.signal.aborted) return;
        if (cache.current.size >= 40)
          cache.current.delete(cache.current.keys().next().value ?? "");
        cache.current.set(requestKey, rows);
        setResult({ query: requestKey, rows });
      } catch (cause) {
        if (!controller.signal.aborted)
          setResult({
            query: requestKey,
            rows: [],
            error:
              cause instanceof Error
                ? cause.message
                : "用語を検索できませんでした。",
          });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, scoped, requestKey]);
  async function choose(candidate: ArticleTermCandidate | undefined) {
    if (
      !candidate ||
      !context ||
      !open ||
      lock.current ||
      !candidate.name ||
      /[{}\r\n]/.test(candidate.name)
    )
      return;
    const captured = { text, key, context };
    const ref = { kind: "term" as const, uid: candidate.sentence_id };
    const existing = sources.find(
      (source) => sourceKey(source) === sourceKey(ref),
    );
    if (!existing && sources.length >= 20) {
      setApplyError("参考資料は20件までです。先に不要な資料を外してください。");
      return;
    }
    lock.current = true;
    setApplying(true);
    setApplyError(undefined);
    pending.current = new AbortController();
    try {
      const source =
        existing ??
        (await articleRequest<ArticleSource>(
          "/sources",
          "POST",
          ref,
          pending.current.signal,
        ));
      if (
        !active.current ||
        pending.current.signal.aborted ||
        latest.current.key !== captured.key ||
        !latest.current.open ||
        latest.current.text !== captured.text
      )
        return;
      const next = completeImportedTerm(
        text,
        context,
        candidate,
        latest.current.imports,
      );
      if (next.text.length > 100000) {
        setApplyError("本文は10万文字までです。");
        return;
      }
      const allSources = latest.current.sources;
      if (
        !allSources.some((item) => sourceKey(item) === sourceKey(ref)) &&
        allSources.length >= 20
      ) {
        setApplyError("参考資料は20件までです。");
        return;
      }
      onInsert(
        next.text,
        allSources.some((item) => sourceKey(item) === sourceKey(ref))
          ? allSources
          : [...allSources, source],
        next.cursor,
        next.imports,
      );
      setDismissed(captured.key);
    } catch (cause) {
      if (
        active.current &&
        !pending.current.signal.aborted &&
        latest.current.key === captured.key
      )
        setApplyError(
          cause instanceof Error
            ? cause.message
            : "用語を挿入できませんでした。",
        );
    } finally {
      lock.current = false;
      if (active.current) setApplying(false);
    }
  }
  return {
    open,
    query,
    rows: current?.rows ?? [],
    loading: Boolean(query && !current),
    error: applyError ?? current?.error,
    index,
    setIndex,
    composing,
    setComposing,
    applying,
    setSelection,
    dismiss: () => {
      setDismissed(key);
      pending.current?.abort();
    },
    choose,
  };
}
