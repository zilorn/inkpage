import {
  Math as DocxMath,
  MathAngledBrackets,
  MathCurlyBrackets,
  MathFraction,
  MathIntegral,
  MathLimitLower,
  MathRadical,
  MathRoundBrackets,
  MathRun,
  MathSquareBrackets,
  MathSubScript,
  MathSubSuperScript,
  MathSum,
  MathSuperScript,
  type MathComponent,
  type MathRunOptions,
  type MathRunScript,
  type MathRunStyle,
} from "docx";

/**
 * LaTeX → Word (OMML) mapping for the equation editor.
 *
 * The editor keeps the LaTeX source on the node and renders it with KaTeX, so
 * this module is the single place that knows how LaTeX turns into native Word
 * math. It intentionally covers a readable subset: fractions, radicals,
 * scripts, n-ary operators, delimiters and the usual symbol alphabet. Anything
 * outside that subset degrades to linear text instead of failing the export.
 */

export interface EquationPaletteItem {
  /** Short label rendered on the palette button. */
  label: string;
  /** LaTeX inserted when the button is pressed. */
  latex: string;
  /** Tooltip text. */
  hint?: string;
}

export interface EquationPaletteGroup {
  key: string;
  label: string;
  items: EquationPaletteItem[];
}

const GREEK: [string, string][] = [
  ["alpha", "α"],
  ["beta", "β"],
  ["gamma", "γ"],
  ["delta", "δ"],
  ["epsilon", "ϵ"],
  ["varepsilon", "ε"],
  ["zeta", "ζ"],
  ["eta", "η"],
  ["theta", "θ"],
  ["vartheta", "ϑ"],
  ["iota", "ι"],
  ["kappa", "κ"],
  ["lambda", "λ"],
  ["mu", "μ"],
  ["nu", "ν"],
  ["xi", "ξ"],
  ["pi", "π"],
  ["varpi", "ϖ"],
  ["rho", "ρ"],
  ["varrho", "ϱ"],
  ["sigma", "σ"],
  ["varsigma", "ς"],
  ["tau", "τ"],
  ["upsilon", "υ"],
  ["phi", "ϕ"],
  ["varphi", "φ"],
  ["chi", "χ"],
  ["psi", "ψ"],
  ["omega", "ω"],
  ["Gamma", "Γ"],
  ["Delta", "Δ"],
  ["Theta", "Θ"],
  ["Lambda", "Λ"],
  ["Xi", "Ξ"],
  ["Pi", "Π"],
  ["Sigma", "Σ"],
  ["Upsilon", "Υ"],
  ["Phi", "Φ"],
  ["Psi", "Ψ"],
  ["Omega", "Ω"],
];

const OPERATORS: [string, string][] = [
  ["times", "×"],
  ["div", "÷"],
  ["cdot", "⋅"],
  ["pm", "±"],
  ["mp", "∓"],
  ["ast", "∗"],
  ["star", "⋆"],
  ["circ", "∘"],
  ["bullet", "∙"],
  ["oplus", "⊕"],
  ["ominus", "⊖"],
  ["otimes", "⊗"],
  ["leq", "≤"],
  ["le", "≤"],
  ["geq", "≥"],
  ["ge", "≥"],
  ["neq", "≠"],
  ["ne", "≠"],
  ["approx", "≈"],
  ["cong", "≅"],
  ["equiv", "≡"],
  ["sim", "∼"],
  ["simeq", "≃"],
  ["propto", "∝"],
  ["ll", "≪"],
  ["gg", "≫"],
  ["infty", "∞"],
  ["partial", "∂"],
  ["nabla", "∇"],
  ["forall", "∀"],
  ["exists", "∃"],
  ["nexists", "∄"],
  ["in", "∈"],
  ["notin", "∉"],
  ["ni", "∋"],
  ["subset", "⊂"],
  ["supset", "⊃"],
  ["subseteq", "⊆"],
  ["supseteq", "⊇"],
  ["cup", "∪"],
  ["cap", "∩"],
  ["setminus", "∖"],
  ["emptyset", "∅"],
  ["varnothing", "∅"],
  ["angle", "∠"],
  ["perp", "⊥"],
  ["parallel", "∥"],
  ["degree", "°"],
  ["prime", "′"],
  ["therefore", "∴"],
  ["because", "∵"],
  ["ldots", "…"],
  ["cdots", "⋯"],
  ["dots", "…"],
  ["vdots", "⋮"],
  ["ddots", "⋱"],
  ["checkmark", "✓"],
  ["to", "→"],
  ["rightarrow", "→"],
  ["leftarrow", "←"],
  ["gets", "←"],
  ["Rightarrow", "⇒"],
  ["Leftarrow", "⇐"],
  ["leftrightarrow", "↔"],
  ["Leftrightarrow", "⇔"],
  ["mapsto", "↦"],
  ["implies", "⟹"],
  ["iff", "⟺"],
  ["uparrow", "↑"],
  ["downarrow", "↓"],
];

