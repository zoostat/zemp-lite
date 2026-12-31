// A run, as the page shows it: what each statement printed and said, under the line
// that made it (open decision #146, item 7; Zemp Specification, section 5). The engine tells
// a run as events (a statement started, a piece of output, a statement finished) and then its
// outcome; this file turns them into blocks, one for each line that has something to show.
// The words are the engine's: nothing here writes a message of its own.
import type { Outcome, Ranged, RunEvent, StatementInfo } from "../engine/messages";
import { isPlot } from "./printed-head";

/** One thing the engine said: a warning, a note or an error. */
export interface Said {
  kind: "warning" | "note" | "error";
  /** Its code, as `W0201`; a note has none. */
  code: string | null;
  /** Its one sentence, without the code before it and the line after it. */
  sentence: string;
  /** The line of the script it speaks of, where it names one. */
  line: number | null;
  /** The file its place is in, where it shows one (`--> scripts/main.zeff:2:3`). */
  file: string | null;
  /** The engine's advice, each `= help:` line of it. */
  help: string[];
  /** What an error shows of the script: the place, and the line with its mark. */
  detail: string;
  /** The message exactly as the engine wrote it. */
  raw: string;
}

const FIRST = /^(warning|error|note)(?:\[([A-Z]\d{4})\])?: (.*)$/;

/** The messages in what a run said (its `stderr`), in order. */
export function said(text: string): Said[] {
  const found: Said[] = [];
  let current: Said | null = null;
  const detail: string[] = [];
  const close = () => {
    if (current !== null) {
      // The frame of an error's excerpt is kept; blank edges of it are not.
      current.detail = detail.join("\n").replace(/^\n+|\s+$/g, "");
      found.push(current);
    }
    detail.length = 0;
  };
  for (const line of text.split("\n")) {
    const first = FIRST.exec(line);
    if (first !== null) {
      close();
      const [, kind, code, rest] = first as unknown as [
        string,
        Said["kind"],
        string | undefined,
        string,
      ];
      const at = /^(.*) \(line (\d+)\)$/.exec(rest);
      current = {
        kind,
        code: code ?? null,
        sentence: at === null ? rest : (at[1] as string),
        line: at === null ? null : Number(at[2]),
        file: null,
        help: [],
        detail: "",
        raw: `${line}\n`,
      };
    } else if (current !== null) {
      if (line !== "" || detail.length > 0) current.raw += `${line}\n`;
      const help = /^\s*= help: (.*)$/.exec(line);
      const place = /^\s*--> (.*):(\d+):\d+$/.exec(line);
      if (help !== null) {
        current.help.push(help[1] as string);
      } else {
        if (place !== null && current.file === null) current.file = place[1] as string;
        if (place !== null && current.line === null) current.line = Number(place[2]);
        detail.push(line);
      }
    }
  }
  close();
  // The text ends with a line break, which is not a line of the last message.
  const last = found.at(-1);
  if (last !== undefined && text.endsWith("\n")) {
    last.raw = last.raw.replace(/\n\n$/, "\n");
  }
  return found;
}

/**
 * One pass of a loop, as the engine reported it (#76; the margin editor's design, 7.16.2): its
 * number of how many, the time it took by the interface's clock between the engine's messages,
 * and what was printed and said while it went. The engine of 0.8.0 reports a loop's passes
 * by their number alone, about a hundred of a long loop, the first and the last among them.
 */
export interface Pass {
  pass: number;
  of: number | null;
  startedAt: number;
  ms: number | null;
  printed: string;
  saidRaw: string;
}

