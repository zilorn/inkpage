import { createDefaultPageSettings } from "./page";
import type { DocRecord, PageSettings } from "./types";

const DEMO_CONTENT = `
<h1>让每一页，<br>都值得被认真写下。</h1>
<p><span style="color: #23664f; font-family: Manrope; font-size: 9pt; letter-spacing: 0.08em;">INKPAGE · PRODUCT VISION / 2026</span></p>
<p>我们相信，文字不该被复杂的工具打断。Inkpage 把 Word 的严谨版式与网页的轻盈体验放在同一张纸上：打开即写，随时预览，保存为真正可继续编辑的 Word 文档。</p>
<p>这不是另一个“在线富文本”。它是一间安静的工作室——字体、边距、页眉、表格与分页都在它们该在的位置，而注意力始终留给内容本身。</p>
<blockquote><p>“好的工具应当退后一步，让内容站到光里。”</p></blockquote>
<h2>为什么是现在</h2>
<p>文档仍然是我们交换想法最可靠的方式。但今天的写作工具要么困在桌面端，要么为了协作牺牲版式。Inkpage 选择一条更安静的路：本地优先、格式开放、体验克制。</p>
<ul>
  <li><p><strong>本地优先。</strong>每一次输入都会自动保存在浏览器里，没有网络也能继续写。</p></li>
  <li><p><strong>真正的 Word 文件。</strong>导入 .docx，编辑后用 OOXML 重新打包导出，Word、WPS、Pages 都能继续打开。</p></li>
  <li><p><strong>所见即所得的分页。</strong>预览使用与 Word 相同的纸张尺寸和页边距渲染，而不是一段无限滚动的网页。</p></li>
</ul>
<h2>一个安静的工作台</h2>
<p>我们把高频操作放在手边，把低频配置收进侧栏。你可以在“开始”里完成排版，在“插入”里添加表格与图像，在“布局”里调整纸张，在“审阅”里查找替换——一切都不必离开当前这一页。</p>
<table>
  <tbody>
    <tr>
      <th><p><strong>能力</strong></p></th>
      <th><p><strong>网页编辑</strong></p></th>
      <th><p><strong>导出 Word</strong></p></th>
    </tr>
    <tr>
      <td><p>标题与段落样式</p></td>
      <td><p>实时</p></td>
      <td><p>Heading 1–4</p></td>
    </tr>
    <tr>
      <td><p>字体、字号与颜色</p></td>
      <td><p>选中即改</p></td>
      <td><p>写入 run 属性</p></td>
    </tr>
    <tr>
      <td><p>表格与图片</p></td>
      <td><p>可视化编辑</p></td>
      <td><p>原生 OOXML</p></td>
    </tr>
    <tr>
      <td><p>页眉、页脚与页码</p></td>
      <td><p>页面预览</p></td>
      <td><p>节属性与域</p></td>
    </tr>
  </tbody>
</table>
<h2>下一步，写下你的那一页</h2>
<p>这份示例文档可以直接修改。试试选中一段文字加粗，插入一张图片，或按下 <strong>⌘/Ctrl + P</strong> 查看分页效果。完成后，从右上角导出 .docx，Word 里的一切版式仍然在。</p>
<hr>
<p><span style="color: #8b8d82; font-size: 9pt;">— 写于一个普通的下午，杭州</span></p>
`.trim();

export const DEMO_HTML = DEMO_CONTENT;

export function demoPageSettings(): PageSettings {
  return {
    ...createDefaultPageSettings(),
    headerText: "INKPAGE / PRODUCT VISION",
    footerText: "内部文档 · 请勿外传",
    pageNumbers: true,
    pageNumberFormat: "page",
    defaultFont: "Aptos",
    defaultFontSize: 11,
    lineSpacing: 1.5,
    margins: { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 },
  };
}

export function createDemoDocument(): DocRecord {
  const now = Date.now();
  return {
    id: "inkpage-welcome",
    title: "Inkpage 产品愿景",
    html: DEMO_CONTENT,
    page: demoPageSettings(),
    createdAt: now - 1000 * 60 * 46,
    updatedAt: now - 1000 * 60 * 12,
    source: "native",
    version: 1,
  };
}

export function createBlankDocument(): DocRecord {
  const now = Date.now();
  return {
    id: `blank-${now.toString(36)}`,
    title: "无标题文档",
    html: "<p></p>",
    page: createDefaultPageSettings(),
    createdAt: now,
    updatedAt: now,
    source: "native",
    version: 1,
  };
}