const DELIMITERS: Record<string, string> = {
  lbrace: "{",
  rbrace: "}",
  langle: "⟨",
  rangle: "⟩",
  lfloor: "⌊",
  rfloor: "⌋",
  lceil: "⌈",
  rceil: "⌉",
  vert: "|",
  Vert: "‖",
  mid: "|",
  backslash: "\\",
};

/** Commands that render as upright text (function names, operators as words). */
const UPRIGHT_WORDS = new Set([
  "sin",
  "cos",
  "tan",
  "cot",
  "sec",
  "csc",
  "arcsin",
  "arccos",
  "arctan",
  "sinh",
  "cosh",
  "tanh",
  "log",
  "ln",
  "lg",
  "exp",
  "lim",
  "liminf",
  "limsup",
  "max",
  "min",
  "sup",
  "inf",
  "det",
  "dim",
  "ker",
  "deg",
  "gcd",
  "hom",
  "Pr",
]);

const SYMBOLS = new Map<string, string>([...GREEK, ...OPERATORS]);

/** Upright words that take their subscript underneath, as Word's limLow does. */
const LIMIT_WORDS = new Set(["lim", "max", "min", "sup", "inf", "det", "gcd", "liminf", "limsup"]);

const STYLE_COMMANDS: Record<string, MathRunStyle> = {
  mathrm: "plain",
  operatorname: "plain",
  mathnormal: "italic",
  mathbf: "bold",
  boldsymbol: "boldItalic",
  bm: "boldItalic",
  mathit: "italic",
};

const SCRIPT_COMMANDS: Record<string, MathRunScript> = {
  mathbb: "doubleStruck",
  mathcal: "script",
  mathscr: "script",
  mathfrak: "fraktur",
  mathsf: "sansSerif",
  mathtt: "monospace",
};

const SPACING_COMMANDS = new Set(["\\", " ", ",", ";", ":", "!", "quad", "qquad"]);

