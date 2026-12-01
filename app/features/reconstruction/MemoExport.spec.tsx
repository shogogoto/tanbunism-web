import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toGraph } from "~/shared/lib/network";
import MemoExport from "./MemoExport";
import { downloadMemo } from "./download";

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("./download", () => ({ downloadMemo: vi.fn() }));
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
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("selects local definitions, previews, copies and downloads; changing selection invalidates export", async () => {
  const user = userEvent.setup();
  const fetcher = vi.fn().mockResolvedValue(json(memo));
  vi.stubGlobal("fetch", fetcher);
  const clipboard = vi
    .spyOn(navigator.clipboard, "writeText")
    .mockResolvedValue();
  render(<MemoExport />);
  await user.click(screen.getByRole("button", { name: "メモを書き出す" }));
  expect(screen.getByRole("button", { name: "再構成" })).toBeDisabled();
  await user.click(screen.getByRole("checkbox", { name: "{記憶}を思い出す" }));
  await user.click(screen.getByRole("button", { name: "参照先の定義を追加" }));
  expect(screen.getByRole("checkbox", { name: /保持する働き/ })).toBeChecked();
  await user.click(screen.getByRole("button", { name: "再構成" }));
  expect(await screen.findByLabelText("再構成したメモ")).toHaveValue(memo.text);
  expect(JSON.parse(fetcher.mock.calls[0][1].body).selected_ids).toEqual([
    "b",
    "a",
  ]);
  await user.click(screen.getByRole("button", { name: "コピー" }));
  expect(clipboard).toHaveBeenCalledWith(memo.text);
  await user.click(screen.getByRole("button", { name: "テキスト保存" }));
  expect(downloadMemo).toHaveBeenCalledWith(memo.text);
  await user.click(screen.getByRole("checkbox", { name: "他の単文" }));
  expect(screen.queryByLabelText("再構成したメモ")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "コピー" })).toBeDisabled();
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
  await user.click(screen.getByRole("button", { name: "再構成" }));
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
  await user.click(screen.getByRole("button", { name: "再構成" }));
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
  await user.click(screen.getByRole("button", { name: "再構成" }));
  await user.click(screen.getByRole("checkbox", { name: "{記憶}を思い出す" }));
  expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);
  await user.click(screen.getByRole("button", { name: "再構成" }));
  expect(await screen.findByLabelText("再構成したメモ")).toHaveValue(memo.text);
  resolveOld?.(json({ ...memo, text: "古い結果" }));
  await waitFor(() =>
    expect(screen.getByLabelText("再構成したメモ")).toHaveValue(memo.text),
  );
});
