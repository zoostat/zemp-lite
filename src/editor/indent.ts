// Indenting as one types, in a script (release 0.4, step 11; open decision #376, rule 10).
// After Return, a new line is indented one level deeper than its statement when the line
// above ends with an opening bracket, a comma, an operator or `=`, and when the new line
// begins with a dot; a closing bracket typed at the start of a line goes back to the
// indentation of the line that opened it; otherwise a new line starts where the statement or
// the member it goes on with starts, so that a statement after a chain starts where the
// statements of its block do (point J of #376). Only the line being typed is indented:
// nothing else in the script is touched.
//
// The rule is the engine's, and its language server is what is asked (release 0.5, step 37):
// `indentAsEngine` makes the change the server answers with. The answer takes a moment, and a
// line that moved after it was begun would be read as a fault, so the line is placed at once
// by the same rule written here, and the answer then has nothing to change. The two are held
// to one another on every script of the repository (`formatted.node.test.ts`).
import { indentService } from "@codemirror/language";
import { Transaction, type EditorState, type Extension } from "@codemirror/state";
import { EditorView, type ViewUpdate } from "@codemirror/view";
import { start, tokens } from "./zeff";

/** The spaces of one level (Language Reference, section 3.5). */
export const LEVEL = 4;

/** A bracket that is open where a line begins; the first is the script itself. */
interface Open {
  /** The indentation of the line that holds the bracket. */
  indent: number;
  /** The indentation of the line the member being written inside it began on, if one has begun. */
  member: number | null;
  /** Whether a line break inside it ends a statement: in a block, a model and a graph. */
  ends: boolean;
}

/** What a token is, as far as the rule asks. */
type Last = "opening" | "comma" | "goes on" | "other";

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

/** Whether a line begins with the dot of a chain: not `..`, nor the dot of a number. */
const beginsWithDot = (line: string) => /^\s*\.(?![.\d])/.test(line);