export const EQUATION_PALETTE: EquationPaletteGroup[] = [
  {
    key: "structure",
    label: "结构",
    items: [
      { label: "分数", latex: "\\frac{a}{b}", hint: "\\frac{分子}{分母}" },
      { label: "上标", latex: "x^{2}", hint: "x^{2}" },
      { label: "下标", latex: "x_{i}", hint: "x_{i}" },
      { label: "上下标", latex: "x_{i}^{2}", hint: "x_{i}^{2}" },
      { label: "平方根", latex: "\\sqrt{x}", hint: "\\sqrt{x}" },
      { label: "n 次根", latex: "\\sqrt[3]{x}", hint: "\\sqrt[3]{x}" },
      { label: "求和", latex: "\\sum_{i=1}^{n}", hint: "\\sum_{i=1}^{n}" },
      { label: "积分", latex: "\\int_{a}^{b}", hint: "\\int_{a}^{b}" },
      { label: "极限", latex: "\\lim_{x \\to 0}", hint: "\\lim_{x \\to 0}" },
      { label: "圆括号", latex: "\\left( x \\right)", hint: "随内容伸缩的括号" },
      { label: "方括号", latex: "\\left[ x \\right]", hint: "\\left[ … \\right]" },
      { label: "花括号", latex: "\\left\\{ x \\right\\}", hint: "\\left\\{ … \\right\\}" },
      { label: "夹角", latex: "\\left\\langle x \\right\\rangle", hint: "\\langle … \\rangle" },
      { label: "正体文字", latex: "\\text{当 } x > 0", hint: "公式中的普通文字" },
    ],
  },
  {
    key: "greek",
    label: "希腊字母",
    items: GREEK.slice(0, 24).map(([name, char]) => ({ label: char, latex: `\\${name}`, hint: `\\${name}` })),
  },
  {
    key: "operator",
    label: "运算与关系",
    items: [
      { label: "×", latex: "\\times" },
      { label: "÷", latex: "\\div" },
      { label: "±", latex: "\\pm" },
      { label: "≤", latex: "\\leq" },
      { label: "≥", latex: "\\geq" },
      { label: "≠", latex: "\\neq" },
      { label: "≈", latex: "\\approx" },
      { label: "≡", latex: "\\equiv" },
      { label: "∝", latex: "\\propto" },
      { label: "∞", latex: "\\infty" },
      { label: "∂", latex: "\\partial" },
      { label: "∇", latex: "\\nabla" },
      { label: "∈", latex: "\\in" },
      { label: "∉", latex: "\\notin" },
      { label: "⊂", latex: "\\subset" },
      { label: "⊆", latex: "\\subseteq" },
      { label: "∪", latex: "\\cup" },
      { label: "∩", latex: "\\cap" },
      { label: "∀", latex: "\\forall" },
      { label: "∃", latex: "\\exists" },
      { label: "∠", latex: "\\angle" },
      { label: "°", latex: "\\degree" },
    ],
  },
  {
    key: "arrow",
    label: "箭头",
    items: [
      { label: "→", latex: "\\to" },
      { label: "←", latex: "\\leftarrow" },
      { label: "⇒", latex: "\\Rightarrow" },
      { label: "⇐", latex: "\\Leftarrow" },
      { label: "⇔", latex: "\\Leftrightarrow" },
      { label: "↦", latex: "\\mapsto" },
      { label: "↑", latex: "\\uparrow" },
      { label: "↓", latex: "\\downarrow" },
    ],
  },
  {
    key: "function",
    label: "函数",
    items: [
      { label: "sin", latex: "\\sin" },
      { label: "cos", latex: "\\cos" },
      { label: "tan", latex: "\\tan" },
      { label: "ln", latex: "\\ln" },
      { label: "log", latex: "\\log" },
      { label: "exp", latex: "\\exp" },
      { label: "max", latex: "\\max" },
      { label: "min", latex: "\\min" },
      { label: "lim", latex: "\\lim" },
    ],
  },
];

type Token =
  | { t: "char"; v: string }
  | { t: "cmd"; v: string }
  | { t: "open" }
  | { t: "close" }
  | { t: "sup" }
  | { t: "sub" }
  | { t: "space" };

type Ast =
  | { kind: "run"; text: string; style?: MathRunStyle; script?: MathRunScript; normal?: boolean }
  | { kind: "group"; nodes: Ast[] }
  | { kind: "frac"; numerator: Ast[]; denominator: Ast[] }
  | { kind: "radical"; degree?: Ast[]; body: Ast[] }
  | { kind: "script"; base: Ast[]; sub?: Ast[]; sup?: Ast[] }
  | { kind: "nary"; op: "sum" | "integral"; sub?: Ast[]; sup?: Ast[] }
  | { kind: "limitBelow"; base: Ast[]; limit: Ast[] }
  | { kind: "delim"; open: string; close: string; body: Ast[] };

interface ParseState {
  tokens: Token[];
  index: number;
}

function tokenize(latex: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < latex.length) {
    const char = latex[index];
    if (char === "\\") {
      let end = index + 1;
      if (end >= latex.length) break;
      if (/[a-zA-Z]/.test(latex[end])) {
        while (end < latex.length && /[a-zA-Z]/.test(latex[end])) end += 1;
        tokens.push({ t: "cmd", v: latex.slice(index + 1, end) });
      } else {
        tokens.push({ t: "cmd", v: latex[end] });
        end += 1;
      }
      index = end;
      continue;
    }
    if (char === "{") {
      tokens.push({ t: "open" });
      index += 1;
      continue;
    }
    if (char === "}") {
      tokens.push({ t: "close" });
      index += 1;
      continue;
    }
    if (char === "^") {
      tokens.push({ t: "sup" });
      index += 1;
      continue;
    }
    if (char === "_") {
      tokens.push({ t: "sub" });
      index += 1;
      continue;
    }
    if (char === "&" || char === "~" || /\s/.test(char)) {
      tokens.push({ t: "space" });
      index += 1;
      continue;
    }
    tokens.push({ t: "char", v: char });
    index += 1;
  }
  return tokens;
}

