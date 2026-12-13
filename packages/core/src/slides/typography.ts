import type { DeckTheme, SlideBackground, SlideElement, SlideTextRole } from "./types";

/** Role-based typography shared by the DOM renderer and the PPTX exporter. */
export interface ResolvedTextStyle {
  fontSize: number;
  fontWeight: number;
  fontStyle: "normal" | "italic";
  textDecoration: "none" | "underline";
  color: string;
  fontFamily: string;
  textAlign: "left" | "center" | "right";
  verticalAlign: "top" | "middle" | "bottom";
  lineHeight: number;
  letterSpacing: number;
  bullet: boolean;
}

interface RoleDefaults {
  fontSize: number;
  bold: boolean;
  color: "ink" | "muted" | "accent";
  align: "left" | "center" | "right";
  valign: "top" | "middle" | "bottom";
  lineHeight: number;
  letterSpacing: number;
  bullet: boolean;
  heading?: boolean;
}

const ROLE_DEFAULTS: Record<SlideTextRole, RoleDefaults> = {
  title: {
    fontSize: 44,
    bold: true,
    color: "ink",
    align: "left",
    valign: "bottom",
    lineHeight: 1.12,
    letterSpacing: -0.02,
    bullet: false,
    heading: true,
  },
  subtitle: {
    fontSize: 20,
    bold: false,
    color: "muted",
    align: "left",
    valign: "top",
    lineHeight: 1.5,
    letterSpacing: 0,
    bullet: false,
  },
  body: {
    fontSize: 19,
    bold: false,
    color: "ink",
    align: "left",
    valign: "top",
    lineHeight: 1.55,
    letterSpacing: 0,
    bullet: false,
  },
  "body-alt": {
    fontSize: 19,
    bold: false,
    color: "ink",
    align: "left",
    valign: "top",
    lineHeight: 1.55,
    letterSpacing: 0,
    bullet: false,
  },
  quote: {
    fontSize: 30,
    bold: false,
    color: "ink",
    align: "center",
    valign: "middle",
    lineHeight: 1.35,
    letterSpacing: -0.01,
    bullet: false,
    heading: true,
  },
  caption: {
    fontSize: 13,
    bold: false,
    color: "muted",
    align: "left",
    valign: "top",
    lineHeight: 1.4,
    letterSpacing: 0,
    bullet: false,
  },
  label: {
    fontSize: 11,
    bold: true,
    color: "accent",
    align: "left",
    valign: "top",
    lineHeight: 1.3,
    letterSpacing: 0.14,
    bullet: false,
  },
  number: {
    fontSize: 96,
    bold: true,
    color: "accent",
    align: "left",
    valign: "top",
    lineHeight: 1,
    letterSpacing: -0.03,
    bullet: false,
    heading: true,
  },
  custom: {
    fontSize: 19,
    bold: false,
    color: "ink",
    align: "left",
    valign: "top",
    lineHeight: 1.5,
    letterSpacing: 0,
    bullet: false,
  },
};

export function roleDefaults(role: SlideTextRole | undefined): RoleDefaults {
  return ROLE_DEFAULTS[role || "custom"];
}

export function resolveTextStyle(element: SlideElement, theme: DeckTheme): ResolvedTextStyle {
  const role = element.role || "custom";
  const defaults = roleDefaults(role);
  const color =
    element.color ||
    (defaults.color === "muted" ? theme.muted : defaults.color === "accent" ? theme.accent : theme.ink);

  return {
    fontSize: element.fontSize ?? defaults.fontSize,
    fontWeight: element.bold ?? defaults.bold ? 700 : 400,
    fontStyle: element.italic ? "italic" : "normal",
    textDecoration: element.underline ? "underline" : "none",
    color,
    fontFamily: element.fontFamily
      ? `${element.fontFamily}, ${defaults.heading ? theme.headingFont : theme.bodyFont}`
      : defaults.heading
        ? theme.headingFont
        : theme.bodyFont,
    textAlign: element.align ?? defaults.align,
    verticalAlign: element.valign ?? defaults.valign,
    lineHeight: element.lineHeight ?? defaults.lineHeight,
    letterSpacing: element.letterSpacing ?? defaults.letterSpacing,
    bullet: element.bullet ?? defaults.bullet,
  };
}

export function resolveTone(tone: SlideElement["tone"], theme: DeckTheme): string | undefined {
  if (!tone) return undefined;
  switch (tone) {
    case "accent":
      return theme.accent;
    case "accentSoft":
      return theme.accentSoft;
    case "muted":
      return theme.muted;
    case "panel":
      return theme.panel;
    default:
      return theme.ink;
  }
}

export function slideBackground(
  background: SlideBackground | undefined,
  theme: DeckTheme,
): { css: string; solid: string; image?: string } {
  if (!background || background.type === "theme") {
    return { css: theme.background, solid: theme.backgroundSolid };
  }
  if (background.type === "color") {
    return { css: background.color, solid: background.color };
  }
  if (background.type === "gradient") {
    const angle = background.angle ?? 145;
    return {
      css: `linear-gradient(${angle}deg, ${background.from}, ${background.to})`,
      solid: background.from,
    };
  }
  return {
    css: `${background.overlay ? `${background.overlay}, ` : ""}url("${background.src}") center / cover no-repeat`,
    solid: theme.backgroundSolid,
    image: background.src,
  };
}
