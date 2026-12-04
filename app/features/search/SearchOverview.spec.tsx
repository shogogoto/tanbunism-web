import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { MemoryRouter, useLocation } from "react-router";
import GlobalHotkeys, {
  HotkeyProvider,
} from "~/features/hotkeys/GlobalHotkeys";
import { HistoryPanelProvider } from "~/shared/history/HistoryPanel";
import UnifiedSearch from ".";
import SearchHeaderControls from "./SearchHeaderControls";
import { previewHasMore } from "./searchPreview";

vi.mock("~/features/auth/AuthProvider", () => ({
  useAuth: () => ({ isAuthenticated: false }),
}));
vi.mock("~/shared/history/hooks", () => ({
  useHistory: () => ({ histories: [] }),
}));
const user = { uid: "reader", username: "reader", display_name: "読書家" };
const resource = { uid: "book", name: "本", authors: [] };
const info = {
  user,
  resource,
  resource_stats: {
    n_char: 10,
    n_sentence: 1,
    n_term: 1,
    n_edge: 0,
    average_degree: 0,
    density: 0,
  },
};
const range = (count: number) => Array.from({ length: count }, (_, i) => i);
let counts: Record<string, number>;
let sizes: Record<string, number[]>;
const server = setupServer(
  http.get("*/tanbun/", ({ request }) => {
    const url = new URL(request.url);
    sizes.knowledge.push(Number(url.searchParams.get("size")));
    return HttpResponse.json({
      total: counts.knowledge,
      data: range(counts.knowledge).map((i) => ({
        uid: `sentence-${i}`,
        sentence: `知識${i}`,
        stats: { score: 1 },
        resource_uid: "book",
      })),
      resource_infos: { book: info },
    });
  }),
  http.post("*/resource/search", async ({ request }) => {
    const body = (await request.json()) as { paging: { size: number } };
    sizes.resource.push(body.paging.size);
    return HttpResponse.json({
      total: counts.resource,
      data: range(counts.resource).map((i) => ({
        ...info,
        resource: { ...resource, uid: `book-${i}`, name: `本${i}` },
      })),
    });
  }),
  http.post("*/user/search", async ({ request }) => {
    const body = (await request.json()) as { paging: { size: number } };
    sizes.user.push(body.paging.size);
    return HttpResponse.json({
      total: counts.user,
      data: range(counts.user).map((i) => ({
        user: { ...user, uid: `reader-${i}`, display_name: `読書家${i}` },
        level: 1,
      })),
    });
  }),
  http.get("*/articles/public/search", ({ request }) => {
    sizes.article.push(Number(new URL(request.url).searchParams.get("limit")));
    return HttpResponse.json({
      has_more: false,
      data: range(counts.article).map((i) => ({
        uid: `article-${i}`,
        title: `記事${i}`,
        published_at: 1000,
        author_name: "著者",
      })),
    });
  }),
  http.get("*/quiz/search", ({ request }) => {
    sizes.quiz.push(Number(new URL(request.url).searchParams.get("size")));
    return HttpResponse.json({
      total: counts.quiz,
      data: range(counts.quiz).map((i) => ({
        target_score: 1,
        resource_id: "book",
        resource_name: "本",
        creator_id: "reader",
        quiz: {
          quiz_id: `quiz-${i}`,
          quiz_type: "term2sent",
          prompt: { subject: `クイズ${i}`, answer_kind: "sentence" },
          statement: `クイズ${i}`,
          options: {},
          correct: [],
          no_correct_option: false,
        },
      })),
    });
  }),
);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  counts = { knowledge: 6, resource: 6, article: 6, quiz: 6, user: 6 };
  sizes = { knowledge: [], resource: [], article: [], quiz: [], user: [] };
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
function Location() {
  const location = useLocation();
  return (
    <output aria-label="現在地">{location.pathname + location.search}</output>
  );
}
function view() {
  return render(
    <MemoryRouter initialEntries={["/search?q=数学"]}>
      <HistoryPanelProvider>
        <HotkeyProvider>
          <SearchHeaderControls />
          <UnifiedSearch />
          <GlobalHotkeys />
          <Location />
        </HotkeyProvider>
      </HistoryPanelProvider>
    </MemoryRouter>,
  );
}

