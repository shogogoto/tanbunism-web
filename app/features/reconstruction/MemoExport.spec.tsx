import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toGraph } from "~/shared/lib/network";
import MemoExport from "./MemoExport";

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("~/features/clippings/title", () => ({
  defaultClippingTitle: () => "new-2026-12-02",
}));
vi.mock("~/features/auth/AuthProvider", () => ({
  useAuth: () => ({ isAuthenticated: true, user: { uid: "reader" } }),
}));
vi.mock("~/features/resource/detail/Context", () => ({
  useResourceDetail: () => context,
}));
const context = {
  rootId: "root",
  graph: toGraph({
    directed: true,
    multigraph: true,
    graph: {},
    nodes: ["root", "a", "b", "c"].map((id) => ({ id })),
    edges: [
      { key: 0, source: "root", target: "a", type: "below" },
      { key: 0, source: "a", target: "b", type: "sibling" },
      { key: 0, source: "b", target: "c", type: "sibling" },
      { key: 0, source: "b", target: "a", type: "resolved" },
      { key: 0, source: "b", target: "c", type: "to" },
    ],
  }),
  uids: {
    root: "# 元",
    a: "保持する働き",
    b: "{記憶}を思い出す",
    c: "他の単文",
  },
  terms: { a: { names: ["記憶"], alias: null } },
  resource_info: { resource: { name: "元のメモ" } },
};
const memo = {
  text: "# 元のメモ\n  記憶: 保持する働き\n  {記憶}を思い出す\n",
  valid: true,
  warnings: [],
  lines: [
    { text: "# 元のメモ", source_id: null },
    { text: "  記憶: 保持する働き", source_id: "a" },
    { text: "  {記憶}を思い出す", source_id: "b" },
  ],
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

it("edits and restores sentences within one searchable preview", async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url, init) => {
      const body = JSON.parse(init.body);
      const lines = (body.selected_ids as (keyof typeof context.uids)[]).map(
        (id) => ({ source_id: id, text: context.uids[id] }),
      );
      return json({
        text: `${lines.map((line) => line.text).join("\n")}\n`,
        lines,
        valid: true,
        warnings: [],
      });
    }),
  );
  render(<MemoExport />);
  await user.click(screen.getByRole("button", { name: "メモを書き出す" }));
  await user.click(
    screen.getByRole("checkbox", { name: "記憶: 保持する働き" }),
  );
  await user.click(screen.getByRole("checkbox", { name: "{記憶}を思い出す" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "コピー" })).toBeEnabled(),
  );
  expect(screen.queryByText("単文を追加・選び直す")).not.toBeInTheDocument();
  await user.click(
    screen.getByRole("checkbox", { name: "記憶: 保持する働き" }),
  );
  expect(screen.getByRole("button", { name: "コピー" })).toBeDisabled();
  expect(screen.getByLabelText("完成プレビュー")).toBeVisible();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "コピー" })).toBeEnabled(),
  );
  const removed = screen.getByRole("checkbox", { name: "記憶: 保持する働き" });
  expect(removed).not.toBeChecked();
  await user.click(removed);
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "コピー" })).toBeEnabled(),
  );
  await user.type(
    screen.getByRole("textbox", { name: "単文を検索" }),
    "他の単文",
  );
  expect(
    screen.queryByRole("checkbox", { name: "記憶: 保持する働き" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "他の単文" })).not.toBeChecked();
  expect(screen.getByRole("button", { name: "コピー" })).toBeEnabled();
  await user.clear(screen.getByRole("textbox", { name: "単文を検索" }));
  expect(
    screen.getByRole("checkbox", { name: "記憶: 保持する働き" }),
  ).toBeChecked();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("automatically reconstructs selections and related definitions, then copies without export buttons", async () => {
  const user = userEvent.setup();
  const fetcher = vi.fn().mockImplementation(async () => json(memo));
  vi.stubGlobal("fetch", fetcher);
  const clipboard = vi
    .spyOn(navigator.clipboard, "writeText")
    .mockResolvedValue();
  render(<MemoExport />);
  await user.click(screen.getByRole("button", { name: "メモを書き出す" }));
  expect(screen.getByLabelText("タイトル")).toHaveValue("new-2026-12-02");
  expect(
    screen.queryByRole("button", { name: "再構成" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "テキスト保存" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "コピー" })).toBeDisabled();
  await user.click(screen.getByRole("checkbox", { name: "{記憶}を思い出す" }));
  await user.click(screen.getByRole("button", { name: "定義を補う" }));
  expect(screen.getByRole("checkbox", { name: /保持する働き/ })).toBeChecked();
  expect(await screen.findByLabelText("再構成したメモ")).toHaveValue(memo.text);
  expect(screen.getByLabelText("完成プレビュー")).toBeVisible();
  expect(
    screen.getByRole("checkbox", { name: "記憶: 保持する働き" }),
  ).toBeChecked();
  expect(screen.getByLabelText("再構成したメモ")).toBeVisible();
  expect(screen.getByRole("dialog")).toHaveClass("h-[90dvh]");
  expect(screen.queryByText("文字列を確認")).not.toBeInTheDocument();
  expect(
    screen.queryByText(/チェックした単文だけを出力します/),
  ).not.toBeInTheDocument();
  expect(
    screen
      .getByLabelText("タイトル")
      .compareDocumentPosition(screen.getByLabelText("単文を検索")) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByLabelText("再構成したメモ")).toHaveAttribute(
    "wrap",
    "off",
  );
  expect(screen.getByLabelText("再構成したメモ")).toHaveClass(
    "whitespace-pre",
    "overflow-auto",
  );
  expect(JSON.parse(fetcher.mock.lastCall?.[1].body).selected_ids).toEqual([
    "a",
    "b",
  ]);
  await user.click(screen.getByRole("button", { name: "コピー" }));
  expect(clipboard).toHaveBeenCalledWith(
    `--------\n${memo.text.trimEnd()}\n--------`,
  );
  await user.click(screen.getByRole("checkbox", { name: "他の単文" }));
  expect(screen.queryByLabelText("再構成したメモ")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "コピー" })).toBeDisabled();
  expect(await screen.findByLabelText("再構成したメモ")).toHaveValue(memo.text);
});

