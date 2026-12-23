// YAML in CodeMirror: the reader of `yaml.ts` as a language of the editor, for a paper's
// settings file (release 0.4.1, step 13; open decision #402), after the pattern of
// `typst-language.ts`. Its colours are the theme's tokens, those of Zeff's code, so that a
// settings file, a paper and a script are coloured alike in both themes. The colouring is
// the editor's alone: the file is unchanged.
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { tags } from "@lezer/highlight";
import { copy, start, tokens, type State, type Token } from "./yaml";

interface Line {
  /** What is open where the next line begins. */
  state: State;
  /** The tokens of the line being read, and the next of them to give. */
  tokens: Token[];
  next: number;
}

const yaml = StreamLanguage.define<Line>({
  name: "yaml",
  startState: () => ({ state: start(), tokens: [], next: 0 }),
  copyState: (line) => ({ state: copy(line.state), tokens: line.tokens, next: line.next }),
  token(stream, line) {
    if (stream.sol()) {
      line.tokens = tokens(stream.string, line.state);
      line.next = 0;
    }
    const token = line.tokens[line.next];
    if (token === undefined) {
      stream.skipToEnd();
      return null;
    }
    if (stream.pos < token.from) {
      stream.pos = token.from;
      return null;
    }
    stream.pos = token.to;
    line.next += 1;
    return token.kind;
  },
  languageData: { commentTokens: { line: "#" } },
  tokenTable: {
    option: tags.attributeName,
    text: tags.string,
    number: tags.number,
    keyword: tags.keyword,
    comment: tags.comment,
    operator: tags.operator,
  },
});

const colours = HighlightStyle.define([
  { tag: tags.attributeName, color: "var(--code-option)" },
  { tag: tags.string, color: "var(--code-text)" },
  { tag: tags.number, color: "var(--code-number)" },
  { tag: tags.keyword, color: "var(--code-keyword)" },
  { tag: tags.comment, color: "var(--code-comment)", fontStyle: "italic" },
  { tag: tags.operator, color: "var(--code-operator)" },
]);

/** YAML, read and coloured. */
export function yamlLanguage(): Extension {
  return [yaml, syntaxHighlighting(colours)];
}