export interface DocumentTemplate {
  id: string;
  name: string;
  description: string;
  title: string;
  html: string;
  page?: Partial<PageSettings>;
}

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: "proposal",
    name: "项目提案",
    description: "一页纸讲清问题、方案与节奏",
    title: "项目提案 · 让想法落地",
    html: `
<h1>项目提案</h1>
<p><span style="color: #23664f; font-size: 9pt; letter-spacing: 0.06em;">PROJECT PROPOSAL / 2026</span></p>
<p>用一句话描述这个项目要解决的问题，以及它为什么值得被认真对待。</p>
<h2>背景与问题</h2>
<p>在这里补充现状、用户反馈或业务背景。尽量用事实，而不是形容词。</p>
<h2>方案概览</h2>
<ul>
  <li><p><strong>目标：</strong>项目完成后，用户可以获得什么？</p></li>
  <li><p><strong>范围：</strong>本期做什么，明确不做什么。</p></li>
  <li><p><strong>衡量：</strong>用哪一两个指标判断它是否成功。</p></li>
</ul>
<h2>里程碑</h2>
<table>
  <tbody>
    <tr><th><p><strong>阶段</strong></p></th><th><p><strong>交付物</strong></p></th><th><p><strong>时间</strong></p></th></tr>
    <tr><td><p>探索</p></td><td><p>问题定义与原型</p></td><td><p>第 1–2 周</p></td></tr>
    <tr><td><p>构建</p></td><td><p>可用版本</p></td><td><p>第 3–6 周</p></td></tr>
    <tr><td><p>验证</p></td><td><p>数据与复盘</p></td><td><p>第 7 周</p></td></tr>
  </tbody>
</table>
<h2>需要的支持</h2>
<p>列出人员、预算、决策或跨团队协作需求。</p>
`.trim(),
    page: { headerText: "PROJECT PROPOSAL", footerText: "Confidential" },
  },
  {
    id: "minutes",
    name: "会议纪要",
    description: "结论、待办与负责人一目了然",
    title: "会议纪要 · 产品周会",
    html: `
<h1>会议纪要</h1>
<p><span style="color: #8b8d82; font-size: 9pt;">2026 年 11 月 28 日 · 产品周会 · 会议室 A</span></p>
<p><strong>参会人：</strong>项目组全体成员</p>
<h2>结论</h2>
<ol>
  <li><p>确认本期优先完成文档导入与 Word 导出闭环。</p></li>
  <li><p>预览采用服务端无依赖的分页渲染，不做逐字符排版。</p></li>
  <li><p>下周三前完成首轮可用性测试。</p></li>
</ol>
<h2>行动项</h2>
<table>
  <tbody>
    <tr><th><p><strong>事项</strong></p></th><th><p><strong>负责人</strong></p></th><th><p><strong>截止</strong></p></th></tr>
    <tr><td><p>补齐 .doc 文本导入回退</p></td><td><p>工程</p></td><td><p>周二</p></td></tr>
    <tr><td><p>整理 5 份真实文档样本</p></td><td><p>设计</p></td><td><p>周三</p></td></tr>
    <tr><td><p>输出测试观察记录</p></td><td><p>研究</p></td><td><p>周五</p></td></tr>
  </tbody>
</table>
<h2>待讨论</h2>
<p>是否需要支持评论与修订模式？本轮暂不纳入范围，记录为下一阶段候选。</p>
`.trim(),
    page: { headerText: "MEETING NOTES", footerText: "内部同步" },
  },
  {
    id: "letter",
    name: "正式信函",
    description: "得体的中文商务信函版式",
    title: "关于合作事宜的函",
    html: `
<p style="text-align: right;"><span style="color: #8b8d82; font-size: 9pt;">日期：2026 年 11 月 28 日</span></p>
<h1 style="text-align: center;">关于合作事宜的函</h1>
<p>尊敬的合作伙伴：</p>
<p>感谢贵方长期以来对我们的信任与支持。经过前期充分沟通，我们希望就以下合作事项与贵方进一步确认。</p>
<p>一、合作范围。双方拟在文档工具与内容服务领域开展联合探索，共同推进产品能力与用户体验的提升。</p>
<p>二、推进方式。建议成立联合工作小组，按月同步进展，并以书面纪要确认关键决策。</p>
<p>三、时间安排。首期合作周期为六个月，期满后根据实际效果协商续期。</p>
<p>如无异议，请于收到本函后十个工作日内予以书面回复。期待与贵方携手，把这件事认真做好。</p>
<p style="text-align: right;">顺颂商祺</p>
<p style="text-align: right;"><strong>Inkpage 团队</strong></p>
`.trim(),
    page: { headerText: "", footerText: "", pageNumbers: false, lineSpacing: 1.8 },
  },
];

export function createTemplateDocument(template: DocumentTemplate): DocRecord {
  const now = Date.now();
  return {
    id: `template-${template.id}-${now.toString(36)}`,
    title: template.title,
    html: template.html,
    page: { ...createDefaultPageSettings(), ...template.page },
    createdAt: now,
    updatedAt: now,
    source: "template",
    version: 1,
  };
}
