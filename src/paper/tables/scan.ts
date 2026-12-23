// Where a bracket of a paper's text is closed (release 0.4.1, step 17b; open decision #437,
// revamped, point 7). The bar of a typed table writes the table again, so it has to know
// where each cell begins and ends, whatever the cell holds: a formula with a bracket in it,
// a web address, a comment, a name from a script. This file follows the rules by which Typst
// 0.15.1 itself tells text, mathematics and code apart (its `lexer.rs` and `parser.rs`),
// for as much of the language as a table's cells are written in. Where it meets something
// it does not follow, it says that it cannot tell (-1), and the table is then left alone:
// it is never a guess.
//
// Three kinds of text, as in Typst. In text (between square brackets) a square bracket is
// counted, and a backslash, raw text, a comment, a web address, a formula and the code a `#`
// begins are passed over whole. In a formula (between $ signs) no bracket counts. In code
// (between round brackets or braces) every bracket counts, and a text between quotes is
// passed over.

/** The signs that end a line in Typst: a line feed, a carriage return, and five rarer ones. */
const NEWLINES = new Set(["\n", "\r", "\u000B", "\u000C", "\u0085", "\u2028", "\u2029"]);
const WHITE = /\s/;
const ID_START = /[\p{XID_Start}_]/u;
const ID_CONTINUE = /[\p{XID_Continue}_-]/u;

/** The words of Typst that begin a statement after `#`: what follows them is not followed here. */
const STATEMENTS = new Set([
  "let",
  "set",
  "show",
  "context",
  "if",
  "else",
  "for",
  "while",
  "break",
  "continue",
  "return",
  "import",
  "include",
  "not",
  "and",
  "or",
  "in",
  "as",
]);

/** The letter at a place, whole where it is written in two halves. */
function letter(text: string, at: number): string {
  const point = text.codePointAt(at);
  return point === undefined ? "" : String.fromCodePoint(point);
}

/** The end of the name that begins at `at`; `at` itself where none begins there. */
export function nameEnd(text: string, at: number): number {
  const first = letter(text, at);
  if (first === "" || !ID_START.test(first)) return at;
  let end = at + first.length;
  for (;;) {
    const next = letter(text, end);
    if (next === "" || !ID_CONTINUE.test(next)) return end;
    end += next.length;
  }
}

/** The end of the line `at` is on: the place of its line break, or the text's end. */
function lineEnd(text: string, at: number): number {
  let end = at;
  while (end < text.length && !NEWLINES.has(text.charAt(end))) end += 1;
  return end;
}

/**
 * Past a block comment, which begins at `at` with its two signs: the place after the two that
 * close it, comments inside it counted as Typst counts them; -1 where it is never closed.
 */
function commentEnd(text: string, at: number): number {
  let state = "_";
  let depth = 1;
  for (let next = at + 2; next < text.length; next += 1) {
    const sign = text.charAt(next);
    if (state === "*" && sign === "/") {
      depth -= 1;
      if (depth === 0) return next + 1;
      state = "_";
    } else if (state === "/" && sign === "*") {
      depth += 1;
      state = "_";
    } else state = sign;
  }
  return -1;
}

/** Past raw text, which begins at `at` with a backtick: the place after it, or -1. */
function rawEnd(text: string, at: number): number {
  let ticks = 0;
  let next = at;
  while (text.charAt(next) === "`") {
    ticks += 1;
    next += 1;
  }
  // Two of them are raw text with nothing in it.
  if (ticks === 2) return next;
  let found = 0;
  while (found < ticks) {
    if (next >= text.length) return -1;
    found = text.charAt(next) === "`" ? found + 1 : 0;
    next += 1;
  }
  return next;
}

/** Past a text between quotes, which begins at `at` with the first: the place after the second, or -1. */
function quotedEnd(text: string, at: number): number {
  let escaped = false;
  for (let next = at + 1; next < text.length; next += 1) {
    const sign = text.charAt(next);
    if (sign === '"' && !escaped) return next + 1;
    escaped = sign === "\\" && !escaped;
  }
  return -1;
}

