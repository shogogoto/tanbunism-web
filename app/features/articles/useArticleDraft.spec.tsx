import { act, renderHook } from "@testing-library/react";
import type { Article } from "./api";
import { useArticleDraft } from "./useArticleDraft";

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
afterEach(() => vi.unstubAllGlobals());

it("reuses the creation id only for an explicit retry of the same draft", async () => {
  const fetcher = vi.fn().mockRejectedValue(new Error("通信失敗"));
  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(() =>
    useArticleDraft(undefined, vi.fn(), vi.fn()),
  );
  await act(async () => result.current.save());
  expect(result.current.error).toBe("通信失敗");
  expect(fetcher).toHaveBeenCalledTimes(1);
  const first = JSON.parse(fetcher.mock.calls[0][1].body);
  await act(async () => result.current.save());
  expect(JSON.parse(fetcher.mock.calls[1][1].body).uid).toBe(first.uid);
  act(() => result.current.setText("変更した下書き"));
  await act(async () => result.current.save());
  expect(JSON.parse(fetcher.mock.calls[2][1].body).uid).not.toBe(first.uid);
});

const stored: Article = {
  uid: "article",
  title: "題",
  text: "本文",
  sources: [],
  revision: 1,
  created: 0,
  updated: 0,
};

it("uses revision for publication and the next save without publishing unsaved text", async () => {
  const fetcher = vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        ...stored,
        revision: 2,
        published_revision: 2,
        published_at: 1000,
      }),
    ),
  );
  vi.stubGlobal("fetch", fetcher);
  const onSaved = vi.fn();
  const { result } = renderHook(() =>
    useArticleDraft(stored, onSaved, vi.fn()),
  );
  act(() => result.current.setText("未保存"));
  await act(async () => result.current.setPublication(true));
  expect(fetcher).not.toHaveBeenCalled();
  act(() => result.current.setText("本文"));
  await act(async () => result.current.setPublication(true));
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({ revision: 1 });
  expect(result.current.stored?.published_revision).toBe(2);
  expect(result.current.dirty).toBe(false);
  act(() => result.current.setText("次の下書き"));
  fetcher.mockResolvedValue(
    new Response(
      JSON.stringify({
        ...stored,
        text: "次の下書き",
        revision: 3,
        published_revision: 2,
        published_at: 1000,
      }),
    ),
  );
  await act(async () => result.current.save());
  expect(JSON.parse(fetcher.mock.calls[1][1].body).revision).toBe(2);
  expect(result.current.stored?.published_revision).toBe(2);
});

it("preserves unsaved content and reports withdrawal failures without automatically retrying", async () => {
  const fetcher = vi.fn().mockRejectedValue(new Error("通信失敗"));
  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(() =>
    useArticleDraft(
      { ...stored, published_revision: 1, published_at: 1000 },
      vi.fn(),
      vi.fn(),
    ),
  );
  act(() => result.current.setText("保持する下書き"));
  await act(async () => result.current.setPublication(false));
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher.mock.calls[0][0]).toContain("/article/publication?revision=1");
  expect(fetcher.mock.calls[0][1].method).toBe("DELETE");
  expect(result.current.error).toBe("通信失敗");
  expect(result.current.text).toBe("保持する下書き");
  expect(result.current.stored?.published_at).toBe(1000);
});

it("prevents duplicate in-flight writes and ignores a result after unmount", async () => {
  let resolve: (response: Response) => void = () => {};
  const fetcher = vi.fn(
    () =>
      new Promise<Response>((done) => {
        resolve = done;
      }),
  );
  vi.stubGlobal("fetch", fetcher);
  const onSaved = vi.fn();
  const { result, unmount } = renderHook(() =>
    useArticleDraft(undefined, onSaved, vi.fn()),
  );
  let pending: Promise<void> | undefined;
  act(() => {
    pending = result.current.save();
    void result.current.save();
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
  unmount();
  resolve(
    new Response(
      JSON.stringify({
        uid: "id",
        title: "保存",
        text: "",
        sources: [],
        revision: 1,
        created: 0,
        updated: 0,
      }),
    ),
  );
  await pending;
  expect(onSaved).not.toHaveBeenCalled();
});
