// A script's last output, laid out again when a project is opened (open decision #179, option
// A; release 0.5, step 26). The engine keeps, beside the record of a run, what each statement
// printed and said (`.zeff/runs/<run>/output.json`, for the last run of each script). From
// that, and from the script as it ran, the page of the run is made again without running
// anything: the same blocks under the same statements, each said to be of that run.
//
// It is a lesser thing than a run of this visit. The engine has in memory neither the frames
// of that run nor its plots, so Data and Plots have nothing of it, and a statement that drew a
// plot shows its heading and a line that says so. What the run printed is as it was printed,
// at the width the page then had.
import type { LastOutput, Ranged, StatementInfo } from "../engine/messages";
import type { Run, Statement } from "./run";

/** The label of an output of an earlier run: `ran 31 December at 14:03:22`. */
export function ranLabel(began: string | undefined): string {
  return began === undefined ? "ran in an earlier visit" : `ran ${began}`;
}

/** The time of day in the engine's words of when a run began (`31 December at 14:03:22`). */
function clockIn(began: string | undefined): string {
  return began === undefined ? "" : (began.split(" at ").at(-1) ?? "");
}

/**
 * The page of a script's last recorded run, from what the engine keeps of it. `ranges` are the
 * statements of the script as it ran (`output.script_text`), as the engine reads them. `null`
 * where there is nothing to lay out: no run recorded with its output, none of its statements
 * ran, or the text that ran is not to be had, so that its statements cannot be laid against
 * the script as it stands.
 *
 * `width` is the width in characters the run was printed at, where the interface kept it
 * (`.zemp/ran.json`). With it each result is known as one of its recorded run, and the engine
 * can be asked whether it still stands (release 0.5, step 27). Without it the engine cannot
 * be asked, since the width is part of how it knows a run, and the results are marked by the
 * script's text alone.
 */
export function restoredRun(
  script: string,
  output: LastOutput,
  ranges: Ranged[],
  width: number | null = null,
): Run | null {
  const { last, script_text: text } = output;
  if (last === null || text === null) return null;
  const ran = last.statements.filter((one) => one.ran);
  if (ran.length === 0) return null;
  const whole = output.began[last.run ?? ""];
  const statements: Statement[] = ran.map((one) => ({
    statement: last.statements.indexOf(one) + 1,
    line: one.line,
    state: one.error === null ? "done" : "failed",
    printed: one.stdout,
    saidRaw: one.stderr,
    ms: one.duration_us === null ? null : one.duration_us / 1000,
    pass: null,
    passes: [],
    startedAt: 0,
    ranAt: ranLabel(output.began[one.run ?? ""] ?? whole),
    ...(width === null || one.run === null ? {} : { of: { run: one.run, width } }),
  }));
  const info: StatementInfo[] = last.statements.map((one) => ({
    line: one.line,
    end: one.end_line,
    kind: ranges.find((range) => range.line === one.line)?.kind ?? "statement",
    name: one.name,
    type: one.type,
    ran: one.ran,
    stdout: one.stdout,
    stderr: one.stderr,
    // A frame a `let` binds, with its rows and its variables, as a run's outcome has it.
    frame:
      one.type === "Frame" && one.name !== null
        ? { rows: one.rows ?? 0, variables: one.columns ?? 0 }
        : null,
    memory: null,
    rows: one.rows,
    columns: one.columns,
    length: one.length,
    n: one.n,
    error: one.error,
  }));
  const took = ran.reduce((sum, one) => sum + (one.duration_us ?? 0), 0) / 1000;
  return {
    script,
    text,
    of: last.statements.length,
    ranges,
    statements,
    info,
    width: width ?? 0,
    partial: null,
    number: 0,
    checkOnly: false,
    beforeRaw: "",
    afterPrinted: "",
    afterRaw: "",
    state: last.exit_code === 0 ? "done" : "failed",
    startedAt: 0,
    clock: clockIn(whole),
    ms: took,
    earlier: whole ?? "an earlier visit",
  };
}

/**
 * What the interface keeps of each script's last recorded run (`.zemp/ran.json`): its text,
 * and the width in characters it was printed at. The engine's record names the script's text
 * by its hash alone, so a script edited after its run, and saved so, would leave no text to
 * lay the output against: this file is that text. The engine takes it only where its hash is
 * the record's (`last_output` of the worker). The width is part of how the engine knows a
 * run, and its record does not name it, so it is kept here for the engine to be asked whether
 * the results of that run still stand (release 0.5, step 27).
 */
export const RAN = ".zemp/ran.json";

/** What is kept of one script's last recorded run; the width is `null` where it was not kept. */
export interface Ran {
  text: string;
  width: number | null;
}

/**
 * The file's text as what it keeps, by script; nothing where it is missing or not ours. A
 * file of the form first written, a text alone for each script, is read with no width.
 */
export function readRan(text: string | null): Record<string, Ran> {
  if (text === null) return {};
  try {
    const read: unknown = JSON.parse(text);
    if (typeof read !== "object" || read === null || Array.isArray(read)) return {};
    const found: Record<string, Ran> = {};
    for (const [script, kept] of Object.entries(read as Record<string, unknown>)) {
      if (typeof kept === "string") {
        found[script] = { text: kept, width: null };
      } else if (typeof kept === "object" && kept !== null) {
        const { text: ran, width } = kept as { text?: unknown; width?: unknown };
        if (typeof ran !== "string") continue;
        found[script] = {
          text: ran,
          width: typeof width === "number" && Number.isInteger(width) && width >= 0 ? width : null,
        };
      }
    }
    return found;
  } catch {
    return {};
  }
}

/** What is kept as the file's text. */
export function writeRan(ran: Record<string, Ran>): string {
  return `${JSON.stringify(ran, null, 2)}\n`;
}
