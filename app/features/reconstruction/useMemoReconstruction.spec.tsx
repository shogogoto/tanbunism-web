import { act, renderHook } from "@testing-library/react";
import { useMemoReconstruction } from "./useMemoReconstruction";

const memo = { text: "# メモ\n  本文\n", valid: true, warnings: [], lines: [] };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const advance = () => act(() => vi.advanceTimersByTimeAsync(250));
const initial = {
  resource: "source",
  selected: new Set<string>(),
  title: "メモ",
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function view() {
  return renderHook(
    ({ resource, selected, title }) =>
      useMemoReconstruction(resource, selected, title),
    { initialProps: initial },
  );
}

it("debounces checkbox and title changes, skipping empty selections and titles", async () => {
  const fetcher = vi.fn().mockImplementation(async () => json(memo));
  vi.stubGlobal("fetch", fetcher);
  const { result, rerender } = view();
  await advance();
  expect(fetcher).not.toHaveBeenCalled();
  rerender({ ...initial, selected: new Set(["a"]) });
  rerender({ ...initial, selected: new Set(["a", "b"]), title: "新タイトル" });
  expect(result.current.busy).toBe(true);
  await advance();
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({
    selected_ids: ["a", "b"],
    title: "新タイトル",
    include_title: true,
    include_headings: false,
  });
  expect(result.current.result).toEqual(memo);
  rerender({ ...initial, selected: new Set(["b"]) });
  expect(result.current.result).toBeUndefined();
  expect(result.current.preview).toEqual(memo);
  expect(result.current.busy).toBe(true);
  rerender({ ...initial, selected: new Set(["a"]), title: " " });
  expect(result.current.result).toBeUndefined();
  expect(result.current.busy).toBe(false);
  await advance();
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("aborts old work and ignores late responses after source changes and unmount", async () => {
  let finishOld: ((value: Response) => void) | undefined;
  const fetcher = vi
    .fn()
    .mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        finishOld = resolve;
      }),
    )
    .mockImplementation(async () => json(memo));
  vi.stubGlobal("fetch", fetcher);
  const { result, rerender, unmount } = view();
  rerender({ ...initial, selected: new Set(["a"]) });
  await advance();
  rerender({ ...initial, resource: "another", selected: new Set(["b"]) });
  expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);
  expect(result.current.result).toBeUndefined();
  expect(result.current.preview).toBeUndefined();
  await advance();
  expect(result.current.result).toEqual(memo);
  await act(async () => {
    finishOld?.(json({ ...memo, text: "古い本文" }));
  });
  expect(result.current.result).toEqual(memo);
  unmount();
  expect(fetcher.mock.calls[1][1].signal.aborted).toBe(true);
});

it("cancels a pending debounce on clear and unmount", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  const { rerender, unmount } = view();
  rerender({ ...initial, selected: new Set(["a"]) });
  rerender(initial);
  await advance();
  expect(fetcher).not.toHaveBeenCalled();
  rerender({ ...initial, selected: new Set(["a"]) });
  unmount();
  await advance();
  expect(fetcher).not.toHaveBeenCalled();
});

it("reports failures without retrying and preserves selection for another change", async () => {
  const fetcher = vi
    .fn()
    .mockImplementation(async () => json({ detail: "再構成できません" }, 422));
  vi.stubGlobal("fetch", fetcher);
  const { result, rerender } = view();
  rerender({ ...initial, selected: new Set(["a"]) });
  await advance();
  expect(result.current.error).toContain("再構成できません");
  expect(result.current.busy).toBe(false);
  await advance();
  expect(fetcher).toHaveBeenCalledTimes(1);
  rerender({ ...initial, selected: new Set(["a", "b"]) });
  expect(result.current.error).toBeUndefined();
  await advance();
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("reports missing line metadata rather than crashing the preview", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(json({ text: "本文\n", valid: true, warnings: [] })),
  );
  const { result, rerender } = view();
  rerender({ ...initial, selected: new Set(["a"]) });
  await advance();
  expect(result.current.result).toBeUndefined();
  expect(result.current.error).toContain("再構成結果を読み取れません");
});
