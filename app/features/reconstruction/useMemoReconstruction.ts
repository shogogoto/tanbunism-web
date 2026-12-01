import { useEffect, useRef, useState } from "react";
import { API_BASE_URL, requestJson } from "~/shared/lib/requestJson";

export type ReconstructedMemo = {
  text: string;
  warnings: string[];
  valid: boolean;
};

/** Explicit, read-only preview requests. Changed selections cannot export an old result. */
export function useMemoReconstruction(
  resourceId: string,
  selected: ReadonlySet<string>,
  title: string,
) {
  const key = JSON.stringify([resourceId, [...selected].sort(), title]);
  const controller = useRef<{ key: string; request: AbortController } | null>(
    null,
  );
  const [result, setResult] = useState<{
    key: string;
    data: ReconstructedMemo;
  }>();
  const [error, setError] = useState<{ key: string; message: string }>();
  const [pending, setPending] = useState<string>();
  useEffect(() => {
    if (controller.current?.key !== key) controller.current?.request.abort();
    return () => controller.current?.request.abort();
  }, [key]);

  async function preview() {
    controller.current?.request.abort();
    const request = new AbortController();
    controller.current = { key, request };
    setPending(key);
    setError(undefined);
    try {
      const data = await requestJson<ReconstructedMemo>(
        `${API_BASE_URL}/resource/${encodeURIComponent(resourceId)}/reconstruction`,
        {
          method: "POST",
          cache: "no-store",
          signal: request.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ selected_ids: [...selected], title }),
        },
        { errorMessage: "メモを再構成できませんでした。" },
      );
      if (!request.signal.aborted) setResult({ key, data });
    } catch (cause) {
      if (!request.signal.aborted)
        setError({
          key,
          message:
            cause instanceof Error
              ? cause.message
              : "メモを再構成できませんでした。",
        });
    } finally {
      if (!request.signal.aborted) setPending(undefined);
    }
  }
  return {
    result: result?.key === key ? result.data : undefined,
    error: error?.key === key ? error.message : undefined,
    busy: pending === key && !controller.current?.request.signal.aborted,
    preview,
  };
}
