import { act, render, screen } from "@testing-library/react";
import ArticleAnalysis from "./ArticleAnalysis";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("debounces and ignores stale analysis after a newer draft or unmount", async () => {
  vi.useFakeTimers();
  let resolve: (response: Response) => void = () => {};
  const fetcher = vi.fn(
    (_url: string, _init: RequestInit) =>
      new Promise<Response>((done) => {
        resolve = done;
      }),
  );
  vi.stubGlobal("fetch", fetcher);
  const view = render(<ArticleAnalysis title="題" text="以前" />);
  await act(async () => vi.advanceTimersByTime(400));
  const signal = fetcher.mock.calls[0][1].signal;
  view.rerender(<ArticleAnalysis title="題" text="今の本文" />);
  expect(signal?.aborted).toBe(true);
  await act(async () =>
    resolve(
      new Response(
        JSON.stringify({
          diagnostics: [],
          statistics: { term_count: 99, relation_count: 99 },
        }),
      ),
    ),
  );
  expect(screen.queryByText(/99 用語/u)).not.toBeInTheDocument();
  view.unmount();
  await act(async () => vi.runAllTimers());
  expect(fetcher).toHaveBeenCalledTimes(1);
});
