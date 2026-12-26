// A small reader of Zeff's words, for colouring code in the editor (the design guide, section
// 2, "Code colours"): keyword, function, option, operator, text in quotes, number, comment,
// and everything else a variable or binding, which keeps the main ink. It reads one line at a
// time, which is enough for most of the language: in Zeff neither a comment nor a text spans
// lines (Language Reference, section 3.1). A causal graph's block does (section 7.3): the
// reader carries from line to line whether it is inside one, where `--` is an operator and
// `latent` and `selected` are the block's own words (release 0.4, step 3).
//
// This is the prototype's stand-in. From the alpha the colours come from the semantic tokens
// of the Zeff language server, which knows what a name is; this reader goes by shape alone.

export type Kind =
  "keyword" | "function" | "option" | "operator" | "text" | "number" | "comment" | "variable";

export interface Token {
  /** Where the token starts and ends in its line, the end not included. */
  from: number;
  to: number;
  kind: Kind;
}

/**
 * The 18 reserved words in use and the ten reserved for later, less the four that are values
 * (Language Reference, section 3.1). `each` and `diagram` are reserved from Zeff 0.11.0.
 */
export const KEYWORDS = new Set([
  "let",
  "fn",
  "if",
  "else",
  "case",
  "for",
  "in",
  "break",
  "continue",
  "return",
  "use",
  "model",
  "dag",
  "as",
  "type",
  "while",
  "match",
  "mut",
  "pub",
  "loop",
  "trait",
  "impl",
  "each",
  "diagram",
]);

/** The reserved words that are values, coloured as the numbers are. */
export const VALUES = new Set(["true", "false", "NA", "Inf"]);

/**
 * The words of a `dag { }` block, special only there and only at the start of a line of it,
 * before the names they declare (Language Reference, sections 2.2 and 7.3): elsewhere they
 * are names like any other.
 */
export const GRAPH_WORDS = new Set(["latent", "selected"]);

/** What the reader carries from one line to the next. */
export interface State {
  /** How many braces are open inside a `dag { }` block, its own counted: 0 outside one. */
  graph: number;
  /** The last word read was `dag`, so the brace that follows it opens a graph. */
  opening: boolean;
}

/** The state before the first line of a text. */
export const start = (): State => ({ graph: 0, opening: false });

/** The state where each line of a text begins, the first line's being `start()`. */
export function statesOf(lines: readonly string[], from: State = start()): State[] {
  const state = { ...from };
  return lines.map((line) => {
    const before = { ...state };
    tokens(line, state);
    return before;
  });
}

// The longest first, so that `==` is not read as two `=`.
const OPERATORS = [
  "<->",
  "=~",
  "~~",
  ":=",
  "->",
  "=>",
  "==",
  "!=",
  "<=",
  ">=",
  "..",
  "::",
  "~",
  "+",
  "-",
  "*",
  "/",
  "^",
  "=",
  "<",
  ">",
  "|",
  "&",
  "!",
  ":",
];

const NAME = /[A-Za-z_][A-Za-z0-9_]*/y;
const NUMBER = /\d(?:_?\d)*(?:\.\d(?:_?\d)*)?(?:[eE][+-]?\d+)?/y;

/**
 * The tokens of one line, in order. What lies between them (spaces, brackets, commas, the dot
 * of a method) has no colour. `state` is what the lines before left, and is carried on to the
 * next line: a graph's block opened and not yet closed.
 */