/** Whether the lines that follow go on with a chain, blank lines and comments passed over. */
function chainGoesOn(lines: readonly string[], from: number): boolean {
  for (let at = from; at < lines.length; at += 1) {
    const words = (lines[at] as string).trim();
    if (words === "" || words.startsWith("//")) continue;
    return /^\.[\p{L}_`]/u.test(words);
  }
  return false;
}

/** Whether what follows a brace after `=>` makes it a record, and not the block of an arm. */
function recordFollows(rest: string): boolean {
  const code = rest.replace(/^(?:\s+|\/\/[^\n]*)+/, "");
  return /^(?:\}|\.\.|(?:`[^`]*`|[\p{L}_][\p{L}\p{N}_]*)[ \t]*:(?![:=]))/u.test(code);
}

/** The reserved words after which a brace opens a block: the values, and `else`. */
const BLOCK_WORDS = new Set(["else", "true", "false", "NA", "Inf", "case", "model", "dag"]);

/**
 * The indentation of a new line, in columns. `before` is the whole text before the new line
 * (its last line is the line above, as far as the cursor), and `after` the text from the new
 * line on, its first line being what begins it, if anything: a closing bracket or a dot typed
 * at its start, or what Return carried down from the line above.
 */
export function indentFor(before: string, after: string): number {
  // Where the new line is a line of the text already, the text before it ends with a break.
  const standing = before === "" || before.endsWith("\n");
  const lines = (before.endsWith("\n") ? before.slice(0, -1) : before).split("\n");
  const count = lines.length;
  const all = [...lines, ...after.split("\n")];
  const first = all[count] as string;
  const dot = beginsWithDot(first);

  const open: Open[] = [{ indent: 0, member: null, ends: true }];
  const top = () => open[open.length - 1] as Open;
  // The last token read, and whether a line break that ends a statement came after it: kept
  // back until the next token, since a dot that begins the line takes it back.
  let last: Last | null = null;
  let ended = false;
  // What the last token was written as, "" after a statement's end: it says what a brace opens.
  let word = "";
  const state = start();

  for (const [number, line] of lines.entries()) {
    const indent = indentOf(line);
    const found = tokens(line, state);
    const comment = found.find((token) => token.kind === "comment");
    const commentAt = comment?.from ?? line.length;
    // A documentation line, `///`, is a piece of the script, and the line after it goes with it.
    const documents = comment !== undefined && /^\/\/\/(?!\/)/.test(line.slice(commentAt));
    let alone = true;
    /** A token begins: a statement that ended lets its place go, and a member may begin. */
    const begins = (member = true) => {
      alone = false;
      if (ended) top().member = null;
      ended = false;
      if (member) top().member ??= indent;
    };
    let at = 0;
    let next = 0;
    while (at < commentAt) {
      const token = found[next];
      if (token !== undefined && token.from === at) {
        begins();
        const text = line.slice(token.from, token.to);
        // `&&` and `||` are read a character at a time, and half of one asks for nothing.
        const half = text === "&" || text === "|";
        const whole = !half || line[token.from - 1] === text;
        last =
          (token.kind === "operator" && text !== "!" && whole) ||
          (token.kind === "keyword" && text === "as")
            ? "goes on"
            : "other";
        word = token.kind === "text" || token.kind === "number" ? "a" : text;
        at = token.to;
        next += 1;
        continue;
      }
      const char = line[at] as string;
      at += 1;
      if (char === " " || char === "\t" || char === "\r") continue;
      if (char === "(" || char === "[" || char === "{") {
        begins();
        const block =
          /^(?:[)\]}?>]|a)$/.test(word) ||
          BLOCK_WORDS.has(word) ||
          (word === "=>"
            ? !recordFollows([line.slice(at), ...all.slice(number + 1)].join("\n"))
            : isName(word));
        open.push({ indent, member: null, ends: char === "{" && block && word !== "case" });
        last = "opening";
      } else if (char === ")" || char === "]" || char === "}") {
        begins(false);
        if (open.length > 1) open.pop();
        last = "other";
      } else if (char === ",") {
        begins(false);
        top().member = null;
        last = "comma";
      } else {
        begins();
        last = "other";
      }
      word = char;
    }
    if (documents) {
      const was = alone;
      begins();
      last = "other";
      word = "a";
      if (was) continue;
    }
    // The line break: whether it ends a statement (Language Reference, section 3.1).
    if (last === null || ended || !top().ends) continue;
    if (last === "goes on" || last === "comma" || chainGoesOn(all, number + 1)) continue;
    ended = true;
    word = "";
  }

  const outermost = open.length === 1;
  const inner = top();
  if (ended && !dot) inner.member = null;
  // Where a member of the innermost bracket begins: one level in from its line.
  const inside = outermost ? 0 : inner.indent + LEVEL;
  // Where the rule says nothing, a line that stands keeps its place, and a new one the last's.
  const kept = indentOf(standing ? first : (lines[count - 1] as string));
  if (/^\s*[)\]}]/.test(first)) return outermost ? kept : inner.indent;
  if (dot) {
    if (inner.member !== null) return inner.member + LEVEL;
    return outermost ? kept : inside;
  }
  if (last === "opening" || last === "comma") return inside;
  return last === "goes on" ? (inner.member ?? inside) + LEVEL : (inner.member ?? inside);
}