function peek(state: ParseState): Token | undefined {
  return state.tokens[state.index];
}

function skipSpaces(state: ParseState) {
  while (peek(state)?.t === "space") state.index += 1;
}

function parseSequence(state: ParseState): Ast[] {
  const nodes: Ast[] = [];
  let guard = 0;
  while (guard < 4000) {
    guard += 1;
    skipSpaces(state);
    const token = peek(state);
    if (!token || token.t === "close") break;
    if (token.t === "cmd" && token.v === "right") break;

    const atom = parseAtom(state);
    if (!atom) {
      // Consume the token that produced nothing so the loop always advances.
      state.index += 1;
      continue;
    }
    nodes.push(applyScripts(state, atom));
  }
  return nodes;
}

function applyScripts(state: ParseState, atom: Ast): Ast {
  let node = atom;
  let guard = 0;
  while (guard < 16) {
    guard += 1;
    const saved = state.index;
    skipSpaces(state);
    const token = peek(state);
    if (!token || (token.t !== "sup" && token.t !== "sub")) {
      state.index = saved;
      break;
    }
    state.index += 1;
    const argument = parseArgument(state);
    node = attachScript(node, token.t === "sup" ? "sup" : "sub", argument);
  }
  return node;
}

function attachScript(node: Ast, position: "sup" | "sub", argument: Ast[]): Ast {
  if (node.kind === "nary") {
    return position === "sup" ? { ...node, sup: argument } : { ...node, sub: argument };
  }
  if (
    position === "sub" &&
    node.kind === "run" &&
    node.style === "plain" &&
    LIMIT_WORDS.has(node.text)
  ) {
    return { kind: "limitBelow", base: [node], limit: argument };
  }
  if (node.kind === "script") {
    if (position === "sup" && !node.sup) return { ...node, sup: argument };
    if (position === "sub" && !node.sub) return { ...node, sub: argument };
    return { kind: "script", base: [node], sup: position === "sup" ? argument : undefined, sub: position === "sub" ? argument : undefined };
  }
  return position === "sup"
    ? { kind: "script", base: [node], sup: argument }
    : { kind: "script", base: [node], sub: argument };
}

/** Parses one script/argument: a braced group, or a single atom. */
function parseArgument(state: ParseState): Ast[] {
  skipSpaces(state);
  const token = peek(state);
  if (!token || token.t === "close") return [];
  if (token.t === "open") return parseGroup(state);
  const atom = parseAtom(state);
  return atom ? [atom] : [];
}

function parseGroup(state: ParseState): Ast[] {
  const open = peek(state);
  if (!open || open.t !== "open") return [];
  state.index += 1;
  const nodes = parseSequence(state);
  skipSpaces(state);
  if (peek(state)?.t === "close") state.index += 1;
  return nodes;
}

function parseAtom(state: ParseState): Ast | null {
  const token = peek(state);
  if (!token) return null;
  if (token.t === "open") {
    const nodes = parseGroup(state);
    return { kind: "group", nodes };
  }
  if (token.t === "char") {
    state.index += 1;
    return { kind: "run", text: token.v };
  }
  if (token.t !== "cmd") return null;

  state.index += 1;
  return parseCommand(state, token.v);
}