export function tokens(line: string, state: State = start()): Token[] {
  const found: Token[] = [];
  // The last character that was not a space: an option is a name at the start of an argument
  // or of a record's field, that is after `(`, `,` or `{`, or at the start of a line of them.
  let before = "";
  let at = 0;
  // Whether the next word begins a line of a graph's block: at the start of a line, or just
  // after the brace that opens the block.
  let lineOfGraph = state.graph > 0;
  const push = (to: number, kind: Kind) => {
    found.push({ from: at, to, kind });
    before = line[to - 1] ?? before;
    at = to;
    lineOfGraph = false;
    state.opening = false;
  };
  while (at < line.length) {
    const char = line[at] as string;
    if (char === " " || char === "\t") {
      at += 1;
    } else if (line.startsWith("//", at)) {
      push(line.length, "comment");
    } else if (char === '"' || (char === "r" && line[at + 1] === '"')) {
      // A raw text, `r"..."`, has no escapes and ends at the first quote.
      const raw = char === "r";
      let end = at + (raw ? 2 : 1);
      while (end < line.length && line[end] !== '"') {
        end += !raw && line[end] === "\\" ? 2 : 1;
      }
      push(Math.min(end + 1, line.length), "text");
    } else if (char === "`") {
      // A name in backticks: a variable whose name is not a Zeff name, or is a reserved word.
      const end = line.indexOf("`", at + 1);
      push(end < 0 ? line.length : end + 1, "variable");
    } else if (char >= "0" && char <= "9") {
      NUMBER.lastIndex = at;
      push(at + (NUMBER.exec(line)?.[0].length ?? 1), "number");
    } else if (/[A-Za-z_]/.test(char)) {
      NAME.lastIndex = at;
      const word = NAME.exec(line)?.[0] ?? char;
      const end = at + word.length;
      const next = line.slice(end).trimStart();
      const colon = line[end] === ":" && line[end + 1] !== ":" && line[end + 1] !== "=";
      const graph = state.graph > 0;
      if (graph && lineOfGraph && GRAPH_WORDS.has(word) && /^[A-Za-z_`]/.test(next)) {
        // `latent ability`: the block's word, before the names it declares.
        push(end, "keyword");
      } else if (graph && !KEYWORDS.has(word) && !VALUES.has(word)) {
        // A node of the graph, though a bracket follows it or it ends a line with a colon.
        push(end, "variable");
      } else if (colon && (before === "" || before === "(" || before === "," || before === "{")) {
        // A reserved word before a colon is an option's name like any other (section 3.1).
        push(end, "option");
      } else if (VALUES.has(word)) {
        push(end, "number");
      } else if (KEYWORDS.has(word)) {
        push(end, "keyword");
        if (word === "dag") state.opening = true;
      } else if (next.startsWith("(")) {
        push(end, "function");
      } else {
        push(end, "variable");
      }
    } else if (state.graph > 0 && line.startsWith("--", at)) {
      // An undirected link, in a graph only: elsewhere `a--b` is `a - -b` (section 7.3).
      push(at + 2, "operator");
    } else {
      const operator = OPERATORS.find((one) => line.startsWith(one, at));
      if (operator !== undefined) {
        push(at + operator.length, "operator");
      } else {
        if (char === "{") {
          if (state.graph > 0) state.graph += 1;
          else if (state.opening) {
            state.graph = 1;
            lineOfGraph = true;
          }
        } else if (char === "}" && state.graph > 0) {
          state.graph -= 1;
        }
        if (char !== "{" || state.graph !== 1) lineOfGraph = false;
        state.opening = false;
        before = char;
        at += 1;
      }
    }
  }
  return found;
}

/** What a place inside a causal graph's block may be followed by. */
export interface InGraph {
  /** The place begins a line of the block, where its two words may stand. */
  lineStart: boolean;
  /** The names of the block's nodes, in the order first written, the one at the place left out. */
  nodes: string[];
}

/**
 * Where the word at `at`, an offset of `text`, stands in a causal graph's block: `null` where it
 * is outside one. The block's nodes are read from its first line to its last, or to the end of
 * the text where it is not yet closed.
 */
export function graphAt(text: string, at: number): InGraph | null {
  const lines = text.split("\n");
  const state = start();
  let offset = 0;
  let opened = -1;
  let line = 0;
  for (; line < lines.length; line += 1) {
    const whole = lines[line] as string;
    if (offset + whole.length >= at) break;
    const was = state.graph;
    tokens(whole, state);
    if (was === 0 && state.graph > 0) opened = line;
    else if (state.graph === 0) opened = -1;
    offset += whole.length + 1;
  }
  const here = lines[line] ?? "";
  const before = here.slice(0, at - offset);
  const probe = { ...state };
  const was = probe.graph;
  tokens(before, probe);
  if (probe.graph === 0) return null;
  if (was === 0) opened = line;
  // The nodes: every name the block holds but its two words before their names.
  const nodes: string[] = [];
  const reading = start();
  let from = 0;
  for (let index = 0; index < lines.length; index += 1) {
    const whole = lines[index] as string;
    if (index >= opened) {
      const begun = { ...reading };
      for (const token of tokens(whole, reading)) {
        if (token.kind !== "variable") continue;
        if (from + token.from <= at && at <= from + token.to) continue;
        // A name before the block's brace on its first line (`let g = dag {`), or after the
        // brace that closes it, is none of its nodes.
        const there = { ...begun };
        tokens(whole.slice(0, token.from), there);
        if (there.graph === 0) continue;
        const name = whole.slice(token.from, token.to);
        if (!nodes.includes(name)) nodes.push(name);
      }
      if (index >= line && reading.graph === 0) break;
    } else {
      tokens(whole, reading);
    }
    from += whole.length + 1;
  }
  const lead = before.replace(/[\p{L}\p{N}_]*$/u, "");
  return { lineStart: lead.trim() === "" || /\{\s*$/.test(lead), nodes };
}
