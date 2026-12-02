import { useEffect, useId, useState } from "react";
import { Button } from "~/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/shared/components/ui/dialog";
import { NativeSelect } from "~/shared/components/ui/native-select";
import { createMemoPng } from "./imageExport";
import { memoImageFilename } from "./imageLayout";

export default function ImageClipping({
  text,
  title,
  disabled = false,
  size = "default",
}: {
  text?: string;
  title: string;
  disabled?: boolean;
  size?: "default" | "sm";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size={size}
        variant="outline"
        disabled={disabled || !text?.trim()}
        onClick={() => setOpen(true)}
      >
        画像
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-4xl">
          {open && (
            <ClippingImagePanel
              text={text ?? ""}
              title={title}
              disabled={disabled}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ClippingImagePanel({
  text,
  title,
  disabled,
}: { text: string; title: string; disabled: boolean }) {
  const [fontSize, setFontSize] = useState(24);
  const fontSizeId = useId();
  const key = JSON.stringify([text, fontSize]);
  const [response, setResponse] = useState<{
    key: string;
    image?: { url: string; width: number; height: number };
    error?: string;
  }>();
  useEffect(() => {
    if (disabled) return;
    let cancelled = false;
    let url: string | undefined;
    const timer = setTimeout(async () => {
      try {
        const { blob, width, height } = await createMemoPng(text, fontSize);
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setResponse({ key, image: { url, width, height } });
      } catch (cause) {
        if (!cancelled)
          setResponse({
            key,
            error:
              cause instanceof Error
                ? cause.message
                : "画像を生成できませんでした。",
          });
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [key, text, fontSize, disabled]);
  const current = !disabled && response?.key === key ? response : undefined;
  const image = current?.image;
  return (
    <>
      <DialogHeader>
        <DialogTitle>切り抜きを画像にする</DialogTitle>
        <DialogDescription>
          単文の行とインデントを保ったPNGを作ります。画像はサーバーに送信しません。
        </DialogDescription>
      </DialogHeader>
      <label htmlFor={fontSizeId} className="flex items-center gap-3 text-sm">
        文字サイズ
        <NativeSelect
          id={fontSizeId}
          aria-label="画像の文字サイズ"
          className="w-24"
          value={fontSize}
          onChange={(event) => setFontSize(Number(event.target.value))}
        >
          {[16, 20, 24, 28, 32, 36, 40].map((value) => (
            <option key={value} value={value}>
              {value}px
            </option>
          ))}
        </NativeSelect>
      </label>
      {current?.error && (
        <p role="alert" className="text-sm text-destructive">
          {current.error}
        </p>
      )}
      {!current && <output>画像を生成中…</output>}
      {image && (
        <>
          <output className="text-sm text-muted-foreground">
            {image.width} × {image.height} px
          </output>
          <div className="min-h-0 max-h-[50dvh] overflow-auto rounded-md border bg-muted p-2">
            <img
              src={image.url}
              width={image.width}
              height={image.height}
              className="max-w-none"
              alt="切り抜きの画像プレビュー"
            />
          </div>
        </>
      )}
      <p className="text-xs text-muted-foreground">
        長い行は横スクロールして確認できます。文字が細かくなる場合は、切り抜く内容を減らしてください。
      </p>
      <div className="flex justify-end border-t pt-3">
        {image ? (
          <Button asChild>
            <a href={image.url} download={memoImageFilename(title)}>
              PNGを保存
            </a>
          </Button>
        ) : (
          <Button disabled>PNGを保存</Button>
        )}
      </div>
    </>
  );
}
