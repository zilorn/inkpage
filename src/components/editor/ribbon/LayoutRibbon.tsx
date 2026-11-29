import { For, type Component } from "solid-js";
import {
  Columns3,
  FileCog,
  PanelTop,
  RectangleHorizontal,
  RectangleVertical,
} from "lucide-solid";
import type { PageSettings, PageSizeName } from "../../../lib/types";
import {
  FONT_SIZE_OPTIONS,
  FONT_OPTIONS,
  LINE_SPACING_OPTIONS,
} from "../../../lib/editor";
import {
  MARGIN_PRESETS,
  PAGE_PRESETS,
  dimensionsFor,
  pageLabel,
} from "../../../lib/page";
import {
  RibbonDivider,
  RibbonGroup,
  RibbonSelect,
  RibbonTextButton,
} from "./controls";

function sameMargins(a: PageSettings["margins"], b: PageSettings["margins"]) {
  return (
    Math.abs(a.top - b.top) < 0.1 &&
    Math.abs(a.right - b.right) < 0.1 &&
    Math.abs(a.bottom - b.bottom) < 0.1 &&
    Math.abs(a.left - b.left) < 0.1
  );
}

export const LayoutRibbon: Component<{
  page: PageSettings;
  onPageChange: (page: PageSettings) => void;
  onOpenPageSetup: () => void;
}> = props => {
  const changeSize = (value: string) => {
    const size = value as PageSizeName;
    if (size === "Custom") {
      props.onPageChange({ ...props.page, size });
      return;
    }
    const dimensions = dimensionsFor(size, props.page.orientation);
    props.onPageChange({ ...props.page, size, ...dimensions });
  };

  const changeOrientation = (orientation: "portrait" | "landscape") => {
    if (orientation === props.page.orientation) return;
    if (props.page.size === "Custom") {
      props.onPageChange({
        ...props.page,
        orientation,
        width: props.page.height,
        height: props.page.width,
      });
      return;
    }
    const dimensions = dimensionsFor(props.page.size, orientation);
    props.onPageChange({ ...props.page, orientation, ...dimensions });
  };

  return (
    <>
      <RibbonGroup label="页面设置">
        <RibbonSelect
          label="纸张大小"
          width="110px"
          value={props.page.size}
          onChange={changeSize}
          options={[
            ...Object.entries(PAGE_PRESETS).map(([value, preset]) => ({
              label: `${preset.label}  ${preset.note}`,
              value,
            })),
            { label: "自定义尺寸", value: "Custom" },
          ]}
        />
        <RibbonTextButton
          label="纵向"
          icon={<RectangleVertical size={14} />}
          active={props.page.orientation === "portrait"}
          onClick={() => changeOrientation("portrait")}
        />
        <RibbonTextButton
          label="横向"
          icon={<RectangleHorizontal size={14} />}
          active={props.page.orientation === "landscape"}
          onClick={() => changeOrientation("landscape")}
        />
        <RibbonTextButton
          label="页面设置"
          icon={<FileCog size={15} />}
          onClick={props.onOpenPageSetup}
        />
      </RibbonGroup>
      <RibbonDivider />

      <RibbonGroup label="页边距">
        <For each={MARGIN_PRESETS}>
          {preset => (
            <RibbonTextButton
              label={preset.label}
              active={sameMargins(props.page.margins, preset.value)}
              onClick={() => props.onPageChange({ ...props.page, margins: { ...preset.value } })}
            />
          )}
        </For>
        <span class="ribbon-note">{pageLabel(props.page)}</span>
      </RibbonGroup>
      <RibbonDivider />

      <RibbonGroup label="页眉页脚">
        <RibbonTextButton
          label="页眉页脚"
          icon={<PanelTop size={15} />}
          onClick={props.onOpenPageSetup}
        />
        <RibbonTextButton
          label={props.page.pageNumbers ? "关闭页码" : "显示页码"}
          icon={<Columns3 size={15} />}
          active={props.page.pageNumbers}
          onClick={() => props.onPageChange({ ...props.page, pageNumbers: !props.page.pageNumbers })}
        />
      </RibbonGroup>
      <RibbonDivider />

      <RibbonGroup label="默认版式">
        <RibbonSelect
          label="默认字体"
          width="118px"
          value={props.page.defaultFont}
          onChange={value => props.onPageChange({ ...props.page, defaultFont: value })}
          options={FONT_OPTIONS.map(option => ({ label: option.label, value: option.value }))}
        />
        <RibbonSelect
          label="默认字号"
          width="62px"
          value={String(props.page.defaultFontSize)}
          onChange={value =>
            props.onPageChange({ ...props.page, defaultFontSize: Number(value) })
          }
          options={FONT_SIZE_OPTIONS.map(value => ({ label: String(value), value: String(value) }))}
        />
        <RibbonSelect
          label="默认行距"
          width="92px"
          value={String(props.page.lineSpacing)}
          onChange={value => props.onPageChange({ ...props.page, lineSpacing: Number(value) })}
          options={LINE_SPACING_OPTIONS.map(option => ({
            label: option.label,
            value: option.value,
          }))}
        />
      </RibbonGroup>
    </>
  );
};
