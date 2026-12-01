import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CopyClipping, { formatClippingCopy } from "./CopyClipping";

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

it("leaves raw text intact and frames only the clipboard output", async () => {
  const user = userEvent.setup();
  const clipboard = vi
    .spyOn(navigator.clipboard, "writeText")
    .mockResolvedValue();
  const text = "記憶: 保持する働き\n";
  render(<CopyClipping text={text} />);
  await user.click(screen.getByRole("button", { name: "コピー" }));
  expect(clipboard).toHaveBeenLastCalledWith(text);
  await user.click(
    screen.getByRole("checkbox", { name: "区切り線を付けてコピー" }),
  );
  await user.click(screen.getByRole("button", { name: "コピー" }));
  expect(clipboard).toHaveBeenLastCalledWith(
    "--------\n記憶: 保持する働き\n--------",
  );
  expect(formatClippingCopy(text, false)).toBe(text);
});

it("keeps clipboard failures visible and prevents copying a stale preview", async () => {
  const user = userEvent.setup();
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
    new Error("denied"),
  );
  const view = render(<CopyClipping text="本文" />);
  await user.click(screen.getByRole("button", { name: "コピー" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "コピーできませんでした",
  );
  view.rerender(<CopyClipping text="本文" disabled />);
  expect(screen.getByRole("button", { name: "コピー" })).toBeDisabled();
});
