import useSWR from "swr";
import QuizPreviewPrompt from "~/features/quiz/QuizPreviewPrompt";
import type { ReadableQuiz } from "~/features/quiz/api";
import { quizOptionLabel } from "~/features/quiz/relationPresentation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/shared/components/ui/dialog";
import { bookmarkRequest } from "./api";

export default function BookmarkedQuiz({
  quizId,
  userId,
  onClose,
}: { quizId: string; userId: string; onClose: () => void }) {
  const { data, error, isLoading } = useSWR(
    ["bookmarked-quiz", userId, quizId],
    () => bookmarkRequest<ReadableQuiz>(`/quiz/${encodeURIComponent(quizId)}`),
    { errorRetryCount: 0 },
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>ブックマークしたクイズ</DialogTitle>
          <DialogDescription>
            保存したクイズと正解を確認できます。
          </DialogDescription>
        </DialogHeader>
        {isLoading && <output>クイズを読み込み中…</output>}
        {error && (
          <p role="alert">
            {error instanceof Error ? error.message : "取得できませんでした。"}
          </p>
        )}
        {data && (
          <div className="space-y-4">
            <QuizPreviewPrompt
              quiz={data}
              showCorrectAnswer
              allowDetails={false}
            />
            <ul className="divide-y rounded-md border">
              {Object.entries(data.options).map(([id, option]) => (
                <li key={id} className="p-3 text-sm break-words">
                  {quizOptionLabel(data, option)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
