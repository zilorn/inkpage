import { type Component } from "solid-js";
import {
  BookOpen,
  CheckCircle2,
  Eye,
  Replace,
  Search,
} from "lucide-solid";
import type { EditorStats } from "../StatusBar";
import { RibbonButton, RibbonDivider, RibbonGroup, RibbonTextButton } from "./controls";

export const ReviewRibbon: Component<{
  stats: EditorStats;
  spellcheck: boolean;
  onToggleSpellcheck: () => void;
  onFind: () => void;
  onReplace: () => void;
  onOpenStats: () => void;
  onPreview: () => void;
}> = props => (
  <>
    <RibbonGroup label="查找">
      <RibbonTextButton label="查找" icon={<Search size={15} />} onClick={props.onFind} />
      <RibbonTextButton label="替换" icon={<Replace size={15} />} onClick={props.onReplace} />
    </RibbonGroup>
    <RibbonDivider />

    <RibbonGroup label="校对">
      <RibbonButton
        label="拼写检查"
        icon={<CheckCircle2 size={16} />}
        active={props.spellcheck}
        onClick={props.onToggleSpellcheck}
      />
      <span class="ribbon-note">{props.spellcheck ? "已开启浏览器拼写检查" : "拼写检查已关闭"}</span>
    </RibbonGroup>
    <RibbonDivider />

    <RibbonGroup label="文档统计" wide>
      <button type="button" class="ribbon-stat" onClick={props.onOpenStats}>
        <strong>{props.stats.words.toLocaleString("zh-CN")}</strong>
        <span>字</span>
      </button>
      <button type="button" class="ribbon-stat" onClick={props.onOpenStats}>
        <strong>{props.stats.paragraphs}</strong>
        <span>段</span>
      </button>
      <button type="button" class="ribbon-stat" onClick={props.onOpenStats}>
        <strong>{props.stats.readingMinutes}</strong>
        <span>分钟阅读</span>
      </button>
      <RibbonButton
        label="详细统计"
        icon={<BookOpen size={15} />}
        onClick={props.onOpenStats}
      />
    </RibbonGroup>
    <RibbonDivider />

    <RibbonGroup label="视图">
      <RibbonTextButton
        label="分页预览"
        icon={<Eye size={15} />}
        onClick={props.onPreview}
      />
    </RibbonGroup>
  </>
);
