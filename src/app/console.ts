// The console (Zemp Specification, section 5; open decision #435): a pane that asks questions
// of the script. A statement typed there runs after the script without being added to it. The
// engine keeps nothing between two runs in a browser, so the console does what `zeff repl`
// does: it runs the script, then the statements the console has kept, then the new one, and
// shows what the new one printed and said; what has not changed comes from the engine's
// cache. The script is never changed.
//
// This file holds the console's rules, apart from the page: when ↵ asks and when it starts a
// line, how a long answer is cut, how a slip is said and put right, which names the console has
// made and which statements rest on them, and what ↑ and ↓ recall.
import { indentFor, indentOf } from "../editor/indent";
import type { LineError } from "../editor/errors";
import { start, tokens } from "../editor/zeff";
import { notesOf } from "../margin/notes";
import { blocks, begin, end, hear, type Block, type Run, type Said } from "../output/run";
import type { Outcome, RunEvent } from "../engine/messages";

/**
 * The console's commands, for `:help`: in the form `zeff repl` lists its own, with the
 * console's statements standing for its session, and `:clear`, the console's own.
 */
export const CONSOLE_HELP = `\
Type a statement to run it after the script; it is not added to the script. The console keeps
it, so that the next statement sees what it made. ↑ and ↓ recall what was typed, Tab completes,
⇧↵ starts a new line, and ⌘↵ (Ctrl ↵) copies the line into the script at the cursor.

  :vars             list the bindings and their types
  :save <path>      write the console's statements as a script of the project
  :clear            empty the console and forget its statements
  :help <name>      a function's help page, a package's functions, or a code such as Z0101
  :help             this text
`;

/** One statement asked in the console, with what came of it. */
export interface Entry {
  /** Its number in this visit, by which the console knows it. */
  id: number;
  /** The script it was asked after. */
  script: string;
  statement: string;
  state: "running" | "done" | "failed";
  printed: string;
  said: Said[];
  /** A word from the console itself, for a line that begins with a colon. */
  told: string;
  /** What a `let` made, where it printed nothing: its name, and what the name now holds. */
  made: { name: string; holds: string } | null;
  /** What was wrong in it, each where the engine gave the place. */
  slips: Slip[];
  /** Where it ended in a plot: the run it was drawn in (`askedRuns`), and its line there. */
  plot: { key: string; line: number } | null;
}

/** A statement just asked, before anything came of it. */
export const asking = (id: number, script: string, statement: string): Entry => ({
  id,
  script,
  statement,
  state: "running",
  printed: "",
  said: [],
  told: "",
  made: null,
  slips: [],
  plot: null,
});

/** A statement the console has kept, which runs again before the next one asked. */
export interface KeptStatement {
  id: number;
  text: string;
  /** The text of the script it last ran after. */
  base: string;
}

/** The text the engine is given: the script, the statements kept, and the new one. */
export function composed(
  script: string,
  kept: string[],
  statement: string,
): { text: string; from: number } {
  // An empty script is no line of its own.
  const own = script.replace(/\n+$/, "");
  const before = [...(own === "" ? [] : [own]), ...kept].join("\n");
  // The line the new statement begins on, counted from 1.
  const from = before === "" ? 1 : before.split("\n").length + 1;
  return { text: `${before === "" ? "" : `${before}\n`}${statement}\n`, from };
}

/** The line each statement kept begins on in the composed text, counted from 1. */
export function startsOf(script: string, kept: readonly string[]): number[] {
  return kept.map((_, at) => composed(script, kept.slice(0, at), "").from);
}

/**
 * The statement kept that stopped the run, by its place among them: the first that failed, or
 * that the engine's check found an error in. `null` where none did.
 */
export function stoppedAt(run: Run, starts: readonly number[], from: number): number | null {
  const first = starts[0];
  if (run.state !== "failed" || first === undefined) return null;
  for (const block of blocks(run)) {
    const lines = [
      ...(block.state === "failed" && block.line !== null ? [block.line] : []),
      ...block.said.filter((one) => one.kind === "error").map((one) => one.line ?? 0),
    ];
    for (const line of lines) {
      if (line >= first && line < from) return starts.filter((one) => one <= line).length - 1;
    }
  }
  return null;
}

/**
 * What a console statement printed and said, read from the run of the composed text: the
 * blocks of the lines from `from` on; and, where the run stopped before reaching it, the
 * block that stopped it, since that is why nothing came of the statement.
 */
export function outcomeOf(
  run: Run,
  from: number,
): { state: "done" | "failed"; printed: string; said: Said[] } {
  const all = blocks(run);
  const own = all.filter((block) => block.line !== null && block.line >= from);
  const stopped = all.find((block) => block.state === "failed" && (block.line ?? 0) < from);
  const shown: Block[] = stopped === undefined ? own : [stopped, ...own];
  return {
    state: run.state === "done" ? "done" : "failed",
    printed: shown.map((block) => block.printed).join(""),
    said: shown.flatMap((block) => block.said),
  };
}