/** One statement of a run. */
export interface Statement {
  /** Which statement, counted from 1, and the line it begins on. */
  statement: number;
  line: number;
  state: "running" | "done" | "failed";
  /** What it printed, and what the engine said while it ran, as written. */
  printed: string;
  saidRaw: string;
  /** How long it took, in milliseconds, by the interface's clock; `null` while it runs. */
  ms: number | null;
  /** The pass of a loop it is at, where it is a loop. */
  pass: { pass: number; of: number | null } | null;
  /** Each pass of a loop the engine reported, in order; none for a statement that is not one. */
  passes: Pass[];
  startedAt: number;
  /**
   * Where a run of less than the script kept this result from an earlier run: `edited`, its
   * own text changed and it was not run; `stale`, something above it changed. Absent for a
   * result this run made.
   */
  mark?: "edited" | "stale";
  /**
   * Of a result laid out from the project's record of an earlier run (`restored.ts`): the
   * words that say when it ran, `ran 31 December at 14:03:22`. Absent for a result of a run
   * of this visit.
   */
  ranAt?: string;
  /**
   * The recorded run this result is of, by the engine's name for it, where it is of one
   * (release 0.5, step 27): a whole run of the reader's, or the run a project's last output
   * was laid out from, with the width in characters it was printed at (0 for the engine's
   * own), which is part of how the engine knows a run. `statement` is then its place in that
   * run. The engine is asked whether such a result still stands (`src/margin/stale.ts`); a
   * result of a statement run alone has none.
   */
  of?: { run: string; width: number };
}

export interface Run {
  /** The script that ran, and its text as it was when Run was pressed. */
  script: string;
  text: string;
  /** How many statements the script has, once the engine has said. */
  of: number | null;
  /** The statements of the text as the engine reads them, once it has said: where each ends. */
  ranges: Ranged[] | null;
  statements: Statement[];
  /** Each statement as the outcome gives it: what it printed, said and made. Empty until the end. */
  info: StatementInfo[];
  /** The width in characters its tables were printed at; 0 for the engine's own, 118. */
  width: number;
  /** The lines of the statements a run of less than the script ran; `null` for the whole script. */
  partial: number[] | null;
  /** The run's number in this window, counted from 1; 0 for a run that is not of the script. */
  number: number;
  /** Whether this is a Check alone, which runs nothing, and not a run. */
  checkOnly: boolean;
  /** What the engine said before the first statement started: what its check found. */
  beforeRaw: string;
  /** What was printed or said after the last statement finished. */
  afterPrinted: string;
  afterRaw: string;
  state: "running" | "done" | "failed" | "cancelled" | "stopped";
  /** When it started, as the time of day, and how long it took. */
  startedAt: number;
  clock: string;
  ms: number | null;
  /**
   * Of a run laid out again from the project's record when the project was opened (release
   * 0.5, step 26; `restored.ts`): when it began, in the engine's words (`31 December at
   * 14:03:22`). The engine has no frame and no plot of such a run in memory. Absent for a
   * run of this visit.
   */
  earlier?: string;
}

/** The time of day as the panel writes it, "9:05" or "15:42", from milliseconds since 1970. */
export function clockOf(time: number): string {
  const at = new Date(time);
  return `${at.getHours()}:${String(at.getMinutes()).padStart(2, "0")}`;
}

/** A run that has just been asked for. `now` is the interface's clock, in milliseconds. */
export function begin(script: string, text: string, now: number, clock: string): Run {
  return {
    script,
    text,
    of: null,
    ranges: null,
    width: 0,
    partial: null,
    number: 0,
    checkOnly: false,
    info: [],
    statements: [],
    beforeRaw: "",
    afterPrinted: "",
    afterRaw: "",
    state: "running",
    startedAt: now,
    clock,
    ms: null,
  };
}

/** Take an event of the run into it. */
export function hear(run: Run, event: RunEvent, now: number): void {
  const current = run.statements.at(-1);
  const going = current !== undefined && current.state === "running" ? current : null;
  switch (event.type) {
    case "ranges":
      // The first event of a run. Where it comes again the run was begun again from its first
      // statement (it had stopped for want of the engine's readers, which have since come:
      // `engine.ts`), and nothing heard of its first going is kept.
      if (run.ranges !== null) {
        run.of = null;
        run.statements = [];
        run.beforeRaw = "";
        run.afterPrinted = "";
        run.afterRaw = "";
      }
      run.ranges = event.statements;
      break;
    case "started":
      run.of = event.of;
      run.statements.push({
        statement: event.statement,
        line: event.line,
        state: "running",
        printed: "",
        saidRaw: "",
        ms: null,
        pass: null,
        passes: [],
        startedAt: now,
      });
      break;
    case "output":
      if (going !== null) {
        going.printed += event.stdout;
        going.saidRaw += event.stderr;
        const pass = going.passes.at(-1);
        if (pass !== undefined) {
          pass.printed += event.stdout;
          pass.saidRaw += event.stderr;
        }
      } else if (current === undefined) {
        run.beforeRaw += event.stderr;
        run.afterPrinted += event.stdout;
      } else {
        run.afterPrinted += event.stdout;
        run.afterRaw += event.stderr;
      }
      break;
    case "pass":
      if (going !== null) {
        going.pass = { pass: event.pass, of: event.of };
        const before = going.passes.at(-1);
        if (before !== undefined && before.ms === null) before.ms = now - before.startedAt;
        going.passes.push({
          pass: event.pass,
          of: event.of,
          startedAt: now,
          ms: null,
          printed: "",
          saidRaw: "",
        });
      }
      break;
    case "finished":
      if (going !== null) {
        going.state = event.failed ? "failed" : "done";
        going.ms = now - going.startedAt;
        const last = going.passes.at(-1);
        if (last !== undefined && last.ms === null) last.ms = now - last.startedAt;
      }
      break;
  }
}

