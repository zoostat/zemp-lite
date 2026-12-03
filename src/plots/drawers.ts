// Which scripts of a project draw a plot (release 0.3.2, step 13; open decision #232, P6):
// said in the Plots place when the last run drew none. A script draws one where a statement
// of it calls a function that begins a plot (`plot`, `scatter`, `histogram`: those of the
// engine's plot package that are called on a frame or on a result, not on a plot) and does
// not hand the plot on to a file with `export` or `save`. It is read from the script as
// written; nothing is run.
import type { HelpIndex } from "../engine/messages";

/** The functions that begin a plot, by the engine's index: of its plot package, and not called on a plot. */
export function beginners(index: HelpIndex | null): Set<string> {
  const plot = index?.packages.find((one) => one.name === "plot");
  return new Set(
    (plot?.functions ?? [])
      .filter((one) => one.first !== null && one.first.type !== "Plot")
      .map((one) => one.name),
  );
}

/** A statement without its comments and without what stands between quotes. */
function code(statement: string): string {
  return statement.replace(/"(?:[^"\\\n]|\\.)*"/g, '""').replace(/\/\/[^\n]*/g, "");
}

/** Whether a statement, as written, ends in a plot that is drawn. */
export function drawsPlot(statement: string, begin: ReadonlySet<string>): boolean {
  const written = code(statement);
  const calls = [...written.matchAll(/([\p{L}_][\p{L}\p{N}_]*)\s*\(/gu)].map(
    (one) => one[1] as string,
  );
  if (!calls.some((name) => begin.has(name))) return false;
  // Handed on to a file, the statement's own value is no plot.
  return !/\.\s*(export|save)\s*\(/.test(written);
}

/** The scripts that draw a plot, of those given with their statements as written, in their order. */
export function drawers(
  scripts: readonly { path: string; statements: readonly string[] }[],
  begin: ReadonlySet<string>,
): string[] {
  if (begin.size === 0) return [];
  return scripts
    .filter((script) => script.statements.some((one) => drawsPlot(one, begin)))
    .map((script) => script.path);
}

/**
 * What the Plots place says of them, in a sentence: the scripts other than the one whose run
 * drew none; `""` where no other draws one.
 */
export function drawersLine(paths: readonly string[], ran: string | null): string {
  const named = paths.filter((path) => path !== ran).map((path) => path.split("/").pop() ?? path);
  if (named.length === 0) return "";
  const list =
    named.length === 1
      ? named[0]
      : `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`;
  return `In this project ${list} ${named.length === 1 ? "draws" : "draw"} plots.`;
}
