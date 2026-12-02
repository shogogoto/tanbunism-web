import { createMemoPng } from "./imageExport";

afterEach(() => vi.restoreAllMocks());

function mockCanvas() {
  const context = {
    font: "",
    textBaseline: "",
    fillStyle: "",
    measureText: vi.fn((line: string) => ({ width: line.length * 24 })),
    fillRect: vi.fn(),
    fillText: vi.fn(),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  const encode = vi
    .spyOn(HTMLCanvasElement.prototype, "toBlob")
    .mockImplementation((callback) =>
      callback(new Blob(["png"], { type: "image/png" })),
    );
  return { context, encode };
}

it("paints a white PNG with full, indented lines", async () => {
  const { context, encode } = mockCanvas();
  const result = await createMemoPng("用語: 本文\n  -> 帰結\n", 24);
  expect(result.blob.type).toBe("image/png");
  expect(context.fillRect).toHaveBeenCalledWith(
    0,
    0,
    result.width,
    result.height,
  );
  expect(context.fillText.mock.calls).toEqual([
    ["用語: 本文", 40, 40],
    ["  -> 帰結", 40, 79],
  ]);
  expect(context.font).toContain("24px");
  expect(encode).toHaveBeenCalledWith(expect.any(Function), "image/png");
});

it("reports unavailable Canvas and encoding failures", async () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  await expect(createMemoPng("本文", 24)).rejects.toThrow("このブラウザ");
  const { encode } = mockCanvas();
  encode.mockImplementation((callback) => callback(null));
  await expect(createMemoPng("本文", 24)).rejects.toThrow("PNG画像");
});
