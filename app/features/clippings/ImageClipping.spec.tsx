import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ImageClipping from "./ImageClipping";
import { createMemoPng } from "./imageExport";

vi.mock("./imageExport", () => ({ createMemoPng: vi.fn() }));

beforeEach(() => {
  vi.mocked(createMemoPng)
    .mockReset()
    .mockResolvedValue({ blob: new Blob(["png"]), width: 600, height: 400 });
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = vi.fn(() => "blob:preview");
      static revokeObjectURL = vi.fn();
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

it("generates only on demand, regenerates at the selected font size and releases URLs", async () => {
  const user = userEvent.setup();
  const view = render(<ImageClipping text="用語: 本文" title="数の現象学" />);
  expect(createMemoPng).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "画像" }));
  const link = await screen.findByRole("link", { name: "PNGを保存" });
  expect(link).toHaveAttribute("download", "数の現象学.png");
  expect(createMemoPng).toHaveBeenLastCalledWith("用語: 本文", 24);
  await user.selectOptions(screen.getByLabelText("画像の文字サイズ"), "32");
  expect(
    screen.queryByRole("link", { name: "PNGを保存" }),
  ).not.toBeInTheDocument();
  await waitFor(() =>
    expect(createMemoPng).toHaveBeenLastCalledWith("用語: 本文", 32),
  );
  await screen.findByRole("link", { name: "PNGを保存" });
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview");
  view.unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
});

it("shows generation errors without offering a stale download", async () => {
  vi.mocked(createMemoPng).mockRejectedValue(new Error("画像が大きすぎます"));
  const user = userEvent.setup();
  render(<ImageClipping text="本文" title="題" />);
  await user.click(screen.getByRole("button", { name: "画像" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "画像が大きすぎます",
  );
  expect(screen.getByRole("button", { name: "PNGを保存" })).toBeDisabled();
});

it("does not expose image generation for an unavailable preview", () => {
  render(<ImageClipping text="本文" title="題" disabled />);
  expect(screen.getByRole("button", { name: "画像" })).toBeDisabled();
});