/** Whether a token is a name: a word that is not reserved, or one in backticks. */
function isName(word: string): boolean {
  return /^[\p{L}_`]/u.test(word) && !/^(?:let|fn|if|for|in|return|use|as)$/.test(word);
}

/**
 * Whether Return after `above` and before `rest` begins another argument: what is above ends
 * with a comma or an operator, and the bracket after the cursor is the one that was closed as
 * it was typed. The new line is then the argument's, one level in, and the bracket waits after
 * it; by the rule alone the line would be the bracket's, at the left (release 0.5, step 38).
 */
export const anotherFollows = (above: string, rest: string): boolean =>
  /[,~+\-*/|&=^%<>]$/.test(above.trimEnd()) && /^[ \t]*[)\]}]/.test(rest);

/** The editor's part: each new line, and each line re-indented as it is typed, asks here. */
export function zeffIndent(): Extension {
  return indentService.of((context, pos) => {
    const doc = context.state.doc;
    const rest = doc.sliceString(doc.lineAt(pos).to);
    if (context.simulatedBreak === pos) {
      const line = doc.lineAt(pos);
      const [above, after] = [
        line.text.slice(0, pos - line.from),
        line.text.slice(pos - line.from),
      ];
      if (anotherFollows(above, after)) return indentFor(doc.sliceString(0, pos), "");
    }
    return indentFor(doc.sliceString(0, pos), `${context.textAfterPos(pos)}${rest}`);
  });
}

/** What the engine answers of a line just begun: the spaces it has, and the text in their place. */
export interface Indentation {
  line: number;
  /** How many characters of the line's beginning are replaced. */
  spaces: number;
  text: string;
}

/** Ask the engine about the line at a place (from 0), where this was typed: `null` for no change. */
export type AskIndent = (
  line: number,
  character: number,
  typed: string,
) => Promise<Indentation | null>;

/**
 * What was typed that the engine is asked about: a line break, or a closing bracket or a dot
 * that is the first thing on its line; `null` for anything else, a paste among them.
 */
export function asksIndent(update: Pick<ViewUpdate, "transactions" | "state">): string | null {
  const typed = update.transactions.some(
    (one) =>
      one.docChanged &&
      (one.isUserEvent("input.type") || one.annotation(Transaction.userEvent) === "input"),
  );
  const { main, ranges } = update.state.selection;
  if (!typed || ranges.length > 1 || !main.empty) return null;
  const line = update.state.doc.lineAt(main.head);
  const lead = line.text.slice(0, main.head - line.from);
  let put = "";
  for (const one of update.transactions) {
    one.changes.iterChanges((_from, _to, _start, _end, text) => {
      put += text.toString();
    });
  }
  // A line break alone, with the spaces the app gave the new line: a text of several lines put
  // in at once stays as it was written.
  if (/^\n[\s]*$/.test(put)) {
    if (lead.trim() !== "" || line.number === 1) return null;
    const above = update.state.doc.line(line.number - 1).text;
    return anotherFollows(above, line.text.slice(lead.length)) ? null : "\n";
  }
  return put.trim().length === 1 && /^\s*[)\]}.]$/.test(lead) ? (lead.at(-1) as string) : null;
}

/** The change an answer makes in a text as it stands; `null` where it no longer fits, or none. */
export function indentChange(
  state: EditorState,
  asked: EditorState,
  answer: Indentation,
): { from: number; to: number; insert: string } | null {
  if (answer.line + 1 > state.doc.lines || answer.line + 1 > asked.doc.lines) return null;
  const line = state.doc.line(answer.line + 1);
  const was = asked.doc.line(answer.line + 1);
  const to = line.from + answer.spaces;
  // The line begins as it did when the engine was asked, and so does the script before it.
  const begins = /^[ \t]*/.exec(line.text)?.[0] ?? "";
  if (begins.length !== answer.spaces || begins === answer.text) return null;
  if (line.from !== was.from || !was.text.startsWith(begins)) return null;
  if (state.doc.sliceString(0, line.from) !== asked.doc.sliceString(0, was.from)) return null;
  return { from: line.from, to, insert: answer.text };
}

/**
 * The line being typed indented as the engine's language server says. Only the last question
 * counts, and an answer that comes after the line's beginning was changed by hand is dropped.
 */
export function indentAsEngine(ask: () => AskIndent | undefined): Extension {
  let asked = 0;
  return EditorView.updateListener.of((update) => {
    const typed = update.docChanged ? asksIndent(update) : null;
    const asking = ask();
    if (typed === null || asking === undefined) return;
    const count = ++asked;
    const { state, view } = update;
    const head = state.selection.main.head;
    const line = state.doc.lineAt(head);
    void (async () => {
      const answer = await asking(line.number - 1, head - line.from, typed).catch(() => null);
      if (answer === null || count !== asked || !view.dom.isConnected) return;
      const change = indentChange(view.state, state, answer);
      if (change !== null) view.dispatch({ changes: change, userEvent: "input.type" });
    })();
  });
}
