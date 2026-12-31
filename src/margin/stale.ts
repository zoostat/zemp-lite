// Which results on the page are still the script's (the margin editor's design, 7.8 and 7.9).
// A result is fresh when the engine would reuse it for the script as it stands.
//
// From release 0.5 (step 27; C3 of #175, with the cache of Zeff 0.11.0) the engine says so
// itself, for the results of a script's last recorded run: asked of the script as it stands,
// it gives each statement with the statement of that run it was, whether its result still
// stands, and why not (`stood`, below). So a result that does not rest on what changed stays
// fresh though it lies below the change, and one that rests on a changed file, function or
// seed is marked though the script's own text is as it was.
//
// A result the engine does not have in that record is marked by the older rule (`marks`): a
// result of a statement run alone since, which the engine does not record, and every result
// until the engine has been given the project's files and has answered. That rule is the safe
// one: a statement whose own text changed is `edited`; every result below the first statement
// that changed is `stale`, keeping its last value; every result above it is fresh. Too many
// marked is safe; too few is not.
import type { Ranged, Standing, StandingReason, StatementStanding } from "../engine/messages";
import type { Run, Statement } from "../output/run";
import { lineMap, placeOf } from "./follow";

export type Mark = "fresh" | "edited" | "stale";

/**
 * How one result of the page stands to the script as it is now: its mark; the line its
 * statement now begins on, or `null` where the statement is gone; where the engine gave the
 * mark, `sure`, and for a result that no longer stands, `why` in words.
 */
export interface Stood {
  mark: Mark;
  line: number | null;
  why?: string;
  sure?: true;
}

/** A statement's text: its lines, from its first to its last. */
function textOf(lines: string[], range: Ranged): string {
  return lines.slice(range.line - 1, range.end).join("\n");
}

/**
 * For each statement of the run's text, by the line it began on there: its mark against the
 * script as it stands (`text`, whose statements the engine reads as `now`), and the line it now
 * begins on, or `null` where its first line is gone.
 */
export function marks(
  run: Pick<Run, "text" | "ranges">,
  text: string,
  now: readonly Ranged[],
): Map<number, Stood> {
  const before = (run.ranges ?? []).filter((range) => range.kind === "statement");
  const statements = now.filter((range) => range.kind === "statement");
  const map = lineMap(run.text, text);
  const oldLines = run.text.split("\n");
  const newLines = text.split("\n");
  const found = new Map<number, Stood>();
  const starts = new Set(statements.map((one) => one.line));
  // Every result at or below this line is stale: the line below a statement that changed or
  // was added, or the line a statement taken out stood before.
  let boundary = Infinity;
  for (const range of before) {
    // Where its first line changed, it is placed by the nearest kept line above it, where a
    // statement of the script as it stands begins there.
    let line = placeOf(map, range.line, newLines.length);
    if (line !== null && !map.has(range.line) && !starts.has(line)) line = null;
    const there = line === null ? undefined : statements.find((one) => one.line === line);
    const same = there !== undefined && textOf(oldLines, range) === textOf(newLines, there);
    if (line === null) {
      // Taken out: what stood after it is below it.
      const after = [...map.entries()].filter(([old]) => old > range.end).map(([, at]) => at);
      boundary = Math.min(boundary, after.length > 0 ? Math.min(...after) : newLines.length + 1);
    } else if (!same) {
      boundary = Math.min(boundary, (there?.end ?? line) + 1);
    }
    found.set(range.line, { mark: same ? "fresh" : "edited", line });
  }
  // A statement of the script as it stands that is none of the run's: added.
  const placed = new Set([...found.values()].map((one) => one.line));
  for (const range of statements) {
    if (!placed.has(range.line)) boundary = Math.min(boundary, range.end + 1);
  }
  for (const [key, value] of found) {
    if (value.mark === "fresh" && value.line !== null && value.line >= boundary) {
      found.set(key, { mark: "stale", line: value.line });
    }
  }
  return found;
}

/**
 * The page after a run of less than the script (`partial`, whose text is the script as it
 * stands and whose ranges are all of its statements): the results it made, and every other
 * result of the page before (`previous`) kept, moved to the line its statement now begins on,
 * and marked as `marks` has it, an earlier mark kept. A result whose statement is gone is gone.
 */
export function merged(previous: Run, partial: Run): Run {
  const ran = new Set(partial.statements.map((one) => one.line));
  const marked = marks(previous, partial.text, partial.ranges ?? []);
  const carried: Statement[] = [];
  for (const statement of previous.statements) {
    const at = marked.get(statement.line);
    if (at === undefined || at.line === null || ran.has(at.line)) continue;
    const mark = at.mark === "fresh" ? statement.mark : at.mark;
    carried.push({ ...statement, line: at.line, ...(mark === undefined ? {} : { mark }) });
  }
  const info = [
    ...partial.info,
    ...previous.info.flatMap((one) => {
      const at = marked.get(one.line);
      if (at === undefined || at.line === null || ran.has(at.line)) return [];
      return [{ ...one, line: at.line, end: at.line + (one.end - one.line) }];
    }),
  ].sort((a, b) => a.line - b.line);
  return {
    ...partial,
    statements: [...partial.statements, ...carried].sort((a, b) => a.line - b.line),
    info,
  };
}