/** A run of the composed text, told by its events; what a test or the window calls. */
export function consoleRun(
  script: string,
  text: string,
): {
  run: Run;
  hear: (event: RunEvent) => void;
  end: (outcome: Outcome) => void;
} {
  const run = begin(script, text, 0, "");
  return {
    run,
    hear: (event) => hear(run, event, 0),
    end: (outcome) => end(run, outcome, 0),
  };
}

/** The brackets a text leaves open, those in a text between quotes or a comment apart. */
const leftOpen = (text: string): number => reach(text).open;

/** The brackets a text leaves open, and the last character of its code that is no space. */
function reach(text: string): { open: number; last: string } {
  const state = start();
  let open = 0;
  let last = "";
  for (const line of text.split("\n")) {
    const found = tokens(line, state);
    for (let at = 0; at < line.length; at += 1) {
      const char = line[at] as string;
      if (found.some((one) => one.from <= at && at < one.to)) {
        last = "a";
        continue;
      }
      if (/\S/.test(char)) last = char;
      if ("([{".includes(char)) open += 1;
      else if (")]}".includes(char)) open = Math.max(0, open - 1);
    }
  }
  return { open, last };
}

/**
 * Whether ↵ asks what is typed (#435, point 2), the cursor between `before` and `after`. It
 * asks once every bracket opened is closed, also with the cursor inside a pair whose second
 * half was put in as the first was typed: `wages.mean(wage` and ↵ is a question. It starts a
 * new line in a bracket still open, and in a closed one where what stands before the cursor
 * cannot be its end: after a comma, and after the `[` or `{` of a list or a record. ⇧↵ always
 * starts one.
 */
export function asks(before: string, after = ""): boolean {
  if (leftOpen(before + after) > 0) return false;
  const { open, last } = reach(before);
  return open === 0 || !"[{,".includes(last);
}

/**
 * Whether what is typed may be several statements: a line after the first begins where no
 * bracket is open, and goes on with nothing of the line before. The engine is then asked
 * where each ends; one statement is asked at once, without that question.
 */
export function maySeveral(typed: string): boolean {
  const lines = typed.split("\n");
  return lines.some(
    (line, at) =>
      at > 0 && /^[^\s.)\]}]/.test(line) && leftOpen(lines.slice(0, at).join("\n")) === 0,
  );
}

/**
 * A new line started at the cursor: what is put in, and where in it the cursor goes. The line is
 * indented as the script's editor indents one. Between a bracket and the half that closes it
 * the closing half goes to a line of its own.
 */
export function newLine(before: string, after: string): { insert: string; cursor: number } {
  const rest = after.split("\n")[0] ?? "";
  const closes = /^\s*[)\]}]/.test(rest);
  const opened = /[([{]\s*$/.test(before);
  const inner = " ".repeat(indentFor(`${before}\n`, closes && opened ? "" : rest));
  if (!closes || !opened) return { insert: `\n${inner}`, cursor: 1 + inner.length };
  const outer = " ".repeat(indentOf(before.split("\n").at(-1) ?? ""));
  return { insert: `\n${inner}\n${outer}`, cursor: 1 + inner.length };
}

/** An answer longer than this many lines is cut (#435, point 4), and to how many. */
export const LONGEST = 18;
export const SHOWN = 13;

/**
 * An answer as it is first shown: whole, or its first 13 lines with how many it has. One a few
 * lines over 13 is shown whole, since a link to four more lines saves nobody anything.
 */
export function cut(printed: string): { shown: string; all: number; isCut: boolean } {
  const lines = printed.replace(/\n$/, "").split("\n");
  return lines.length <= LONGEST
    ? { shown: printed, all: lines.length, isCut: false }
    : { shown: `${lines.slice(0, SHOWN).join("\n")}\n`, all: lines.length, isCut: true };
}

/** What was wrong in a statement asked: the engine's sentence, and the word it is about. */
export interface Slip {
  code: string | null;
  /** The engine's one sentence, with the word it says was meant where it names one. */
  sentence: string;
  /** Where the wrong word stands in the statement; the end not included. */
  from: number;
  to: number;
  /** The word that puts it right, where the engine names one alone. */
  right: string | null;
  /** The engine's other advice, each line of it. */
  help: string[];
}

/** The engine's "did you mean `wage`?", or with the word in quotes; and what it says after it. */
const MEANT = /^did you mean (?:`([^`]+)`|("[^"]+"))\?(?:\s+([^]*))?$/;

/** The word the engine says was meant, as it is written in the place of the wrong one. */
function meant(help: readonly string[], after: string): string | null {
  for (const one of help) {
    const found = MEANT.exec(one);
    const word = found?.[1] ?? found?.[2];
    // An option is named with its colon, which the statement has already.
    if (word !== undefined) return word.endsWith(":") && after === ":" ? word.slice(0, -1) : word;
  }
  return null;
}

/**
 * The slips of a statement, from the errors of the engine's check of the composed text (or
 * the record of the error that stopped the run): those that stand on the statement's own
 * lines, `from` being the line it begins on. The word put right is the engine's: its one
 * replacement where it gives one as data, else the one name of its "did you mean".
 */
export function slipsOf(errors: readonly LineError[], from: number, statement: string): Slip[] {
  const lines = statement.split("\n");
  const offset = (line: number, at: number) =>
    lines.slice(0, line).reduce((sum, one) => sum + one.length + 1, 0) + at;
  return errors
    .filter((one) => one.kind === "error" && one.line >= from && one.line < from + lines.length)
    .map((one) => {
      const place = one.fix ?? one;
      const start = offset(place.line - from, place.from);
      const stop = offset(Math.min(place.endLine - from, lines.length - 1), place.to);
      const said = meant(one.help, statement.slice(stop, stop + 1));
      const message = one.message.replace(/\.$/, "");
      return {
        code: one.code,
        sentence: said === null ? message : `${message}. Did you mean \`${said}\`?`,
        from: start,
        to: stop,
        right: one.fix?.replacement ?? said,
        help: one.help.flatMap((help) => {
          const found = MEANT.exec(help);
          return found === null ? [help] : (found[3] ?? []);
        }),
      };
    });
}

