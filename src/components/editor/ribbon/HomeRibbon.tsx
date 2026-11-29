import { For, Show, createMemo, type Component } from "solid-js";
import type { Editor } from "@tiptap/core";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Eraser,
  Highlighter,
  IndentDecrease,
  IndentIncrease,
  Italic,
  List,
  ListOrdered,
  Palette,
  Redo2,
  Strikethrough,
  Subscript,
  Superscript,
  Underline,
  Undo2,
} from "lucide-solid";
import type { EditorUiState } from "../../../lib/editor-actions";
import {
  adjustFontSize,
  applyParagraphStyle,
  changeIndent,
  clearFormatting,
  clearHighlight,
  clearTextColor,
  setAlignment,
  setFontFamily,
  setFontSize,
  setHighlight,
  setLineHeight,
  setTextColor,
} from "../../../lib/editor-actions";
import {
  FONT_OPTIONS,
  FONT_SIZE_OPTIONS,
  HIGHLIGHT_COLORS,
  LINE_SPACING_OPTIONS,
  TEXT_COLORS,
} from "../../../lib/editor";
import { ColorMenu, RibbonButton, RibbonDivider, RibbonGroup, RibbonSelect } from "./controls";

export interface HomeRibbonProps {
  editor: Editor;
  state: EditorUiState;
  onOpenFind: () => void;
}