function parseCommand(state: ParseState, name: string): Ast | null {
  if (name === "frac" || name === "dfrac" || name === "tfrac") {
    return { kind: "frac", numerator: parseArgument(state), denominator: parseArgument(state) };
  }
  if (name === "sqrt") {
    skipSpaces(state);
    let degree: Ast[] | undefined;
    const bracket = peek(state);
    if (bracket?.t === "char" && bracket.v === "[") {
      state.index += 1;
      degree = parseUntilCharacter(state, "]");
    }
    return { kind: "radical", degree, body: parseArgument(state) };
  }
  if (name === "left") return parseDelimited(state);
  if (name === "sum" || name === "prod" || name === "coprod") {
    return name === "sum" ? { kind: "nary", op: "sum" } : { kind: "run", text: name === "prod" ? "∏" : "∐" };
  }
  if (name === "int" || name === "iint" || name === "iiint" || name === "oint") {
    return { kind: "nary", op: "integral" };
  }
  if (name === "text" || name === "mbox") {
    return { kind: "run", text: parseTextArgument(state), normal: true };
  }
  if (name === "begin" || name === "end") {
    // Environments (matrices, cases) are not represented in Word's builder
    // API; drop the wrapper so the cell contents stay readable.
    parseArgument(state);
    return null;
  }
  if (SPACING_COMMANDS.has(name)) {
    return { kind: "run", text: name === "quad" || name === "qquad" ? "\u00A0\u00A0" : "\u00A0", normal: true };
  }
  if (STYLE_COMMANDS[name]) {
    const nodes = parseArgument(state);
    return { kind: "group", nodes: nodes.map(node => withStyle(node, STYLE_COMMANDS[name])) };
  }
  if (SCRIPT_COMMANDS[name]) {
    const nodes = parseArgument(state);
    return { kind: "group", nodes: nodes.map(node => withScript(node, SCRIPT_COMMANDS[name])) };
  }
  if (UPRIGHT_WORDS.has(name)) {
    return { kind: "run", text: name, style: "plain" };
  }
  if (name === "{" || name === "}" || name === "%" || name === "$" || name === "#" || name === "_" || name === "&") {
    return { kind: "run", text: name };
  }
  if (DELIMITERS[name]) {
    return { kind: "run", text: DELIMITERS[name] };
  }
  const symbol = SYMBOLS.get(name);
  if (symbol) return { kind: "run", text: symbol };
  if (name === "\\" || name === " ") return null;
  // Unknown command: keep it visible rather than silently dropping content.
  return { kind: "run", text: `\\${name}` };
}

function parseUntilCharacter(state: ParseState, stop: string): Ast[] {
  const nodes: Ast[] = [];
  let guard = 0;
  while (guard < 2000) {
    guard += 1;
    skipSpaces(state);
    const token = peek(state);
    if (!token) break;
    if (token.t === "char" && token.v === stop) {
      state.index += 1;
      break;
    }
    const atom = parseAtom(state);
    if (!atom) {
      state.index += 1;
      continue;
    }
    nodes.push(applyScripts(state, atom));
  }
  return nodes;
}

function parseTextArgument(state: ParseState): string {
  skipSpaces(state);
  const token = peek(state);
  if (!token) return "";
  if (token.t !== "open") {
    const atom = parseAtom(state);
    return atom && atom.kind === "run" ? atom.text : "";
  }
  state.index += 1;
  let depth = 1;
  let text = "";
  while (state.index < state.tokens.length && depth > 0) {
    const next = state.tokens[state.index];
    state.index += 1;
    if (next.t === "open") depth += 1;
    else if (next.t === "close") {
      depth -= 1;
      if (depth === 0) break;
    }
    if (depth <= 0) break;
    if (next.t === "char") text += next.v;
    else if (next.t === "space") text += " ";
    else if (next.t === "cmd") text += SYMBOLS.get(next.v) ?? DELIMITERS[next.v] ?? next.v;
  }
  return text;
}

function parseDelimited(state: ParseState): Ast {
  skipSpaces(state);
  const open = readDelimiter(state);
  const body = parseSequence(state);
  skipSpaces(state);
  let close = "";
  const token = peek(state);
  if (token?.t === "cmd" && token.v === "right") {
    state.index += 1;
    skipSpaces(state);
    close = readDelimiter(state);
  }
  return { kind: "delim", open, close, body };
}

function readDelimiter(state: ParseState): string {
  const token = peek(state);
  if (!token) return "";
  state.index += 1;
  if (token.t === "char") {
    if (token.v === ".") return "";
    if (token.v === "<" || token.v === ">") return token.v === "<" ? "⟨" : "⟩";
    return token.v;
  }
  if (token.t === "open") return "{";
  if (token.t === "close") return "}";
  if (token.t === "cmd") {
    if (token.v === ".") return "";
    if (DELIMITERS[token.v]) return DELIMITERS[token.v];
    if (SYMBOLS.has(token.v)) return SYMBOLS.get(token.v) as string;
    return token.v.length === 1 ? token.v : "";
  }
  return "";
}

