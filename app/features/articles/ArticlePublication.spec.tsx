import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import ArticlePublication from "./ArticlePublication";
import type { Article } from "./api";

const article: Article = {
  uid: "article-id",
  title: "自分の考察",
  text: "考察の本文",
  sources: [],
  revision: 1,
  created: 0,
  updated: 0,
};

it("shows the exact imported definition and source before confirmation", async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <ArticlePublication
        article={{
          ...article,
          imports: [
            {
              alias: "A",
              resource_id: "private-resource",
              resource_name: "出典の本",
              definitions: [
                {
                  name: "概念",
                  sentence_id: "private-sentence",
                  text: "公開確認する定義",
                },
              ],
            },
          ],
        }}
        dirty={false}
        busy={false}
        onChange={vi.fn()}
      />
    </MemoryRouter>,
  );
  await user.click(screen.getByRole("button", { name: "公開する" }));
  expect(
    screen.getByRole("region", { name: "参照した用語" }),
  ).toHaveTextContent("A.概念");
  expect(screen.getByText("公開確認する定義")).toBeVisible();
  expect(screen.getByRole("link", { name: "A: 出典の本" })).toHaveAttribute(
    "href",
    "/resource/private-resource",
  );
});

it("requires confirmation and previews exactly the saved title and body", async () => {
  const change = vi.fn().mockResolvedValue(undefined);
  const user = userEvent.setup();
  render(
    <ArticlePublication
      article={article}
      dirty={false}
      busy={false}
      onChange={change}
    />,
  );
  await user.click(screen.getByRole("button", { name: "公開する" }));
  expect(change).not.toHaveBeenCalled();
  expect(screen.getByRole("heading", { name: article.title })).toBeVisible();
  expect(screen.getByText(article.text)).toBeVisible();
  expect(screen.getByRole("button", { name: "戻る" })).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(change).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "公開する" }));
  await user.click(screen.getByRole("button", { name: "この内容で公開する" }));
  expect(change).toHaveBeenCalledExactlyOnceWith(true);
});

it("blocks publishing unsaved content but still allows withdrawing an existing publication", async () => {
  const change = vi.fn().mockResolvedValue(undefined);
  const user = userEvent.setup();
  render(
    <ArticlePublication
      article={{ ...article, published_at: 1000, published_revision: 1 }}
      dirty
      busy={false}
      onChange={change}
    />,
  );
  expect(screen.getByRole("button", { name: "公開内容を更新" })).toBeDisabled();
  expect(screen.getByRole("link", { name: "公開記事を見る" })).toHaveAttribute(
    "href",
    "/articles/article-id",
  );
  await user.click(screen.getByRole("button", { name: "非公開に戻す" }));
  expect(change).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "非公開にする" }));
  expect(change).toHaveBeenCalledExactlyOnceWith(false);
});

it("allows explicitly refreshing publication metadata even for an unchanged saved revision", () => {
  const props = { dirty: false, busy: false, onChange: vi.fn() };
  const view = render(
    <ArticlePublication
      {...props}
      article={{ ...article, published_at: 1000, published_revision: 1 }}
    />,
  );
  expect(screen.getByRole("button", { name: "公開内容を更新" })).toBeEnabled();
  view.rerender(
    <ArticlePublication
      {...props}
      article={{
        ...article,
        revision: 2,
        published_at: 1000,
        published_revision: 1,
      }}
    />,
  );
  expect(screen.getByRole("button", { name: "公開内容を更新" })).toBeEnabled();
});