/** The run is over: how it ended. */
export function end(run: Run, outcome: Outcome, now: number): void {
  run.info = outcome.statements;
  // A run whose ranges were not told before it began has them from its outcome.
  if (run.ranges === null && outcome.statements.length > 0) {
    run.ranges = outcome.statements.map(({ line, end, kind }) => ({ line, end, kind }));
  }
  run.ms = now - run.startedAt;
  // A statement still marked as running did not finish: the run was ended under it.
  for (const statement of run.statements) {
    if (statement.state === "running") {
      statement.state = "failed";
      statement.ms = now - statement.startedAt;
    }
  }
  if (outcome.stopped) {
    run.state = "stopped";
  } else if (outcome.exitCode === 0) {
    run.state = "done";
  } else {
    run.state = /^error\[Z0705\]/m.test(outcome.stderr) ? "cancelled" : "failed";
  }
}

/**
 * Whether the engine's check refused the script: the run is over, no statement of it started,
 * and the engine named an error before the first. Nothing of the script was run.
 */
export function refused(run: Run): boolean {
  return (
    run.state === "failed" &&
    run.statements.length === 0 &&
    said(run.beforeRaw).some((one) => one.kind === "error")
  );
}

/**
 * The errors and the warnings a run gave, counted, for the record the projects screen reads
 * (release 0.3.1, step 12a; open decision #245): those its statements said and those the
 * engine's check found before any ran. A run that failed and named no error counts one. None
 * for a run the reader stopped or that is still going: it says nothing of how the script goes.
 */
export function countedOf(run: Run): { errors: number; warnings: number } | null {
  if (run.state !== "done" && run.state !== "failed") return null;
  const all = blocks(run).flatMap((block) => block.said);
  const errors = all.filter((one) => one.kind === "error").length;
  return {
    errors: run.state === "failed" ? Math.max(1, errors) : errors,
    warnings: all.filter((one) => one.kind === "warning").length,
  };
}

/** A block of output: what there is to show for one line of the script. */
export interface Block {
  /** The line of the script it stands under; `null` for what belongs to no line. */
  line: number | null;
  state: "running" | "done" | "failed";
  printed: string;
  said: Said[];
  ms: number | null;
  pass: { pass: number; of: number | null } | null;
  /** Kept from an earlier run and no longer the script's: its own text edited, or something above it. */
  mark?: "edited" | "stale";
  /** Of a result of an earlier run, laid out from the project's record: when it ran, in words. */
  ranAt?: string;
  /**
   * Of such a result whose statement drew a plot: the figure is not there to show, since the
   * record of a run keeps what was printed and no picture.
   */
  noFigure?: true;
  /** The passes of a loop the engine reported. */
  passes: Pass[];
  /** What the engine's check found before the run, and not a statement's own output. */
  check?: true;
  /**
   * Where the statement stopped the run: the engine's own record of the error, as fields
   * (its code, its place, its chain of calls and passes), once the run has ended.
   */
  error?: Record<string, unknown>;
}

/**
 * The blocks of a run, in the order of the script: a statement that printed or said
 * something, or is running, or failed; and what the engine's check found before the run,
 * each finding under the line it names.
 */
