// A small reader of YAML, for colouring a paper's settings file in the editor (release 0.4.1,
// step 13; open decision #402). It goes by shape alone, as the readers of Zeff and of Typst
// do (`zeff.ts`, `typst.ts`): a setting's name, its value (text, a number or a size, `true`,
// `false` and `none`), a note after `#`, and the signs of lists and groups. It is not a parser
// of YAML, and where the two differ only a colour is wrong: what a settings file says, Typst
// reads when it sets the page.
//
// Two things span lines, so the reader carries a state from each line to the next: a text of
// several lines (`abstract: |`), and a list or a group left open at a line's end.

export type Kind = "option" | "text" | "number" | "keyword" | "comment" | "operator";

export interface Token {
  /** Where the token starts and ends in its line, the end not included. */
  from: number;
  to: number;
  kind: Kind;
}

export interface State {
  /**
   * The indent of the line that began the text of several lines the next line may belong to
   * (`abstract: |`): a line set in further is of that text. `null` in none.
   */
  block: number | null;
  /** The lists and groups open where the line begins, each by its opening sign. */
  open: string[];
}

export const start = (): State => ({ block: null, open: [] });

export const copy = (state: State): State => ({ block: state.block, open: [...state.open] });

/** A number, or a size as a settings file writes one: `3`, `0.05`, `11pt`, `2.5cm`, `100%`, `4:3`. */
const NUMBER = /^(?:[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:pt|mm|cm|in|em|%)?|\d+:\d+)$/;
const KEYWORD = /^(?:true|false|none)$/;

/** What a value written without quotes is: a keyword, a number or a size, or text. */
export function kindOf(value: string): Kind {
  if (KEYWORD.test(value)) return "keyword";
  if (NUMBER.test(value)) return "number";
  return "text";
}

/**
 * A name and its colon where `at` begins one: `title:`, `"a name":`, and inside a group
 * `top:`. The colon is a name's only where a space or the line's end follows it, so `4:3`
 * and `10:30` are values.
 */
function nameAt(
  line: string,
  at: number,
  grouped: boolean,
): { from: number; to: number; colon: number } | null {
  const rest = line.slice(at);
  const quoted = /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*')(\s*):(?=\s|$)/.exec(rest);
  if (quoted !== null) {
    const name = quoted[1] ?? "";
    return { from: at, to: at + name.length, colon: at + name.length + (quoted[2] ?? "").length };
  }
  const plain = grouped
    ? /^([^\s#:,[\]{}'"][^:,[\]{}#]*?)(\s*):(?=\s|$)/.exec(rest)
    : /^([^\s#:,[\]{}'"&*!|>%@`][^#]*?)(\s*):(?=\s|$)/.exec(rest);
  if (plain === null) return null;
  const name = plain[1] ?? "";
  return { from: at, to: at + name.length, colon: at + name.length + (plain[2] ?? "").length };
}

/** Where the text in quotes that begins at `at` ends: after its closing quote, or the line's end. */
function quoteEnd(line: string, at: number): number {
  const quote = line[at];
  for (let index = at + 1; index < line.length; index += 1) {
    if (quote === '"' && line[index] === "\\") index += 1;
    else if (line[index] === quote) {
      // Two single quotes in single-quoted text are one quote of the text.
      if (quote === "'" && line[index + 1] === "'") index += 1;
      else return index + 1;
    }
  }
  return line.length;
}

/** Whether a `#` at `at` begins a note: at the line's beginning, or after a space. */
const notes = (line: string, at: number): boolean =>
  line[at] === "#" && (at === 0 || /\s/.test(line[at - 1] ?? ""));

/**
 * The tokens of one line. `state` is what was open where the line begins, and is changed to
 * what is open where it ends.
 */
export function tokens(line: string, state: State): Token[] {
  const found: Token[] = [];
  const push = (from: number, to: number, kind: Kind) => {
    if (to > from) found.push({ from, to, kind });
  };
  const indent = line.search(/\S/);
  // A blank line ends nothing: a text of several lines may hold one.
  if (indent === -1) return found;
  const end = line.trimEnd().length;
  if (state.block !== null) {
    if (indent > state.block) {
      push(indent, end, "text");
      return found;
    }
    state.block = null;
  }
  let at = indent;
  if (state.open.length === 0) {
    // The marks that begin and end a document.
    if (/^(?:---|\.\.\.)(?:\s|$)/.test(line)) {
      push(0, 3, "operator");
      at = 3;
    }
    // The dash of an item of a list, and of a list within it.
    for (;;) {
      while (line[at] === " ") at += 1;
      if (line[at] !== "-" || !(at + 1 >= line.length || /\s/.test(line[at + 1] ?? ""))) break;
      push(at, at + 1, "operator");
      at += 1;
    }
    const name = nameAt(line, at, false);
    if (name !== null) {
      push(name.from, name.to, "option");
      push(name.colon, name.colon + 1, "operator");
      at = name.colon + 1;
    }
  }
  while (at < end) {
    const sign = line[at] ?? "";
    if (/\s/.test(sign)) {
      at += 1;
      continue;
    }
    if (notes(line, at)) {
      push(at, end, "comment");
      break;
    }
    if (sign === '"' || sign === "'") {
      const to = quoteEnd(line, at);
      push(at, to, "text");
      at = to;
      continue;
    }
    if (sign === "[" || sign === "{") {
      state.open.push(sign);
      push(at, at + 1, "operator");
      at += 1;
      continue;
    }
    if (state.open.length > 0 && (sign === "]" || sign === "}" || sign === ",")) {
      if (sign !== ",") state.open.pop();
      push(at, at + 1, "operator");
      at += 1;
      continue;
    }
    // The sign that begins a text of several lines, with nothing after it but a note.
    const block =
      state.open.length === 0
        ? /^[|>][+-]?\d?[+-]?(?=\s*(?:#.*)?$)/.exec(line.slice(at, end))
        : null;
    if (
      block !== null &&
      (at + block[0].length === end || /\s/.test(line[at + block[0].length] ?? ""))
    ) {
      push(at, at + block[0].length, "operator");
      state.block = indent;
      at += block[0].length;
      continue;
    }
    // What a group holds is written as a setting is: a name, a colon, a value.
    if (state.open[state.open.length - 1] === "{") {
      const name = nameAt(line, at, true);
      if (name !== null) {
        push(name.from, name.to, "option");
        push(name.colon, name.colon + 1, "operator");
        at = name.colon + 1;
        continue;
      }
    }
    // A value written without quotes: to the note, and in a list or a group to its next sign.
    let to = at;
    while (to < end) {
      if (to > at && notes(line, to)) break;
      if (state.open.length > 0 && /[,[\]{}]/.test(line[to] ?? "")) break;
      to += 1;
    }
    const value = line.slice(at, to).trimEnd();
    // A sign that closes nothing (`]` with no list open) is passed over as text of one sign.
    const stop = at + Math.max(value.length, 1);
    push(at, stop, kindOf(value));
    at = stop;
  }
  return found;
}