function withStyle(node: Ast, style: MathRunStyle): Ast {
  if (node.kind === "run") return { ...node, style };
  if (node.kind === "group") return { kind: "group", nodes: node.nodes.map(child => withStyle(child, style)) };
  return node;
}

function withScript(node: Ast, script: MathRunScript): Ast {
  if (node.kind === "run") return { ...node, script };
  if (node.kind === "group") return { kind: "group", nodes: node.nodes.map(child => withScript(child, script)) };
  return node;
}

function toComponents(nodes: Ast[]): MathComponent[] {
  const output: MathComponent[] = [];
  for (const node of nodes) output.push(...componentFor(node));
  return output;
}

function componentFor(node: Ast): MathComponent[] {
  switch (node.kind) {
    case "group":
      return toComponents(node.nodes);
    case "run": {
      if (!node.text) return [];
      const options: { text: string; normalText?: boolean; style?: MathRunStyle; script?: MathRunScript } = {
        text: node.text,
      };
      if (node.normal) options.normalText = true;
      if (node.style) options.style = node.style;
      if (node.script) options.script = node.script;
      return [new MathRun(options as MathRunOptions)];
    }
    case "frac":
      return [
        new MathFraction({
          numerator: toComponents(node.numerator),
          denominator: toComponents(node.denominator),
        }),
      ];
    case "radical": {
      const degree = node.degree ? toComponents(node.degree) : undefined;
      return [new MathRadical({ children: toComponents(node.body), degree })];
    }
    case "script": {
      const base = toComponents(node.base);
      if (node.sub && node.sup) {
        return [
          new MathSubSuperScript({
            children: base,
            subScript: toComponents(node.sub),
            superScript: toComponents(node.sup),
          }),
        ];
      }
      if (node.sub) return [new MathSubScript({ children: base, subScript: toComponents(node.sub) })];
      return [new MathSuperScript({ children: base, superScript: toComponents(node.sup || []) })];
    }
    case "nary": {
      const subScript = node.sub ? toComponents(node.sub) : undefined;
      const superScript = node.sup ? toComponents(node.sup) : undefined;
      return [
        node.op === "sum"
          ? new MathSum({ children: [], subScript, superScript, limits: "aboveBelow" })
          : new MathIntegral({ children: [], subScript, superScript, limits: "side" }),
      ];
    }
    case "limitBelow":
      return [
        // MathLimitLower is exported by docx but missing from its MathComponent
        // union; the element is a plain XmlComponent, so the cast is safe.
        new MathLimitLower({
          children: toComponents(node.base),
          limit: toComponents(node.limit),
        }) as unknown as MathComponent,
      ];
    case "delim":
      return delimiterComponents(node);
  }
}

function delimiterComponents(node: Extract<Ast, { kind: "delim" }>): MathComponent[] {
  const children = toComponents(node.body);
  const { open, close } = node;
  if (open === "(" && close === ")") return [new MathRoundBrackets({ children })];
  if (open === "[" && close === "]") return [new MathSquareBrackets({ children })];
  if (open === "{" && close === "}") return [new MathCurlyBrackets({ children })];
  if (open === "⟨" && close === "⟩") return [new MathAngledBrackets({ children })];
  const pieces: MathComponent[] = [];
  if (open) pieces.push(new MathRun(open));
  pieces.push(...children);
  if (close) pieces.push(new MathRun(close));
  return pieces;
}

/** Converts LaTeX into Word math components; empty input yields no math. */
export function latexToMathComponents(latex: string): MathComponent[] {
  const source = latex.trim();
  if (!source) return [];
  const state: ParseState = { tokens: tokenize(source), index: 0 };
  return toComponents(parseSequence(state));
}

/** Builds the `<m:oMath>` element for one equation, or null when empty. */
export function buildMathElement(latex: string): DocxMath | null {
  const children = latexToMathComponents(latex);
  if (children.length === 0) return null;
  return new DocxMath({ children });
}
