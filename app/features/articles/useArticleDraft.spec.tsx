import { act, renderHook } from "@testing-library/react";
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
