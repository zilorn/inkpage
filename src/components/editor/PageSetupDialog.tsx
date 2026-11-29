import {
  For,
  Show,
  createEffect,
  createSignal,
  type Component,
} from "solid-js";
import { FileText, LayoutTemplate, PanelTop, Ruler } from "lucide-solid";
import type { PageSettings, PageSizeName } from "../../lib/types";
import {
  FONT_OPTIONS,
  FONT_SIZE_OPTIONS,
  LINE_SPACING_OPTIONS,
} from "../../lib/editor";
import {
  MARGIN_PRESETS,
  PAGE_PRESETS,
  dimensionsFor,
  normalizePageSettings,
  pageLabel,
} from "../../lib/page";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Field, FormGrid, Segmented, SelectField, TextField, ToggleSwitch } from "../ui/Field";

type SetupTab = "paper" | "margins" | "header";

export const PageSetupDialog: Component<{
  open: boolean;
  page: PageSettings;
  onClose: () => void;
  onSave: (page: PageSettings) => void;
}> = props => {
  const [draft, setDraft] = createSignal<PageSettings>(props.page);
  const [tab, setTab] = createSignal<SetupTab>("paper");

  createEffect(() => {
    if (props.open) {
      setDraft({
        ...props.page,
        margins: { ...props.page.margins },
      });
      setTab("paper");
    }
  });

  const patch = (next: Partial<PageSettings>) => setDraft(current => ({ ...current, ...next }));
  const patchMargin = (key: keyof PageSettings["margins"], value: number) =>
    setDraft(current => ({
      ...current,
      margins: { ...current.margins, [key]: Number.isFinite(value) ? value : 0 },
    }));

  const changeSize = (value: string) => {
    const size = value as PageSizeName;
    if (size === "Custom") {
      patch({ size });
      return;
    }
    const dimensions = dimensionsFor(size as Exclude<PageSizeName, "Custom">, draft().orientation);
    patch({ size, ...dimensions });
  };

  const changeOrientation = (value: string) => {
    const orientation = value === "landscape" ? "landscape" : "portrait";
    if (orientation === draft().orientation) return;
    if (draft().size === "Custom") {
      patch({ orientation, width: draft().height, height: draft().width });
    } else {
      const currentSize = draft().size as Exclude<PageSizeName, "Custom">;
      const dimensions = dimensionsFor(currentSize, orientation);
      patch({ orientation, ...dimensions });
    }
  };

  const apply = () => {
    props.onSave(normalizePageSettings(draft()));
    props.onClose();
  };

  return (
    <Modal
      open={props.open}
      onClose={props.onClose}
      title="页面设置"
      eyebrow="PAGE SETUP"
      description="控制纸张、页边距、页眉页脚与文档默认版式。设置会同步到编辑画布和 Word 导出。"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={props.onClose}>
            取消
          </Button>
          <Button variant="primary" onClick={apply}>
            应用设置
          </Button>
        </>
      }
    >
      <div class="page-setup">
        <div class="page-setup__tabs" role="tablist">
          <button
            type="button"
            data-active={tab() === "paper" ? "true" : undefined}
            onClick={() => setTab("paper")}
          >
            <FileText size={14} /> 纸张与版式
          </button>
          <button
            type="button"
            data-active={tab() === "margins" ? "true" : undefined}
            onClick={() => setTab("margins")}
          >
            <Ruler size={14} /> 页边距
          </button>
          <button
            type="button"
            data-active={tab() === "header" ? "true" : undefined}
            onClick={() => setTab("header")}
          >
            <PanelTop size={14} /> 页眉页脚
          </button>
        </div>

        <div class="page-setup__summary">
          <span class="page-setup__summary-icon">
            <LayoutTemplate size={16} />
          </span>
          <div>
            <strong>{pageLabel(draft())}</strong>
            <p>
              {draft().width} × {draft().height} mm · 边距 {draft().margins.top} /{" "}
              {draft().margins.right} / {draft().margins.bottom} / {draft().margins.left} mm
            </p>
          </div>
        </div>

        <Show when={tab() === "paper"}>
          <div class="page-setup__section">
            <h3>纸张</h3>
            <FormGrid>
              <SelectField
                label="纸张大小"
                value={draft().size}
                onChange={event => changeSize(event.currentTarget.value)}
                options={[
                  ...Object.entries(PAGE_PRESETS).map(([value, preset]) => ({
                    label: `${preset.label} · ${preset.note}`,
                    value,
                  })),
                  { label: "自定义尺寸", value: "Custom" },
                ]}
              />
              <Field label="方向">
                <Segmented
                  value={draft().orientation}
                  onChange={changeOrientation}
                  options={[
                    { label: "纵向", value: "portrait" },
                    { label: "横向", value: "landscape" },
                  ]}
                />
              </Field>
              <Show when={draft().size === "Custom"}>
                <TextField
                  label="页面宽度（mm）"
                  type="number"
                  min="80"
                  max="1000"
                  value={draft().width}
                  onInput={event => patch({ width: Number(event.currentTarget.value) })}
                />
                <TextField
                  label="页面高度（mm）"
                  type="number"
                  min="80"
                  max="1000"
                  value={draft().height}
                  onInput={event => patch({ height: Number(event.currentTarget.value) })}
                />
              </Show>
            </FormGrid>
          </div>

          <div class="page-setup__section">
            <h3>文档默认版式</h3>
            <FormGrid columns={3}>
              <SelectField
                label="默认字体"
                value={draft().defaultFont}
                onChange={event => patch({ defaultFont: event.currentTarget.value })}
                options={FONT_OPTIONS.map(option => ({ label: option.label, value: option.value }))}
              />
              <SelectField
                label="默认字号"
                value={String(draft().defaultFontSize)}
                onChange={event => patch({ defaultFontSize: Number(event.currentTarget.value) })}
                options={FONT_SIZE_OPTIONS.map(value => ({
                  label: `${value} pt`,
                  value: String(value),
                }))}
              />
              <SelectField
                label="默认行距"
                value={String(draft().lineSpacing)}
                onChange={event => patch({ lineSpacing: Number(event.currentTarget.value) })}
                options={LINE_SPACING_OPTIONS.map(option => ({
                  label: option.label,
                  value: option.value,
                }))}
              />
            </FormGrid>
          </div>
        </Show>

        <Show when={tab() === "margins"}>
          <div class="page-setup__section">
            <h3>页边距预设</h3>
            <div class="margin-presets">
              <For each={MARGIN_PRESETS}>
                {preset => (
                  <button
                    type="button"
                    class="margin-preset"
                    data-active={
                      Math.abs(draft().margins.top - preset.value.top) < 0.1 &&
                      Math.abs(draft().margins.right - preset.value.right) < 0.1
                        ? "true"
                        : undefined
                    }
                    onClick={() => patch({ margins: { ...preset.value } })}
                  >
                    <strong>{preset.label}</strong>
                    <span>{preset.detail}</span>
                  </button>
                )}
              </For>
            </div>
          </div>

          <div class="page-setup__section">
            <h3>自定义页边距</h3>
            <FormGrid>
              <TextField
                label="上（mm）"
                type="number"
                min="0"
                max="120"
                step="0.1"
                value={draft().margins.top}
                onInput={event => patchMargin("top", Number(event.currentTarget.value))}
              />
              <TextField
                label="下（mm）"
                type="number"
                min="0"
                max="120"
                step="0.1"
                value={draft().margins.bottom}
                onInput={event => patchMargin("bottom", Number(event.currentTarget.value))}
              />
              <TextField
                label="左（mm）"
                type="number"
                min="0"
                max="120"
                step="0.1"
                value={draft().margins.left}
                onInput={event => patchMargin("left", Number(event.currentTarget.value))}
              />
              <TextField
                label="右（mm）"
                type="number"
                min="0"
                max="120"
                step="0.1"
                value={draft().margins.right}
                onInput={event => patchMargin("right", Number(event.currentTarget.value))}
              />
            </FormGrid>
          </div>
        </Show>

        <Show when={tab() === "header"}>
          <div class="page-setup__section">
            <h3>页眉与页脚</h3>
            <FormGrid>
              <TextField
                label="页眉文字"
                placeholder="例如：INKPAGE / 产品文档"
                value={draft().headerText}
                onInput={event => patch({ headerText: event.currentTarget.value })}
              />
              <TextField
                label="页脚文字"
                placeholder="例如：内部资料 · 请勿外传"
                value={draft().footerText}
                onInput={event => patch({ footerText: event.currentTarget.value })}
              />
              <TextField
                label="页眉距顶部（mm）"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={draft().headerDistance}
                onInput={event => patch({ headerDistance: Number(event.currentTarget.value) })}
              />
              <TextField
                label="页脚距底部（mm）"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={draft().footerDistance}
                onInput={event => patch({ footerDistance: Number(event.currentTarget.value) })}
              />
            </FormGrid>
            <div class="page-setup__toggles">
              <ToggleSwitch
                label="显示页码"
                description="在页脚插入 Word PAGE 域，预览与导出都会保留。"
                checked={draft().pageNumbers}
                onChange={checked => patch({ pageNumbers: checked })}
              />
              <Show when={draft().pageNumbers}>
                <Field label="页码格式">
                  <Segmented
                    value={draft().pageNumberFormat}
                    onChange={value =>
                      patch({ pageNumberFormat: value === "pageOfTotal" ? "pageOfTotal" : "page" })
                    }
                    options={[
                      { label: "第 1 页", value: "page" },
                      { label: "第 1 页 / 共 N 页", value: "pageOfTotal" },
                    ]}
                  />
                </Field>
              </Show>
              <ToggleSwitch
                label="首页不同"
                description="第一页使用独立的页眉与页脚。"
                checked={draft().differentFirstPage}
                onChange={checked => patch({ differentFirstPage: checked })}
              />
            </div>
            <Show when={draft().differentFirstPage}>
              <FormGrid>
                <TextField
                  label="首页页眉"
                  value={draft().firstPageHeader}
                  onInput={event => patch({ firstPageHeader: event.currentTarget.value })}
                />
                <TextField
                  label="首页页脚"
                  value={draft().firstPageFooter}
                  onInput={event => patch({ firstPageFooter: event.currentTarget.value })}
                />
              </FormGrid>
            </Show>
          </div>
        </Show>
      </div>
    </Modal>
  );
};
