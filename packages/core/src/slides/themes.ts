import type { DeckTheme } from "./types";

/**
 * Deck themes are plain data: the renderer uses the CSS values, the exporter
 * uses `backgroundSolid` and the resolved hex tokens. Keeping both sides in
 * one place is what makes preview and `.pptx` look like the same deck.
 */
export const DECK_THEMES: DeckTheme[] = [
  {
    id: "ink",
    name: "素纸",
    description: "温暖的纸色与墨绿，适合提案、汇报与正式场合。",
    mode: "light",
    background: "linear-gradient(146deg, #fbf8f0 0%, #f2eee3 52%, #e9e3d3 100%)",
    backgroundSolid: "#f6f1e6",
    ink: "#1f2821",
    muted: "#6d7569",
    accent: "#22644e",
    accentSoft: "#dce9df",
    panel: "#ffffff",
    headingFont: '"Manrope Variable", "Aptos", "PingFang SC", "Microsoft YaHei", sans-serif',
    bodyFont: '"Manrope Variable", "Aptos", "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  {
    id: "forest",
    name: "深林",
    description: "深绿底与浅色字，适合产品发布与沉浸式叙事。",
    mode: "dark",
    background: "linear-gradient(150deg, #0d1a13 0%, #12251a 48%, #0a1410 100%)",
    backgroundSolid: "#101f17",
    ink: "#f2f6ed",
    muted: "#a9b8a9",
    accent: "#8fd3ae",
    accentSoft: "#243C2F",
    panel: "#1a2f22",
    headingFont: '"Manrope Variable", "Aptos", "PingFang SC", "Microsoft YaHei", sans-serif',
    bodyFont: '"Manrope Variable", "Aptos", "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  {
    id: "midnight",
    name: "夜航",
    description: "冷静的深蓝，适合数据、技术与年度总结。",
    mode: "dark",
    background: "linear-gradient(155deg, #0a1220 0%, #101d32 55%, #070d18 100%)",
    backgroundSolid: "#0d1828",
    ink: "#eef3fb",
    muted: "#a3b2c8",
    accent: "#8ab4f0",
    accentSoft: "#213148",
    panel: "#15233a",
    headingFont: '"Manrope Variable", "Aptos", "PingFang SC", "Microsoft YaHei", sans-serif',
    bodyFont: '"Manrope Variable", "Aptos", "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  {
    id: "clay",
    name: "陶土",
    description: "暖陶色与赭红，适合课程、工作坊与创意提案。",
    mode: "light",
    background: "linear-gradient(145deg, #f8efe4 0%, #f1e1d1 55%, #e8d2bf 100%)",
    backgroundSolid: "#f4e7d9",
    ink: "#38251c",
    muted: "#7d6a5f",
    accent: "#a94f2f",
    accentSoft: "#efd7c7",
    panel: "#fffaf4",
    headingFont: '"Iowan Old Style", "Palatino Linotype", Georgia, "Songti SC", serif',
    bodyFont: '"Manrope Variable", "Aptos", "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  {
    id: "ocean",
    name: "海雾",
    description: "清透的蓝绿色，适合研究、设计与内部分享。",
    mode: "light",
    background: "linear-gradient(140deg, #f1f8f9 0%, #e3eff1 55%, #d3e5e8 100%)",
    backgroundSolid: "#eaf3f4",
    ink: "#133039",
    muted: "#5f7378",
    accent: "#2c7d8c",
    accentSoft: "#cfe5e8",
    panel: "#ffffff",
    headingFont: '"Manrope Variable", "Aptos", "PingFang SC", "Microsoft YaHei", sans-serif',
    bodyFont: '"Manrope Variable", "Aptos", "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  {
    id: "mono",
    name: "黑白",
    description: "克制的黑白灰，适合作品集与极简陈述。",
    mode: "light",
    background: "linear-gradient(150deg, #fbfbf9 0%, #f0f0ed 60%, #e6e6e2 100%)",
    backgroundSolid: "#f5f5f2",
    ink: "#171916",
    muted: "#6a6d67",
    accent: "#171916",
    accentSoft: "#e2e2de",
    panel: "#ffffff",
    headingFont: '"Manrope Variable", "Aptos", "PingFang SC", "Microsoft YaHei", sans-serif',
    bodyFont: '"Manrope Variable", "Aptos", "PingFang SC", "Microsoft YaHei", sans-serif',
  },
];

const THEME_MAP = new Map(DECK_THEMES.map(theme => [theme.id, theme]));

export function getDeckTheme(id: string | undefined): DeckTheme {
  return (id && THEME_MAP.get(id)) || DECK_THEMES[0];
}
