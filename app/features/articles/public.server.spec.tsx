import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { loader, meta } from "~/routes/article-public";
import { loader as listLoader } from "~/routes/articles-public";
import PublicArticleView from "./PublicArticleView";
import { loadPublicArticle } from "./public.server";

const article = {
  uid: "published",
  title: "公開タイトル",
  text: "知識の再構成\n  -> 自分の考察\n<script>alert(1)</script>",
  author_name: "著者",
  author_username: "writer",
  published_at: 1000,
};
afterEach(() => vi.unstubAllGlobals());

it("renders title and escaped full text into HTML without requiring authentication or JavaScript", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify(article)));
  vi.stubGlobal("fetch", fetcher);
  const data = await loader({
    params: { id: "published" },
    request: new Request("https://tanbunism.com/articles/published"),
  } as Parameters<typeof loader>[0]);
  expect(fetcher.mock.calls[0][0]).toMatch(/\/articles\/public\/published$/);
  expect(fetcher.mock.calls[0][1]).toMatchObject({
    credentials: "omit",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  const metadata = meta({ loaderData: data } as Parameters<typeof meta>[0]);
  expect(metadata).toContainEqual({ title: "公開タイトル | Tanbunism" });
  expect(metadata).toContainEqual({
    tagName: "link",
    rel: "canonical",
    href: "https://tanbunism.com/articles/published",
  });
  const html = renderToString(
    <MemoryRouter>
      <PublicArticleView article={data.article} />
    </MemoryRouter>,
  );
  expect(html).toContain("知識の再構成");
  expect(html).toContain("自分の考察");
  expect(html).not.toContain("<script>");
  expect(html).not.toContain("alert(1)");
  render(
    <MemoryRouter>
      <PublicArticleView article={article} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { name: article.title })).toBeVisible();
  expect(screen.getByRole("link", { name: "著者" })).toHaveAttribute(
    "href",
    "/user/writer",
  );
});

it.each([404, 422, 500, 401])(
  "maps API status %s to a non-indexable error response",
  async (status) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("error", { status })),
    );
    await expect(
      loadPublicArticle("private", new AbortController().signal),
    ).rejects.toMatchObject({
      status: status === 404 || status === 422 ? 404 : 503,
    });
    expect(
      meta({ loaderData: undefined } as Parameters<typeof meta>[0]),
    ).toContainEqual({ name: "robots", content: "noindex" });
  },
);

it("excludes import directives from the public search-engine description", () => {
  const metadata = meta({
    loaderData: {
      article: { ...article, text: '@import "出典" as A\n\n考察の本文' },
      canonical: "https://tanbunism.com/articles/published",
    },
  } as Parameters<typeof meta>[0]);
  expect(metadata).toContainEqual({
    name: "description",
    content: "考察の本文",
  });
});

it("uses a real service error rather than pretending missing content when the API fails", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValue(new Error("secret internal error")),
  );
  await expect(
    loadPublicArticle("published", new AbortController().signal),
  ).rejects.toMatchObject({ status: 503 });
});

it("paginates the public index and rejects invalid pages before querying", async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response("[]"));
  vi.stubGlobal("fetch", fetcher);
  await listLoader({
    request: new Request("https://tanbunism.com/articles/public?page=2"),
  } as Parameters<typeof listLoader>[0]);
  expect(fetcher.mock.calls[0][0]).toContain("?limit=20&offset=20");
  await expect(
    listLoader({
      request: new Request("https://tanbunism.com/articles/public?page=-1"),
    } as Parameters<typeof listLoader>[0]),
  ).rejects.toMatchObject({ status: 404 });
  expect(fetcher).toHaveBeenCalledTimes(1);
});
