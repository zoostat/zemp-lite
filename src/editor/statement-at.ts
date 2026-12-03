// The statement a line of the script belongs to (release 0.3.2, step 4; open decision #255),
// for the run key, which stands on the cursor's line where that line is a statement's and on
// no blank line or comment; and what the key says it will run.

/** A statement of the script: the line it begins on and the line it ends on, counted from 1. */
export interface Lines {
  line: number;
  end: number;
}

/**
 * The statement the line is of, or none. `ranges` are the statements of the script as the
 * engine reads it; until it has read the script as it stands (`null`), a line is taken as a
 * statement of its own where it holds something that is not a comment.
 */
export function statementAt(
  ranges: readonly Lines[] | null,
  text: readonly string[],
  line: number,
): Lines | null {
  const written = (text[line - 1] ?? "").trim();
  if (written === "" || written.startsWith("//")) return null;
  if (ranges === null) return { line, end: line };
  const found = ranges.find((one) => one.line <= line && line <= one.end);
  return found === undefined ? null : { line: found.line, end: found.end };
}

/**
 * Where the cursor goes after the statement on a line has been run (release 0.3.2, step 5;
 * open decision #257): the line the next statement begins on, past blank lines and comments,
 * so that the keys pressed again and again run a script one statement at a time; `null` on
 * the last statement, where the cursor stays. On a line that is no statement's, the statement
 * run is the last one before it, and the next is the first after the line.
 */
export function nextStatement(
  ranges: readonly Lines[] | null,
  text: readonly string[],
  line: number,
): number | null {
  if (ranges !== null) {
    const here = ranges.find((one) => one.line <= line && line <= one.end);
    const after = here === undefined ? line : here.end;
    const next = ranges
      .filter((one) => one.line > after)
      .reduce<number | null>(
        (least, one) => (least === null ? one.line : Math.min(least, one.line)),
        null,
      );
    return next;
  }
  // Until the engine has read the script as it stands: the next line that holds something
  // which is not a comment.
  for (let at = line + 1; at <= text.length; at += 1) {
    const written = (text[at - 1] ?? "").trim();
    if (written !== "" && !written.startsWith("//")) return at;
  }
  return null;
}

/**
 * Where the cursor goes after the script's last statement is run alone (open decision #257,
 * as amended on 3 December 2026): the line under the statement, which is added where there is
 * none or where something is written on it, and gone to as it is where it is empty. `null`
 * where the line is in no statement (an empty line, a comment): nothing ran, and nothing moves.
 */
export function afterLast(
  ranges: readonly Lines[] | null,
  text: readonly string[],
  line: number,
): { line: number; add: boolean } | null {
  const here = statementAt(ranges, text, line);
  if (here === null) return null;
  const under = here.end + 1;
  const empty = under <= text.length && (text[under - 1] ?? "").trim() === "";
  return { line: under, add: !empty };
}

/** Lines as a sentence names them: "line 4", "lines 1 and 3", "lines 1, 2 and 5". */
export function named(lines: readonly number[]): string {
  if (lines.length === 1) return `line ${lines[0]}`;
  return `lines ${lines.slice(0, -1).join(", ")} and ${lines.at(-1)}`;
}

/**
 * What resting on the run key says the key runs: the statement, by its line or its lines,
 * and, where the engine has said which statements it reads, those first, by their lines.
 */
export function runs(statement: Lines, first: readonly number[] | null): string {
  const own =
    statement.end > statement.line
      ? `lines ${statement.line} to ${statement.end}`
      : `line ${statement.line}`;
  if (first === null || first.length === 0) return `Runs ${own}.`;
  return `Runs ${own}; first, ${first.length === 1 ? "the statement" : "the statements"} it reads (${named(first)}).`;
}
