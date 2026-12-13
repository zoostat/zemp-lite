// Zeff in CodeMirror: the reader of `zeff.ts` as a language of the editor, and the colours of
// its categories, which are the theme's tokens, so that code is coloured alike in both themes
// and wherever it is shown.
import {
  HighlightStyle,
  StreamLanguage,
  indentOnInput,
  syntaxHighlighting,
} from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { tags } from "@lezer/highlight";
import { zeffIndent } from "./indent";
import { start, tokens, type State, type Token } from "./zeff";

interface Line {
  /** What the lines before left open: a graph's block. */
  state: State;
  /** The tokens of the line being read, and the next of them to give. */
  tokens: Token[];
  next: number;
}

const zeff = StreamLanguage.define<Line>({
  name: "zeff",
  startState: () => ({ state: start(), tokens: [], next: 0 }),
  copyState: (line) => ({ state: { ...line.state }, tokens: line.tokens, next: line.next }),
  token(stream, state) {
    if (stream.sol()) {
      state.tokens = tokens(stream.string, state.state);
      state.next = 0;
    }
    const token = state.tokens[state.next];
    if (token === undefined) {
      stream.skipToEnd();
      return null;
    }
    if (stream.pos < token.from) {
      stream.pos = token.from;
      return null;
    }
    stream.pos = token.to;
    state.next += 1;
    return token.kind;
  },
  // What is closed as it is typed, where the reader has it on (open decision #254): the
  // three brackets, the quote of a text and the backtick of a name.
  languageData: {
    commentTokens: { line: "//" },
    closeBrackets: { brackets: ["(", "[", "{", '"', "`"] },
    // A closing bracket, or the dot of a chain, typed at the start of a line indents that line
    // again (open decision #376, rule 10): nothing else is re-indented as one types.
    indentOnInput: /^\s*(?:[)\]}]|\.)$/,
  },
  tokenTable: {
    keyword: tags.keyword,
    function: tags.function(tags.variableName),
    option: tags.attributeName,
    operator: tags.operator,
    text: tags.string,
    number: tags.number,
    comment: tags.lineComment,
    variable: tags.variableName,
  },
});

const colours = HighlightStyle.define([
  { tag: tags.keyword, color: "var(--code-keyword)" },
  { tag: tags.function(tags.variableName), color: "var(--code-function)" },
  { tag: tags.attributeName, color: "var(--code-option)" },
  { tag: tags.operator, color: "var(--code-operator)" },
  { tag: tags.string, color: "var(--code-text)" },
  { tag: tags.number, color: "var(--code-number)" },
  { tag: tags.lineComment, color: "var(--code-comment)", fontStyle: "italic" },
  { tag: tags.variableName, color: "var(--code-variable)" },
]);

/** Zeff, read and coloured, and indented as it is typed. */
export function zeffLanguage(): Extension {
  return [zeff, syntaxHighlighting(colours), zeffIndent(), indentOnInput()];
}
