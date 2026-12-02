import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fileMetadata,
  matchImportFiles,
  resourceTextHash,
} from "./importMatch";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("~/shared/lib/requestJson", () => ({
  API_BASE_URL: "https://example.com",
  requestJson: request,
}));

describe("import preflight", () => {
  beforeEach(() => request.mockReset());
  it.each([
    ["", "7252660547403494068"],
    ["# title\n  sentence", "3128711207379081418"],
    ["用語😀\r\n", "7960586124151795791"],
  ])("matches Python resource_text_hash: %s", (text, expected) => {
    expect(resourceTextHash(text)).toBe(expected);
  });

  it("sends metadata only and preserves folder/title identity", async () => {
    const file = new File(["# title\n## heading\n  body\n"], "memo.tb");
    Object.defineProperty(file, "webkitRelativePath", {
      value: "notes/books/memo.tb",
    });
    const metadata = await fileMetadata(file, 0);
    expect(metadata).toMatchObject({
      title: "# title",
      path: ["books", "memo.tb"],
      heading_count: 1,
    });
    request.mockResolvedValue([{ index: 0, status: "new", resource_id: null }]);
    expect(
      await matchImportFiles([file], new AbortController().signal),
    ).toEqual({ 0: { index: 0, status: "new", resource_id: null } });
    const init = request.mock.calls[0][1];
    expect(JSON.parse(init.body)).toEqual({ files: [metadata] });
    expect(init.cache).toBe("no-store");
    expect(init.body).not.toContain("body");
  });

  it("never skips duplicate titles or malformed responses", async () => {
    const file = new File(["# title\n  body"], "memo.tb");
    request.mockResolvedValue([
      { index: 0, status: "unchanged", resource_id: null },
    ]);
    await expect(
      matchImportFiles([file, file], new AbortController().signal),
    ).rejects.toThrow();
    expect(
      JSON.parse(request.mock.calls[0][1].body).files.every(
        (item: { title: null }) => item.title === null,
      ),
    ).toBe(true);
  });

  it("does not send an aborted selection", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      matchImportFiles([new File(["# title"], "memo.tb")], controller.signal),
    ).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });
});
