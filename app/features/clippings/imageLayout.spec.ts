import { memoImageFilename, memoImageLayout } from "./imageLayout";

const measure = (line: string) => line.length * 20;

it("keeps sentences and indentation without wrapping and normalizes line endings", () => {
  const layout = memoImageLayout(
    "用語: 本文\r\n\t-> 長い単文\r\n\n次の単文\n",
    24,
    measure,
  );
  expect(layout.lines).toEqual([
    "用語: 本文",
    "    -> 長い単文",
    "",
    "次の単文",
  ]);
  expect(layout.height).toBe(80 + 4 * 39);
  expect(layout.width).toBe(360);
});

it("sizes the image to the longest whole line", () => {
  expect(memoImageLayout("あ".repeat(40), 20, measure).width).toBe(880);
});

it.each(["", " \n\t"])("rejects empty text %j", (text) => {
  expect(() => memoImageLayout(text, 24, measure)).toThrow("本文がありません");
});

it.each([0, 15, 41, 20.5, Number.NaN])(
  "rejects invalid font size %s",
  (size) => {
    expect(() => memoImageLayout("本文", size, measure)).toThrow("文字サイズ");
  },
);

it("rejects excessive width, height, text length and total pixels without truncating", () => {
  for (const text of [
    "あ".repeat(210),
    "本文\n".repeat(120),
    "あ".repeat(64001),
    Array(75).fill("あ".repeat(100)).join("\n"),
  ]) {
    expect(() => memoImageLayout(text, 24, measure)).toThrow("大きすぎます");
  }
});

it.each([Number.NaN, Number.POSITIVE_INFINITY, -1])(
  "rejects invalid measurement %s",
  (width) => {
    expect(() => memoImageLayout("本文", 24, () => width)).toThrow("文字の幅");
  },
);

it("creates safe filenames while keeping Japanese titles", () => {
  expect(memoImageFilename("数の現象学")).toBe("数の現象学.png");
  expect(memoImageFilename("../a/b:*?")).not.toMatch(/[/:*?]/u);
  expect(memoImageFilename("...")).toBe("切り抜き.png");
});
