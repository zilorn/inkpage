import { type Component } from "solid-js";
import type { Editor } from "@tiptap/core";
import {
  CalendarDays,
  Image as ImageIcon,
  Link2,
  ListTree,
  Minus,
  SeparatorHorizontal,
  Sigma,
  Unlink,
} from "lucide-solid";
import type { EditorUiState } from "@inkpage/core";
import {
  insertHorizontalRule,
  insertPageBreak,
  insertTableOfContents,
  insertToday,
} from "@inkpage/core";
import { RibbonDivider, RibbonGroup, RibbonTextButton, TableGridPicker } from "./controls";

export interface InsertRibbonProps {
  editor: Editor;
  state: EditorUiState;
  onRequestImage: () => void;
  onOpenLink: () => void;
  onRequestEquation: () => void;
}

export const InsertRibbon: Component<InsertRibbonProps> = props => (
  <>
    <RibbonGroup label="表格">
      <TableGridPicker editor={props.editor} />
    </RibbonGroup>
    <RibbonDivider />

    <RibbonGroup label="插图">
      <RibbonTextButton
        label="图片"
        icon={<ImageIcon size={15} />}
        onClick={props.onRequestImage}
      />
      <RibbonTextButton
        label={props.state.link ? "编辑链接" : "链接"}
        icon={<Link2 size={15} />}
        active={Boolean(props.state.link)}
        onClick={props.onOpenLink}
      />
      <RibbonTextButton
        label="取消链接"
        icon={<Unlink size={15} />}
        disabled={!props.state.link}
        onClick={() => props.editor.chain().focus().extendMarkRange("link").unsetLink().run()}
      />
    </RibbonGroup>
    <RibbonDivider />

    <RibbonGroup label="页面元素">
      <RibbonTextButton
        label="分页符"
        icon={<SeparatorHorizontal size={15} />}
        onClick={() => insertPageBreak(props.editor)}
      />
      <RibbonTextButton
        label="目录"
        icon={<ListTree size={15} />}
        onClick={() => insertTableOfContents(props.editor)}
      />
      <RibbonTextButton
        label="分隔线"
        icon={<Minus size={15} />}
        onClick={() => insertHorizontalRule(props.editor)}
      />
      <RibbonTextButton
        label="插入日期"
        icon={<CalendarDays size={15} />}
        onClick={() => insertToday(props.editor)}
      />
    </RibbonGroup>
    <RibbonDivider />

    <RibbonGroup label="公式">
      <RibbonTextButton
        label="公式"
        icon={<Sigma size={15} />}
        onClick={props.onRequestEquation}
      />
    </RibbonGroup>
  </>
);
