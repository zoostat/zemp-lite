// A project open in a window, with the engine it runs in. The project's files are kept in
// the browser's private file system; the engine has its own copy in the worker's memory. A
// session keeps the second in step with the first: before a run it gives the engine every
// file once, and afterwards only the files changed since, and has it forget those that are
// gone from the project.
import type {
  Checked,
  Needs,
  Outcome,
  RunEvent,
  RunShown,
  LastOutput,
  Standing,
  RunsCompared,
  Verified,
  RunsListed,
} from "../engine/messages";
import type { Project, TreeNode } from "./projects";

/**
 * Whether a file is one the engine reads to answer for the project's records of runs: a
 * record or an output of a run, or a script. No data file is among them.
 */
const forRecords = (path: string) => path.startsWith(".zeff/runs/") || path.endsWith(".zeff");

/** As much of the engine as a session uses. */
export interface Runs {
  readonly project: string | null;
  open(name: string): Promise<void>;
  put(path: string, bytes: Uint8Array): Promise<void>;
  remove(path: string): Promise<boolean>;
  run(
    script: string,
    text: string,
    listener?: (event: RunEvent) => void,
    width?: number,
    only?: number[],
    aside?: boolean,
    record?: boolean,
    fresh?: boolean,
  ): Promise<Outcome>;
  check(script: string, text: string): Promise<Checked>;
  dependencies(script: string, text: string): Promise<Needs[]>;
  runs(): Promise<RunsListed>;
  runShown(run: string): Promise<RunShown>;
  runsCompared(first: string, second: string): Promise<RunsCompared>;
  verify(shown: string, runs: string[]): Promise<Verified>;
  lastOutput(script: string, kept: string | null): Promise<LastOutput>;
  standing(script: string, text: string, width: number): Promise<Standing>;
}

/**
 * What a run gives that was stopped before it began: nothing ran, nothing was printed, and
 * the engine was not asked.
 */
export const NOT_BEGUN: Outcome = Object.freeze({
  exitCode: null,
  stdout: "",
  stderr: "",
  statements: [],
  frames: [],
  written: [],
  stopped: true,
});

export class Session {
  readonly project: Project;
  readonly #engine: Runs;
  /** The files changed since the engine was last given them. */
  readonly #changed = new Set<string>();
  /** The files and folders gone from the project since then, which the engine still holds. */
  readonly #gone = new Set<string>();
  /** Whether the engine must be given the whole project again. */
  #refill = true;
  /** Whether the engine, not yet given the whole project, has its records and its scripts. */
  #records = false;
  /**
   * How many times a file of the project has changed or gone: what the engine said of the
   * project at one count may not be so at the next.
   */
  version = 0;

  /** Told each time a file of the project changes or goes, where the window asks to be. */
  readonly #onchange: (() => void) | undefined;

  constructor(project: Project, engine: Runs, onchange?: () => void) {
    this.project = project;
    this.#engine = engine;
    this.#onchange = onchange;
  }

  /** A file of the project was written: the engine is given it before the next run. */
  changed(path: string): void {
    this.#changed.add(path);
    this.version += 1;
    this.#onchange?.();
  }

  /**
   * A file or a folder is gone from the project (deleted, or renamed or moved, in which case
   * what it now is was `changed`): the engine forgets it before the next run, and keeps the
   * frames of the last one.
   */
  gone(path: string): void {
    this.#gone.add(path);
    this.version += 1;
    this.#onchange?.();
    // What lay in a folder that is gone is not given to the engine again.
    for (const changed of this.#changed) {
      if (changed === path || changed.startsWith(`${path}/`)) this.#changed.delete(changed);
    }
  }

  /** The engine is to be given the whole project afresh, whatever it holds. */
  removed(): void {
    this.#refill = true;
    this.#records = false;
    this.version += 1;
    this.#onchange?.();
  }

  /**
   * Run the text of a script of the project, the engine first brought in step with the
   * project's files. The text is what the editor holds, saved or not; `width` is the
   * characters tables are printed at, 0 for the engine's own; `only`, where given, the lines
   * of the statements to run alone; `aside`, a run for the plots of its script alone, which
   * leaves the frames and prints the engine holds of its last run as they were (open decision
   * #298); `record`, a run of the reader's own, which the engine records in the project
   * (release 0.5, step 24); `fresh`, a run that reads no result kept of an earlier run
   * (step 27).
   */
  async run(
    script: string,
    text: string,
    listener?: (event: RunEvent) => void,
    width = 0,
    only?: number[],
    stopped?: () => boolean,
    aside = false,
    record = false,
    fresh = false,
  ): Promise<Outcome> {
    await this.sync();
    // Bringing the engine in step takes a moment, and what came before it (the last keystrokes
    // being stored) a moment more. Where the reader pressed Stop meanwhile, `stopped` says so,
    // asked at the last instant before the engine is: the run then does not begin. From here
    // the run is the engine's, and is stopped through it.
    if (stopped?.() === true) return NOT_BEGUN;
    return this.#engine.run(script, text, listener, width, only, aside, record, fresh);
  }

  /** The engine's check of a text, the engine first brought in step with the project's files. */
  async check(script: string, text: string): Promise<Checked> {
    await this.sync();
    return this.#engine.check(script, text);
  }

