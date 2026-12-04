import { act, render, screen } from "@testing-library/react";
import ArticleAnalysis from "./ArticleAnalysis";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("passes explicit alias-to-ID bindings and the saved article ID to analysis", async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        diagnostics: [],
        statistics: { term_count: 1, relation_count: 1 },
      }),
    ),
  );
  vi.stubGlobal("fetch", fetcher);
  render(
    <ArticleAnalysis
      title="題"
      text={'@import "本" as A\n{A.概念}'}
      articleId="article"
      imports={[
        {
          alias: "A",
          resource_id: "resource",
          resource_name: "本",
          definitions: [],
        },
      ]}
    />,
  );
  await act(async () => vi.advanceTimersByTime(400));
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({
    imports: [{ alias: "A", resource_id: "resource" }],
    article_id: "article",
  });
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