/** The statement with the word put right. */
export const mended = (statement: string, slip: Slip): string =>
  slip.right === null
    ? statement
    : `${statement.slice(0, slip.from)}${slip.right}${statement.slice(slip.to)}`;

/** A name, what it holds in the words of a note, and the statement of the console that made it. */
export interface Named {
  name: string;
  holds: string;
  id: number;
}

/** The names a run's statements bound on the lines from `from` to before `to`, the last of each name. */
export function namesIn(
  run: Run,
  from = 1,
  to = Infinity,
): { name: string; holds: string; line: number }[] {
  const holds = new Map(notesOf(run).map((note) => [note.line, note.sub]));
  const found = new Map<string, { name: string; holds: string; line: number }>();
  for (const one of run.info) {
    if (one.name === null || !one.ran || one.line < from || one.line >= to) continue;
    found.delete(one.name);
    found.set(one.name, { name: one.name, holds: holds.get(one.line) ?? "", line: one.line });
  }
  return [...found.values()];
}

/**
 * The statements kept that go when a name is forgotten: those that made it, and those that
 * rest on them, by the engine's own graph of what each statement needs (`needs`, the lines of
 * each). Given and answered by their places among the statements kept.
 */
export function goneWith(
  makers: readonly number[],
  starts: readonly number[],
  needs: readonly { line: number; needs: number[] }[],
): number[] {
  const lines = new Set(makers.map((at) => starts[at]));
  return starts.flatMap((line, at) => {
    const needed = needs.find((one) => one.line === line)?.needs ?? [];
    return makers.includes(at) || needed.some((one) => lines.has(one)) ? [at] : [];
  });
}

/** What an answer says where statements kept no longer ran after the script as it is now. */
export function letGo(statements: readonly string[]): string {
  const [first, second, ...more] = statements;
  const what =
    second === undefined
      ? `\`${first}\` no longer runs`
      : more.length === 0
        ? `\`${first}\` and \`${second}\` no longer run`
        : `${statements.length} statements asked before, from \`${first}\` on, no longer run`;
  return `${what} after the script as it last ran, so the console let ${second === undefined ? "it" : "them"} go`;
}

/**
 * What the console asks after, as its head says it: `after main.zeff, run 3`. A script whose
 * results are those of an earlier visit has not run in this one.
 */
export function afterWords(
  name: string,
  run: Pick<Run, "number" | "state"> | null,
  earlier = false,
): string {
  if (run === null) return `after ${name}, not run ${earlier ? "in this visit" : "yet"}`;
  return run.state === "done"
    ? `after ${name}, run ${run.number}`
    : `after ${name} as it stands, since run ${run.number} did not finish`;
}

/** What was typed before, recalled with ↑ and ↓; what is being typed is kept while looking back. */
export class History {
  readonly #lines: string[] = [];
  /** How far back the console is looking: 0 is the line being typed. */
  #back = 0;
  #draft = "";

  /** A line was entered. One entered twice running is kept once. */
  add(line: string): void {
    if (line.trim() !== "" && this.#lines.at(-1) !== line) {
      this.#lines.push(line);
    }
    this.#back = 0;
    this.#draft = "";
  }

  /** The lines recalled: every one, or with a word typed first those that begin with it. */
  #found(): string[] {
    return this.#lines.filter((line) => line.startsWith(this.#draft));
  }

  /** The line before the one shown; `typing` is what the box holds now. */
  up(typing: string): string {
    if (this.#back === 0) this.#draft = typing;
    const found = this.#found();
    if (this.#back < found.length) this.#back += 1;
    return this.#back === 0 ? this.#draft : (found[found.length - this.#back] as string);
  }

  /** The line after the one shown, down to the line that was being typed. */
  down(typing: string): string {
    if (this.#back === 0) return typing;
    this.#back -= 1;
    const found = this.#found();
    return this.#back === 0 ? this.#draft : (found[found.length - this.#back] as string);
  }

  /** What is on the line was changed by the reader: ↑ begins again from it. */
  typed(): void {
    this.#back = 0;
  }
}
