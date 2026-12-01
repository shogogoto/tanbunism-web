import { Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "~/shared/components/ui/button";

export function formatClippingCopy(text: string, framed: boolean): string {
  return framed ? `--------\n${text.trimEnd()}\n--------` : text;
}

/** Copy decoration is presentation only; never change the stored snapshot. */
export default function CopyClipping({
  text,
  disabled = false,
}: { text?: string; disabled?: boolean }) {
  const [framed, setFramed] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={framed}
          onChange={(event) => setFramed(event.target.checked)}
        />
        区切り線を付けてコピー
      </label>
      <Button
        variant="outline"
        disabled={disabled || !text}
        onClick={async () => {
          if (!text) return;
          try {
            await navigator.clipboard.writeText(
              formatClippingCopy(text, framed),
            );
            setError(undefined);
            toast.success("コピーしました");
          } catch {
            setError(
              "コピーできませんでした。本文を選択してコピーしてください。",
            );
          }
        }}
      >
        <Copy className="size-4" />
        コピー
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
