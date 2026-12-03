import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import MemoPreview from "./MemoPreview";
import { memoEditorRows } from "./editorRows";

const meta = {
  component: MemoPreview,
  args: {
    rows: memoEditorRows(
      [
        {
          id: "a",
          text: "インド->アラビア->ヨーロッパ",
          name: "筆算",
          depth: 0,
        },
        { id: "b", text: "未選択の補足", name: "", depth: 1 },
      ],
      {
        text: "# 数学の歴史\n  筆算: インド\n    -> アラビア\n      -> ヨーロッパ\n",
        valid: true,
        warnings: [],
        lines: [
          { text: "# 数学の歴史", source_id: null },
          { text: "  筆算: インド", source_id: "a" },
          { text: "    -> アラビア", source_id: "a" },
          { text: "      -> ヨーロッパ", source_id: "a" },
        ],
      },
    ),
    selected: new Set(["a"]),
    busy: false,
    onToggle: () => {},
  },
  render: function Preview(args) {
    const [selected, setSelected] = useState(args.selected);
    return (
      <MemoPreview
        {...args}
        selected={selected}
        onToggle={(id) =>
          setSelected(
            new Set(
              selected.has(id)
                ? [...selected].filter((value) => value !== id)
                : [...selected, id],
            ),
          )
        }
      />
    );
  },
} satisfies Meta<typeof MemoPreview>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