it("adds one related layer and removes just that layer; manual changes clear undo history", async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async () => json(memo)),
  );
  render(<MemoExport />);
  await user.click(screen.getByRole("button", { name: "メモを書き出す" }));
  await user.click(screen.getByRole("checkbox", { name: "{記憶}を思い出す" }));
  const undo = screen.getByRole("button", { name: "関連を一段戻す" });
  expect(undo).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "関連の追加" }));
  expect(screen.getByRole("checkbox", { name: "他の単文" })).toBeChecked();
  expect(
    screen.getByRole("checkbox", { name: /保持する働き/ }),
  ).not.toBeChecked();
  await user.click(undo);
  expect(screen.getByRole("checkbox", { name: "他の単文" })).not.toBeChecked();
  expect(
    screen.getByRole("checkbox", { name: "{記憶}を思い出す" }),
  ).toBeChecked();
  await user.click(screen.getByRole("button", { name: "関連の追加" }));
  await user.click(screen.getByRole("checkbox", { name: /保持する働き/ }));
  expect(undo).toBeDisabled();
  expect(screen.getByRole("checkbox", { name: "他の単文" })).toBeChecked();
});

it("keeps selections on failure, does not retry, and closes without saving", async () => {
  const user = userEvent.setup();
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      json({ detail: "このリソース内の単文だけを選択してください。" }, 422),
    );
  vi.stubGlobal("fetch", fetcher);
  render(<MemoExport />);
  await user.click(screen.getByRole("button", { name: "メモを書き出す" }));
  await user.click(screen.getByRole("checkbox", { name: "他の単文" }));
  await screen.findByRole("alert");
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("checkbox", { name: "他の単文" })).toBeChecked();
  await user.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
});

it("displays unresolved-reference warnings instead of silently claiming a valid memo", async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      json({
        ...memo,
        valid: false,
        warnings: ["記憶の定義が選択されていません"],
      }),
    ),
  );
  render(<MemoExport />);
  await user.click(screen.getByRole("button", { name: "メモを書き出す" }));
  await user.click(screen.getByRole("checkbox", { name: "他の単文" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "記憶の定義が選択されていません",
  );
});

