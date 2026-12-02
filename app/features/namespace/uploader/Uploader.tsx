import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AuthContext } from "~/features/auth/AuthProvider";
import { notifyNotificationsChanged } from "~/features/notifications/events";
import { Button } from "~/shared/components/ui/button";
import { Progress } from "~/shared/components/ui/progress";
import type { IdentityResolutionBody } from "~/shared/generated/fastAPI.schemas";
import AcceptExtensions from "./AcceptExtensions";
import CustomFileUploader from "./CustomFileUploader";
import { IdentityConflictDialog } from "./IdentityConflictDialog";
import { ImportPreviewRow, type PreviewState } from "./ImportPreviewRow";
import {
  describeUploadError,
  readIdentityConflict,
  uploadedResourceId,
} from "./UploadUnit";
import {
  type UploadHistoryRecord,
  type UploadResult,
  loadUploadHistory,
  saveUploadResult,
} from "./history";
import { saveResourceText } from "./uploadApi";
import { useImportMatch } from "./useImportMatch";
import { fileWithoutTopDirectory } from "./utils";

type Props = {
  refresh?: () => void;
  autoOpenPicker?: boolean;
};

function responseDetail(value: unknown): string {
  if (!value || typeof value !== "object") return String(value ?? "");
  if ("message" in value && typeof value.message === "string") {
    return value.message;
  }
  if (!("detail" in value)) return JSON.stringify(value);
  const detail = (value as { detail?: unknown }).detail;
  if (typeof detail === "string") return detail;
  if (detail && typeof detail === "object" && "message" in detail) {
    return String((detail as { message?: unknown }).message ?? "");
  }
  if (Array.isArray(detail)) {
    return detail
      .map((item) =>
        item && typeof item === "object" && "msg" in item
          ? String(item.msg)
          : JSON.stringify(item),
      )
      .join("\n");
  }
  return JSON.stringify(detail);
}

function mergeResolutions(
  current: IdentityResolutionBody[],
  incoming: IdentityResolutionBody[],
): IdentityResolutionBody[] {
  const keys = new Set(
    incoming.map(
      (resolution) => `${resolution.kind ?? "sentence"}:${resolution.original}`,
    ),
  );
  return [
    ...current.filter(
      (resolution) =>
        !keys.has(`${resolution.kind ?? "sentence"}:${resolution.original}`),
    ),
    ...incoming,
  ];
}

