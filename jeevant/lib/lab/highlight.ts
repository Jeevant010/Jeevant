import type { LabLanguage } from "./share";

export type Token = { text: string; kind: "plain" | "comment" | "string" | "number" | "keyword" | "call" };

const JS_WORDS =
  "async await break case catch class const continue default delete do else export extends false finally for from function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while yield";
const PY_WORDS =
  "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield";

const words = (list: string) => list.split(" ").join("|");
const NUMBER = String.raw`(?<number>\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b)`;
const CALL = String.raw`(?<call>\b[A-Za-z_$][\w$]*(?=\())`;

const RULES: Record<LabLanguage, RegExp> = {
  javascript: new RegExp(
    String.raw`(?<comment>\/\/.*|\/\*[\s\S]*?(?:\*\/|$))|(?<string>"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|` +
      "`(?:\\\\[\\s\\S]|[^`\\\\])*`?" +
      String.raw`)|${NUMBER}|(?<keyword>\b(?:${words(JS_WORDS)})\b)|${CALL}`,
    "g"
  ),
  python: new RegExp(
    String.raw`(?<comment>#.*)|(?<string>"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|${NUMBER}|(?<keyword>\b(?:${words(PY_WORDS)})\b)|${CALL}`,
    "g"
  ),
  html: new RegExp(
    String.raw`(?<comment><!--[\s\S]*?(?:-->|$))|(?<string>"[^"\n]*"|'[^'\n]*')|(?<keyword><\/?[A-Za-z][\w-]*|\/?>)|(?<number>#[\da-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|s|ms|%)?)`,
    "g"
  ),
};

export function highlight(code: string, language: LabLanguage): Token[] {
  const tokens: Token[] = [];
  let last = 0;
  for (const match of code.matchAll(RULES[language])) {
    const index = match.index ?? 0;
    if (index > last) tokens.push({ text: code.slice(last, index), kind: "plain" });
    const kind = Object.entries(match.groups ?? {}).find(([, value]) => value !== undefined)?.[0];
    tokens.push({ text: match[0], kind: (kind ?? "plain") as Token["kind"] });
    last = index + match[0].length;
  }
  if (last < code.length) tokens.push({ text: code.slice(last), kind: "plain" });
  return tokens;
}