  /**
   * Whether each statement's result in the script's last recorded output still stands, as
   * the engine judges it for the text as it stands (release 0.5, step 27); `width` is the
   * width that run was printed at. The engine judges by the project's files, so it is asked
   * only once it has been given the whole project: until the first run or check of a visit
   * the answer is `null`, and no data file is handed over for the asking.
   */
  async standing(script: string, text: string, width: number): Promise<Standing | null> {
    if (this.#refill || this.#engine.project === null) return null;
    await this.sync();
    return this.#engine.standing(script, text, width);
  }

  /** What each statement of a text needs, from the engine's dependency graph. */
  async dependencies(script: string, text: string): Promise<Needs[]> {
    await this.sync();
    return this.#engine.dependencies(script, text);
  }

  /**
   * The runs recorded in the project, as `zeff runs list` gives them (release 0.5, step 25).
   * The records are files of the project, so the engine is first given them: in a visit
   * that has run nothing yet it has none of them.
   */
  async runs(): Promise<RunsListed> {
    await this.#syncRecords();
    return this.#engine.runs();
  }

  /**
   * The last output of a script, as the project's records have it (release 0.5, step 26).
   * The engine is first given the records, as for the list of the runs; no script is run.
   */
  async lastOutput(script: string, kept: string | null): Promise<LastOutput> {
    await this.#syncRecords();
    return this.#engine.lastOutput(script, kept);
  }

  /** One recorded run, as `zeff runs show` gives it. */
  async runShown(run: string): Promise<RunShown> {
    await this.#syncRecords();
    return this.#engine.runShown(run);
  }

  /** Two recorded runs compared, as `zeff runs diff` compares them. */
  async runsCompared(first: string, second: string): Promise<RunsCompared> {
    await this.#syncRecords();
    return this.#engine.runsCompared(first, second);
  }

  /**
   * Verify the replication package this project was opened from (release 0.5, step 31): the
   * engine is brought in step with the whole project first, since it runs every script of
   * the package on the project's files as they stand.
   */
  async verify(shown: string, runs: string[]): Promise<Verified> {
    await this.sync();
    return this.#engine.verify(shown, runs);
  }

  /**
   * Bring the engine far enough in step to answer for the project's records of runs (release
   * 0.5, steps 25 and 26). An engine that has the whole project is brought in step as for a
   * run. One that has not yet been given it is given the records and the scripts alone, and
   * the whole project waits for the first run or check. So a project opened with its last
   * output, or its past runs listed, hands the engine no data file, and the readers that a
   * Parquet file or a workbook wants are not fetched before a run wants them (step 4).
   */
  #syncRecords(): Promise<void> {
    const work = this.#syncing.then(() => this.#syncRecordsNow());
    this.#syncing = work.catch(() => {});
    return work;
  }

  async #syncRecordsNow(): Promise<void> {
    if (!this.#refill && this.#engine.project !== null) {
      await this.#sync();
      return;
    }
    // A worker that was ended and started again holds nothing.
    if (this.#engine.project === null) this.#records = false;
    if (this.#records) {
      // A script saved since, or deleted: the whole project is still to be given, so what
      // changed stays noted for that.
      for (const path of this.#gone) await this.#engine.remove(path);
      for (const path of this.#changed) {
        const bytes = forRecords(path) ? await this.project.read(path) : null;
        if (bytes !== null) await this.#engine.put(path, bytes);
      }
      return;
    }
    await this.#engine.open(this.project.info.name);
    const give = async (nodes: TreeNode[]): Promise<void> => {
      for (const node of nodes) {
        if (node.kind === "folder") {
          await give(node.children);
        } else if (forRecords(node.path)) {
          const bytes = await this.project.read(node.path);
          if (bytes !== null) await this.#engine.put(node.path, bytes);
        }
      }
    };
    await give(await this.project.tree());
    this.#records = true;
  }

  /**
   * Bring the engine in step with the project's files. One at a time: the engine is asked
   * whether results still stand between runs (step 27), so a second asking can come while
   * the first is still giving files, and waits for it. A file that changes while the files
   * are being given stays noted, and is given the next time.
   */
  sync(): Promise<void> {
    const work = this.#syncing.then(() => this.#sync());
    this.#syncing = work.catch(() => {});
    return work;
  }

  #syncing: Promise<void> = Promise.resolve();

  async #sync(): Promise<void> {
    // A worker that was ended and started again holds no project.
    if (this.#refill || this.#engine.project === null) {
      // What is noted from here on changed after the files were read.
      this.#changed.clear();
      this.#gone.clear();
      await this.#engine.open(this.project.info.name);
      for (const file of await this.project.files()) {
        await this.#engine.put(file.path, file.bytes);
      }
      this.#refill = false;
      this.#records = false;
      return;
    }
    // What is gone is forgotten first: a file moved to a path that was another's is given after.
    for (const path of [...this.#gone]) {
      this.#gone.delete(path);
      await this.#engine.remove(path);
    }
    for (const path of [...this.#changed]) {
      // Taken off the list before it is read: changed again meanwhile, it is noted again.
      this.#changed.delete(path);
      const bytes = await this.project.read(path);
      if (bytes !== null) {
        await this.#engine.put(path, bytes);
      }
    }
  }
}
