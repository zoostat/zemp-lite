// The engine's records of runs, kept in the project (release 0.5, step 24). A run of a script
// leaves in the engine's copy of the project what `zeff run` leaves in a project's folder:
// `.zeff/runs/<run>/run.json`, the record (seeds, warnings, the files read and written with
// their hashes), and `output.json` beside it, what each statement printed and said. The
// interface writes both through to the project the browser stores, so that they are there
// when the project is opened again, and the engine is given them back with the project's
// other files.
//
// The engine keeps one output a script, the last, and every record. Here the records are
// bounded: a project keeps those of its last runs, up to a number of runs and a room in
// bytes, and the oldest are let go first. What is let go is a run's own two files and
// nothing else: no file of the reader's lies under `.zeff/`, which a script cannot write
// into and the interface does not let a reader change, and a file there that is no run's is
// left where it is all the same.
import type { Entry } from "./folder";

/** The folder of the records, from the project's folder: the engine's own name for it. */
export const RUNS = ".zeff/runs";
/** The record of a run, in its folder. */
export const RECORD = "run.json";
/** What the run's statements printed and said, beside it. */
export const OUTPUT = "output.json";
/** The files of a run's folder that are the engine's. */
const FILES: readonly string[] = [RECORD, OUTPUT];

/** The most runs a project keeps the records of. */
export const MOST_RUNS = 200;
/** The most room the records of a project take, in bytes: 10 MB. */
export const MOST_BYTES = 10_000_000;

/** A run the project keeps a record of: its folder's name, and the bytes its files take. */
export interface KeptRun {
  name: string;
  bytes: number;
}

/** A run's name as the engine orders it: dated or not, the day and time, the number within the second. */
interface Named {
  dated: boolean;
  stem: string;
  number: number;
}

const DATED = /^(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2})(?:-(\d+))?$/;
const UNDATED = /^(undated)(?:-(\d+))?$/;

/**
 * A name of `.zeff/runs/` read as a run's: `2026-12-19T14-03-22`, `2026-12-19T14-03-22-2`,
 * `undated`, `undated-2`. `null` for any other name, which is no run's and is never touched.
 */
function named(name: string): Named | null {
  const dated = DATED.exec(name);
  const found = dated ?? UNDATED.exec(name);
  if (found === null) return null;
  const number = found[2] === undefined ? 1 : Number(found[2]);
  if (!Number.isSafeInteger(number)) return null;
  return { dated: dated !== null, stem: found[1] ?? "", number };
}

/** Whether a name of `.zeff/runs/` is a run's. */
export const isRun = (name: string): boolean => named(name) !== null;

/**
 * Runs in the engine's order, the first run first: by the day and the time they began and
 * then their number within the second, a run with no clock before every dated one
 * (`run_record::in_order`). A name that is no run's is left out.
 */
export function inOrder<T extends { name: string }>(runs: readonly T[]): T[] {
  return runs
    .map((run) => ({ run, as: named(run.name) }))
    .filter((one): one is { run: T; as: Named } => one.as !== null)
    .sort(
      (a, b) =>
        Number(a.as.dated) - Number(b.as.dated) ||
        (a.as.stem < b.as.stem ? -1 : a.as.stem > b.as.stem ? 1 : 0) ||
        a.as.number - b.as.number,
    )
    .map((one) => one.run);
}

/** Runs by their names, each with the bytes it takes: what `keepRecord` keeps up to date. */
export const sizesOf = (runs: readonly KeptRun[]): Map<string, number> =>
  new Map(runs.map((run) => [run.name, run.bytes]));

/** The bytes the records of some runs take. */
export const roomOf = (runs: readonly KeptRun[]): number =>
  runs.reduce((sum, run) => sum + run.bytes, 0);

/**
 * The runs to let go so that the project keeps no more than `most` runs and `bytes` bytes of
 * records: the oldest first, by the engine's order, as many as it takes. The run just
 * recorded, `latest`, is never among them, though the device's clock was set back and it
 * stands before others, or it alone is larger than the bound. Nor are the runs of `stay`:
 * the records a replication package brought are its author's, which **Verify** compares
 * with, and they are the oldest of the project (release 0.5, step 31). They take their room
 * of the bound all the same.
 */
export function toLetGo(
  runs: readonly KeptRun[],
  latest: string | null,
  most = MOST_RUNS,
  bytes = MOST_BYTES,
  stay: readonly string[] = [],
): string[] {
  const ordered = inOrder(runs);
  let count = ordered.length;
  let room = roomOf(ordered);
  const going: string[] = [];
  for (const run of ordered) {
    if (count <= most && room <= bytes) break;
    if (run.name === latest || stay.includes(run.name)) continue;
    going.push(run.name);
    count -= 1;
    room -= run.bytes;
  }
  return going;
}

