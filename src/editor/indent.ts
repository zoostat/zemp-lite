// Indenting as one types, in a script (release 0.4, step 11; open decision #376, rule 10).
// After Return, a new line is indented one level deeper than its statement when the line
// above ends with an opening bracket, a comma, an operator or `=`, and when the new line
// begins with a dot; a closing bracket typed at the start of a line goes back to the
// indentation of the line that opened it; otherwise a new line keeps the indentation of the
// one above. Only the line being typed is indented: nothing else in the script is touched.
//
// Inside brackets, "its statement" is read as the member of the call or the list the line
// belongs to: the members of a call broken after its opening bracket stand one level in from
// the line of the bracket, and a member continued by an operator or a dot one level deeper
// than its own first line (#376, rules 4, 7 and 9, which the formatter of 0.11.0 writes).
import { indentService } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { start, tokens } from "./zeff";

/** The spaces of one level (Language Reference, section 3.5). */
export const LEVEL = 4;

/** How the code of a line ends, its comment apart. */
type Ending = "opening" | "comma" | "operator" | "other" | "none";

/** A bracket left open, and where the member that is being written inside it began. */
interface Open {
  /** The indentation of the line that holds the bracket, and that line's number. */
  indent: number;
  line: number;
  /** The line the current member began on, and its indentation; `null` before its first word. */
  memberLine: number | null;
  memberIndent: number;
}

/** The columns of a line's leading spaces, a tab counted to the next level. */
export function indentOf(line: string): number {
  let columns = 0;
  for (const char of line) {
    if (char === " ") columns += 1;
    else if (char === "\t") columns += LEVEL - (columns % LEVEL);
    else break;
  }
  return columns;
}

/**
 * The indentation of a new line, in columns. `before` is the whole text before the new line
 * (its last line is the line above, as far as the cursor), and `after` the text that begins
 * the new line, if any: a closing bracket or a dot typed at its start, or what Return carried
 * down from the line above.
 */
export function indentFor(before: string, after: string): number {
  // Where the new line is a line of the text already, the text before it ends with a break.
  const lines = (before.endsWith("\n") ? before.slice(0, -1) : before).split("\n");
  const open: Open[] = [];
  // The statement being written, at the top level: the indentation of its first line.
  let statement = 0;
  // How the last line with code ended.
  let ended: Ending = "none";
  // Whether the line above has code, and not only a comment or nothing.
  let aboveHasCode = false;
  const state = start();

  for (const [number, line] of lines.entries()) {
    const indent = indentOf(line);
    const found = tokens(line, state);
    const code = found.filter((token) => token.kind !== "comment");
    const commentAt = found.find((token) => token.kind === "comment")?.from ?? line.length;
    const hasCode = line.slice(0, commentAt).trim() !== "";
    aboveHasCode = hasCode;
    if (!hasCode) continue;
    const firstAt = line.search(/\S/);
    // A line starts a statement where no bracket is open, the line before did not ask for
    // more, and it does not continue a chain with a dot.
    const continued = ended === "comma" || ended === "operator" || ended === "opening";
    if (open.length === 0 && !continued && line[firstAt] !== ".") statement = indent;

    /** The first word of a member, or anything else that begins one. */
    const begins = () => {
      const top = open[open.length - 1];
      if (top !== undefined && top.memberLine === null) {
        top.memberLine = number;
        top.memberIndent = indent;
      }
    };
    let at = 0;
    let next = 0;
    let last: Ending = "none";
    while (at < commentAt) {
      const token = code[next];
      if (token !== undefined && token.from === at) {
        begins();
        last = token.kind === "operator" ? "operator" : "other";
        at = token.to;
        next += 1;
        continue;
      }
      const char = line[at] as string;
      at += 1;
      if (char === " " || char === "\t") continue;
      if (char === "(" || char === "[" || char === "{") {
        begins();
        open.push({ indent, line: number, memberLine: null, memberIndent: indent });
        last = "opening";
      } else if (char === ")" || char === "]" || char === "}") {
        open.pop();
        last = "other";
      } else if (char === ",") {
        const top = open[open.length - 1];
        if (top !== undefined) top.memberLine = null;
        last = "comma";
      } else {
        begins();
        last = "other";
      }
    }
    ended = last;
  }

  const above = lines[lines.length - 1] ?? "";
  const kept = indentOf(above);
  const first = after.trimStart();
  const top = open[open.length - 1];
  // A closing bracket at the start of the line: back to the line that opened it.
  if (/^[)\]}]/.test(first)) return top === undefined ? kept : top.indent;
  // The line above ends with code that asks for more, or the new line continues a chain.
  const asks = ended === "operator" || first.startsWith(".");
  // A comment or a blank line above asks for nothing: it keeps its own indentation.
  const lastHasCode = aboveHasCode;
  if (top !== undefined) {
    if (lastHasCode && (ended === "opening" || ended === "comma")) return top.indent + LEVEL;
    if (first.startsWith(".") || (lastHasCode && asks)) {
      const own = top.memberLine === null || top.memberLine === top.line;
      return (own ? top.indent : top.memberIndent) + LEVEL;
    }
    return kept;
  }
  if (first.startsWith(".") || (lastHasCode && (asks || ended === "comma"))) {
    return statement + LEVEL;
  }
  return kept;
}

/** The editor's part: each new line, and each line re-indented as it is typed, asks here. */
export function zeffIndent(): Extension {
  return indentService.of((context, pos) =>
    indentFor(context.state.doc.sliceString(0, pos), context.textAfterPos(pos)),
  );
}
