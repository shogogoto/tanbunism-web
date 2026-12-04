import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import ArticleSearch from "./ArticleSearch";

afterEach(() => vi.unstubAllGlobals());
const item = {
  uid: "article",
  title: "公開の考察",
  author_name: "著者",
  published_at: 1000,
};
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status });

it("searches public articles without a persistent cache and requests the next page", async () => {
  const fetcher = vi.fn(async (url: string) =>
    json(
      new URL(url).searchParams.get("offset") === "0"
        ? { data: [item], has_more: true }
        : { data: [], has_more: false },
    ),
  );
  vi.stubGlobal("fetch", fetcher);
  render(
    <MemoryRouter>
      <ArticleSearch query="{必然}的" />
    </MemoryRouter>,
  );
  expect(await screen.findByRole("link", { name: item.title })).toHaveAttribute(
    "href",
    "/articles/article",
  );
  expect(new URL(fetcher.mock.calls[0][0]).searchParams.get("q")).toBe(
    "{必然}的",
  );
  await userEvent.setup().click(screen.getByRole("button", { name: "次へ" }));
  expect(
    await screen.findByText("該当する公開記事はありません。"),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "次へ" })).toBeDisabled();
  expect(new URL(fetcher.mock.calls[1][0]).searchParams.get("offset")).toBe(
    "20",
  );
});

it("retries reads only when explicitly requested and ignores obsolete responses", async () => {
  let complete: (response: Response) => void = () => {};
  const fetcher = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          complete = resolve;
        }),
    )
    .mockResolvedValueOnce(json({ detail: "取得失敗" }, 503))
    .mockResolvedValueOnce(json({ data: [item], has_more: false }));
  vi.stubGlobal("fetch", fetcher);
  const view = render(
    <MemoryRouter>
      <ArticleSearch key="old" query="古い検索" />
    </MemoryRouter>,
  );
  view.rerender(
    <MemoryRouter>
      <ArticleSearch key="new" query="新しい検索" />
    </MemoryRouter>,
  );
  await screen.findByRole("alert");
  complete(json({ data: [{ ...item, title: "古い結果" }], has_more: false }));
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  expect(screen.queryByText("古い結果")).not.toBeInTheDocument();
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "再読み込み" }));
  expect(await screen.findByRole("link", { name: item.title })).toBeVisible();
});
