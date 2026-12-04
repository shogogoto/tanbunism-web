import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import ArticleContent from "./ArticleContent";
import { articleBody } from "./articlePresentation";

it("renders safe Markdown and replaces import declarations with resource links", () => {
  const { container } = render(
    <MemoryRouter>
      <ArticleContent
        title="記事"
        imports={[{ alias: "A", resource_id: "book", resource_name: "本" }]}
        text={
          '@import "本" as A\n\n## 見出し\n\n**強調**\n\n- 項目\n\n[危険](javascript:alert%281%29)\n\n<script>alert(1)</script>\n<img src="x" onerror="alert(1)">'
        }
      />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("heading", { level: 2, name: "見出し" }),
  ).toBeVisible();
  expect(container.querySelector("strong")).toHaveTextContent("強調");
  expect(screen.getByRole("listitem")).toHaveTextContent("項目");
  expect(screen.getByRole("link", { name: "A: 本" })).toHaveAttribute(
    "href",
    "/resource/book",
  );
  expect(container.textContent).not.toContain("@import");
  expect(container.querySelector("script, img[onerror]")).toBeNull();
  expect(screen.getByText("危険").getAttribute("href")).not.toMatch(
    /javascript:/,
  );
});

it("keeps import syntax in Markdown code examples and malformed declarations", () => {
  const examples =
    '```txt\n@import "本" as A\n```\n\n~~~\n@import "本" as B\n~~~\n    @import "本" as C\n@import broken as D';
  expect(articleBody(`${examples}\n@import "本" as E\n本文`)).toBe(
    `${examples}\n本文`,
  );
});
