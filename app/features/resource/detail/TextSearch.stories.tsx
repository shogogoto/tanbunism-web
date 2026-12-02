import type { Meta, StoryObj } from "@storybook/react-vite";
import { toGraph } from "~/shared/lib/network";
import { ResourceDetailProvider } from "./Context";
import ResourceTextSearch from "./TextSearch";
import { resourceDetailFiture } from "./fixture";

const rootId = resourceDetailFiture.resource_info.resource.uid;
const meta = {
  component: ResourceTextSearch,
  decorators: [
    (Story) => (
      <ResourceDetailProvider
        graph={toGraph({
          directed: true,
          multigraph: true,
          graph: {},
          nodes: [{ id: rootId }, { id: "sentence" }],
          edges: [
            { key: 0, source: rootId, target: "sentence", type: "below" },
          ],
        })}
        rootId={rootId}
        resource_info={resourceDetailFiture.resource_info}
        uids={{ [rootId]: "# 検索テスト", sentence: "科学の{方法}を学ぶ" }}
        terms={{ sentence: { names: ["学習"], alias: "study" } }}
      >
        <div className="mx-auto max-w-3xl p-4">
          <Story />
          <p id="sentence">科学の&#123;方法&#125;を学ぶ</p>
        </div>
      </ResourceDetailProvider>
    ),
  ],
} satisfies Meta<typeof ResourceTextSearch>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
