import { useEffect, useState } from "react";
import { API_BASE_URL, requestJson } from "~/shared/lib/requestJson";

export type ReconstructedMemo = {
  text: string;
  warnings: string[];
  valid: boolean;
  lines: { text: string; source_id: string | null }[];
};

const PREVIEW_DELAY_MS = 250;

/** Read-only automatic preview. Only the current selection can be copied or saved. */
export function useMemoReconstruction(
  resourceId: string,
  selected: ReadonlySet<string>,
  title: string,
  includeTitle = true,
  includeHeadings = false,
) {
  const key = JSON.stringify({
    resourceId,
    selected_ids: [...selected].sort(),
    title,
    include_title: includeTitle,
    include_headings: includeHeadings,
  });
  const eligible = selected.size > 0 && !!title.trim();
  const [response, setResponse] = useState<{
    key: string;
    resourceId: string;
    data?: ReconstructedMemo;
    error?: string;
  }>();

  useEffect(() => {
    if (!eligible) return;
    const { resourceId, ...body } = JSON.parse(key);
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await requestJson<ReconstructedMemo>(
          `${API_BASE_URL}/resource/${encodeURIComponent(resourceId)}/reconstruction`,
          {
            method: "POST",
            cache: "no-store",
            signal: request.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          },
          { errorMessage: "メモを再構成できませんでした。" },
        );
        if (!Array.isArray(data.lines))
          throw new Error(
            "再構成結果を読み取れません。サーバーの更新後にもう一度お試しください。",
          );
        if (!request.signal.aborted) setResponse({ key, resourceId, data });
      } catch (cause) {
        if (!request.signal.aborted)
          setResponse({
            key,
            resourceId,
            error:
              cause instanceof Error
                ? cause.message
                : "メモを再構成できませんでした。",
          });
      }
    }, PREVIEW_DELAY_MS);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [key, eligible]);

  const current = eligible && response?.key === key ? response : undefined;
  return {
    result: current?.data,
    preview:
      eligible && response?.resourceId === resourceId
        ? response.data
        : undefined,
    error: current?.error,
    busy: eligible && !current,
  };
}
