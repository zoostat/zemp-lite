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
// just checked, and a run that was stopped. Beside it the bar has a button for the run's
// error or its warnings, which goes to the line; the export; and the engine.
import { counted } from "../margin/notes";
import { blocks, said, took, type Run, type Said } from "../output/run";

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

/** Where a button of the bar goes: a line of a script, with the words the button says. */
export interface FootLink {
  words: string;
  script: string;
  line: number | null;
}

/** What a run said of a kind, in the order of the script, each with the line it speaks of. */
function saidOf(run: Run, kind: Said["kind"]): Said[] {
  return blocks(run).flatMap((block) =>
    block.said
      .filter((one) => one.kind === kind)
      .map((one) => ({ ...one, line: one.line ?? block.line })),
  );
}

/**
 * The error the bar has a button for: the one a run stopped at, or the first the check
 * found; its code on the button, and the line it goes to. None while the script has been
 * edited since, or while anything runs.
 */
export function footError(input: Footed): FootLink | null {
  if (input.running) return null;
  const run = input.refusal ?? (input.edited || input.checked !== null ? null : input.run);
  if (run === null || (input.refusal === null && run.state !== "failed")) return null;
  const error = saidOf(run, "error")[0];
  if (error === undefined) return null;
  return {
    words: error.code === null ? "Error" : `Error ${error.code}`,
    script: run.script,
    line: error.line,
  };
}

/**
 * The warnings the bar has a button for: how many the last run gave, and the line of the
 * first. None where the run gave none, while the script has been edited since it, while
 * anything runs, and where the bar has an error to go to instead.
 */
export function footWarnings(input: Footed): FootLink | null {
  const { run } = input;
  if (input.running || run === null || run.checkOnly || input.edited) return null;
  if (footError(input) !== null) return null;
  const all = saidOf(run, "warning");
  const first = all[0];
  if (first === undefined) return null;
  return {
    words: `${counted(all.length)} warning${all.length === 1 ? "" : "s"}`,
    script: run.script,
    line: first.line,
  };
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
