import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import ArticleTextEditor from "./ArticleTextEditor";
import { type ArticleImport, type ArticleSource, articleRequest } from "./api";

vi.mock("./api", async (original) => ({
  ...(await original<typeof import("./api")>()),
  articleRequest: vi.fn(),
}));
const request = vi.mocked(articleRequest);
const candidates = [
  {
    name: "概念",
    sentence_id: "one",
    definition: "一冊目の定義",
    resource_id: "r1",
    resource_name: "一冊目",
  },
  {
    name: "概念",
    sentence_id: "two",
    definition: "二冊目の定義",
    resource_id: "r2",
    resource_name: "二冊目",
  },
];
const source: ArticleSource = {
  kind: "term",
  uid: "two",
  title: "概念",
  text: "二冊目の定義",
  href: "/tanbun/two",
  resource_name: "二冊目",
  resource_id: "r2",
};

function Editor() {
  const [text, setText] = useState("");
  const [sources, setSources] = useState<ArticleSource[]>([]);
  const [imports, setImports] = useState<ArticleImport[]>([]);
  return (
    <>
      <ArticleTextEditor
        text={text}
        sources={sources}
        onChange={setText}
        onSourcesChange={setSources}
        imports={imports}
        onImportsChange={setImports}
      />
      <output aria-label="資料">{JSON.stringify(sources)}</output>
      <output aria-label="import">{JSON.stringify(imports)}</output>
    </>
  );
}

beforeEach(() => {
  request.mockReset();
  request.mockImplementation(async (path) =>
    path === "/sources" ? source : candidates,
  );
});

it("does not search ordinary typing, debounces a brace query and selects the precise resource", async () => {
  const user = userEvent.setup();
  render(<Editor />);
  const input = screen.getByLabelText("自分の文章");
  await user.type(input, "考察 ");
  expect(request).not.toHaveBeenCalled();
  await user.type(input, "{{概");
  await screen.findAllByRole("option");
  expect(request.mock.calls[0][0]).toContain("q=%E6%A6%82");
  expect(screen.getByText("一冊目")).toBeVisible();
  expect(screen.getByText("二冊目")).toBeVisible();
  await user.keyboard("{ArrowDown}{Enter}");
  await waitFor(() =>
    expect(input).toHaveValue('@import "二冊目" as A\n考察 {A.概念}'),
  );
  expect(request).toHaveBeenLastCalledWith(
    "/sources",
    "POST",
    { kind: "term", uid: "two" },
    expect.any(AbortSignal),
  );
  expect(screen.getByLabelText("資料")).toHaveTextContent("二冊目の定義");
  expect(input).toHaveFocus();
});

it("inserts a clicked option without losing the textarea focus", async () => {
  const user = userEvent.setup();
  render(<Editor />);
  const input = screen.getByLabelText("自分の文章");
  await user.type(input, "{{概");
  const options = await screen.findAllByRole("option");
  await user.click(options[1]);
  await waitFor(() =>
    expect(input).toHaveValue('@import "二冊目" as A\n{A.概念}'),
  );
});

it("does not query or accept Enter while composing Japanese", async () => {
  render(<Editor />);
  const input = screen.getByLabelText("自分の文章");
  fireEvent.compositionStart(input);
  fireEvent.change(input, {
    target: { value: "{概", selectionStart: 2, selectionEnd: 2 },
  });
  fireEvent.keyDown(input, { key: "Enter", isComposing: true, keyCode: 229 });
  await act(async () => new Promise((resolve) => setTimeout(resolve, 280)));
  expect(request).not.toHaveBeenCalled();
  fireEvent.compositionEnd(input);
  await screen.findAllByRole("option");
  expect(input).toHaveValue("{概");
});

it("discards a late definition response when the user keeps typing", async () => {
  let finish: (value: ArticleSource) => void = () => {};
  request.mockImplementation(async (path) =>
    path === "/sources"
      ? new Promise<ArticleSource>((resolve) => {
          finish = resolve;
        })
      : candidates,
  );
  const user = userEvent.setup();
  render(<Editor />);
  const input = screen.getByLabelText("自分の文章");
  await user.type(input, "{{概");
  await screen.findAllByRole("option");
  await user.keyboard("{Enter}追記");
  await act(async () => finish(source));
  expect(input).toHaveValue("{概追記");
  expect(screen.getByLabelText("資料")).toHaveTextContent("[]");
});

it("closes with Escape and cancels pending search responses", async () => {
  let finish: (value: typeof candidates) => void = () => {};
  request.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const user = userEvent.setup();
  render(<Editor />);
  const input = screen.getByLabelText("自分の文章");
  await user.type(input, "{{概");
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  await user.keyboard("{Escape}");
  expect(
    screen.queryByRole("region", { name: "用語補完" }),
  ).not.toBeInTheDocument();
  await act(async () => finish(candidates));
  expect(screen.queryByRole("option")).not.toBeInTheDocument();
  expect(input).toHaveValue("{概");
});
