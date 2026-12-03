import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { SWRConfig } from "swr";
import {
  getResourceDetailResourceResourceIdGet,
  searchResourcePostResourceSearchPost,
} from "~/shared/generated/entry/entry";
import ClippingPage from "./ClippingPage";
import ClippingSaveButton from "./ClippingSaveButton";
import type { Clipping } from "./api";

let authenticated = true;
vi.mock("~/features/auth/AuthProvider", () => ({
  useAuth: () => ({
    isAuthenticated: authenticated,
    user: authenticated ? { uid: "reader" } : undefined,
  }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("~/shared/generated/entry/entry", () => ({
  getResourceDetailResourceResourceIdGet: vi.fn(),
  searchResourcePostResourceSearchPost: vi.fn(),
}));

const source = {
  g: {
    directed: true,
    multigraph: true,
    graph: {},
    nodes: [{ id: "source" }, { id: "sentence" }, { id: "another" }],
    edges: [
      { key: 0, source: "source", target: "sentence", type: "below" },
      { key: 0, source: "sentence", target: "another", type: "sibling" },
    ],
  },
  uids: {
    source: "# 零の発見",
    sentence: "インド->アラビア->ヨーロッパと伝えられた",
    another: "別の単文",
  },
  terms: { sentence: { names: ["筆算"], alias: null } },
  resource_info: {
    resource: { uid: "source", name: "# 零の発見" },
    user: { uid: "reader", username: "reader" },
    resource_stats: {},
    folders: [],
  },
};
const saved: Clipping = {
  uid: "clip",
  title: "零の発見",
  resource_id: "source",
  resource_name: "# 零の発見",
  selected_ids: ["sentence"],
  text: "# 零の発見\n  筆算: インド\n    -> アラビア\n      -> ヨーロッパと伝えられた\n",
  valid: true,
  warnings: [],
  revision: 1,
  created: 1000,
  updated: 1000,
};
const json = (body: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status });
function view(initial = "/clippings") {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <SWRConfig
        value={{
          provider: () => new Map(),
          dedupingInterval: 0,
          errorRetryCount: 0,
        }}
      >
        <ClippingPage />
      </SWRConfig>
    </MemoryRouter>,
  );
}
beforeEach(() => {
  vi.mocked(getResourceDetailResourceResourceIdGet).mockResolvedValue({
    status: 200,
    data: source,
  } as never);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  authenticated = true;
});

it("creates a saved clipping without visiting resource detail, then reads it after remount", async () => {
  const user = userEvent.setup();
  vi.mocked(searchResourcePostResourceSearchPost).mockResolvedValue({
    status: 200,
    data: { total: 1, data: [source.resource_info] },
  } as never);
  vi.mocked(getResourceDetailResourceResourceIdGet).mockResolvedValue({
    status: 200,
    data: source,
  } as never);
  let stored: Clipping | undefined;
  const fetcher = vi.fn(async (url: string, init: RequestInit = {}) => {
    const path = new URL(url).pathname;
    if (path.endsWith("/reconstruction"))
      return json({ text: saved.text, valid: true, warnings: [], lines: [] });
    if (path === "/clippings" && init.method === "POST") {
      stored = { ...saved, ...JSON.parse(String(init.body)) };
      return json(stored);
    }
    if (path === "/clippings") return json(stored ? [stored] : []);
    return json(stored);
  });
  vi.stubGlobal("fetch", fetcher);
  const first = view();
  await user.click(screen.getByRole("button", { name: "新しい切り抜き" }));
  await user.click(await screen.findByRole("button", { name: /零の発見/ }));
  const defaultTitle = (await screen.findByLabelText(
    "タイトル",
  )) as HTMLInputElement;
  expect(defaultTitle.value).toMatch(/^new-\d{4}-\d{2}-\d{2}$/u);
  const title = defaultTitle.value;
  await user.click(await screen.findByRole("button", { name: "表示中を選択" }));
  expect(await screen.findByLabelText("再構成したメモ")).toHaveValue(
    saved.text,
  );
  await user.click(screen.getByRole("button", { name: "切り抜きを保存" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect((await screen.findByLabelText("本文")).textContent).toBe(saved.text);
  expect(stored?.title).toBe(title);
  const uid = stored?.uid;
  first.unmount();
  vi.mocked(getResourceDetailResourceResourceIdGet).mockClear();
  view(`/clippings?clip=${uid}`);
  expect((await screen.findByLabelText("本文")).textContent).toBe(saved.text);
  expect(getResourceDetailResourceResourceIdGet).not.toHaveBeenCalled();
});

it("restores saved checkboxes, updates the same clipping and reopens the new selection", async () => {
  const user = userEvent.setup();
  let stored: Clipping | undefined = { ...saved };
  const fetcher = vi.fn(async (url: string, init: RequestInit = {}) => {
    if (new URL(url).pathname.endsWith("/reconstruction"))
      return json({ text: "別の単文\n", valid: true, warnings: [], lines: [] });
    if (init.method === "PUT") {
      stored = { ...saved, ...JSON.parse(String(init.body)), revision: 2 };
      return json(stored);
    }
    if (init.method === "DELETE") {
      stored = undefined;
      return json(null, 204);
    }
    return json(
      new URL(url).pathname === "/clippings"
        ? stored
          ? [stored]
          : []
        : stored,
    );
  });
  vi.stubGlobal("fetch", fetcher);
  view("/clippings?clip=clip");
  expect((await screen.findByLabelText("本文")).tagName).toBe("PRE");
  expect(
    screen.getByRole("link", { name: saved.resource_name }),
  ).toHaveAttribute("href", `/resource/${saved.resource_id}`);
  expect(screen.getByLabelText("本文")).toHaveClass(
    "whitespace-pre",
    "overflow-auto",
  );
  expect(screen.getByLabelText("本文")).not.toHaveClass(
    "whitespace-pre-wrap",
    "break-words",
  );
  const actions = screen.getByRole("group", { name: "切り抜きの操作" });
  expect(
    within(actions)
      .getAllByRole("button")
      .map((button) => button.textContent?.trim()),
  ).toEqual(["編集", "コピー", "画像", "削除"]);
  expect(within(actions).queryByRole("checkbox")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("textbox", { name: "本文" }),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "編集" }));
  const selected = await screen.findByRole("checkbox", { name: /筆算:/ });
  expect(screen.getByLabelText("タイトル")).toHaveValue(saved.title);
  expect(selected).toBeChecked();
  expect(
    screen.getByRole("checkbox", { name: "タイトルを本文に含める" }),
  ).toBeChecked();
  await user.click(selected);
  await user.click(screen.getByRole("checkbox", { name: "別の単文" }));
  await user.click(
    screen.getByRole("checkbox", { name: "タイトルを本文に含める" }),
  );
  await user.click(screen.getByRole("checkbox", { name: "小見出しを含める" }));
  await screen.findByLabelText("再構成したメモ");
  await user.click(screen.getByRole("button", { name: "変更を保存" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const update = fetcher.mock.calls.find(([, init]) => init?.method === "PUT");
  expect(JSON.parse(String(update?.[1]?.body)).revision).toBe(1);
  expect(JSON.parse(String(update?.[1]?.body))).toMatchObject({
    selected_ids: ["another"],
    include_title: false,
    include_headings: true,
  });
  expect(update?.[0]).toMatch(/\/clippings\/clip$/);
  expect(screen.getByLabelText("本文").textContent).toBe("別の単文\n");
  await user.click(screen.getByRole("button", { name: "編集" }));
  expect(
    await screen.findByRole("checkbox", { name: "別の単文" }),
  ).toBeChecked();
  expect(screen.getByRole("checkbox", { name: /筆算:/ })).not.toBeChecked();
  expect(
    screen.getByRole("checkbox", { name: "タイトルを本文に含める" }),
  ).not.toBeChecked();
  expect(
    screen.getByRole("checkbox", { name: "小見出しを含める" }),
  ).toBeChecked();
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  await user.click(screen.getByRole("button", { name: "削除" }));
  const confirmation = screen.getByRole("alertdialog");
  expect(
    within(confirmation).getByText(/元の読書メモは残ります/),
  ).toBeVisible();
  expect(fetcher.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(
    false,
  );
  await user.click(
    within(confirmation).getByRole("button", { name: "削除する" }),
  );
  await screen.findByText("切り抜きがありません。");
  await waitFor(() =>
    expect(screen.queryByLabelText("本文")).not.toBeInTheDocument(),
  );
  expect(
    fetcher.mock.calls.find(([, init]) => init?.method === "DELETE")?.[0],
  ).toContain("revision=2");
});

it("retains a draft on a conflict and does not retry writes", async () => {
  const user = userEvent.setup();
  const fetcher = vi.fn(async (url: string, init: RequestInit = {}) =>
    new URL(url).pathname.endsWith("/reconstruction")
      ? json({ text: saved.text, valid: true, warnings: [], lines: [] })
      : init.method === "PUT"
        ? json({ detail: "別の画面で更新されています" }, 409)
        : json(new URL(url).pathname === "/clippings" ? [saved] : saved),
  );
  vi.stubGlobal("fetch", fetcher);
  view("/clippings?clip=clip");
  await user.click(await screen.findByRole("button", { name: "編集" }));
  await user.type(await screen.findByLabelText("タイトル"), "追記");
  await screen.findByLabelText("再構成したメモ");
  await user.click(screen.getByRole("button", { name: "変更を保存" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("別の画面で更新");
  expect(screen.getByLabelText("タイトル")).toHaveValue("零の発見追記");
  expect(
    fetcher.mock.calls.filter(([, init]) => init?.method === "PUT"),
  ).toHaveLength(1);
});

it("reuses the same creation ID only when the user explicitly retries a failed save", async () => {
  const user = userEvent.setup();
  const fetcher = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(json(saved));
  vi.stubGlobal("fetch", fetcher);
  render(
    <ClippingSaveButton
      draft={{
        resource_id: "source",
        selected_ids: ["sentence"],
        title: saved.title,
        text: saved.text,
      }}
    />,
  );
  await user.click(screen.getByRole("button", { name: "切り抜きを保存" }));
  await screen.findByRole("alert");
  expect(fetcher).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "切り抜きを保存" }));
  await screen.findByRole("link", { name: "切り抜きを開く" });
  expect(JSON.parse(fetcher.mock.calls[0][1].body).uid).toBe(
    JSON.parse(fetcher.mock.calls[1][1].body).uid,
  );
});

it("does not offer saving to a guest", () => {
  authenticated = false;
  render(
    <ClippingSaveButton
      draft={{
        resource_id: "source",
        selected_ids: ["sentence"],
        title: saved.title,
        text: saved.text,
      }}
    />,
  );
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("keeps the saved snapshot on cancel and never writes checkbox drafts automatically", async () => {
  const user = userEvent.setup();
  const fetcher = vi.fn(async (url: string, _init: RequestInit = {}) =>
    json(
      new URL(url).pathname.endsWith("/reconstruction")
        ? { text: "変更プレビュー", valid: true, warnings: [], lines: [] }
        : new URL(url).pathname === "/clippings"
          ? [saved]
          : saved,
    ),
  );
  vi.stubGlobal("fetch", fetcher);
  view("/clippings?clip=clip");
  await user.click(await screen.findByRole("button", { name: "編集" }));
  await user.click(await screen.findByRole("checkbox", { name: "別の単文" }));
  await screen.findByLabelText("再構成したメモ");
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(screen.getByLabelText("本文").textContent).toBe(saved.text);
  expect(
    fetcher.mock.calls.filter(
      ([, init]) => (init as RequestInit)?.method === "PUT",
    ),
  ).toHaveLength(0);
});

it("still shows and copies saved text if the source was deleted", async () => {
  const user = userEvent.setup();
  vi.mocked(getResourceDetailResourceResourceIdGet).mockResolvedValue({
    status: 404,
    data: { detail: "missing" },
  } as never);
  const fetcher = vi.fn(async (url: string) =>
    json(new URL(url).pathname === "/clippings" ? [saved] : saved),
  );
  vi.stubGlobal("fetch", fetcher);
  view("/clippings?clip=clip");
  expect((await screen.findByLabelText("本文")).textContent).toBe(saved.text);
  await user.click(screen.getByRole("button", { name: "編集" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "元のリソースを読み込めない",
  );
  expect(
    screen.queryByRole("button", { name: "変更を保存" }),
  ).not.toBeInTheDocument();
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(screen.getByRole("button", { name: "コピー" })).toBeEnabled();
});

it("warns about missing saved sentences instead of silently saving a reduced selection", async () => {
  const user = userEvent.setup();
  const snapshot = { ...saved, selected_ids: ["removed"] };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      json(new URL(url).pathname === "/clippings" ? [snapshot] : snapshot),
    ),
  );
  view("/clippings?clip=clip");
  await user.click(await screen.findByRole("button", { name: "編集" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "保存時の単文が1件見つかりません",
  );
  expect(screen.getByRole("button", { name: "変更を保存" })).toBeDisabled();
});
