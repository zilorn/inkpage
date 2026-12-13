import { makeId } from "../utils";
import { createSlide, normalizeDeckRecord, normalizeSlide } from "./layouts";
import type {
  DeckRecord,
  DeckSource,
  DeckTemplate,
  Slide,
  SlideLayoutId,
  SlideSize,
  SlideTextRole,
} from "./types";
import { normalizeSlideSize } from "./types";

export const DECK_TEMPLATES: DeckTemplate[] = [
  {
    id: "product-launch",
    name: "产品发布",
    description: "从问题到发布，一条克制而有力量的叙事线",
    title: "产品发布 · 见面的理由",
    themeId: "forest",
    slides: [
      {
        layout: "title",
        texts: {
          label: "PRODUCT LAUNCH · 2026",
          title: "让复杂的事情，\n变得值得期待。",
          subtitle: "不是再做一个功能，而是给用户一个更安静、更可靠的开始。",
          caption: "产品团队 · 2026 春季",
        },
      },
      {
        layout: "title-content",
        texts: {
          label: "01 / 问题",
          title: "我们都在用过量的工具，解决很小的问题",
          body: "功能越堆越多，真正的工作却越来越难开始。\n每一次打开软件，都像在重新学习它。\n用户需要的不是更多按钮，而是一条更短的路。",
        },
      },
      {
        layout: "two-content",
        texts: {
          label: "02 / 取舍",
          title: "我们选择做减法",
          body: "删掉\n低频设置\n重复入口\n打断流程的提示",
          "body-alt": "留下\n清晰的内容结构\n可靠的本地保存\n一眼能懂的操作",
        },
      },
      {
        layout: "quote",
        texts: {
          quote: "好的产品不是让人惊叹，而是让人不必思考。",
          caption: "设计原则 · 克制、清晰、可预期",
        },
      },
      {
        layout: "title-content",
        texts: {
          label: "03 / 下一步",
          title: "今天开始，少一点操作，多一点完成",
          body: "打开产品，完成第一次真实任务。\n把反馈写给我们，下一版从你的工作里长出来。",
        },
      },
    ],
  },
  {
    id: "quarterly-review",
    name: "季度汇报",
    description: "结论、数据与行动项各就各位",
    title: "季度汇报 · 第四季度",
    themeId: "ink",
    slides: [
      {
        layout: "title",
        texts: {
          label: "QUARTERLY REVIEW / Q4 2026",
          title: "第四季度\n业务回顾",
          subtitle: "关键进展、数据表现与下一季度的三件事。",
          caption: "内部资料 · 请勿外传",
        },
      },
      {
        layout: "title-content",
        texts: {
          label: "01 / 结论",
          title: "增长来自留存，而不是更多流量",
          body: "老用户周活跃提升 18%，贡献了本季 62% 的新增使用量。\n获客成本保持稳定，渠道结构没有明显变化。\n下一阶段应把资源集中到激活与留存。",
        },
      },
      {
        layout: "two-content",
        texts: {
          label: "02 / 数据",
          title: "两个值得记住的数字",
          body: "18%\n老用户周活跃提升\n来自更短的首次使用路径",
          "body-alt": "62%\n新增使用量来自老用户\n口碑与复访是主要来源",
        },
      },
      {
        layout: "section",
        texts: {
          label: "03 / 下一季度",
          title: "把已经验证的事情，做得更稳。",
          subtitle: "减少新增功能，优先修复首次体验中的断点。",
        },
      },
      {
        layout: "title-content",
        texts: {
          label: "行动项",
          title: "三件事，一个季度",
          body: "把首次任务完成率从 54% 提升到 70%。\n为高频操作补上可撤销的保护。\n每月回访 10 位流失用户，形成记录。",
        },
      },
    ],
  },
  {
    id: "classroom",
    name: "教学课件",
    description: "一页一个概念，留出讲解与互动空间",
    title: "课程 · 把知识讲成一条路",
    themeId: "clay",
    slides: [
      {
        layout: "title",
        texts: {
          label: "COURSE / 2026",
          title: "从问题出发，\n而不是从定义出发。",
          subtitle: "一门关于结构化表达的入门课。",
          caption: "主讲人 · 45 分钟",
        },
      },
      {
        layout: "title-content",
        texts: {
          label: "01 / 本讲目标",
          title: "学完这一节，你能做三件事",
          body: "判断一段表达有没有清晰的主张。\n用三步结构把一个复杂问题讲清楚。\n为自己的下一次汇报搭一页提纲。",
        },
      },
      {
        layout: "two-content",
        texts: {
          label: "02 / 方法",
          title: "先结论，再证据，最后行动",
          body: "结论\n一句话说明你要什么\n让听众知道该记住什么",
          "body-alt": "证据\n事实、数据、案例\n只保留支撑结论的部分",
        },
      },
      {
        layout: "quote",
        texts: {
          quote: "表达不是把知道的全部说完，而是让对方知道最重要的那一件事。",
          caption: "课堂笔记 · 结构化表达",
        },
      },
      {
        layout: "title-content",
        texts: {
          label: "03 / 练习",
          title: "用五分钟，写下你的下一页",
          body: "一句话结论\n三条支撑证据\n一个明确的下一步",
        },
      },
    ],
  },
];

