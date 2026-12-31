// The notes of the margin editor (open decision #174; its design, section 7.3): one line
// beside each statement saying what it made and how large it is, and no more. Every word and
// number in a note is the engine's: the name a `let` binds, the type the engine names, a
// frame's rows and variables, the head of what the statement printed, the codes of what it
// said. The interface adds the state of the result (running, waiting, edited, failed) in words.
import { headOf, isPlot } from "../output/printed-head";
import { boundPlots, said, type Run } from "../output/run";
import { headingOf } from "./heading";
import type { Mark } from "./stale";

/** A word on a note: a warning's or an error's code, or the state of the result. */
export interface Tag {
  text: string;
  kind: "warning" | "error" | "state";
  /** Said on resting over the word: why a result is stale, as the engine gives it. */
  title?: string;
}

export interface Note {
  /** The line the statement begins on, counted from 1: the row the note stands on. */
  line: number;
  /** The name it binds, or the verb of a statement that is not a `let`. */
  main: string;
  /** The type the engine names, and the size where the engine gives one. */
  sub: string;
  /**
   * What heads the statement's result when it is unfolded (release 0.3.2, step 2; open
   * decision #255): the name bound, else the function called last, else the statement itself;
   * never what it printed (`heading.ts`).
   */
  heading: string;
  tags: Tag[];
  state: "fresh" | "running" | "waiting" | "failed" | "not run" | "edited" | "stale";
  /** Whether it has an output to unfold: something printed or said. */
  opens: boolean;
  /**
   * The place that shows what it made at length: Plots for a plot, and Data for a frame a
   * `let` binds (release 0.3.1, step 6c; open decision #245); none for anything else.
   */
  place: "plots" | "data" | null;
}

/**
 * A whole number as the engine writes one, its thousands set apart by commas ("18,412"), so
 * that a note reads as the engine's print does.
 */
export function counted(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** The first line of a text, its end trimmed. */
/**
 * The type of a result and its facts as one line (release 0.5, step 10; open decision #476,
 * point 3: no raised dot): a size follows its type after a space ("Frame 1,200 × 9"), and
 * what is no figure after a comma ("Table, by female").
 */
function factsOf(parts: string[]): string {
  return parts
    .filter((part) => part !== "")
    .reduce(
      (said, part) => (said === "" ? part : `${said}${/^\d/.test(part) ? " " : ", "}${part}`),
      "",
    );
}

const firstLine = (text: string) => (text.split("\n")[0] ?? "").trimEnd();

/**
 * The notes of a run, one for each statement of its text, in order. `marked` gives, by the
 * line a statement began on in the run's text, how its result stands to the script as it is
 * now (`src/margin/stale.ts`); a result a run of less than the script kept carries its own mark.
 */
export function notesOf(
  run: Run,
  marked: ReadonlyMap<number, { mark: Mark; sure?: true; why?: string }> = new Map(),
): Note[] {
  const ranges = (run.ranges ?? []).filter((range) => range.kind === "statement");
  const ended = run.state !== "running";
  // The plots bound with `let` that are drawn where they are bound.
  const drawn = boundPlots(run);
  // The text of each statement as it ran, for the heading of its result.
  const lines = run.text.split("\n");
  return ranges.map((range) => {
    const event = run.statements.find((one) => one.line === range.line);
    const info = run.info.find((one) => one.line === range.line);
    const printed = info?.stdout ?? event?.printed ?? "";
    const spoken = info?.stderr ?? event?.saidRaw ?? "";
    const type = info?.type ?? null;
    const bound = printed === "" && drawn.has(range.line);

    let state: Note["state"] = "fresh";
    if (event?.state === "running") state = "running";
    else if (event?.state === "failed") state = "failed";
    else if (event === undefined) state = ended ? "not run" : "waiting";
    // The engine's own word of a result of the recorded run stands in place of the mark a
    // run of less than the script left on it (release 0.5, step 27).
    const lived = ended ? marked.get(range.line) : undefined;
    const sure = lived?.sure === true && event !== undefined;
    if (event !== undefined && event.state === "done" && event.mark !== undefined && !sure) {
      state = event.mark;
    }
    const live = lived?.mark;
    if (live !== undefined && live !== "fresh" && state !== "edited") state = live;
    // A run of less than the script that stopped before a statement it was asked for.
    const failed = run.statements.find((one) => one.state === "failed" && one.mark === undefined);
    const asked = run.partial?.includes(range.line) ?? false;
    const stopped =
      ended &&
      asked &&
      failed !== undefined &&
      failed.line < range.line &&
      (event === undefined || event.mark !== undefined);

    let main = "";
    let sub = "";
    if (info?.name != null) {
      main = info.name;
      // The type and the dimensions the engine gives (Zemp Specification, section 5: `wages
      // Frame 15,571 × 13`, `m3 RegFit, N 15,366`): a frame's or a table's rows and
      // columns, and the observations of a fit or a test. They are the engine's own facts of
      // the result (open decision #175, C5), never counted here.
      const size =
        info.frame !== null
          ? `${counted(info.frame.rows)} × ${counted(info.frame.variables)}`
          : info.rows !== null && info.columns !== null
            ? `${counted(info.rows)} × ${counted(info.columns)}`
            : info.n !== null
              ? `N ${counted(info.n)}`
              : "";
      sub = factsOf([type ?? (info.frame !== null ? "Frame" : ""), size]);
    } else if (printed !== "") {
      const first = firstLine(printed);
      const head = headOf(first);
      if (head !== null) {
        main = head.name;
        sub = factsOf([type ?? "", head.rest]);
      } else {
        main = first;
        sub = type ?? "";
      }
    } else if (type !== null && type !== "Nothing") {
      main = type;
    }
    if (event?.pass) {
      const passes = event.pass.of ?? event.pass.pass;
      sub = [sub, `${counted(passes)} pass${passes === 1 ? "" : "es"}`]
        .filter((part) => part !== "")
        .join(", ");
    }

    const tags: Tag[] = [];
    for (const one of said(spoken)) {
      if ((one.kind === "warning" || one.kind === "error") && one.code !== null) {
        if (!tags.some((tag) => tag.text === one.code))
          tags.push({ text: one.code, kind: one.kind });
      }
    }
    const words: Partial<Record<Note["state"], string>> = {
      running: "running…",
      waiting: "waiting",
      failed: "failed",
      "not run": "not run",
      edited: "edited, not run",
      stale: "stale",
    };
    if (stopped) {
      state = "not run";
      tags.push({ text: `not run, line ${failed.line} failed`, kind: "state" });
    } else {
      const word = words[state];
      const why = state === "stale" ? lived?.why : undefined;
      if (word !== undefined) {
        tags.push({ text: word, kind: "state", ...(why === undefined ? {} : { title: why }) });
      }
    }

    return {
      line: range.line,
      main,
      sub,
      heading: headingOf(
        lines.slice(range.line - 1, Math.max(range.line, range.end)).join("\n"),
        info?.name ?? null,
      ),
      tags,
      state,
      // A plot bound with `let` prints nothing, and opens to its figure.
      opens: printed !== "" || spoken !== "" || (event?.passes.length ?? 0) > 0 || bound,
      // A result of an earlier run, laid out from the project's record, has nothing in Plots
      // or in Data: the engine has neither its plot nor its frame in memory.
      place:
        run.earlier !== undefined
          ? null
          : isPlot(printed) || bound
            ? "plots"
            : info?.name != null && info.frame !== null
              ? "data"
              : null,
    };
  });
}
