import { Show, type Component, type JSX } from "solid-js";
import type { PageSettings } from "../../lib/types";
import { formatPageNumber, pageLabel } from "../../lib/page";

export const PageCanvas: Component<{
  page: PageSettings;
  zoom: number;
  children: JSX.Element;
}> = props => {
  const header = () =>
    props.page.differentFirstPage ? props.page.firstPageHeader : props.page.headerText;
  const footer = () =>
    props.page.differentFirstPage ? props.page.firstPageFooter : props.page.footerText;

  return (
    <div class="editor-stage">
      <div
        class="page-zoom"
        style={{
          "--zoom": String(props.zoom),
          "--page-width": `${props.page.width}mm`,
          "--page-height": `${props.page.height}mm`,
          "--margin-top": `${props.page.margins.top}mm`,
          "--margin-right": `${props.page.margins.right}mm`,
          "--margin-bottom": `${props.page.margins.bottom}mm`,
          "--margin-left": `${props.page.margins.left}mm`,
          "--header-distance": `${props.page.headerDistance}mm`,
          "--footer-distance": `${props.page.footerDistance}mm`,
          "--doc-font": props.page.defaultFont,
          "--doc-font-size": `${props.page.defaultFontSize}pt`,
          "--doc-line-height": String(props.page.lineSpacing),
        }}
      >
        <article class="doc-page" aria-label="文档页面">
          <Show when={header()?.trim()}>
            <div class="doc-page__header" contenteditable="false">
              <span>{header()}</span>
              <i />
            </div>
          </Show>

          <div class="doc-page__content">{props.children}</div>

          <Show when={footer()?.trim() || props.page.pageNumbers}>
            <footer class="doc-page__footer" contenteditable="false">
              <span>{footer()}</span>
              <Show when={footer()?.trim() && props.page.pageNumbers}>
                <i>·</i>
              </Show>
              <Show when={props.page.pageNumbers}>
                <span>{formatPageNumber(props.page, 1)}</span>
              </Show>
            </footer>
          </Show>

          <div class="doc-page__corner" aria-hidden="true" />
        </article>
      </div>
      <div class="editor-stage__label" aria-hidden="true">
        {pageLabel(props.page)}
      </div>
    </div>
  );
};
