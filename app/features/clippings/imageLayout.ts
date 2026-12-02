/** Export layout is independent of viewport size and never wraps a sentence. */
export const MIN_IMAGE_FONT_SIZE = 16;
export const MAX_IMAGE_FONT_SIZE = 40;
const MAX_SIDE = 4096;
const MAX_PIXELS = 4 * 1024 * 1024;

export function memoImageLayout(
  text: string,
  fontSize: number,
  measure: (line: string) => number,
) {
  if (!text.trim()) throw new Error("画像にする本文がありません。");
  if (
    !Number.isInteger(fontSize) ||
    fontSize < MIN_IMAGE_FONT_SIZE ||
    fontSize > MAX_IMAGE_FONT_SIZE
  )
    throw new Error("文字サイズは16〜40で指定してください。");
  const tooLarge = () =>
    new Error(
      "画像が大きすぎます。切り抜く単文を減らすか、文字サイズを小さくしてください。",
    );
  if (text.length > 64000) throw tooLarge();
  const lines = text
    .replace(/\r\n?/gu, "\n")
    .split("\n")
    .map((line) => line.replace(/\t/gu, "    "));
  if (lines.at(-1) === "") lines.pop();
  const padding = 40;
  const lineHeight = Math.ceil(fontSize * 1.6);
  const height = padding * 2 + lines.length * lineHeight;
  if (height > MAX_SIDE) throw tooLarge();
  let longest = 0;
  for (const line of lines) {
    const width = measure(line);
    if (!Number.isFinite(width) || width < 0)
      throw new Error("文字の幅を取得できませんでした。");
    longest = Math.max(longest, width);
  }
  const width = Math.max(360, Math.ceil(longest) + padding * 2);
  if (width > MAX_SIDE || width * height > MAX_PIXELS) throw tooLarge();
  return { lines, fontSize, lineHeight, padding, width, height };
}

export function memoImageFilename(title: string): string {
  const name = title
    .replace(/[^\p{L}\p{N}._ -]/gu, "_")
    .trim()
    .replace(/^\.+/u, "")
    .slice(0, 80);
  return `${name || "切り抜き"}.png`;
}
