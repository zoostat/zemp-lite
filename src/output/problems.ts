// What a run says of the lines of its script (release 0.4, step 13; open decision #377, rule 4,
// and the owner's answer of 13 December 2026, "Yes, red line too"): the error that stopped it
// at a statement, red on the statement's line, and each warning a statement gave, amber on
// its line. The check's errors and warnings are the check's own (`src/editor/errors.ts`).
import { errorsOf, type LineError } from "../editor/errors";
import { trailOf } from "../margin/trail";
import { said, type Run } from "./run";

/**
 * The errors and warnings a run gives the lines of `script`, in the order of its lines. An
 * error is placed by the engine's own record of it, at its exact place; a warning, which the
 * engine writes with its line alone, is placed on that line, or on its statement's first line
 * where the line it names is not one of the statement's (a warning raised in a module the
 * statement called). A warning has no place within its line, so nothing is underlined.
 */
export function runProblems(run: Run, script: string): LineError[] {
  const found: LineError[] = [];
  for (const statement of run.statements) {
    const info = run.info.find((one) => one.line === statement.line);
    const end = info?.end ?? statement.line;
    const record = info?.error;
    if (statement.state === "failed") {
      found.push(...ranError(record, statement.line, end, script, run.text));
    }
    for (const one of said(statement.saidRaw)) {
      if (one.kind !== "warning" || (one.file !== null && one.file !== script)) continue;
      const line =
        one.line !== null && one.line >= statement.line && one.line <= end
          ? one.line
          : statement.line;
      found.push({
        kind: "warning",
        line,
        from: 0,
        endLine: line,
        to: 0,
        code: one.code,
        message: one.sentence,
        label: "",
        help: one.help,
      });
    }
  }
  return found.sort((a, b) => a.line - b.line || a.from - b.from);
}

/** The code of the engine's word that a run was cancelled: the reader's doing, not the script's. */
const CANCELLED = "Z0705";

/**
 * The error that stopped a run at a statement, as it is shown on the statement's line: where
 * the engine places it on the statement's own lines in this script. None where it was raised
 * elsewhere (inside a function, in a pass of a loop, in another file: its block keeps the
 * trail of calls that leads there), and none for a cancelled run, which is no error of the
 * script; their blocks stay as they were.
 */
export function ranError(
  record: Record<string, unknown> | null | undefined,
  line: number,
  end: number,
  script: string,
  text: string,
): LineError[] {
  if (record === null || record === undefined) return [];
  if (record["code"] === CANCELLED || trailOf(record).length > 0) return [];
  return errorsOf([record], script, text).filter(
    (one) => one.line >= line && one.endLine <= Math.max(end, line),
  );
}
