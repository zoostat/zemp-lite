// The foot of the window as a status bar (release 0.3.2, step 11; open decision #263, as
// amended on 1 December 2026, option A): what its parts say. The run is a light and one
// sentence, a few words in bold and the rest after them:
//
//   in sync               green   Run 10 · 23:39 · 7 statements in 14 ms
//   edited and not run    amber   Edited since run 10 · 23:39 · results out of date
//   running               blue    Running · statement 4 of 7
//   stopped at an error   red     Run 11 · 23:41 · stopped at line 5
//
// with the states the four leave unsaid: a script not run yet, one the check refuses, one
// just checked, and a run that was stopped. Beside it the bar has a button that counts the
// errors and warnings on the script's lines and opens the next of them (release 0.4, step 13;
// until then, a button for the run's error or its warnings); the export; and the engine.
import { counted } from "../margin/notes";
import { said, took, type Run } from "../output/run";

/** The colour of the run's light. */
export type Light = "green" | "amber" | "blue" | "red" | "quiet";

/** How the page stands to its last run, in one word for each state. */
export type Standing =
  | "running"
  | "checking"
  | "not run"
  | "refused"
  | "checked"
  | "edited"
  | "in sync"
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
}

/** The run's part of the bar. */
export interface FootRun {
  state: Standing;
  light: Light;
  /** The words in bold, and what follows them after a dot; `""` where nothing does. */
  head: string;
  rest: string;
}

const statements = (n: number) => `${counted(n)} statement${n === 1 ? "" : "s"}`;

/** A run that has ended, in one sentence: its number, when it began, and how it went. */
export function runSentence(run: Run): { head: string; rest: string } {
  if (run.checkOnly) return { head: "Check", rest: run.clock };
  const head = `Run ${run.number}`;
  const ran = run.statements.length;
  if (run.state === "running") {
    const at = run.statements.length;
    return {
      head,
      rest: run.of === null ? run.clock : `${run.clock} · statement ${at} of ${run.of}`,
    };
  }
  if (run.state === "done") {
    const time = run.ms === null ? "" : ` in ${took(run.ms)}`;
    return { head, rest: `${run.clock} · ${statements(ran)}${time}` };
  }
  if (run.state === "failed") {
    const line = run.statements.find((one) => one.state === "failed")?.line;
    return {
      head,
      rest: `${run.clock} · ${line === undefined ? "ended with an error" : `stopped at line ${line}`}`,
    };
  }
  return { head, rest: `${run.clock} · ${run.state} after ${statements(ran)}` };
}

/** The run's part: its light and its sentence, by how the page stands to its last run. */
export function footRun(input: Footed): FootRun {
  const { run } = input;
  if (input.running) {
    if (input.checking) return { state: "checking", light: "blue", head: "Checking", rest: "" };
    const of = run?.of ?? null;
    const at = run?.statements.length ?? 0;
    return {
      state: "running",
      light: "blue",
      head: "Running",
      rest: of === null || run?.state !== "running" ? "" : `statement ${at} of ${of}`,
    };
  }
  if (input.refusal !== null) {
    const errors = said(input.refusal.beforeRaw).filter((one) => one.kind === "error").length;
    return {
      state: "refused",
      light: "red",
      head: "Not run",
      rest: `${errors} error${errors === 1 ? "" : "s"} found by the check`,
    };
  }
  if (input.checked !== null) {
    const found = input.checked.replace(/^checked /, "");
    return {
      state: "checked",
      // Green where it found nothing, red where it found an error, amber for warnings alone.
      light: /no problems$/.test(found)
        ? "green"
        : /\b[1-9]\d* errors?\b/.test(found)
          ? "red"
          : "amber",
      head: "Checked",
      rest: found,
    };
  }
  if (run === null) return { state: "not run", light: "quiet", head: "Not run yet", rest: "" };
  if (input.edited) {
    return {
      state: "edited",
      light: "amber",
      head: run.checkOnly ? "Edited since the check" : `Edited since run ${run.number}`,
      rest: `${run.clock} · ${run.checkOnly ? "not run" : "results out of date"}`,
    };
  }
  const sentence = runSentence(run);
  if (run.state === "failed") return { state: "failed", light: "red", ...sentence };
  if (run.state === "cancelled" || run.state === "stopped") {
    return { state: "stopped", light: "amber", ...sentence };
  }
  return { state: "in sync", light: "green", ...sentence };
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
}

/** What the bar is made from, as a workspace has it now. */
export function footedOf(workspace: Standings): Footed {
  return {
    run: workspace.lastRun,
    running:
      workspace.running &&
      (workspace.status === "checking" ||
        workspace.status === "running" ||
        workspace.lastRun?.state === "running"),
    checking: workspace.status === "checking",
    edited: workspace.edited,
    refusal: workspace.refusedErrors > 0 ? workspace.refusedRun : null,
    checked: workspace.checkedSummary,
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
  const cut = reminder.lastIndexOf(" · ");
  const last = cut < 0 ? reminder : reminder.slice(cut + 3);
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
