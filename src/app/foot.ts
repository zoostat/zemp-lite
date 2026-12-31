// The foot of the window as a status bar (release 0.3.2, step 11; open decision #263, as
// amended on 1 December 2026, option A): what its parts say. The run is one sentence, a few
// words in bold and the rest after them. Until release 0.4.1, step 4, a light stood before it,
// in a colour for the state; the words say the state, and the light went with the other dots
// (open decision #425, point 4):
//
//   in sync               Run 10 at 23:39, 7 statements in 14 ms
//   edited and not run    Edited since run 10 at 23:39, results out of date
//   a file changed        Out of date since run 10 at 23:39, a file or a function has changed
//   running               Running, statement 4 of 7
//   stopped at an error   Run 11 at 23:41, stopped at line 5
//
// with the states the four leave unsaid: a script not run yet, one the check refuses, one
// just checked, and a run that was stopped. Beside it the bar has a button that counts the
// errors and warnings on the script's lines and opens the next of them (release 0.4, step 13;
// until then, a button for the run's error or its warnings); the export; and the engine.
import { counted } from "../margin/notes";
import { said, took, type Run } from "../output/run";

/** How the page stands to its last run, in one word for each state. */
export type Standing =
  | "running"
  | "checking"
  | "not run"
  | "refused"
  | "checked"
  | "edited"
  | "in sync"
  | "earlier"
  | "failed"
  | "stopped";

/** What the bar is made from. */
export interface Footed {
  /** The last run, or none yet. */
  run: Run | null;
  /** Whether the engine runs now, and whether it is only checking. */
  running: boolean;
  checking: boolean;
  /** Whether the script has been edited since that run. */
  edited: boolean;
  /** The run the check refused, while the script is as it was refused. */
  refusal: Run | null;
  /** What the last Check said, while the script is as it was checked. */
  checked: string | null;
  /**
   * What the run waits for, in one line (release 0.5, step 4): the files of the engine's
   * build being fetched for it, and why. `""`, or left out, where it waits for none.
   */
  fetching?: string;
  /**
   * Where no run of this visit is on the page and the script shown has its last output from
   * the project's record (release 0.5, step 26; open decision #179): when that run began, in
   * the engine's words, and whether the script has been edited since. `null`, or left out,
   * where there is none.
   */
  earlier?: { began: string; edited: boolean } | null;
  /**
   * Whether a result of that run no longer stands though the script is as it ran: a file it
   * read, a function of the project it calls or the like has changed, as the engine says
   * (release 0.5, step 27). Left out, none has.
   */
  changed?: boolean;
}

/** The run's part of the bar. */
export interface FootRun {
  state: Standing;
  /** The words in bold, and what follows them, its own space or comma first; `""` where nothing does. */
  head: string;
  rest: string;
}

const statements = (n: number) => `${counted(n)} statement${n === 1 ? "" : "s"}`;

/** A run that has ended, in one sentence: its number, when it began, and how it went. */
export function runSentence(run: Run): { head: string; rest: string } {
  if (run.checkOnly) return { head: "Check", rest: ` at ${run.clock}` };
  const head = `Run ${run.number}`;
  const ran = run.statements.length;
  if (run.state === "running") {
    const at = run.statements.length;
    return {
      head,
      rest: ` at ${run.clock}${run.of === null ? "" : `, statement ${at} of ${run.of}`}`,
    };
  }
  if (run.state === "done") {
    const time = run.ms === null ? "" : ` in ${took(run.ms)}`;
    return { head, rest: ` at ${run.clock}, ${statements(ran)}${time}` };
  }
  if (run.state === "failed") {
    const line = run.statements.find((one) => one.state === "failed")?.line;
    return {
      head,
      rest: ` at ${run.clock}, ${line === undefined ? "ended with an error" : `stopped at line ${line}`}`,
    };
  }
  return { head, rest: ` at ${run.clock}, ${run.state} after ${statements(ran)}` };
}

/**
 * The run's part: one sentence, by how the page stands to its last run. The state is in its
 * words alone: the light that stood before them is gone (release 0.4.1, step 4; open decision
 * #425, point 4, no dots).
 */