/** Words joined as a list is said: "a", "a and b", "a, b and c". */
function listed(words: string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/**
 * Why a result no longer stands, in words, from the engine's reasons (open decision #175, C3):
 * "reads m2, edited at line 15". `all` are the statements of the script as the engine judged
 * them, for what is to be said of a statement another one reads.
 */
export function whyOf(
  reasons: readonly StandingReason[],
  all: readonly StatementStanding[],
): string {
  const said: string[] = [];
  const reads: string[] = [];
  for (const reason of reasons) {
    if (reason.what === "reads") {
      const maker = all.find((one) => one.line === reason.line);
      const edited = maker?.reasons.some((one) => one.what === "statement") ?? false;
      const name = reason.name ?? "a result";
      reads.push(`${name}, ${edited ? "edited" : "stale"} at line ${reason.line}`);
    } else if (reason.what === "file") {
      said.push(`${reason.path} has changed since it ran`);
    } else if (reason.what === "function") {
      said.push(`the function ${reason.name} has changed since it ran`);
    } else if (reason.what === "seed") {
      said.push("the seed, or the statements that draw before it, have changed");
    } else if (reason.what === "meaning") {
      said.push("a name in it now stands for something else");
    } else if (reason.what === "project") {
      said.push("the code of the project has changed since it ran");
    } else if (reason.what === "setting") {
      said.push("it ran under another engine or edition");
    }
  }
  if (reads.length > 0) said.unshift(`reads ${listed(reads)}`);
  return said.join(", ");
}

/**
 * How each result of the page stands to the script as it is now, by the engine's answer where
 * it has one (release 0.5, step 27). `standing` is the engine's judgement of the script as it
 * stands against its last recorded output; `null`, or one whose text did not check, leaves
 * every result to `marks`.
 *
 * A result of the recorded run (its statement has `of`, the run it is from, and counts as
 * `statement` there) is found by the statement the engine says it now is, so that it is
 * placed and marked by the engine alone: fresh where it stands; `edited` where its own
 * statement is what changed; `stale` otherwise, with the engine's reason. One the engine
 * finds no statement for was edited past knowing or taken out, and keeps the place `marks`
 * gives it, never as fresh, unless a result the engine placed stands there already.
 *
 * Every other result is marked by `marks`, against the text the page's run was of.
 */
export function stood(
  run: Pick<Run, "text" | "ranges" | "statements">,
  text: string,
  now: readonly Ranged[],
  standing: Standing | null,
): Map<number, Stood> {
  const found = marks(run, text, now);
  if (standing === null || !standing.checked) return found;
  const key = (of: string, index: number) => `${of} ${index}`;
  const byWas = new Map<string, StatementStanding>();
  for (const one of standing.statements) {
    if (one.was !== null && one.was.run !== null) byWas.set(key(one.was.run, one.was.index), one);
  }
  const ours = run.statements.filter((one) => one.of !== undefined);
  // The lines of the script as it stands that a result of the recorded run is placed on.
  const taken = new Set<number>();
  const lost: Statement[] = [];
  for (const statement of ours) {
    const judged = byWas.get(key(statement.of?.run ?? "", statement.statement));
    if (judged === undefined) {
      lost.push(statement);
      continue;
    }
    taken.add(judged.line);
    if (judged.stands) {
      found.set(statement.line, { mark: "fresh", line: judged.line, sure: true });
      continue;
    }
    const edited = judged.reasons.some((one) => one.what === "statement");
    const why = whyOf(judged.reasons, standing.statements);
    found.set(statement.line, {
      mark: edited ? "edited" : "stale",
      line: judged.line,
      sure: true,
      ...(why === "" ? {} : { why }),
    });
  }
  for (const statement of lost) {
    const placed = found.get(statement.line);
    if (placed === undefined || placed.line === null || taken.has(placed.line)) {
      found.set(statement.line, { mark: "edited", line: null, sure: true });
    } else {
      found.set(statement.line, {
        mark: placed.mark === "stale" ? "stale" : "edited",
        line: placed.line,
        sure: true,
      });
    }
  }
  // A result that is not of the recorded run keeps the place `marks` gave it, unless a
  // result the engine placed now stands on that line: one line has one result.
  for (const statement of run.statements) {
    if (statement.of !== undefined) continue;
    const placed = found.get(statement.line);
    if (placed !== undefined && placed.line !== null && taken.has(placed.line)) {
      found.set(statement.line, { ...placed, line: null });
    }
  }
  return found;
}
