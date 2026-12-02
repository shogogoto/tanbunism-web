import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { toGraph } from "~/shared/lib/network";
import { ResourceDetailProvider } from "./Context";
import ResourceTextSearch from "./TextSearch";
import { resourceDetailFiture } from "./fixture";

it("検索は埋め込みを無視し、用語・別名にも一致して本文へ移動できる", async () => {
  const user = userEvent.setup();
  const scroll = vi.fn();
  render(
    <MemoryRouter>
      <ResourceDetailProvider
        graph={toGraph(resourceDetailFiture.g)}
        uids={{ a: "科学の{方法}を学ぶ", b: "別の文", h: "## 科学史" }}
        terms={{ a: { names: ["学習"], alias: "study" } }}
        rootId={resourceDetailFiture.resource_info.resource.uid}
        resource_info={resourceDetailFiture.resource_info}
      >
        <ResourceTextSearch />
        <p
          id="a"
          ref={(node) => {
            if (node) node.scrollIntoView = scroll;
          }}
        >
          本文の場所
        </p>
      </ResourceDetailProvider>
    </MemoryRouter>,
  );
  const input = screen.getByRole("searchbox", { name: "リソース内を検索" });
  await user.type(input, "科学の方法");
  expect(screen.getByRole("status")).toHaveTextContent("1件の一致");
  await user.click(
    screen.getByRole("link", { name: "学習, study: 科学の{方法}を学ぶ" }),
  );
  expect(scroll).toHaveBeenCalled();
  await user.clear(input);
  await user.type(input, "STUDY");
  expect(screen.getByRole("status")).toHaveTextContent("1件の一致");
  await user.clear(input);
  await user.type(input, "見つからない");
  expect(screen.getByRole("status")).toHaveTextContent("0件の一致");
});
