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
import type { Outcome, RunEvent, Needs } from "../engine/messages";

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
  /** The number of the script's run it was asked after; `null` where it was the script as it stood. */
  after: number | null;
  /** The number of the run that changed its answer, where it was asked again and it did. */
  changed: number | null;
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
  after: null,
  changed: null,
});

/** An answer in one text, by which one asked again is held to what it was. */
export function plainOf(one: Pick<Entry, "printed" | "made" | "slips" | "said" | "state">): string {
  if (one.printed !== "") return one.printed.replace(/\n+$/, "");
  if (one.made !== null) return `${one.made.name} ${one.made.holds}`.trim();
  const wrong = one.slips[0]?.sentence ?? one.said.find((each) => each.kind === "error")?.sentence;
  return wrong ?? (one.state === "done" ? "It ran, and printed nothing" : "It could not be asked");
}

/** An answer kept in view (#435, point 7): asked again after every run of its script. */
export interface InView {
  id: number;
  text: string;
  now: string;
  /** Whether it could not be answered. */
  bad: boolean;
  /** What it was before the last run, where that run changed it, and that run's number. */
  was: string | null;
  run: number;
}

/** An answer kept in view after another run: the old value stands beside a new one, for one run. */
export const seenAgain = (one: InView, now: string, bad: boolean, run: number): InView => ({
  ...one,
  now,
  bad,
  was: now === one.now ? null : one.now,
  run,
});

/**
 * Where in the list of statements asked the line of the script's last run stands (#435, point
 * 8): before the first of those asked after that run, with none asked before it below. `null`
 * where nothing was asked before the run. Words to the console are of no run.
 */
export function turnOf(
  entries: readonly Pick<Entry, "script" | "after" | "statement">[],
  script: string,
  run: number | null,
): number | null {
  if (run === null) return null;
  let last = -1;
  entries.forEach((one, at) => {
    if (one.script === script && !one.statement.startsWith(":") && one.after !== run) last = at;
  });
  return last < 0 ? null : last + 1;
}

/** What the console does before ↵ with what is on its line (#435, point 3). */
export type Before =
  { kind: "nothing" } | { kind: "words" } | { kind: "usage" } | { kind: "answer" };

/**
 * Whether what is typed can be answered before ↵: a word to the console is not a statement,
 * and one still being written has its call's usage alone. Whether it may be answered is then
 * the engine's to say: a statement that writes a file is not (`heldBack`).
 */
export function beforeAsking(typed: string): Before {
  const text = typed.trim();
  if (text === "") return { kind: "nothing" };
  if (text.startsWith(":")) return { kind: "words" };
  const unfinished = /[.,=~+*/(-]\s*$/.test(text) || /\b\w+:\s*[)\]}]*$/.test(text);
  return leftOpen(typed) > 0 || unfinished ? { kind: "usage" } : { kind: "answer" };
}

/**
 * Why a statement is not worked out before ↵, by the engine's own reading of it and of what
 * runs with it: one of these writes a file; or one draws at random with no seed set, so that
 * every run draws anew and the answer would not be the one ↵ gives. `null` where it may be.
 */
export function heldBack(
  graph: readonly Pick<Needs, "line" | "runs" | "writes" | "draws" | "seeds">[],
  from: number,
): string | null {
  if (writesFile(graph, from)) return "It writes a file once it is asked";
  const all = runWith(graph, from);
  return all.some((one) => one.draws) && !all.some((one) => one.seeds)
    ? "It draws at random, and no seed is set"
    : null;
}

/** The statements that run where those from a line on are run alone. */
function runWith<T extends Pick<Needs, "line" | "runs">>(graph: readonly T[], from: number): T[] {
  const lines = new Set(graph.filter((one) => one.line >= from).flatMap((one) => one.runs));
  return graph.filter((one) => lines.has(one.line));
}

/** Whether a statement, or one that runs with it, writes a file. */
export const writesFile = (
  graph: readonly Pick<Needs, "line" | "runs" | "writes">[],
  from: number,
): boolean => runWith(graph, from).some((one) => one.writes);

/** The one line under a statement being typed: words, a value as Zeff prints it, or a usage. */
export interface Peek {
  words: string;
  value: string;
}