it("ignores a late response for a previous selection", async () => {
  const user = userEvent.setup();
  let resolveOld: ((response: Response) => void) | undefined;
  const oldRequest = new Promise<Response>((resolve) => {
    resolveOld = resolve;
  });
  const fetcher = vi
    .fn()
    .mockReturnValueOnce(oldRequest)
    .mockResolvedValueOnce(json(memo));
  vi.stubGlobal("fetch", fetcher);
  render(<MemoExport />);
  await user.click(screen.getByRole("button", { name: "メモを書き出す" }));
  await user.click(screen.getByRole("checkbox", { name: "他の単文" }));
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  await user.click(screen.getByRole("checkbox", { name: "{記憶}を思い出す" }));
  expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);
  expect(await screen.findByLabelText("再構成したメモ")).toHaveValue(memo.text);
  resolveOld?.(json({ ...memo, text: "古い結果" }));
  await waitFor(() =>
    expect(screen.getByLabelText("再構成したメモ")).toHaveValue(memo.text),
  );
});

it("shows and searches term names even when they are absent from the sentence body", async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async () => json(memo)),
  );
  render(<MemoExport />);
  await user.click(screen.getByRole("button", { name: "メモを書き出す" }));
  expect(
    screen.getByRole("checkbox", { name: "記憶: 保持する働き" }),
  ).toBeVisible();
  await user.type(screen.getByRole("textbox", { name: "単文を検索" }), "記憶");
  expect(
    screen.getByRole("checkbox", { name: "記憶: 保持する働き" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("checkbox", { name: "他の単文" }),
  ).not.toBeInTheDocument();
  await user.click(
    screen.getByRole("checkbox", { name: "記憶: 保持する働き" }),
  );
  await screen.findByLabelText("再構成したメモ");
  await user.clear(screen.getByLabelText("タイトル"));
  expect(screen.queryByLabelText("再構成したメモ")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "コピー" })).toBeDisabled();
});

it("omits the title by default, toggles headings automatically and frames only copied text", async () => {
  const user = userEvent.setup();
  const fetcher = vi.fn().mockImplementation(async (_url, init) => {
    const body = JSON.parse(init.body);
    return json({
      ...memo,
      text: `${body.include_title ? `# ${body.title}\n` : ""}${body.include_headings ? "## 小見出し\n" : ""}記憶: 保持する働き\n`,
    });
  });
  vi.stubGlobal("fetch", fetcher);
  const clipboard = vi
    .spyOn(navigator.clipboard, "writeText")
    .mockResolvedValue();
  render(<MemoExport />);
  await user.click(screen.getByRole("button", { name: "メモを書き出す" }));
  await user.clear(screen.getByLabelText("タイトル"));
  await user.type(screen.getByLabelText("タイトル"), "投稿タイトル");
  await user.click(
    screen.getByRole("checkbox", { name: /記憶: 保持する働き/ }),
  );
  expect(await screen.findByLabelText("再構成したメモ")).toHaveValue(
    "記憶: 保持する働き\n",
  );
  await user.click(
    screen.getByRole("checkbox", { name: "タイトルを本文に含める" }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText("再構成したメモ")).toHaveValue(
      "# 投稿タイトル\n記憶: 保持する働き\n",
    ),
  );
  await user.click(screen.getByRole("checkbox", { name: "小見出しを含める" }));
  await waitFor(() =>
    expect(screen.getByLabelText("再構成したメモ")).toHaveValue(
      "# 投稿タイトル\n## 小見出し\n記憶: 保持する働き\n",
    ),
  );
  await user.click(screen.getByRole("button", { name: "コピー" }));
  expect(clipboard).toHaveBeenCalledWith(
    "--------\n# 投稿タイトル\n## 小見出し\n記憶: 保持する働き\n--------",
  );
  expect(screen.getByLabelText("再構成したメモ")).not.toHaveValue(
    expect.stringContaining("--------"),
  );
});