/** The run a path of the engine's names, where it is a file of a run's own: `.zeff/runs/<run>/run.json`. */
export function runOf(path: string): string | null {
  const parts = path.split("/");
  if (parts.length !== 4 || `${parts[0]}/${parts[1]}` !== RUNS) return null;
  const [, , run = "", file = ""] = parts;
  return isRun(run) && FILES.includes(file) ? run : null;
}

/** A folder, as the keeping of records needs it. */
export interface RunsIn {
  list(path: string): Promise<Entry[]>;
  remove(path: string): Promise<void>;
}

/** One run a folder keeps, by its name; `null` where it keeps none of that name. */
export async function runKept(files: Pick<RunsIn, "list">, name: string): Promise<KeptRun | null> {
  if (!isRun(name)) return null;
  const entries = await files.list(`${RUNS}/${name}`);
  const own = entries.filter((entry) => entry.kind === "file" && FILES.includes(entry.name));
  if (own.length === 0) return null;
  return { name, bytes: own.reduce((sum, entry) => sum + entry.size, 0) };
}

/** The runs a folder keeps a record of, in the engine's order. */
export async function runsKept(files: Pick<RunsIn, "list">): Promise<KeptRun[]> {
  const runs: KeptRun[] = [];
  for (const entry of await files.list(RUNS)) {
    if (entry.kind !== "folder") continue;
    const run = await runKept(files, entry.name);
    if (run !== null) runs.push(run);
  }
  return inOrder(runs);
}

/**
 * Let one run go: its record and its output, and its folder where nothing else lies in it.
 * A name that is no run's is not touched.
 */
export async function letRunGo(files: RunsIn, name: string): Promise<void> {
  if (!isRun(name)) return;
  const folder = `${RUNS}/${name}`;
  for (const file of FILES) await files.remove(`${folder}/${file}`);
  if ((await files.list(folder)).length === 0) await files.remove(folder);
}

/**
 * Let every run of a folder go, but those of `stay` (a package's own records); how many
 * went and the bytes they took.
 */
export async function clearRuns(
  files: RunsIn,
  stay: readonly string[] = [],
): Promise<{ runs: number; bytes: number }> {
  const runs = (await runsKept(files)).filter((run) => !stay.includes(run.name));
  for (const run of runs) await letRunGo(files, run.name);
  return { runs: runs.length, bytes: roomOf(runs) };
}

/** The engine, as the keeping of a record needs it. */
export interface RecordFrom {
  read(path: string): Promise<Uint8Array | null>;
  remove(path: string): Promise<boolean>;
}

/** The project, as the keeping of a record needs it. */
export interface RecordIn extends RunsIn {
  write(path: string, bytes: Uint8Array): Promise<void>;
}

/**
 * The engine's name of the run a run's outcome was recorded as, from the files of its record
 * (`.zeff/runs/<name>/run.json`); `null` for a run that was not recorded.
 */
export function recordOf(outcome: { recorded?: readonly string[] }): string | null {
  for (const path of outcome.recorded ?? []) {
    const run = runOf(path);
    if (run !== null) return run;
  }
  return null;
}

/**
 * Keep the record of a run that has ended. `recorded` are the files of its record and
 * `letGo` what earlier runs printed that the engine let go, as the run's outcome names them;
 * `kept` is what the project kept before, by each run's name, and is brought up to date.
 * Each file recorded is read from the engine and written into the project, each let go is
 * removed from it, and then the bound is kept: the runs over it go from the project and from
 * the engine's copy alike. A path that is no file of a run's own is passed over. The names of
 * the runs that went for the bound.
 */
export async function keepRecord(
  recorded: readonly string[],
  letGo: readonly string[],
  engine: RecordFrom,
  project: RecordIn,
  kept: Map<string, number>,
  most = MOST_RUNS,
  bytes = MOST_BYTES,
  stay: readonly string[] = [],
): Promise<string[]> {
  const touched = new Set<string>();
  let latest: string | null = null;
  for (const path of recorded) {
    const run = runOf(path);
    if (run === null) continue;
    const read = await engine.read(path);
    if (read === null) continue;
    await project.write(path, read);
    touched.add(run);
    latest = run;
  }
  for (const path of letGo) {
    const run = runOf(path);
    if (run === null) continue;
    await project.remove(path);
    touched.add(run);
  }
  for (const name of touched) {
    const run = await runKept(project, name);
    if (run === null) kept.delete(name);
    else kept.set(name, run.bytes);
  }
  const going = toLetGo(
    [...kept].map(([name, size]) => ({ name, bytes: size })),
    latest,
    most,
    bytes,
    stay,
  );
  for (const name of going) {
    await letRunGo(project, name);
    await engine.remove(`${RUNS}/${name}`);
    kept.delete(name);
  }
  return going;
}