/** The line for an answer worked out before ↵. */
export function peekOf(
  one: Pick<Entry, "printed" | "made" | "slips" | "said" | "state">,
  about: {
    type: string | null;
    rows: number | null;
    columns: number | null;
    n: number | null;
    plot: boolean;
  },
): Peek {
  const words = (text: string): Peek => ({ words: text, value: "" });
  if (one.slips[0] !== undefined) return words(one.slips[0].sentence);
  if (one.state === "failed") {
    return words(one.said.find((each) => each.kind === "error")?.sentence ?? "");
  }
  if (one.made !== null) return words(`\`${one.made.name}\` ${one.made.holds}`.trim());
  if (about.plot) return words("A plot");
  const count = (value: number) => value.toLocaleString("en-GB");
  if (about.type === "Frame" && about.rows !== null && about.columns !== null) {
    return words(`Frame ${count(about.rows)} × ${count(about.columns)}`);
  }
  const lines = one.printed.replace(/\n+$/, "").split("\n");
  if (one.printed === "") return words("");
  if (lines.length === 1) return { words: "", value: lines[0] ?? "" };
  if (about.type !== null && about.type !== "Table" && about.n !== null) {
    return words(`${about.type}, N ${count(about.n)}`);
  }
  return words(`${about.type === "Table" ? "A table" : "An answer"} of ${lines.length} lines`);
}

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

/** The name a statement makes with `let`, or `null`. */
export const letName = (statement: string): string | null =>
  /^\s*let\s+([\p{L}_][\p{L}\p{N}_]*)/u.exec(statement)?.[1] ?? null;

/**
 * A statement with names it reads written as other names. A name is changed where it stands as
 * a value alone: not in a text or a comment, not after a dot (a method), not before a bracket
 * (a function), and not as the name of an option (`by:`) or of a column being made
 * (`add(top = 1)`). The name the statement itself makes is left.
 */
export function renamedIn(statement: string, names: ReadonlyMap<string, string>): string {
  if (names.size === 0) return statement;
  const state = start();
  let open = 0;
  // The name a `let` makes is the first variable after the word.
  let making = letName(statement) !== null;
  return statement
    .split("\n")
    .map((line) => {
      const graph = state.graph > 0;
      const found = tokens(line, state);
      let written = "";
      let last = 0;
      for (let at = 0; at < line.length; at += 1) {
        const token = found.find((one) => one.from === at);
        if (token === undefined) {
          const char = line[at] as string;
          if ("([{".includes(char)) open += 1;
          else if (")]}".includes(char)) open -= 1;
          continue;
        }
        at = token.to - 1;
        if (token.kind !== "variable") continue;
        if (making) {
          making = false;
          continue;
        }
        const now = names.get(line.slice(token.from, token.to));
        const method = /(^|[^.])\.\s*$/.test(line.slice(0, token.from));
        const column = open > 0 && /^\s*=(?!=)/.test(line.slice(token.to));
        if (now === undefined || graph || method || column) continue;
        written += line.slice(last, token.from) + now;
        last = token.to;
      }
      return written + line.slice(last);
    })
    .join("\n");
}

/**
 * A piece of a script as the console is asked it: without the `let` it may begin with, nor the
 * comma it may end in.
 */
export const pieceOf = (selected: string): string =>
  selected
    .trim()
    .replace(/^let\s+[\p{L}_][\p{L}\p{N}_]*\s*=\s*/u, "")
    .replace(/,$/, "");

/** Where a statement of the console stands in a script, by its first line; `null` where it does not. */
export function standsAt(script: string, statement: string): number | null {
  const lines = script.split("\n");
  const own = statement.split("\n");
  for (let at = 0; at + own.length <= lines.length; at += 1) {
    if (own.every((line, more) => lines[at + more]?.trimEnd() === line.trimEnd())) return at + 1;
  }
  return null;
}

/** What **Into the script** writes, and where (open decision #435, point 5). */
export interface Bringing {
  /** The statements written, in their order, each with the number the console knows it by. */
  writes: { id: number; text: string }[];
  /** The line they go under; or, with `on`, the empty line they are written on. */
  line: number;
  on: boolean;
  /** The names of the `let` statements brought because those chosen rest on them. */
  also: string[];
  /** The names the script has already, each with the name written in its place. */
  renamed: { from: string; to: string }[];
}

/**
 * The statements chosen, with the console's own statements they rest on, as they go into the
 * script. `own` are the console's statements in the order they were asked, each with the line
 * it begins on in the text given to the engine, and `graph` the engine's own reading of what
 * each statement of that text reads and needs: a line before the first of `own` is the
 * script's. `script` is the script as it now stands, by its statements.
 */