it("uses one input without tabs, fetching six and displaying only five results per type", async () => {
  view();
  expect(screen.getAllByRole("searchbox")).toHaveLength(1);
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  for (const name of ["知識", "リソース", "記事", "クイズ", "ユーザー"]) {
    const section = screen.getByRole("region", { name: `${name}の検索結果` });
    await waitFor(() =>
      expect(section.querySelectorAll("[data-hotkey-item]")).toHaveLength(5),
    );
    expect(
      within(section).getByRole("link", { name: `${name}をもっと見る` }),
    ).toBeVisible();
  }
  expect(Object.values(sizes).map((values) => values[0])).toEqual([
    6, 6, 6, 6, 6,
  ]);
  expect(screen.queryByText("知識5")).not.toBeInTheDocument();
  expect(screen.queryByText("記事5")).not.toBeInTheDocument();
});

it("keeps the query on more/back navigation and reuses full article search", async () => {
  const ui = userEvent.setup();
  view();
  await ui.click(await screen.findByRole("link", { name: "記事をもっと見る" }));
  expect(screen.getByRole("tab", { name: "記事" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await screen.findByRole("link", { name: "記事5" });
  expect(screen.getByLabelText("現在地")).toHaveTextContent("type=article");
  expect(screen.getByRole("searchbox")).toHaveValue("数学");
  expect(sizes.article).toEqual([6, 20]);
  await ui.click(screen.getByRole("link", { name: "すべての検索結果へ" }));
  await screen.findByRole("link", { name: "記事をもっと見る" });
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  expect(screen.getByRole("searchbox")).toHaveValue("数学");
});

it("hides empty sections and shows no more link for exactly five results", async () => {
  counts = { knowledge: 0, resource: 0, article: 5, quiz: 0, user: 0 };
  view();
  await screen.findByRole("link", { name: "記事4" });
  await waitFor(() => expect(screen.getAllByRole("region")).toHaveLength(1));
  expect(
    screen.queryByRole("link", { name: "記事をもっと見る" }),
  ).not.toBeInTheDocument();
});

it("shows an overall empty state", async () => {
  counts = { knowledge: 0, resource: 0, article: 0, quiz: 0, user: 0 };
  view();
  expect(await screen.findByText("検索結果はありません")).toBeVisible();
  expect(screen.queryByRole("region")).not.toBeInTheDocument();
});

it("allows repeated section-only retries while other sections remain usable", async () => {
  let attempts = 0;
  server.use(
    http.get("*/articles/public/search", () => {
      attempts++;
      return attempts < 3
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.json({
            data: [
              {
                uid: "fixed",
                title: "再取得できた記事",
                author_name: "著者",
                published_at: 1000,
              },
            ],
            has_more: false,
          });
    }),
  );
  const ui = userEvent.setup();
  view();
  await screen.findByRole("alert");
  expect(await screen.findByText("知識0")).toBeVisible();
  const section = screen.getByRole("region", { name: "記事の検索結果" });
  await ui.click(within(section).getByRole("button", { name: "再読み込み" }));
  await within(section).findByRole("alert");
  await ui.click(within(section).getByRole("button", { name: "再読み込み" }));
  await screen.findByRole("link", { name: "再取得できた記事" });
  expect(sizes.knowledge).toEqual([6]);
});

it("ignores late results when the search query changes", async () => {
  let resolve: (response: Response) => void = () => {};
  server.use(
    http.get("*/articles/public/search", ({ request }) =>
      new URL(request.url).searchParams.get("q") === "数学"
        ? new Promise<Response>((done) => {
            resolve = done;
          })
        : HttpResponse.json({
            data: [
              {
                uid: "new",
                title: "新しい検索結果",
                author_name: "著者",
                published_at: 1000,
              },
            ],
            has_more: false,
          }),
    ),
  );
  view();
  await screen.findByText("知識0");
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "論理" },
  });
  await screen.findByRole("link", { name: "新しい検索結果" });
  await act(async () =>
    resolve(
      HttpResponse.json({
        data: [
          {
            uid: "old",
            title: "古い検索結果",
            author_name: "著者",
            published_at: 1000,
          },
        ],
        has_more: false,
      }),
    ),
  );
  expect(screen.queryByText("古い検索結果")).not.toBeInTheDocument();
});

it("detects a continuation without needing a total count for articles", () => {
  expect(previewHasMore({ type: "article", data: [], has_more: true })).toBe(
    true,
  );
  expect(previewHasMore({ type: "article", data: [], has_more: false })).toBe(
    false,
  );
});
