import { Show, type Component } from "solid-js";
import {
  Copy,
  Download,
  FileText,
  MoreHorizontal,
  PencilLine,
  Trash2,
} from "lucide-solid";
import type { DocRecord } from "../../lib/types";
import { countWords, formatRelativeTime, plainTextExcerpt, stripHtml } from "../../lib/utils";
import { IconButton } from "../ui/Button";
import { MenuItem, MenuSeparator, Popover } from "../ui/Popover";

const COVER_PALETTES = [
  ["#e7efe7", "#cfdfd4", "#2f6a54"],
  ["#f3ecdc", "#e7d9bc", "#9a7339"],
  ["#e8edf2", "#d3dee8", "#426883"],
  ["#f2e9e7", "#e3d1cd", "#8a5d56"],
  ["#ece9f0", "#dbd5e4", "#665a7f"],
];

function paletteFor(id: string) {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = (hash + id.charCodeAt(index) * 7) % 97;
  return COVER_PALETTES[hash % COVER_PALETTES.length];
}

const SOURCE_LABEL: Record<DocRecord["source"], string> = {
  native: "INK",
  docx: "DOCX",
  doc: "DOC",
  template: "TPL",
};

export interface DocumentCardProps {
  doc: DocRecord;
  onOpen: () => void;
  onRename: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDownload: () => void;
}

export const DocumentCard: Component<DocumentCardProps> = props => {
  const palette = () => paletteFor(props.doc.id);
  const excerpt = () => plainTextExcerpt(props.doc.html, 108);
  const words = () => countWords(stripHtml(props.doc.html));

  return (
    <article
      class="doc-card"
      role="link"
      tabIndex={0}
      aria-label={`打开文档 ${props.doc.title}`}
      onClick={props.onOpen}
      onKeyDown={event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          props.onOpen();
        }
      }}
    >
      <div
        class="doc-card__cover"
        style={{
          "--cover-bg": palette()[0],
          "--cover-bg-2": palette()[1],
          "--cover-ink": palette()[2],
        }}
      >
        <div class="doc-card__paper">
          <div class="doc-card__paper-head">
            <span>{SOURCE_LABEL[props.doc.source]} / INKPAGE</span>
            <span class="doc-card__paper-dot" />
          </div>
          <h3>{props.doc.title}</h3>
          <Show when={excerpt()} fallback={<p class="doc-card__empty">空白页，等你落笔。</p>}>
            <p>{excerpt()}</p>
          </Show>
          <div class="doc-card__lines" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div class="doc-card__paper-foot">
            <span>INKPAGE</span>
            <span>{String(words()).padStart(2, "0")} WORDS</span>
          </div>
        </div>
      </div>

      <div class="doc-card__meta">
        <span class="doc-card__type">
          <FileText size={12} />
          {props.doc.source === "docx" || props.doc.source === "doc" ? "Word 文档" : "Inkpage 文档"}
        </span>
        <span class="doc-card__time">{formatRelativeTime(props.doc.updatedAt)}</span>
        <div class="doc-card__menu" onClick={event => event.stopPropagation()}>
          <Popover
            align="end"
            title="文档操作"
            trigger={() => (
              <IconButton label="文档操作" size="sm">
                <MoreHorizontal size={16} />
              </IconButton>
            )}
          >
            {close => (
              <>
                <MenuItem
                  icon={<PencilLine size={14} />}
                  label="重命名"
                  onClick={() => {
                    close();
                    props.onRename();
                  }}
                />
                <MenuItem
                  icon={<Copy size={14} />}
                  label="创建副本"
                  onClick={() => {
                    close();
                    props.onDuplicate();
                  }}
                />
                <MenuItem
                  icon={<Download size={14} />}
                  label="下载 .docx"
                  onClick={() => {
                    close();
                    props.onDownload();
                  }}
                />
                <MenuSeparator />
                <MenuItem
                  icon={<Trash2 size={14} />}
                  label="删除文档"
                  danger
                  onClick={() => {
                    close();
                    props.onDelete();
                  }}
                />
              </>
            )}
          </Popover>
        </div>
      </div>
    </article>
  );
};

export const NewDocumentCard: Component<{ onClick: () => void }> = props => (
  <button type="button" class="new-doc-card" onClick={props.onClick}>
    <span class="new-doc-card__plus">+</span>
    <strong>新建空白文档</strong>
    <p>从一张干净的 A4 纸开始</p>
  </button>
);
