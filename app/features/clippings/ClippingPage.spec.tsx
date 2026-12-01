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
    nodes: [{ id: "source" }, { id: "sentence" }],
    edges: [{ key: 0, source: "source", target: "sentence", type: "below" }],
  },
  uids: {
    source: "# 零の発見",
    sentence: "インド->アラビア->ヨーロッパと伝えられた",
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
      return json({ text: saved.text, valid: true, warnings: [] });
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
  await user.click(await screen.findByRole("button", { name: "表示中を選択" }));
  await user.click(screen.getByRole("button", { name: "再構成" }));
  expect(await screen.findByLabelText("再構成したメモ")).toHaveValue(
    saved.text,
  );
  await user.click(screen.getByRole("button", { name: "切り抜きを保存" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(await screen.findByLabelText("本文")).toHaveValue(saved.text);
  expect(stored?.title).toBe("零の発見");
  const uid = stored?.uid;
  first.unmount();
  vi.mocked(getResourceDetailResourceResourceIdGet).mockClear();
  view(`/clippings?clip=${uid}`);
  expect(await screen.findByLabelText("本文")).toHaveValue(saved.text);
  expect(getResourceDetailResourceResourceIdGet).not.toHaveBeenCalled();
});

it("edits saved text with revision and confirms deletion without changing the source", async () => {
  const user = userEvent.setup();
  let stored: Clipping | undefined = { ...saved };
  const fetcher = vi.fn(async (url: string, init: RequestInit = {}) => {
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
  const text = await screen.findByLabelText("本文");
  await user.clear(text);
  await user.type(text, "# 編集\n  学びのメモ\n");
  await user.click(screen.getByRole("button", { name: "変更を保存" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "変更を保存" })).toBeDisabled(),
  );
  const update = fetcher.mock.calls.find(([, init]) => init?.method === "PUT");
  expect(JSON.parse(String(update?.[1]?.body)).revision).toBe(1);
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
    init.method === "PUT"
      ? json({ detail: "別の画面で更新されています" }, 409)
      : json(new URL(url).pathname === "/clippings" ? [saved] : saved),
  );
  vi.stubGlobal("fetch", fetcher);
  view("/clippings?clip=clip");
  await user.type(await screen.findByLabelText("タイトル"), "追記");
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
