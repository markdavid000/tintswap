export type CodeTokenKind =
  | "keyword"
  | "string"
  | "number"
  | "comment"
  | "punctuation"
  | "function"
  | "type"
  | "property"
  | "plain";

interface CodeToken {
  offset: number;
  kind: CodeTokenKind;
  text: string;
}

export interface CodeLine {
  number: number;
  tokens: CodeToken[];
}

type RawKind = "space" | "comment" | "string" | "number" | "identifier" | "punctuation";

const KEYWORDS = new Set([
  "as",
  "async",
  "await",
  "break",
  "case",
  "const",
  "default",
  "else",
  "export",
  "false",
  "for",
  "from",
  "function",
  "if",
  "import",
  "in",
  "interface",
  "let",
  "new",
  "null",
  "of",
  "return",
  "switch",
  "true",
  "type",
  "typeof",
  "undefined",
  "while",
]);

const PATTERNS: readonly (readonly [RawKind, RegExp])[] = [
  ["space", /\s+/y],
  ["comment", /\/\/[^\n]*/y],
  ["string", /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/y],
  ["number", /\d[\d_]*(?:\.\d+)?n?/y],
  ["identifier", /[A-Za-z_$][\w$]*/y],
  ["punctuation", /=>|===|!==|\.\.\.|[^\s\w]/y],
];

interface RawToken {
  offset: number;
  kind: RawKind;
  text: string;
}

function scan(code: string): RawToken[] {
  const tokens: RawToken[] = [];
  let offset = 0;
  while (offset < code.length) {
    const match = matchAt(code, offset);
    tokens.push(match);
    offset += match.text.length;
  }
  return tokens;
}

function matchAt(code: string, offset: number): RawToken {
  for (const [kind, pattern] of PATTERNS) {
    pattern.lastIndex = offset;
    const found = pattern.exec(code);
    if (found) return { offset, kind, text: found[0] };
  }
  return { offset, kind: "punctuation", text: code.charAt(offset) };
}

function significant(tokens: readonly RawToken[], from: number, step: 1 | -1) {
  for (let index = from; index >= 0 && index < tokens.length; index += step) {
    const token = tokens[index];
    if (token && token.kind !== "space") return token;
  }
  return undefined;
}

function identifierKind(tokens: readonly RawToken[], index: number, text: string): CodeTokenKind {
  if (KEYWORDS.has(text)) return "keyword";
  const next = significant(tokens, index + 1, 1);
  const previous = tokens[index - 1];
  if (next?.text === "(") return "function";
  if (previous?.text === "<" || previous?.text === "/") return "type";
  if (previous?.text === ">") return "plain";
  if (/^[A-Z]/.test(text)) return "type";
  if (previous?.text === ".") return "property";
  const before = significant(tokens, index - 1, -1);
  if (next?.text === ":" && (before?.text === "{" || before?.text === ",")) return "property";
  return "plain";
}

function classify(tokens: readonly RawToken[], index: number, token: RawToken): CodeTokenKind {
  switch (token.kind) {
    case "identifier":
      return identifierKind(tokens, index, token.text);
    case "space":
      return "plain";
    default:
      return token.kind;
  }
}

export function highlight(code: string): CodeLine[] {
  const raw = scan(code);
  const lines: CodeLine[] = [{ number: 1, tokens: [] }];
  raw.forEach((token, index) => {
    const kind = classify(raw, index, token);
    const pieces = token.text.split("\n");
    let offset = token.offset;
    pieces.forEach((piece, pieceIndex) => {
      if (pieceIndex > 0) {
        lines.push({ number: lines.length + 1, tokens: [] });
        offset += 1;
      }
      const line = lines[lines.length - 1];
      if (line && piece.length > 0) line.tokens.push({ offset, kind, text: piece });
      offset += piece.length;
    });
  });
  return lines;
}
