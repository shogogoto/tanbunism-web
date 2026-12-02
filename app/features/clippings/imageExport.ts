import { memoImageLayout } from "./imageLayout";

const FONT_FAMILY =
  'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

/** No DOM capture, network, remote images or server storage. */
export async function createMemoPng(text: string, fontSize: number) {
  await document.fonts?.ready;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("このブラウザでは画像を生成できません。");
  context.font = `${fontSize}px ${FONT_FAMILY}`;
  const layout = memoImageLayout(
    text,
    fontSize,
    (line) => context.measureText(line).width,
  );
  canvas.width = layout.width;
  canvas.height = layout.height;
  // Resizing clears the context state, including the font.
  context.font = `${fontSize}px ${FONT_FAMILY}`;
  context.textBaseline = "top";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, layout.width, layout.height);
  context.fillStyle = "#111827";
  layout.lines.forEach((line, index) =>
    context.fillText(
      line,
      layout.padding,
      layout.padding + index * layout.lineHeight,
    ),
  );
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) =>
        result
          ? resolve(result)
          : reject(new Error("PNG画像を生成できませんでした。")),
      "image/png",
    );
  });
  return { blob, width: layout.width, height: layout.height };
}
