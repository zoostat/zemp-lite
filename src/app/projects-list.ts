// What the projects screen says of each project, in words (release 0.3.1, step 12a; open
// decision #245: the projects as a table): how its last run went, its size, how many scripts
// it has and their names, which rows a filter keeps, and the space the browser says the site
// uses.
import type { Ran } from "../project/projects";

/** How a project's last run went, as its row says it: the words, and the colour they are in. */
export interface RunState {
  tone: "ok" | "warning" | "error" | "none";
  words: string;
}

const counted = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;

/**
 * How a project's last run went, from the record kept of it: its errors where it gave any,
 * its warnings where it gave those alone, "clean" where it gave neither, and "not run" where
 * this browser remembers no run.
 */
export function lastRun(ran: Ran | null): RunState {
  if (ran === null) return { tone: "none", words: "not run" };
  if (ran.errors > 0) return { tone: "error", words: counted(ran.errors, "error") };
  if (ran.warnings > 0) return { tone: "warning", words: counted(ran.warnings, "warning") };
  return { tone: "ok", words: "clean" };
}

/**
 * A size as a row writes it: megabytes to one decimal from a million bytes ("1.9 MB"), as the
 * other screens write them; whole kilobytes under that ("412 kB", never less than 1); bytes
 * under a thousand.
 */
export function sizeOf(bytes: number): string {
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(1)} GB`;
  if (bytes >= 999_500) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 1_000)} kB`;
  return counted(bytes, "byte");
}

/** The records of runs the projects of a browser keep (`Projects.pastRuns`). */
export interface PastRuns {
  runs: number;
  projects: number;
  bytes: number;
}

/**
 * The row **Past runs** of Settings, in words (release 0.5, step 24): while they are counted
 * (`undefined`), where there is no storage to count in (`null`) or no run, and the figure,
 * "the records of 12 runs in 3 projects, 480 kB".
 */
export function pastRunsWords(past: PastRuns | null | undefined): string {
  if (past === undefined) return "being counted";
  if (past === null || past.runs === 0) return "none";
  return `the records of ${counted(past.runs, "run")} in ${counted(past.projects, "project")}, ${sizeOf(past.bytes)}`;
}

/** What Settings says once the records are cleared: "The records of 12 runs were cleared." */
export function clearedWords(runs: number): string {
  if (runs === 0) return "There was no record to clear.";
  return runs === 1
    ? "The record of 1 run was cleared."
    : `The records of ${counted(runs, "run")} were cleared.`;
}

/** The name of a script, without the folders above it. */
const named = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/**
 * How many scripts a project has, as its row says it under the project's name (release 0.5,
 * step 9; open decision #476, point 1): "3 Zeff scripts", "1 Zeff script", "no script".
 */
export function scriptsCount(scripts: string[]): string {
  return scripts.length === 0 ? "no script" : counted(scripts.length, "Zeff script");
}

/** The names of a project's scripts, all of them, which show when the pointer rests on its row. */
export function scriptNames(scripts: string[]): string {
  return scripts.map(named).join(", ");
}

/**
 * The rows a filter keeps: those whose name, or the name of one of whose scripts, holds what
 * was typed, whatever the capitals; every row where nothing is typed. Their order is kept.
 */
export function filtered<Row extends { name: string; scripts: string[] }>(
  rows: Row[],
  typed: string,
): Row[] {
  const wanted = typed.trim().toLowerCase();
  if (wanted === "") return rows;
  return rows.filter((row) =>
    [row.name, ...row.scripts.map(named)].some((word) => word.toLowerCase().includes(wanted)),
  );
}

/** What a browser says of the space a site uses (`navigator.storage.estimate()`). */
export interface Estimate {
  usage?: number;
  quota?: number;
}

/**
 * The space the browser says the site uses, in words, and its share of what the browser
 * allows, from 0 to 1, where it says that too. None where the browser gives no number: the
 * screen then leaves the space out.
 */
export function usedOf(
  estimate: Estimate | null | undefined,
): { words: string; share: number | null } | null {
  const usage = estimate?.usage;
  if (typeof usage !== "number" || !Number.isFinite(usage) || usage < 0) return null;
  const quota = estimate?.quota;
  const share =
    typeof quota === "number" && Number.isFinite(quota) && quota > 0
      ? Math.min(1, usage / quota)
      : null;
  return { words: `${sizeOf(usage)} used`, share };
}

/**
 * How long Settings waits for the space used before it says that the browser does not say: a
 * little longer than the keeper is given to answer, which is asked first (`offline.svelte.ts`).
 */
export const SPACE_WAIT = 6000;

/**
 * The row **Space used** of Settings, in words (release 0.5, step 14a): while the browser is
 * asked (`undefined`), where it gives no figure (`null`), and the figure. The row stands from
 * the first drawing, so that nothing under it moves when the figure comes.
 */
export function spaceWords(used: ReturnType<typeof usedOf> | undefined): string {
  if (used === undefined) return "being measured";
  if (used === null) return "this browser does not say";
  const size = used.words.replace(/ used$/, "");
  if (used.share === null) return size;
  return `${size}, ${Math.max(1, Math.round(used.share * 100))} per cent of what this browser allows the site`;
}
