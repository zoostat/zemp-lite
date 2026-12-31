// Past runs (release 0.5, step 25; open decision #247, K7): the runs the engine has recorded
// in the project, as a list a reader chooses from. The engine reads its own records, as `zeff
// runs list`, `zeff runs show` and `zeff runs diff` read them, and says what it finds in its
// own words; here are only the words of a row of the list, which are made of what the engine
// gives, and the parts of what a run printed, laid under the statements that printed them.
import type { RunShown, RunsListed, StatementKept } from "../engine/messages";
import { took } from "../output/run";

/** A run of the list, in the words of its row. */
export interface PastRun {
  /** The run's name, which is its folder's: `2026-12-31T14-03-22`. */
  name: string;
  script: string;
  /** When it began: `31 December at 14:03:22`, or that it had no clock. */
  began: string;
  /** How it went: `6 statements, 1 warning`, and how it ended where that was not at its end. */
  went: string;
  /** How long it took, or nothing where the record does not say. */
  took: string;
  /** The engine that ran it: `Zeff 0.11.0`. */
  engine: string;
  /** Whether what it printed is still kept. */
  output: boolean;
  /** The run before it of the same script, by its name, or `null` where there is none. */
  before: string | null;
}

/** What is open over the list: a run's record, what it printed, or two runs compared. */
export type PastView =
  | { kind: "record"; run: PastRun; text: string }
  | { kind: "output"; run: PastRun; parts: PrintedPart[]; whole: boolean }
  | { kind: "compared"; first: PastRun; second: PastRun; text: string };

/** The window of Past runs as it stands. */
export interface PastRunsWindow {
  /** Whether the list is still being read. */
  reading: boolean;
  runs: PastRun[];
  /** The run chosen, by its name. */
  chosen: string | null;
  view: PastView | null;
  /** Whether the engine is being asked for a view. */
  asking: boolean;
  /** What went wrong, in the engine's words, or nothing. */
  problem: string;
}

const many = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`;

/** The runs of a list, the latest first, each in the words of its row. */
export function pastRunsOf(listed: RunsListed): PastRun[] {
  const runs = listed.list.runs;
  return runs.map((run, at) => {
    const more = listed.more.find((one) => one.run === run.run);
    const statements =
      run.statements === null
        ? ""
        : run.ran === null || run.ran === run.statements
          ? many(run.statements, "statement")
          : `${run.ran} of ${many(run.statements, "statement")}`;
    const parts = [
      statements,
      (more?.warnings ?? 0) > 0 ? many(more?.warnings ?? 0, "warning") : "",
      (more?.errors ?? 0) > 0 ? many(more?.errors ?? 0, "error") : "",
      // How it ended is the engine's own words: `stopped at line 4 (Z0402)`.
      run.ended === "at its end" ? "" : run.ended,
    ];
    return {
      name: run.run,
      script: run.script,
      began: more?.began ?? "with no clock",
      went: parts.filter((part) => part !== "").join(", "),
      took: run.duration_us === null ? "" : took(run.duration_us / 1000),
      engine: `Zeff ${run.engine}`,
      output: more?.output === true,
      before: runs.slice(at + 1).find((other) => other.script === run.script)?.run ?? null,
    };
  });
}

/** Why a run cannot be compared, or nothing where it can. */
export function compareWhy(run: PastRun | null): string {
  if (run === null) return "Choose a run first";
  return run.before === null ? `There is no earlier run of ${run.script} to compare with` : "";
}

/** Why a run's output cannot be opened, or nothing where it can. */
export function outputWhy(run: PastRun | null): string {
  if (run === null) return "Choose a run first";
  return run.output
    ? ""
    : `A later run of ${run.script} took its place, and the engine keeps what the last run printed`;
}

/** A statement of a run with what it printed and said under it. */
export interface PrintedPart {
  /** Where the statement stood: `line 5`, `lines 5 to 7`. */
  at: string;
  /** The statement's own text, where the script stands as it stood at the run. */
  source: string | null;
  printed: string;
  said: string;
  /** Whether the run reached the statement. */
  ran: boolean;
}

const where = (statement: StatementKept): string =>
  statement.end_line > statement.line
    ? `lines ${statement.line} to ${statement.end_line}`
    : `line ${statement.line}`;

/**
 * What a run printed, statement by statement. With the script's text, every statement with
 * its own lines, as the script's page has them; without it (the script has changed since),
 * only the statements that printed or said something, each named by the lines it had.
 */
export function printedParts(shown: RunShown): PrintedPart[] {
  if (!shown.ok || shown.output === null) return [];
  const lines = shown.script_text?.split("\n") ?? null;
  const parts = shown.output.statements.map((statement) => ({
    at: where(statement),
    source: lines === null ? null : lines.slice(statement.line - 1, statement.end_line).join("\n"),
    printed: statement.stdout,
    said: statement.stderr,
    ran: statement.ran,
  }));
  return lines === null ? parts.filter((part) => part.printed !== "" || part.said !== "") : parts;
}