export function blocks(run: Run): Block[] {
  const found: Block[] = [];
  const bound = boundPlots(run);
  // What the check found: the run did not start, so these stand for the whole of it.
  const before = new Map<number | null, Said[]>();
  for (const one of said(run.beforeRaw)) {
    before.set(one.line, [...(before.get(one.line) ?? []), one]);
  }
  for (const [line, messages] of [...before].sort(([a], [b]) => (a ?? 0) - (b ?? 0))) {
    found.push({
      line,
      state: messages.some((one) => one.kind === "error") ? "failed" : "done",
      printed: "",
      said: messages,
      ms: null,
      pass: null,
      passes: [],
      check: true,
    });
  }
  for (const statement of run.statements) {
    const messages = said(statement.saidRaw);
    // A statement that made nothing to show has no block; a plot bound with `let` and drawn
    // there has one, for its figure, though it printed nothing.
    const plot = bound.has(statement.line);
    if (
      statement.printed === "" &&
      messages.length === 0 &&
      statement.passes.length === 0 &&
      statement.state === "done" &&
      !plot
    ) {
      continue;
    }
    const stopped = run.info.find((one) => one.line === statement.line)?.error;
    found.push({
      line: statement.line,
      state: statement.state,
      printed: statement.printed,
      said: messages,
      ms: statement.ms,
      pass: statement.pass,
      passes: statement.passes,
      ...(statement.mark === undefined ? {} : { mark: statement.mark }),
      ...(statement.ranAt === undefined ? {} : { ranAt: statement.ranAt }),
      ...(statement.ranAt !== undefined && (plot || isPlot(statement.printed))
        ? { noFigure: true as const }
        : {}),
      ...(stopped === undefined || stopped === null ? {} : { error: stopped }),
    });
  }
  if (run.afterPrinted !== "" || run.afterRaw !== "") {
    found.push({
      line: null,
      state: "done",
      printed: run.afterPrinted,
      said: said(run.afterRaw),
      ms: null,
      pass: null,
      passes: [],
    });
  }
  return found;
}

/** A time as the panel writes it: "42 ms" under a second, "0.31 s" under a minute, then "2 min 05 s". */
export function took(ms: number): string {
  if (ms < 999.5) {
    return `${Math.round(ms)} ms`;
  }
  if (ms < 59_995) {
    return `${(ms / 1000).toFixed(2)} s`;
  }
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, "0")} s`;
}

/**
 * Whether what the page shows of a run is one run of the engine's: not a run of some
 * statements alone, which keeps the other statements' results from the run before. The engine
 * holds the prints and the plots of its last run, by their statements; where the page holds
 * results of more than one, they are not all there to be asked for again.
 */
export function oneRun(run: Pick<Run, "partial" | "statements">): boolean {
  return run.partial == null && run.statements.every((one) => one.mark == null);
}

/**
 * The plots bound with `let` that are drawn where they are bound, by the line each statement
 * begins on, with the name: a statement whose value the engine names `Plot`, which binds a name
 * and printed nothing. Left out is a plot printed later by a statement that is its name alone,
 * which is drawn there, as it was printed.
 *
 * A name bound again later holds another value at the end of the script. The engine keeps the
 * plots of a run by their statements (from Zeff 0.9.0; release 0.3, step 7b), so such a plot
 * is its own statement's and is drawn. Only where the page holds results of more than one run
 * of the engine's (`oneRun`), and a plot is drawn by its name after the script, is it left out,
 * as it always was until then.
 */
export function boundPlots(run: Run): Map<number, string> {
  const found = new Map<number, string>();
  if (run.state === "running") return found;
  const lines = run.text.split("\n");
  const textOf = (line: number) => {
    const end = run.ranges?.find((range) => range.line === line)?.end ?? line;
    return lines
      .slice(line - 1, end)
      .join("\n")
      .trim();
  };
  for (const info of run.info) {
    const name = info.name;
    const statement = run.statements.find((one) => one.line === info.line);
    if (name === null || info.type !== "Plot" || info.stdout !== "") continue;
    if (statement?.state !== "done" || statement.printed !== "") continue;
    const later = (line: number) => line > info.line;
    if (!oneRun(run) && run.info.some((one) => later(one.line) && one.name === name)) continue;
    const printedLater = run.statements.some(
      (other) => later(other.line) && isPlot(other.printed) && textOf(other.line) === name,
    );
    if (!printedLater) found.set(info.line, name);
  }
  return found;
}