export function footRun(input: Footed): FootRun {
  const { run } = input;
  if (input.running) {
    if (input.checking) return { state: "checking", head: "Checking", rest: "" };
    if (input.fetching !== undefined && input.fetching !== "") {
      return { state: "running", head: "Running", rest: `, ${input.fetching}` };
    }
    const of = run?.of ?? null;
    const at = run?.statements.length ?? 0;
    return {
      state: "running",
      head: "Running",
      rest: of === null || run?.state !== "running" ? "" : `, statement ${at} of ${of}`,
    };
  }
  if (input.refusal !== null) {
    const errors = said(input.refusal.beforeRaw).filter((one) => one.kind === "error").length;
    return {
      state: "refused",
      head: "Not run",
      rest: `, ${errors} error${errors === 1 ? "" : "s"} found by the check`,
    };
  }
  if (input.checked !== null) {
    const found = input.checked.replace(/^checked /, "");
    return {
      state: "checked",
      head: "Checked",
      rest: found === "" ? "" : `, ${found}`,
    };
  }
  if (run === null) {
    // What an earlier visit left on the page: nothing has run in this one, and Run is filled.
    const earlier = input.earlier ?? null;
    if (earlier === null) return { state: "not run", head: "Not run yet", rest: "" };
    return earlier.edited
      ? {
          state: "edited",
          head: `Edited since the run of ${earlier.began}`,
          rest: ", results out of date",
        }
      : { state: "earlier", head: `Last run on ${earlier.began}`, rest: ", shown from its record" };
  }
  if (input.edited) {
    return {
      state: "edited",
      head: run.checkOnly ? "Edited since the check" : `Edited since run ${run.number}`,
      rest: ` at ${run.clock}, ${run.checkOnly ? "not run" : "results out of date"}`,
    };
  }
  if (input.changed === true && !run.checkOnly) {
    return {
      state: "edited",
      head: `Out of date since run ${run.number}`,
      rest: ` at ${run.clock}, a file or a function has changed`,
    };
  }
  const sentence = runSentence(run);
  if (run.state === "failed") return { state: "failed", ...sentence };
  if (run.state === "cancelled" || run.state === "stopped") {
    return { state: "stopped", ...sentence };
  }
  return { state: "in sync", ...sentence };
}

/**
 * Whether there is something for **Run** to run (release 0.4.1, step 2; open decision #425,
 * point 1): the script has not been run yet, has been edited since its run, or its run did not
 * reach its end. Run is the filled button of the window then; once the script and its results
 * agree it is a quiet button in a hairline box, which runs the script again all the same.
 */
export function toRun(state: Standing): boolean {
  return state !== "in sync";
}

/** What a workspace says of its run, from which the bar and **Run** are made. */
export interface Standings {
  lastRun: Run | null;
  running: boolean;
  status: string;
  edited: boolean;
  refusedErrors: number;
  refusedRun: Run | null;
  checkedSummary: string | null;
  fetching?: string;
  earlierShown?: { began: string; edited: boolean } | null;
  resultsChanged?: boolean;
}

/** What the bar is made from, as a workspace has it now. */
export function footedOf(workspace: Standings): Footed {
  return {
    run: workspace.lastRun,
    running:
      workspace.running &&
      (workspace.status === "checking" ||
        workspace.status === "running" ||
        workspace.lastRun?.state === "running" ||
        (workspace.fetching ?? "") !== ""),
    checking: workspace.status === "checking",
    edited: workspace.edited,
    refusal: workspace.refusedErrors > 0 ? workspace.refusedRun : null,
    checked: workspace.checkedSummary,
    fetching: workspace.fetching ?? "",
    earlier: workspace.earlierShown ?? null,
    changed: workspace.resultsChanged ?? false,
  };
}

/** Where a button of the bar goes: a line of a script, with the words the button says. */
export interface FootLink {
  words: string;
  script: string;
  line: number | null;
}

/** The count of what stands on the script's lines, as the bar's button says it. */
export interface FootCount {
  words: string;
  /** Red where any is an error, amber where all are warnings. */
  kind: "error" | "warning";
}

/**
 * The errors and warnings that stand on the lines of the script (release 0.4, step 13; open
 * decision #377, rule 7), counted in a few words: "1 error", "2 errors, 1 warning",
 * "3 warnings". Pressed, or with F8, the next of them in turn is opened. None while anything
 * runs, and where there is none.
 */
export function footCount(
  counts: { errors: number; warnings: number },
  running: boolean,
): FootCount | null {
  const { errors, warnings } = counts;
  if (running || errors + warnings === 0) return null;
  const words = [
    errors === 0 ? "" : `${counted(errors)} error${errors === 1 ? "" : "s"}`,
    warnings === 0 ? "" : `${counted(warnings)} warning${warnings === 1 ? "" : "s"}`,
  ].filter((part) => part !== "");
  return { words: words.join(", "), kind: errors > 0 ? "error" : "warning" };
}

/**
 * The export's part: what is said of the project's keeping, in a word or two, and whether it
 * is a thing to act on (amber). From the note the window keeps of it (`keeping.ts`), which
 * ends with when the project was last exported; `null` where there is nothing to say.
 */
export function footExport(reminder: string | null): { words: string; amber: boolean } | null {
  if (reminder === null) return null;
  const last = /(?:^|, )((?:not )?exported .*)$/.exec(reminder)?.[1] ?? reminder;
  if (/^not exported/.test(last)) return { words: "Not exported", amber: true };
  const words = last.replace(/^exported /, "Exported ");
  return { words, amber: false };
}

/**
 * Whether what was last done is drawn in the bar: not where a part of the bar says it
 * already (a run that is done, running or checking, a run's end, and the engine made ready),
 * so that nothing is said twice.
 */
export function drawnStatus(status: string): boolean {
  return !/^(done|running|checking|engine Zeff .* ready|ended with exit code \d+|)$/.test(status);
}