/** Past a backslash at `at` and what it escapes: the place after them, or -1. */
function escapeEnd(text: string, at: number): number {
  if (text.startsWith("u{", at + 1)) {
    let next = at + 3;
    while (/[0-9A-Za-z]/.test(text.charAt(next))) next += 1;
    return text.charAt(next) === "}" ? next + 1 : -1;
  }
  const after = letter(text, at + 1);
  // Before a space or a line's end the backslash stands alone: a line break.
  if (after === "" || WHITE.test(after)) return at + 1;
  return at + 1 + after.length;
}

/** Past a web address that begins at `at` (`http://` or `https://`), as Typst reads one in text. */
function addressEnd(text: string, at: number): number {
  let next = at + (text.startsWith("https://", at) ? 8 : 7);
  const open: string[] = [];
  let going = true;
  while (going && next < text.length) {
    const sign = text.charAt(next);
    if (/[0-9A-Za-z!#$%&*+,\-./:;=?@_~']/.test(sign)) next += 1;
    else if (sign === "[" || sign === "(") {
      open.push(sign);
      next += 1;
    } else if (sign === "]" || sign === ")") {
      if (open.pop() === (sign === "]" ? "[" : "(")) next += 1;
      else going = false;
    } else going = false;
  }
  // A bracket of the address left open: Typst refuses the address.
  if (open.length > 0) return -1;
  // The signs a sentence ends with are the sentence's, not the address's.
  while (next > at && /[!,.:;?']/.test(text.charAt(next - 1))) next -= 1;
  return next;
}

/**
 * Past the code a `#` begins in text or in a formula, the `#` being at `at`: a name, or what
 * stands between brackets or quotes, and then its fields, its round brackets and its square
 * brackets for as long as each follows with no space. The place after it; -1 where it is not
 * closed, or begins a statement or anything else that is not followed here.
 */
function hashEnd(text: string, at: number): number {
  let next = at + 1;
  const first = text.charAt(next);
  if (first === "(" || first === "{" || first === "[") {
    const close = first === "[" ? textClose(text, next + 1) : codeClose(text, next + 1, first);
    if (close < 0) return -1;
    next = close + 1;
  } else if (first === '"') {
    next = quotedEnd(text, next);
    if (next < 0) return -1;
  } else {
    const end = nameEnd(text, next);
    if (end === next || STATEMENTS.has(text.slice(next, end))) return -1;
    next = end;
  }
  for (;;) {
    const sign = text.charAt(next);
    if (sign === "(") {
      const close = codeClose(text, next + 1, "(");
      if (close < 0) return -1;
      next = close + 1;
    } else if (sign === "[") {
      const close = textClose(text, next + 1);
      if (close < 0) return -1;
      next = close + 1;
    } else if (sign === "." && nameEnd(text, next + 1) > next + 1) {
      next = nameEnd(text, next + 1);
    } else return next;
  }
}

/** A comment that begins at `at`, in any of the three kinds of text: the place after it, 0 where none begins, -1 where it is never closed. */
function commentAt(text: string, at: number): number {
  if (text.charAt(at) !== "/") return 0;
  if (text.charAt(at + 1) === "/") return lineEnd(text, at);
  if (text.charAt(at + 1) === "*") return commentEnd(text, at);
  return 0;
}

/** The $ sign that closes the formula whose first letter is at `at`; -1 where none does. */
export function formulaClose(text: string, at: number): number {
  let next = at;
  while (next < text.length) {
    const sign = text.charAt(next);
    const comment = commentAt(text, next);
    if (comment !== 0) {
      if (comment < 0) return -1;
      next = comment;
    } else if (sign === "\\") {
      next = escapeEnd(text, next);
      if (next < 0) return -1;
    } else if (sign === '"') {
      next = quotedEnd(text, next);
      if (next < 0) return -1;
    } else if (sign === "#") {
      next = hashEnd(text, next);
      if (next < 0) return -1;
    } else if (sign === "$") return next;
    else next += 1;
  }
  return -1;
}

/**
 * The square bracket that closes a text whose first letter is at `at` (the letter after its
 * opening bracket); -1 where none does, or where the text holds what is not followed here.
 */
export function textClose(text: string, at: number): number {
  let depth = 0;
  let next = at;
  while (next < text.length) {
    const sign = text.charAt(next);
    const comment = commentAt(text, next);
    if (comment !== 0) {
      if (comment < 0) return -1;
      next = comment;
    } else if (sign === "\\") {
      next = escapeEnd(text, next);
      if (next < 0) return -1;
    } else if (sign === "`") {
      next = rawEnd(text, next);
      if (next < 0) return -1;
    } else if (
      sign === "h" &&
      (text.startsWith("http://", next) || text.startsWith("https://", next))
    ) {
      next = addressEnd(text, next);
      if (next < 0) return -1;
    } else if (sign === "$") {
      const close = formulaClose(text, next + 1);
      if (close < 0) return -1;
      next = close + 1;
    } else if (sign === "#") {
      next = hashEnd(text, next);
      if (next < 0) return -1;
    } else if (sign === "[") {
      depth += 1;
      next += 1;
    } else if (sign === "]") {
      if (depth === 0) return next;
      depth -= 1;
      next += 1;
    } else next += 1;
  }
  return -1;
}

const CLOSER: Record<string, string> = { "(": ")", "{": "}" };

/**
 * The bracket that closes code whose first letter is at `at`, the code having been opened by
 * `opened` (a round bracket or a brace); -1 where none does.
 */
export function codeClose(text: string, at: number, opened: string): number {
  const closer = CLOSER[opened];
  let next = at;
  while (next < text.length) {
    const sign = text.charAt(next);
    const comment = commentAt(text, next);
    if (comment !== 0) {
      if (comment < 0) return -1;
      next = comment;
    } else if (sign === '"') {
      next = quotedEnd(text, next);
      if (next < 0) return -1;
    } else if (sign === "`") {
      next = rawEnd(text, next);
      if (next < 0) return -1;
    } else if (sign === "$") {
      const close = formulaClose(text, next + 1);
      if (close < 0) return -1;
      next = close + 1;
    } else if (sign === "(" || sign === "{") {
      const close = codeClose(text, next + 1, sign);
      if (close < 0) return -1;
      next = close + 1;
    } else if (sign === "[") {
      const close = textClose(text, next + 1);
      if (close < 0) return -1;
      next = close + 1;
    } else if (sign === closer) return next;
    else if (sign === ")" || sign === "}" || sign === "]") return -1;
    else next += 1;
  }
  return -1;
}

/** A part of a text: from where to where, the end not included. */
export interface Span {
  from: number;
  to: number;
}

/**
 * The things written between the round brackets of a call, one after another with commas
 * between them: `from` is the letter after the opening bracket and `to` the closing bracket.
 * Each is given without the space round it. `null` where they cannot be told apart, where a
 * comment stands among them (it belongs to none of them, and writing the call again would
 * lose it), or where nothing stands between two commas.
 */
export function argumentsOf(text: string, from: number, to: number): Span[] | null {
  const found: Span[] = [];
  let begun = from;
  const take = (end: number, last: boolean): boolean => {
    let a = begun;
    let b = end;
    while (a < b && WHITE.test(text.charAt(a))) a += 1;
    while (b > a && WHITE.test(text.charAt(b - 1))) b -= 1;
    if (b > a) found.push({ from: a, to: b });
    // Nothing between two commas: Typst refuses it. After the last comma nothing need stand.
    else if (!last) return false;
    return true;
  };
  let next = from;
  while (next < to) {
    const sign = text.charAt(next);
    if (commentAt(text, next) !== 0) return null;
    if (sign === '"') next = quotedEnd(text, next);
    else if (sign === "`") next = rawEnd(text, next);
    else if (sign === "$") {
      const close = formulaClose(text, next + 1);
      next = close < 0 ? -1 : close + 1;
    } else if (sign === "(" || sign === "{") {
      const close = codeClose(text, next + 1, sign);
      next = close < 0 ? -1 : close + 1;
    } else if (sign === "[") {
      const close = textClose(text, next + 1);
      next = close < 0 ? -1 : close + 1;
    } else if (sign === ")" || sign === "}" || sign === "]") return null;
    else if (sign === ",") {
      if (!take(next, false)) return null;
      next += 1;
      begun = next;
    } else next += 1;
    if (next < 0 || next > to) return null;
  }
  return take(to, true) ? found : null;
}
