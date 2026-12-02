import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "~/shared/components/ui/button";

export function formatClippingCopy(text: string): string {
  return `--------\n${text.trimEnd()}\n--------`;
}

/** Copy decoration is presentation only; never change the stored snapshot. */
export default function CopyClipping({
  text,
  disabled = false,
  size = "default",
}: { text?: string; disabled?: boolean; size?: "default" | "sm" }) {
  return (
    <Button
      variant="outline"
      size={size}
      title="区切り線付きで投稿用にコピー"
      disabled={disabled || !text}
      onClick={async () => {
        if (!text) return;
        try {
          await navigator.clipboard.writeText(formatClippingCopy(text));
          toast.success("コピーしました");
        } catch {
          toast.error(
            "コピーできませんでした。本文を選択してコピーしてください。",
          );
        }
      }}
    >
      <Copy className="size-4" />
      コピー
    </Button>
  );
}