export const HomeRibbon: Component<HomeRibbonProps> = props => {
  const fontOptions = createMemo(() => {
    const current = props.state.fontFamily;
    if (!current || FONT_OPTIONS.some(option => option.value === current)) return FONT_OPTIONS;
    return [{ label: current, value: current }, ...FONT_OPTIONS];
  });

  const sizeOptions = createMemo(() => {
    const values = Array.from(new Set([...FONT_SIZE_OPTIONS, Math.round(props.state.fontSize * 2) / 2])).sort(
      (a, b) => a - b,
    );
    return values.map(value => ({ label: String(value), value: String(value) }));
  });

  const lineOptions = createMemo(() => {
    const options = LINE_SPACING_OPTIONS.map(option => ({ label: option.label, value: option.value }));
    if (!options.some(option => option.value === props.state.lineHeight)) {
      options.unshift({ label: `${props.state.lineHeight} 倍`, value: props.state.lineHeight });
    }
    return options;
  });

  return (
    <>
      <RibbonGroup label="历史">
        <RibbonButton
          label="撤销"
          icon={<Undo2 size={16} />}
          disabled={!props.state.canUndo}
          onClick={() => props.editor.chain().focus().undo().run()}
        />
        <RibbonButton
          label="重做"
          icon={<Redo2 size={16} />}
          disabled={!props.state.canRedo}
          onClick={() => props.editor.chain().focus().redo().run()}
        />
      </RibbonGroup>
      <RibbonDivider />

      <RibbonGroup label="样式">
        <RibbonSelect
          label="段落样式"
          width="108px"
          value={props.state.paragraphStyle}
          onChange={value => applyParagraphStyle(props.editor, value as EditorUiState["paragraphStyle"])}
          options={[
            { label: "正文", value: "p" },
            { label: "标题 1", value: "h1" },
            { label: "标题 2", value: "h2" },
            { label: "标题 3", value: "h3" },
            { label: "标题 4", value: "h4" },
            { label: "引用", value: "blockquote" },
          ]}
        />
        <span class="ribbon-select-caption">段落样式</span>
      </RibbonGroup>
      <RibbonDivider />

      <RibbonGroup label="字体" wide>
        <RibbonSelect
          label="字体"
          width="118px"
          value={props.state.fontFamily}
          onChange={value => setFontFamily(props.editor, value)}
          options={fontOptions().map(option => ({ label: option.label, value: option.value }))}
        />
        <RibbonSelect
          label="字号（磅）"
          width="62px"
          value={String(props.state.fontSize)}
          onChange={value => setFontSize(props.editor, Number(value))}
          options={sizeOptions()}
        />
        <button
          type="button"
          class="ribbon-tiny"
          title="增大字号"
          onClick={() => adjustFontSize(props.editor, 0.5)}
        >
          A<sup>+</sup>
        </button>
        <button
          type="button"
          class="ribbon-tiny"
          title="减小字号"
          onClick={() => adjustFontSize(props.editor, -0.5)}
        >
          A<sup>−</sup>
        </button>
        <RibbonDivider />
        <RibbonButton
          label="加粗"
          icon={<Bold size={15} />}
          active={props.state.bold}
          onClick={() => props.editor.chain().focus().toggleBold().run()}
        />
        <RibbonButton
          label="斜体"
          icon={<Italic size={15} />}
          active={props.state.italic}
          onClick={() => props.editor.chain().focus().toggleItalic().run()}
        />
        <RibbonButton
          label="下划线"
          icon={<Underline size={15} />}
          active={props.state.underline}
          onClick={() => props.editor.chain().focus().toggleUnderline().run()}
        />
        <RibbonButton
          label="删除线"
          icon={<Strikethrough size={15} />}
          active={props.state.strike}
          onClick={() => props.editor.chain().focus().toggleStrike().run()}
        />
        <RibbonButton
          label="上标"
          icon={<Superscript size={15} />}
          active={props.state.superscript}
          onClick={() => props.editor.chain().focus().toggleSuperscript().run()}
        />
        <RibbonButton
          label="下标"
          icon={<Subscript size={15} />}
          active={props.state.subscript}
          onClick={() => props.editor.chain().focus().toggleSubscript().run()}
        />
        <ColorMenu
          label="文字颜色"
          icon={<Palette size={15} />}
          value={props.state.color}
          colors={TEXT_COLORS}
          fallback="#18211c"
          onPick={color => setTextColor(props.editor, color)}
          onClear={() => clearTextColor(props.editor)}
        />
        <ColorMenu
          label="突出显示"
          icon={<Highlighter size={15} />}
          value={props.state.highlight}
          colors={HIGHLIGHT_COLORS}
          fallback="#fff1a8"
          onPick={color => setHighlight(props.editor, color)}
          onClear={() => clearHighlight(props.editor)}
        />
        <RibbonButton
          label="清除格式"
          icon={<Eraser size={15} />}
          onClick={() => clearFormatting(props.editor)}
        />
      </RibbonGroup>
      <RibbonDivider />

      <RibbonGroup label="段落" wide>
        <RibbonButton
          label="左对齐"
          icon={<AlignLeft size={15} />}
          active={props.state.align === "left"}
          onClick={() => setAlignment(props.editor, "left")}
        />
        <RibbonButton
          label="居中"
          icon={<AlignCenter size={15} />}
          active={props.state.align === "center"}
          onClick={() => setAlignment(props.editor, "center")}
        />
        <RibbonButton
          label="右对齐"
          icon={<AlignRight size={15} />}
          active={props.state.align === "right"}
          onClick={() => setAlignment(props.editor, "right")}
        />
        <RibbonButton
          label="两端对齐"
          icon={<AlignJustify size={15} />}
          active={props.state.align === "justify"}
          onClick={() => setAlignment(props.editor, "justify")}
        />
        <RibbonDivider />
        <RibbonButton
          label="项目符号"
          icon={<List size={15} />}
          active={props.state.bulletList}
          onClick={() => props.editor.chain().focus().toggleBulletList().run()}
        />
        <RibbonButton
          label="编号列表"
          icon={<ListOrdered size={15} />}
          active={props.state.orderedList}
          onClick={() => props.editor.chain().focus().toggleOrderedList().run()}
        />
        <RibbonButton
          label="减少缩进"
          icon={<IndentDecrease size={15} />}
          onClick={() => changeIndent(props.editor, -1)}
        />
        <RibbonButton
          label="增加缩进"
          icon={<IndentIncrease size={15} />}
          onClick={() => changeIndent(props.editor, 1)}
        />
        <RibbonSelect
          label="行距"
          width="86px"
          value={props.state.lineHeight}
          onChange={value => setLineHeight(props.editor, value)}
          options={lineOptions()}
        />
      </RibbonGroup>

    </>
  );
};