const DEMO_CONTENT: { layout: SlideLayoutId; texts: Record<string, string> }[] = [
  {
    layout: "title",
    texts: {
      label: "INKPAGE · 演示文稿",
      title: "让每一页，\n都值得被认真讲述。",
      subtitle: "用 Inkpage 直接做演示：左侧管理页面，中间编辑内容，随时放映。",
      caption: "一份可以继续修改的示例演示",
    },
  },
  {
    layout: "title-content",
    texts: {
      label: "01 / 为什么",
      title: "演示，也是一种写作",
      body: "幻灯片不只是要点的容器，而是一条被设计过的叙事线。\n每一页只承担一个任务：让人记住一件事。\n把标题说清楚，把证据放稳，把结论留在最后。",
    },
  },
  {
    layout: "two-content",
    texts: {
      label: "02 / 两种节奏",
      title: "先给答案，或者先制造问题",
      body: "陈述型\n结论先行\n数据支撑\n下一步明确",
      "body-alt": "叙事型\n先制造张力\n再给出答案\n最后回扣开场",
    },
  },
  {
    layout: "section",
    texts: {
      label: "03 / 开始",
      title: "从一张空白幻灯片开始",
      subtitle: "挑一个版式，换一套主题，再把标题写成一句人话。",
    },
  },
  {
    layout: "quote",
    texts: {
      quote: "好的演示不是把文档投到墙上，而是把判断交到听众手里。",
      caption: "INKPAGE · 演示设计原则",
    },
  },
  {
    layout: "title-content",
    texts: {
      label: "04 / 下一步",
      title: "把下一次汇报，做得更体面",
      body: "新建一份演示文稿，或导入 .pptx 继续编辑。\n完成之后导出真正的 PowerPoint 文件，版式仍然在。",
    },
  },
];

function applyTexts(slide: Slide, texts: Record<string, string> | Partial<Record<SlideTextRole, string>>) {
  slide.elements = slide.elements.map(element => {
    if (element.kind !== "text" || !element.role) return element;
    const value = texts[element.role];
    return value === undefined ? element : { ...element, text: value };
  });
  return slide;
}

export function createBlankDeck(overrides: Partial<DeckRecord> = {}): DeckRecord {
  const now = Date.now();
  return normalizeDeckRecord({
    id: makeId("deck"),
    title: "未命名演示",
    slides: [createSlide("title")],
    size: normalizeSlideSize({ preset: "wide" }),
    themeId: "ink",
    slideNumbers: true,
    createdAt: now,
    updatedAt: now,
    source: "native",
    version: 1,
    ...overrides,
  });
}

export function createDeckFromTemplate(template: DeckTemplate): DeckRecord {
  const now = Date.now();
  const slides = template.slides.map(item => {
    const slide = applyTexts(createSlide(item.layout), item.texts || {});
    if (item.notes) slide.notes = item.notes;
    return slide;
  });
  return normalizeDeckRecord({
    id: makeId("deck"),
    title: template.title,
    slides,
    size: normalizeSlideSize({ preset: "wide" }),
    themeId: template.themeId,
    slideNumbers: true,
    createdAt: now,
    updatedAt: now,
    source: "template",
    version: 1,
  });
}

export function createDemoDeck(): DeckRecord {
  const now = Date.now();
  const slides = DEMO_CONTENT.map(item => applyTexts(createSlide(item.layout), item.texts));
  return normalizeDeckRecord({
    id: "inkpage-demo-deck",
    title: "Inkpage 演示 · 把想法讲清楚",
    slides,
    size: normalizeSlideSize({ preset: "wide" }),
    themeId: "ink",
    slideNumbers: true,
    createdAt: now - 1000 * 60 * 60 * 5,
    updatedAt: now - 1000 * 60 * 42,
    source: "native",
    version: 1,
  });
}

export function createImportedDeck(input: {
  title: string;
  slides: Slide[];
  size: SlideSize;
  themeId?: string;
  source?: DeckSource;
}): DeckRecord {
  const now = Date.now();
  return normalizeDeckRecord({
    id: makeId("deck"),
    title: input.title,
    slides: input.slides.length ? input.slides.map(slide => normalizeSlide(slide)) : [createSlide("title")],
    size: normalizeSlideSize(input.size),
    themeId: input.themeId || "ink",
    slideNumbers: false,
    createdAt: now,
    updatedAt: now,
    source: input.source || "pptx",
    version: 1,
  });
}

export function addSlide(
  deck: DeckRecord,
  layout: SlideLayoutId = "title-content",
  atIndex = deck.slides.length,
): DeckRecord {
  const next = deck.slides.slice();
  const index = Math.max(0, Math.min(atIndex, next.length));
  next.splice(index, 0, createSlide(layout));
  return { ...deck, slides: next, updatedAt: Date.now() };
}

export function duplicateSlide(deck: DeckRecord, index: number): DeckRecord {
  const source = deck.slides[index];
  if (!source) return deck;
  const copy: Slide = {
    ...source,
    id: makeId("slide"),
    elements: source.elements.map(element => ({ ...element, id: makeId("el") })),
  };
  const next = deck.slides.slice();
  next.splice(index + 1, 0, copy);
  return { ...deck, slides: next, updatedAt: Date.now() };
}

export function removeSlide(deck: DeckRecord, index: number): DeckRecord {
  if (deck.slides.length <= 1) return deck;
  return { ...deck, slides: deck.slides.filter((_, i) => i !== index), updatedAt: Date.now() };
}

export function moveSlide(deck: DeckRecord, from: number, to: number): DeckRecord {
  if (from === to || from < 0 || from >= deck.slides.length) return deck;
  const next = deck.slides.slice();
  const [slide] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, slide);
  return { ...deck, slides: next, updatedAt: Date.now() };
}

export function updateSlide(deck: DeckRecord, index: number, slide: Slide): DeckRecord {
  return {
    ...deck,
    slides: deck.slides.map((item, i) => (i === index ? slide : item)),
    updatedAt: Date.now(),
  };
}

export function updateDeckTitle(deck: DeckRecord, title: string): DeckRecord {
  return { ...deck, title: title.trim() || "未命名演示", updatedAt: Date.now() };
}
