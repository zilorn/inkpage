import { For, type Component } from "solid-js";
import { BookOpen, Clock3, FileText, Rows3, Type } from "lucide-solid";
import type { EditorStats } from "./StatusBar";
import type { PageSettings } from "../../lib/types";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { pageLabel } from "../../lib/page";

export const StatsDialog: Component<{
  open: boolean;
  stats: EditorStats;
  page: PageSettings;
  title: string;
  onClose: () => void;
}> = props => {
  const items = () => [
    { label: "字数", value: props.stats.words.toLocaleString("zh-CN"), icon: Type },
    { label: "字符（含空格）", value: props.stats.characters.toLocaleString("zh-CN"), icon: FileText },
    {
      label: "字符（不含空格）",
      value: props.stats.charactersNoSpaces.toLocaleString("zh-CN"),
      icon: Rows3,
    },
    { label: "段落", value: String(props.stats.paragraphs), icon: BookOpen },
    { label: "预计阅读", value: `${props.stats.readingMinutes} 分钟`, icon: Clock3 },
    { label: "页面", value: pageLabel(props.page), icon: FileText },
  ];

  return (
    <Modal
      open={props.open}
      onClose={props.onClose}
      title="文档统计"
      eyebrow="DOCUMENT STATS"
      description={props.title}
      size="md"
      footer={
        <Button variant="primary" onClick={props.onClose}>
          完成
        </Button>
      }
    >
      <div class="stats-grid">
        <For each={items()}>
          {item => {
            const Icon = item.icon;
            return (
              <div class="stats-item">
                <span class="stats-item__icon">
                  <Icon size={16} />
                </span>
                <div>
                  <strong>{item.value}</strong>
                  <span>{item.label}</span>
                </div>
              </div>
            );
          }}
        </For>
      </div>
      <p class="stats-note">
        字数按 Word 的中文计字规则估算：每个中日韩字符计一字，连续的拉丁字母或数字计一词。
      </p>
    </Modal>
  );
};
