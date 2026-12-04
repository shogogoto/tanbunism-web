import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, RouterProvider, createMemoryRouter } from "react-router";
import { SWRConfig } from "swr";
import ArticlePage from "./ArticlePage";
import type { Article, ArticleSource } from "./api";

let userId = "reader";
vi.mock("~/features/auth/AuthProvider", () => ({
  useAuth: () => ({ user: { uid: userId } }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const source: ArticleSource = {
  kind: "clipping",
  uid: "clip",
  title: "引用したい部分",
  text: "用語: 引用の本文\n  -> 帰結\n",
  href: "/resource/source",
  resource_name: "# 元の本",
  resource_id: "source",
};
const saved: Article = {
  uid: "article",
  title: "自分の文章",
  text: "考え: 自分の言葉\n",
  sources: [source],
  revision: 1,
  created: 1000,
  updated: 1000,
};
const json = (data: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(data), { status });
function view() {
  const router = createMemoryRouter(
    [
      {
        path: "/articles",
        element: (
          <SWRConfig
            value={{
              provider: () => new Map(),
              errorRetryCount: 0,
              dedupingInterval: 0,
            }}
          >
            <Link to="/other">別の画面</Link>
            <ArticlePage />
          </SWRConfig>
        ),
      },
      { path: "/other", element: <p>移動先</p> },
    ],
    { initialEntries: ["/articles"] },
  );
  const rendered = render(<RouterProvider router={router} />);
  return { ...rendered, router };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  userId = "reader";
});

function fixture(initial?: Article) {
  let stored = initial;
  const fetcher = vi.fn(async (url: string, init: RequestInit = {}) => {
    const path = new URL(url).pathname;
    if (path === "/articles/analysis")
      return json({
        diagnostics: [],
        statistics: { term_count: 1, node_count: 3, relation_count: 2 },
      });
    if (path === "/clippings")
      return json([
        {
          uid: source.uid,
          title: source.title,
          resource_name: source.resource_name,
        },
      ]);
    if (path === "/bookmarks")
      return json({
        folders: [],
        bookmarks: [
          {
            uid: "bookmark",
            kind: "resource",
            title: "別の本",
            available: true,
          },
        ],
      });
    if (path === "/articles/sources") return json(source);
    if (path === "/articles" && init.method === "POST") {
      const draft = JSON.parse(String(init.body));
      stored = {
        ...(stored ?? saved),
        ...draft,
        sources: draft.sources.length ? [source] : [],
      };
      return json(stored);
    }
    if (init.method === "PUT") {
      const draft = JSON.parse(String(init.body));
      stored = {
        ...(stored ?? saved),
        ...draft,
        sources: draft.sources.length ? [source] : [],
        revision: (stored?.revision ?? 1) + 1,
      };
      return json(stored);
    }
    if (init.method === "DELETE") {
      stored = undefined;
      return json(null, 204);
    }
    if (path === "/articles") return json(stored ? [stored] : []);
    return json(stored);
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

it("creates a private draft with a separately sourced quote, reopens it, updates and deletes only the article", async () => {
  const fetcher = fixture();
  const user = userEvent.setup();
  view();
  await user.click(screen.getByRole("button", { name: "新しいArticle" }));
  await user.clear(screen.getByLabelText("タイトル"));
  await user.type(screen.getByLabelText("タイトル"), "二冊から考えたこと");
  await user.type(screen.getByLabelText("自分の文章"), "主題: 自分の考え");
  await user.click(screen.getByRole("button", { name: "参考資料 (0)" }));
  await user.click(screen.getByRole("button", { name: "素材を追加" }));
  await user.click(
    await screen.findByRole("button", { name: /引用したい部分/ }),
  );
  expect((await screen.findByText(/用語: 引用の本文/u)).textContent).toBe(
    source.text,
  );
  expect(screen.getByLabelText("自分の文章")).toHaveValue("主題: 自分の考え");
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "下書きを保存" }));
  await screen.findByText("保存済み");
  const create = fetcher.mock.calls.find(
    ([url, init]) =>
      new URL(url).pathname === "/articles" && init?.method === "POST",
  );
  expect(JSON.parse(String(create?.[1]?.body))).toMatchObject({
    title: "二冊から考えたこと",
    text: "主題: 自分の考え",
    sources: [{ kind: "clipping", uid: "clip" }],
  });
  expect(String(create?.[1]?.body)).not.toContain("引用の本文");
  await user.click(screen.getByRole("button", { name: "新しいArticle" }));
  await user.click(
    await screen.findByRole("button", { name: /二冊から考えたこと/ }),
  );
  await user.click(screen.getByRole("button", { name: "破棄して切り替え" }));
  expect(await screen.findByLabelText("自分の文章")).toHaveValue(
    "主題: 自分の考え",
  );
  await user.type(screen.getByLabelText("自分の文章"), "追記");
  await user.click(screen.getByRole("button", { name: "下書きを保存" }));
  await screen.findByText("保存済み");
  const update = fetcher.mock.calls.find(([, init]) => init?.method === "PUT");
  expect(JSON.parse(String(update?.[1]?.body)).revision).toBe(1);
  await user.click(screen.getByRole("button", { name: "削除" }));
  expect(fetcher.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(
    false,
  );
  await user.click(screen.getByRole("button", { name: "削除する" }));
  await waitFor(() =>
    expect(screen.queryByLabelText("自分の文章")).not.toBeInTheDocument(),
  );
  const removed = fetcher.mock.calls.find(
    ([, init]) => init?.method === "DELETE",
  );
  expect(new URL(removed?.[0] ?? "").pathname).toBe(
    `/articles/${JSON.parse(String(create?.[1]?.body)).uid}`,
  );
  expect(new URL(removed?.[0] ?? "").searchParams.get("revision")).toBe("2");
});

it("switches directly between saved drafts and confirms before discarding unsaved edits", async () => {
  const other = {
    ...saved,
    uid: "other",
    title: "別の下書き",
    text: "別の本文",
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const path = new URL(url).pathname;
      if (path === "/articles") return json([saved, other]);
      if (path === "/articles/analysis")
        return json({ diagnostics: [], statistics: {} });
      return json(path.endsWith("/other") ? other : saved);
    }),
  );
  const user = userEvent.setup();
  view();
  await user.click(await screen.findByRole("button", { name: /自分の文章/ }));
  expect(await screen.findByLabelText("自分の文章")).toHaveValue(saved.text);
  expect(
    screen.queryByRole("button", { name: "閉じる" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "本文をコピー" }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /別の下書き/ }));
  await waitFor(() =>
    expect(screen.getByLabelText("自分の文章")).toHaveValue(other.text),
  );
  await user.type(screen.getByLabelText("自分の文章"), "追記");
  await user.click(screen.getByRole("button", { name: /自分の文章/ }));
  await user.click(screen.getByRole("button", { name: "戻る" }));
  expect(screen.getByLabelText("自分の文章")).toHaveValue(`${other.text}追記`);
  await user.click(screen.getByRole("button", { name: /自分の文章/ }));
  await user.click(screen.getByRole("button", { name: "破棄して切り替え" }));
  await waitFor(() =>
    expect(screen.getByLabelText("自分の文章")).toHaveValue(saved.text),
  );
});

it("retains a conflicting draft without automatic retries or refreshing on focus", async () => {
  const base = fixture(saved);
  const fetcher = vi.fn(async (url: string, init: RequestInit = {}) =>
    init.method === "PUT"
      ? json({ detail: "別の画面で更新されています" }, 409)
      : base(url, init),
  );
  vi.stubGlobal("fetch", fetcher);
  const user = userEvent.setup();
  view();
  await user.click(await screen.findByRole("button", { name: /自分の文章/ }));
  await user.type(await screen.findByLabelText("自分の文章"), "追記");
  await user.click(screen.getByRole("button", { name: "下書きを保存" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("別の画面");
  expect(screen.getByLabelText("自分の文章")).toHaveValue(`${saved.text}追記`);
  act(() => window.dispatchEvent(new Event("focus")));
  expect(
    fetcher.mock.calls.filter(([, init]) => init?.method === "PUT"),
  ).toHaveLength(1);
  await user.click(screen.getByRole("button", { name: "新しいArticle" }));
  await user.click(screen.getByRole("button", { name: "戻る" }));
  expect(screen.getByLabelText("自分の文章")).toHaveValue(`${saved.text}追記`);
});

it("blocks route navigation with unsaved changes until explicitly discarded", async () => {
  fixture();
  const user = userEvent.setup();
  const { router } = view();
  await user.click(screen.getByRole("button", { name: "新しいArticle" }));
  await user.click(screen.getByRole("link", { name: "別の画面" }));
  expect(await screen.findByRole("alertdialog")).toHaveTextContent(
    "未保存の変更",
  );
  expect(router.state.location.pathname).toBe("/articles");
  await user.click(screen.getByRole("button", { name: "戻る" }));
  expect(screen.getByLabelText("タイトル")).toBeInTheDocument();
  await user.click(screen.getByRole("link", { name: "別の画面" }));
  await user.click(screen.getByRole("button", { name: "破棄する" }));
  expect(await screen.findByText("移動先")).toBeInTheDocument();
});

it("does not add a quote when the source picker was cancelled before its response", async () => {
  const base = fixture();
  let resolve: (response: Response) => void = () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) =>
      new URL(url).pathname === "/articles/sources"
        ? new Promise<Response>((done) => {
            resolve = done;
          })
        : base(url, init),
    ),
  );
  const user = userEvent.setup();
  view();
  await user.click(screen.getByRole("button", { name: "新しいArticle" }));
  await user.click(screen.getByRole("button", { name: "参考資料 (0)" }));
  await user.click(screen.getByRole("button", { name: "素材を追加" }));
  await user.click(
    await screen.findByRole("button", { name: /引用したい部分/ }),
  );
  await user.keyboard("{Escape}");
  await act(async () => resolve(json(source)));
  expect(
    within(screen.getByRole("region", { name: "引用・参照資料" })).queryByText(
      source.title,
    ),
  ).not.toBeInTheDocument();
});
