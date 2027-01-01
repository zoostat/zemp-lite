// A replication package opened as a project (release 0.5, step 30; open decision #117).
//
// `zeff export replication` writes a package: a zip with the project file, the scripts and
// functions, the data, a first page (`REPLICATION.md`) and, in the engine's own folder, the
// record of its author's latest run of each script, the data manifest and the files of the
// data roots it brought. `zeff verify` unpacks it into a folder and runs it again. Here it
// is unpacked into a new project of this browser, to the same files, so that **Verify** has
// what the engine needs.
//
// A zip is a package where it has that first page at its top and the record of a run: the
// engine calls a zip with no record no package either. Of the engine's own folder a package
// brings three kinds of file and no other, and no other is taken from one: a cache or a lock
// planted in a zip would be believed by the next run.
import { RECORD, RUNS, isRun } from "./runs-kept";

/** The first page of a package, at its top: the engine's name for it. */
export const FIRST_PAGE = "REPLICATION.md";
/** The engine's data manifest, in its own folder. */
const DATA_MANIFEST = ".zeff/data.json";
/** The files of the data roots a package brought, in the engine's own folder. */
const ROOTS = ".zeff/roots/";
/** What the interface notes of a package it opened, in its own folder of the project. */
export const PACKAGE = ".zemp/package.json";

/** The run a path names as its record, `.zeff/runs/<run>/run.json`, or `null`. */
function recordedRun(path: string): string | null {
  const parts = path.split("/");
  if (parts.length !== 4 || `${parts[0]}/${parts[1]}` !== RUNS || parts[3] !== RECORD) return null;
  const run = parts[2] ?? "";
  return isRun(run) ? run : null;
}

/** Whether a file of the engine's own folder is one a package brings. */
export const broughtByPackage = (path: string): boolean =>
  path === DATA_MANIFEST ||
  (path.startsWith(ROOTS) && path.length > ROOTS.length) ||
  recordedRun(path) !== null;

/** The runs a package holds the records of, by their names, in order. */
export const runsOf = (paths: readonly string[]): string[] =>
  paths
    .map(recordedRun)
    .filter((run): run is string => run !== null)
    .sort();

/** Whether the files at a zip's top are a replication package's. */
export const isPackage = (paths: readonly string[]): boolean =>
  paths.includes(FIRST_PAGE) && runsOf(paths).length > 0;

/**
 * What the interface notes of a package it opened: the zip's name, the runs whose records
 * are the author's (later runs in this browser are the reader's own), and whether its first
 * page has been shown, which it is once, when the project is first opened.
 */
export interface OpenedPackage {
  file: string;
  runs: string[];
  shown: boolean;
  /**
   * The package came as a study of the example projects (release 0.5, step 41; open decision
   * #433): the study's own files lay beside the record, and its first page was not shown when
   * the project was first opened. Not written for any other package.
   */
  study?: true;
}

export const writeOpened = (opened: OpenedPackage): string =>
  `${JSON.stringify({ version: 1, ...opened }, null, 2)}\n`;

/** The note as a project keeps it, or `null` where it has none that can be read. */
export function readOpened(text: string | null): OpenedPackage | null {
  if (text === null) return null;
  try {
    const held = JSON.parse(text) as unknown;
    if (typeof held !== "object" || held === null || Array.isArray(held)) return null;
    const { file, runs, shown, study } = held as Record<string, unknown>;
    if (typeof file !== "string" || !Array.isArray(runs)) return null;
    return {
      file,
      runs: runs.filter((run): run is string => typeof run === "string" && isRun(run)),
      shown: shown === true,
      ...(study === true ? { study: true as const } : {}),
    };
  } catch {
    return null;
  }
}
