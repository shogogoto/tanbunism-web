import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MemoPreview from "./MemoPreview";
import type { ReconstructedMemo } from "./useMemoReconstruction";

const id = "11111111111141118111111111111111";
const memo: ReconstructedMemo = {
  text: "# 書籍\n  本文\n    <- `本文`\n",
  valid: true,
  warnings: [],
  lines: [
    { text: "# 書籍", source_id: null },
    { text: "  本文", source_id: "11111111-1111-4111-8111-111111111111" },
    {
      text: "    <- `本文`",
      source_id: "11111111-1111-4111-8111-111111111111",
    },
  ],
};

it("keeps exact output notation and binds repeated lines to one original ID", async () => {
  const user = userEvent.setup();
  const toggle = vi.fn();
  const { rerender } = render(
    <MemoPreview
      memo={memo}
      availableIds={new Set([id])}
      selected={new Set([id])}
      onToggle={toggle}
      busy={false}
    />,
  );
  expect(screen.getAllByRole("checkbox")).toHaveLength(2);
  const first = screen.getByRole("checkbox", { name: "出力行 2 を含める" });
  expect(first).toBeChecked();
  expect(first).toHaveAccessibleDescription("本文");
  await user.click(first);
  expect(toggle).toHaveBeenCalledWith(id);
  rerender(
    <MemoPreview
      memo={memo}
      availableIds={new Set([id])}
      selected={new Set()}
      onToggle={toggle}
      busy
    />,
  );
  for (const checkbox of screen.getAllByRole("checkbox"))
    expect(checkbox).not.toBeChecked();
  expect(screen.getByText("<- `本文`")).toHaveTextContent("<- `本文`");
  expect(screen.getByLabelText("完成プレビュー")).toHaveClass("overflow-auto");
  expect(screen.getByText("<- `本文`").closest("span")).toHaveClass(
    "whitespace-pre",
  );
  await user.click(first);
  expect(toggle).toHaveBeenCalledTimes(2);
});
