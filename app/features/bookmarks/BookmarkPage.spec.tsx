import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { SWRConfig } from "swr";
import { vi } from "vitest";
import BookmarkButton from "./BookmarkButton";
import BookmarkPage from "./BookmarkPage";
import { BookmarkProvider } from "./BookmarkProvider";
import type { BookmarkFeed } from "./api";

vi.mock("~/features/auth/AuthProvider", () => ({
  useAuth: () => ({ user: { uid: "reader" }, isAuthenticated: true }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const saved = {
  uid: "b",
  kind: "tanbun" as const,
  target_id: "target",
  folder_id: "root",
  note: "比較したい",
  created: 1700000000000,
  updated: 1700000000000,
  title: "記憶を整理する",
  href: "/tanbun/target",
  available: true,
};
const initial: BookmarkFeed = {
  bookmarks: [saved],
  folders: [
    { uid: "root", name: "執筆", parent_id: null },
    { uid: "child", name: "心理学", parent_id: "root" },
  ],
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function view(
  children = <BookmarkPage />,
  userId: string | undefined = "reader",
) {
  const cache = new Map();
  const content = (account?: string) => (
    <MemoryRouter>
      <SWRConfig
        value={{
          provider: () => cache,
          dedupingInterval: 0,
          errorRetryCount: 0,
        }}
      >
        <BookmarkProvider userId={account}>{children}</BookmarkProvider>
      </SWRConfig>
    </MemoryRouter>
  );
  return { ...render(content(userId)), content };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("loads the DB feed and saves folder/memo edits without browser persistence", async () => {
  const user = userEvent.setup();
  const changed = {
    ...initial,
    bookmarks: [{ ...saved, note: "記事の材料", folder_id: "child" }],
  };
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(json(initial))
    .mockResolvedValueOnce(json(changed));
  vi.stubGlobal("fetch", fetcher);
  const storage = vi.spyOn(Storage.prototype, "setItem");
  view();
  await screen.findByRole("link", { name: saved.title });
  expect(screen.getByText(saved.note)).toBeVisible();
  await user.click(
    screen.getByRole("button", { name: `${saved.title}のブックマークを編集` }),
  );
  await user.selectOptions(screen.getByLabelText("フォルダ"), "child");
  await user.clear(screen.getByLabelText("メモ（任意）"));
  await user.type(screen.getByLabelText("メモ（任意）"), "記事の材料");
  await user.click(screen.getByRole("button", { name: "保存" }));
  await screen.findByText("記事の材料");
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({
    folder_id: "child",
    note: "記事の材料",
  });
  expect(fetcher.mock.calls[1][1].method).toBe("PUT");
  expect(storage).not.toHaveBeenCalled();
  storage.mockRestore();
});

it("creates a nested folder and lists its hierarchy", async () => {
  const user = userEvent.setup();
  const created = {
    ...initial,
    folders: [
      ...initial.folders,
      { uid: "new", name: "神経科学", parent_id: "child" },
    ],
  };
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(json(initial))
    .mockResolvedValueOnce(json(created));
  vi.stubGlobal("fetch", fetcher);
  view();
  await screen.findByRole("button", { name: "心理学" });
  await user.click(screen.getByRole("button", { name: "心理学" }));
  await user.click(screen.getByRole("button", { name: "新しいフォルダ" }));
  expect(screen.getByLabelText("親フォルダ")).toHaveValue("child");
  await user.type(screen.getByLabelText("フォルダ名"), "神経科学");
  await user.click(screen.getByRole("button", { name: "保存" }));
  await screen.findByRole("button", { name: "神経科学" });
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({
    name: "神経科学",
    parent_id: "child",
  });
});

it("confirms folder deletion and keeps its bookmarks and child folders", async () => {
  const user = userEvent.setup();
  const deleted = {
    bookmarks: [{ ...saved, folder_id: null }],
    folders: [{ ...initial.folders[1], parent_id: null }],
  };
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(json(initial))
    .mockResolvedValueOnce(json(deleted));
  vi.stubGlobal("fetch", fetcher);
  view();
  await user.click(await screen.findByRole("button", { name: "執筆" }));
  await user.click(screen.getByRole("button", { name: "フォルダを編集" }));
  expect(
    within(screen.getByLabelText("親フォルダ")).queryByRole("option", {
      name: /心理学/,
    }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "削除" }));
  expect(
    screen.getByText(/中のブックマークとメモは未分類に残し/),
  ).toBeVisible();
  expect(fetcher).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "削除する" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(await screen.findByRole("link", { name: saved.title })).toBeVisible();
  expect(screen.getByText(saved.note)).toBeVisible();
  expect(screen.getByRole("button", { name: "心理学" })).toBeVisible();
  expect(fetcher.mock.calls[1][1].method).toBe("DELETE");
});

it("keeps the draft on a failed save and never retries the write", async () => {
  const user = userEvent.setup();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(json(initial))
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(json(initial));
  vi.stubGlobal("fetch", fetcher);
  view();
  await user.click(
    await screen.findByRole("button", {
      name: `${saved.title}のブックマークを編集`,
    }),
  );
  await user.type(screen.getByLabelText("メモ（任意）"), "残す草稿");
  await user.click(screen.getByRole("button", { name: "保存" }));
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(3));
  expect(screen.getByLabelText("メモ（任意）")).toHaveValue(
    "比較したい残す草稿",
  );
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(
    fetcher.mock.calls.filter(([, init]) => init.method === "PUT"),
  ).toHaveLength(1);
});

it("opens a bookmark editor from a content button and supports removal", async () => {
  const user = userEvent.setup();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(json(initial))
    .mockResolvedValueOnce(json({ ...initial, bookmarks: [] }));
  vi.stubGlobal("fetch", fetcher);
  view(<BookmarkButton kind="tanbun" targetId="target" />);
  await user.click(
    await screen.findByRole("button", { name: "ブックマークを編集" }),
  );
  expect(screen.getByLabelText("メモ（任意）")).toHaveValue(saved.note);
  await user.click(screen.getByRole("button", { name: "解除" }));
  await screen.findByRole("button", { name: "ブックマークに保存" });
  expect(fetcher.mock.calls[1][1].method).toBe("DELETE");
});

it("does not expose the previous account's bookmarks after account change", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(json(initial))
    .mockResolvedValueOnce(json({ bookmarks: [], folders: [] }));
  vi.stubGlobal("fetch", fetcher);
  const rendered = view();
  await screen.findByRole("link", { name: saved.title });
  rendered.rerender(rendered.content("other-reader"));
  expect(
    screen.queryByRole("link", { name: saved.title }),
  ).not.toBeInTheDocument();
  await screen.findByText(/まだブックマークがありません/);
});

it("renders no bookmark action without the feature provider", () => {
  render(<BookmarkButton kind="quiz" targetId="quiz" />);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