export function bringing(given: {
  chosen: readonly number[];
  own: readonly { id: number; text: string; line: number }[];
  graph: readonly { line: number; makes: string | null; reads: number[]; needs: number[] }[];
  script: readonly { line: number; end: number; makes: string | null }[];
  lines: readonly string[];
  cursor: number;
  /** The text each statement was written as, for those put into the script before. */
  put: Readonly<Record<number, string>>;
}): Bringing {
  const { chosen, own, graph, script, put } = given;
  const whole = given.lines.join("\n");
  // A statement may begin under a comment typed with it: the engine's line is then lower.
  const at = (line: number) => own.filter((one) => one.line <= line).at(-1);
  const nodes = (one: { id: number }) => graph.filter((each) => at(each.line)?.id === one.id);
  const readBy = (one: { id: number }) => nodes(one).flatMap((each) => each.reads);
  const neededBy = (one: { id: number }) =>
    nodes(one).flatMap((each) => each.needs.filter((line) => line !== each.line));
  const there = (one: { id: number; text: string }) =>
    standsAt(whole, put[one.id] ?? one.text) !== null;

  // What the chosen need of the console, but for what the script holds already, and for what
  // that alone needs.
  const wanted = new Set(chosen);
  const met = new Set<number>();
  for (const one of own.filter((each) => chosen.includes(each.id))) {
    const needs = neededBy(one).flatMap((line) => at(line) ?? []);
    const standing = needs.filter(there);
    for (const each of standing) met.add(each.id);
    const spared = new Set(
      standing.flatMap((each) => [each.id, ...neededBy(each).map((line) => at(line)?.id)]),
    );
    // One the statement reads itself is brought though another that stands reads it too.
    const read = new Set(readBy(one).map((line) => at(line)?.id));
    for (const each of needs) {
      if (!there(each) && (!spared.has(each.id) || read.has(each.id))) wanted.add(each.id);
    }
  }
  const writes = own.filter((one) => wanted.has(one.id));

  // A name the script has already is written with `_2`, or the first number that is free.
  const taken = new Set(script.flatMap((one) => one.makes ?? []));
  const now = new Map<number, string>();
  for (const one of own.filter((each) => met.has(each.id))) {
    const name = letName(put[one.id] ?? one.text);
    if (name !== null) now.set(one.id, name);
  }
  const renamed: { from: string; to: string }[] = [];
  const made = writes.map((one) => {
    const names = new Map(
      readBy(one).flatMap((line): [string, string][] => {
        const read = at(line);
        const name = read === undefined ? null : letName(read.text);
        const written = read === undefined ? undefined : now.get(read.id);
        return name !== null && written !== undefined && written !== name ? [[name, written]] : [];
      }),
    );
    let text = renamedIn(one.text, names);
    const name = letName(one.text);
    if (name !== null) {
      let to = name;
      for (let count = 2; taken.has(to); count += 1) to = `${name}_${count}`;
      taken.add(to);
      now.set(one.id, to);
      if (to !== name) {
        renamed.push({ from: name, to });
        text = text.replace(
          /^(\s*let\s+)[\p{L}_][\p{L}\p{N}_]*/u,
          (_, before: string) => before + to,
        );
      }
    }
    return { id: one.id, text };
  });

  // At the cursor, after the statement it stands in, and never above a name that is read.
  const names = new Set(
    writes.flatMap((one) =>
      readBy(one).flatMap((line) => {
        const read = at(line);
        if (read !== undefined) return now.get(read.id) ?? [];
        return graph.find((each) => each.line === line)?.makes ?? [];
      }),
    ),
  );
  const cursor = Math.max(1, Math.min(given.cursor, given.lines.length));
  const here = script.find((one) => one.line <= cursor && cursor <= one.end)?.end ?? cursor;
  const below = script
    .filter((one) => one.makes !== null && names.has(one.makes))
    .reduce((end, one) => Math.max(end, one.end), 0);
  const line = Math.max(here, below);
  return {
    writes: made,
    line,
    on: line === cursor && (given.lines[line - 1] ?? "").trim() === "",
    also: writes.flatMap((one) =>
      chosen.includes(one.id) ? [] : (now.get(one.id) ?? letName(one.text) ?? []),
    ),
    renamed,
  };
}

/** What the console says once statements were written into the script. */
export function broughtWords(one: Bringing): string {
  const count = one.writes.reduce((sum, each) => sum + each.text.split("\n").length, 0);
  const first = one.on ? one.line : one.line + 1;
  const where = count === 1 ? `line ${first}` : `lines ${first} to ${first + count - 1}`;
  const list = (names: string[]) =>
    names.length < 2
      ? names.join("")
      : `${names.slice(0, -1).join(", ")} and ${names.at(-1) as string}`;
  const chosen = one.writes.length - one.also.length;
  const also =
    one.also.length === 0
      ? ""
      : `, with ${list(one.also.map((name) => `\`${name}\``))}, which ${chosen > 1 ? "they need" : "it needs"}`;
  const renamed =
    one.renamed.length === 0
      ? ""
      : ` The script has ${list(one.renamed.map(({ from, to }) => `\`${from}\` already, so this one is \`${to}\``))}.`;
  return `Written at ${where}${also}.${renamed} It has not run yet.`;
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