export default function Uploader({ refresh, autoOpenPicker = false }: Props) {
  const [files, setFiles] = useState<File[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [force, setForce] = useState(false);
  const [hideUnchanged, setHideUnchanged] = useState(true);
  const auth = useContext(AuthContext);
  const matching = useImportMatch(files, force, auth?.user?.uid);
  const [successCount, setSuccessCount] = useState(0);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [results, setResults] = useState<Record<number, UploadResult>>({});
  const [history, setHistory] = useState<UploadHistoryRecord[]>([]);
  const [previews, setPreviews] = useState<Record<number, PreviewState>>({});
  const [processing, setProcessing] = useState<{
    position: number;
    total: number;
  } | null>(null);
  const [conflictOpenIndex, setConflictOpenIndex] = useState<number | null>(
    null,
  );

  const [exts, setExts] = useState<string[]>([".txt", ".md", ".kn", ".tb"]);

  const paths = useMemo(
    () => files?.map((file) => file.webkitRelativePath || file.name) ?? [],
    [files],
  );

  const recentPaths = useMemo(() => {
    const roots = history
      .filter((record) => record.ok)
      .map((record) => record.path.split("/")[0])
      .filter(Boolean);
    return [...new Set(roots)];
  }, [history]);

  useEffect(() => {
    setHistory(loadUploadHistory());
  }, []);

  const handleResult = useCallback(
    (index: number, result: UploadResult) => {
      setResults((previous) => ({ ...previous, [index]: result }));
      if (result.ok) setSuccessCount((previous) => previous + 1);
      const path = paths[index];
      const file = files?.[index];
      if (path && file) {
        setHistory((previous) =>
          saveUploadResult(previous, file, path, result),
        );
      }
    },
    [files, paths],
  );

  const sendableIndices = useMemo(
    () =>
      files
        ?.map((_, index) => index)
        .filter((index) => matching.matches[index]?.status !== "unchanged")
        .filter((index) => !results[index] || results[index].retryable) ?? [],
    [files, results, matching.matches],
  );

  const selectFiles = useCallback((selectedFiles: File[] | null) => {
    setFiles(selectedFiles);
    setError(null);
    setProgress(0);
    setUploadingIndex(null);
    setProcessing(null);
    setPreviews({});
    setConflictOpenIndex(null);
    setResults({});
    setSuccessCount(0);
  }, []);

  async function resolveImportConflict(
    index: number,
    incoming: IdentityResolutionBody[],
  ) {
    const current = previews[index];
    if (!current || current.status !== "conflict") return;
    const resolutions = mergeResolutions(current.resolutions, incoming);
    setPreviews((previous) => ({
      ...previous,
      [index]: { ...current, isResolving: true, error: undefined },
    }));
    const result = await importFile(index, resolutions);
    if (result.ok) {
      handleResult(index, result);
      setPreviews((previous) => {
        const next = { ...previous };
        delete next[index];
        return next;
      });
      setConflictOpenIndex(null);
      refresh?.();
      return;
    }
    handleResult(index, result);
    setPreviews((previous) => {
      const next = previous[index];
      if (next?.status === "conflict") return previous;
      return {
        ...previous,
        [index]: {
          status: "error",
          message: result.message ?? "取り込みに失敗しました。",
          details: result.details,
          resolutions,
        },
      };
    });
  }

  async function importFile(
    index: number,
    resolutions: IdentityResolutionBody[] = [],
  ): Promise<UploadResult> {
    const source = files?.[index];
    if (!source) {
      return {
        ok: false,
        message: "ファイルを読み取れませんでした。",
        retryable: false,
      };
    }
    const file = fileWithoutTopDirectory(source);
    try {
      const response = await saveResourceText(
        {
          txt: await file.text(),
          path: file.name.split("/"),
          identity_resolutions: resolutions,
          ...(force ? { force: true } : {}),
        },
        { credentials: "include" },
      );
      if (response.status === 200) {
        return {
          ok: true,
          retryable: false,
          skipped: !response.data.changed,
          resourceId: uploadedResourceId(response.data),
        };
      }
      const conflict = readIdentityConflict(response.data);
      if (conflict) {
        setPreviews((previous) => ({
          ...previous,
          [index]: { status: "conflict", conflict, resolutions },
        }));
        setConflictOpenIndex((current) => current ?? index);
        return {
          ok: false,
          message: "更新内容の確認が必要です。",
          details: conflict.message,
          retryable: false,
        };
      }
      const detail = responseDetail(response.data);
      return { ok: false, ...describeUploadError(response.status, detail) };
    } catch (cause) {
      return {
        ok: false,
        ...describeUploadError(
          undefined,
          cause instanceof Error ? cause.message : undefined,
        ),
      };
    }
  }

  async function runImports(indices: number[]) {
    if (indices.length === 0) return;
    setError(null);
    setProgress(0);
    for (const [position, index] of indices.entries()) {
      setUploadingIndex(index);
      setProcessing({ position: position + 1, total: indices.length });
      const resolutions = previews[index]?.resolutions ?? [];
      setPreviews((previous) => ({
        ...previous,
        [index]: { status: "checking", resolutions },
      }));
      const result = await importFile(index, resolutions);
      handleResult(index, result);
      setProgress(((position + 1) / indices.length) * 100);
    }
    setUploadingIndex(null);
    setProcessing(null);
    refresh?.();
    void notifyImportComplete(indices.length);
  }

  async function handleSubmit() {
    if (!files || matching.checking || sendableIndices.length === 0) return;
    await runImports(sendableIndices);
  }

  function retryFailed() {
    const failed =
      files
        ?.map((_, index) => index)
        .filter((index) => results[index]?.retryable) ?? [];
    if (failed.length === 0) return;
    void runImports(failed);
  }

  const isUploading = uploadingIndex !== null;
  const unchangedCount = Object.values(matching.matches).filter(
    (match) => match.status === "unchanged",
  ).length;
  const sendableCount = sendableIndices.length;
  const conflictCount = sendableIndices.filter(
    (index) => previews[index]?.status === "conflict",
  ).length;
  const activeConflict =
    conflictOpenIndex === null ? undefined : previews[conflictOpenIndex];

  function handlePrimaryAction() {
    const firstConflict = sendableIndices.find(
      (index) => previews[index]?.status === "conflict",
    );
    if (firstConflict !== undefined) {
      setConflictOpenIndex(firstConflict);
      return;
    }
    void handleSubmit();
  }

  return (
    <div className="w-full px-5 pb-5 sm:px-6 sm:pb-6">
      <section
        aria-label="import操作"
        className="sticky top-0 z-10 space-y-4 border-b bg-background py-5 sm:py-6"
      >
        <div>
          <h2 className="text-lg font-semibold">インポート</h2>
          <p className="text-sm text-muted-foreground">
            解析に成功したファイルは、そのまま取り込みます。競合だけ確認が必要です。
          </p>
        </div>
        <fieldset
          disabled={
            isUploading ||
            (activeConflict?.status === "conflict" &&
              activeConflict.isResolving)
          }
        >
          <details className="group rounded-md border px-4 py-3 text-sm">
            <summary className="cursor-pointer select-none font-medium">
              対象: {exts.join(" / ")}
            </summary>
            <div className="pt-3">
              <AcceptExtensions exts={exts} setExts={setExts} compact />
            </div>
          </details>
        </fieldset>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={force}
            disabled={
              isUploading ||
              (activeConflict?.status === "conflict" &&
                activeConflict.isResolving)
            }
            onChange={(event) => {
              setForce(event.target.checked);
              setResults({});
              setPreviews({});
              setConflictOpenIndex(null);
              setSuccessCount(0);
              setProgress(0);
            }}
            className="mt-1"
          />
          <span>
            強制再解析
            <span className="block text-xs text-muted-foreground">
              同じ内容でもキャッシュを使わず、既存の単文・クイズを引き継いで関係を更新します。
            </span>
          </span>
        </label>
        <fieldset
          disabled={
            isUploading ||
            (activeConflict?.status === "conflict" &&
              activeConflict.isResolving)
          }
        >
          <CustomFileUploader
            autoOpen={autoOpenPicker}
            acceptExt={exts}
            recentPaths={recentPaths}
            setFiles={selectFiles}
          />
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={hideUnchanged}
            onChange={(event) => setHideUnchanged(event.target.checked)}
          />
          変更なしを非表示
        </label>
        {matching.error && (
          <p className="text-sm text-muted-foreground">
            事前照合できなかったため、通常の取り込みで確認します。
          </p>
        )}
        {!matching.checking && files && (
          <p className="text-sm text-muted-foreground">
            変更なし {unchangedCount}件 · 取り込み対象 {sendableCount}件
          </p>
        )}
        <div className="space-y-2">
          <Button
            data-page-enter-action
            onClick={handlePrimaryAction}
            disabled={
              isUploading || matching.checking || !files || sendableCount === 0
            }
          >
            {matching.checking
              ? "変更を照合中…"
              : isUploading
                ? "取り込み中…"
                : sendableCount > 0
                  ? conflictCount > 0
                    ? `${conflictCount}件の競合を確認してください`
                    : `${sendableCount}件を解析して取り込む`
                  : "送信対象はありません"}
          </Button>
          {isUploading && processing && uploadingIndex !== null && (
            <output
              className="block space-y-2"
              aria-live="polite"
              aria-label={`取り込み中: ${paths[uploadingIndex]}`}
            >
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <p
                  className="min-w-0 truncate font-medium"
                  title={paths[uploadingIndex]}
                >
                  {paths[uploadingIndex]}
                </p>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {processing.position} / {processing.total}
                </span>
              </div>
              <Progress value={progress} className="w-full" />
            </output>
          )}
          {files && !isUploading && successCount > 0 && (
            <p className="text-sm">
              取り込み済み {successCount} / {files.length - unchangedCount}
            </p>
          )}
        </div>
      </section>
      <div className="space-y-4 pt-4">
        {files && files.length > 0 && (
          <ul
            aria-label="import対象"
            className="divide-y rounded-md border text-sm"
          >
            {files.map((file, index) => (
              <li
                key={`${file.name}-${index}`}
                hidden={
                  hideUnchanged &&
                  (results[index]?.ok
                    ? results[index].skipped
                    : matching.matches[index]?.status === "unchanged")
                }
              >
                <ImportPreviewRow
                  path={paths[index] ?? file.name}
                  state={previews[index]}
                  result={results[index]}
                  match={matching.matches[index]}
                  onOpenConflict={() => setConflictOpenIndex(index)}
                />
              </li>
            ))}
          </ul>
        )}
        {files &&
          !isUploading &&
          Object.values(results).some((result) => !result.ok) && (
            <div className="space-y-2 rounded-md border border-destructive/40 p-3 text-sm">
              <p className="font-medium">失敗したファイルがあります</p>
              <p>
                ファイルパスを確認し、内容を修正したファイルを同じ場所から選び直してください。通信エラーだけは再送できます。
              </p>
              {Object.values(results).some((result) => result.retryable) && (
                <Button variant="outline" onClick={retryFailed}>
                  通信エラーのファイルだけ再送
                </Button>
              )}
            </div>
          )}
        {history.some((record) => !record.ok) && !files && (
          <p className="text-sm text-muted-foreground">
            前回失敗したパス（フォルダを選び直すと再送できます）:{" "}
            {history
              .filter((record) => !record.ok)
              .map((record) => record.path)
              .join(", ")}
          </p>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
      {conflictOpenIndex !== null && activeConflict?.status === "conflict" && (
        <IdentityConflictDialog
          key={JSON.stringify(activeConflict.conflict.conflicts)}
          conflict={activeConflict.conflict}
          filePath={paths[conflictOpenIndex] ?? ""}
          open
          isSubmitting={activeConflict.isResolving}
          submitError={activeConflict.error}
          onOpenChange={(open) => {
            if (!open) setConflictOpenIndex(null);
          }}
          onResolve={(resolutions) =>
            resolveImportConflict(conflictOpenIndex, resolutions)
          }
        />
      )}
    </div>
  );
}

export async function notifyImportComplete(count: number) {
  notifyNotificationsChanged();
  const body = `${count}件のファイルの処理が完了しました。`;
  toast.success(body);
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    document.visibilityState === "visible" ||
    !("Notification" in window) ||
    Notification.permission !== "granted" ||
    !("serviceWorker" in navigator)
  ) {
    return;
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.showNotification("インポートが完了しました", {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: "tanbunism-resource-import",
      data: { url: "/import" },
    });
  } catch {
    // トーストは表示済みなので、OS通知の失敗は取り込み結果に影響させない。
  }
}
