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
 */
export function restoredRun(script: string, output: LastOutput, ranges: Ranged[]): Run | null {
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
    width: 0,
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
 * The texts the interface keeps of each script's last recorded run (`.zemp/ran.json`). The
 * engine's record names the script's text by its hash alone, so a script edited after its
 * run, and saved so, would leave no text to lay the output against: this file is that text.
 * The engine takes it only where its hash is the record's (`last_output` of the worker).
 */
export const RAN = ".zemp/ran.json";

/** The file's text as the texts it keeps, by script; none where it is missing or not ours. */
export function readRan(text: string | null): Record<string, string> {
  if (text === null) return {};
  try {
    const read: unknown = JSON.parse(text);
    if (typeof read !== "object" || read === null || Array.isArray(read)) return {};
    return Object.fromEntries(
      Object.entries(read as Record<string, unknown>).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
  } catch {
    return {};
  }
}

/** The texts as the file's text. */
export function writeRan(ran: Record<string, string>): string {
  return `${JSON.stringify(ran, null, 2)}\n`;
}
