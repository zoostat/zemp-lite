// The interface's side of the engine's worker. One `Engine` belongs to one window: it starts
// the worker, opens the window's project in it, puts the project's files there, runs a script
// and hears each step as it goes, cancels a run, and reads back a frame or a file. When a
// project closes the worker is ended, which returns its memory to the browser (Engine and
// Project Specification, section 8.3, point 7), and the next project starts a new one.
import type { Writes } from "../plots/saving";
import type { HelpFound } from "../help/record";
import type {
  EngineFile,
  Report,
  RunShown,
  LastOutput,
  Standing,
  RunsCompared,
  Verified,
  RunsListed,
  Rows,
  Filtered,
  View,
  Checked,
  ExplainedPage,
  CodeFamily,
  ExampleOutcome,
  FromWorker,
  HelpIndex,
  LanguageIndex,
  LanguagePage,
  MethodPage,
  MethodsIndex,
  LaidOut,
  Needs,
  Outcome,
  Previewed,
  Ranged,
  Reply,
  Reprinted,
  SceneOf,
  Sectioned,
  Request,
  RunEvent,
  ScreenForm,
} from "./messages";

/** As much of a Web Worker as the interface uses, so that a test can stand in for one. */
export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: { message?: string }) => void) | null;
  terminate(): void;
}

/**
 * How a file of the engine's build is had (Zeff 0.11.0; open decision #384, point 2): by the
 * name the engine asks for it by, as its bytes, which are passed on to the worker. The
 * browser's fetches it from the build and holds it to the build's digest (`browser.ts`).
 */
export interface EngineFiles {
  /** The file, fetched; whoever asks while it comes waits for the same fetching. */
  fetch(name: string): Promise<Uint8Array>;
  /**
   * The file where this window has it already (it was fetched here earlier): bytes of the
   * asker's own. `null` where it has not come, and for a file the window does not hold on to.
   */
  held(name: string): Uint8Array | null;
  /** The size one of the three travels at, in bytes, where the build says it. */
  travels?(which: EngineFile): number | null;
}

/** The three, in the order they are asked about. */
const ENGINE_FILES = ["help", "data", "readers"] as const;

/**
 * The files of the engine's build a script's text says it wants (release 0.5, step 4): the
 * sample datasets where it calls `dataset`, the help pages where it calls `help`. Read from
 * the text alone, so that a run is made once and not stopped, fetched for and made again:
 * a name in a comment asks for a file that was coming anyway, and a script that reaches one
 * by a module of the project is caught when the engine stops for it.
 */
export function wantedBy(text: string): EngineFile[] {
  const wanted: EngineFile[] = [];
  if (/(^|[^\w.])dataset\s*\(/.test(text)) wanted.push("data");
  if (/(^|[^\w.])help\s*\(/.test(text)) wanted.push("help");
  return wanted;
}

/** The engine could not do what it was asked: the worker's own words, or how the worker failed. */
export class EngineError extends Error {
  override name = "EngineError";
}

/**
 * The engine itself stopped, in the middle of what it was asked: its worker has ended, and
 * the next start begins a new one, which the project's files are given again.
 */
export class EngineFailed extends EngineError {}

interface Waiting {
  resolve: (reply: Reply) => void;
  reject: (error: Error) => void;
}

interface Running {
  listener: ((event: RunEvent) => void) | null;
  stdout: string;
  stderr: string;
  /** Ends the run from this side, when the worker is ended under it. */
  stop: (outcome: Outcome) => void;
}

/**
 * The time an example of Help may run, in milliseconds: beyond it the example is stopped
 * before its next step and said to be too slow.
 */
export const EXAMPLE_LIMIT = 10_000;

/**
 * A cancel flag: how a run, or an example of Help, is asked to end before its next step
 * (release 0.5, step 7; Zemp Desktop's point 18). A browser's is four bytes of memory the
 * interface and the worker share, which only a cross-origin isolated page is given; an app
 * around the engine whose asking crosses another way (as a message to a program of its own)
 * gives a flag that needs no such memory.
 */
export interface CancelFlag {
  /** Ask the run to end before its next step. */
  raise(): void;
  /** Take the asking back: done before each run is asked for. */
  lower(): void;
  /**
   * The memory the flag lies in, where the worker reads it there: sent to the worker with the
   * project it opens, or with the example. `null` where the flag crosses another way.
   */
  readonly shared: SharedArrayBuffer | null;
}

/**
 * What the app around the engine may give it (release 0.5, step 7; Zemp Desktop's points 9,
 * 17 and 18). Zemp Lite in a browser gives none: each has the browser's own in its place.
 */
export interface Given {
  /**
   * A cancel flag, asked for anew for each project opened and for each example of Help;
   * `null` where there is none, and a run is then stopped only by ending the worker. Not
   * given: four bytes shared with the worker, where the page has such memory.
   */
  flag?: () => CancelFlag | null;
  /**
   * The memory a run, a filter of rows and a report may use, in bytes: told to the worker
   * with each project it opens, in place of its own reckoning from the size of the device. A
   * project's own `memory` comes first, as it does in a browser.
   */
  budget?: number;
  /**
   * From how many millionths of a second a statement's result is kept in the result cache,
   * in place of the engine's 10,000: for a test, which gives 0 to have every result kept.
   */
  keptFrom?: number;
  /**
   * The keeping of the files a run wrote, by their paths in the project: where it is given
   * the interface asks it, and reads none of the files out of the engine to write them
   * itself (`src/app/keeping.ts`).
   */
  keep?: (paths: readonly string[]) => Promise<void>;
}

export class Engine {
  readonly #spawn: () => WorkerLike;
  readonly #files: EngineFiles | null;
  readonly #given: Given;
  /**
   * The files of the engine's build the worker's engine is still without (release 0.5, step
   * 4): each by its name, with the fetching of it once something has wanted it (`true` when
   * the engine took it). A file the engine has is not here.
   */
  #later = new Map<EngineFile, { name: string; coming: Promise<boolean> | null }>();
  /** The engine has taken a file of its build: its pages, its datasets or its readers are there. */
  onfile: (which: EngineFile) => void = () => {};
  /**
   * Files of the engine's build are being fetched (`coming`), have come (`came`), or did not
   * come (`failed`, with why): for a run, which waits for them and goes on, or ends as it
   * stopped; or for a file put into the project that the readers read (`for: "file"`), which
   * waits for nothing.
   */
  onfetching: (
    files: EngineFile[],
    state: "coming" | "came" | "failed",
    why?: unknown,
    whom?: "run" | "file",
  ) => void = () => {};
  #worker: WorkerLike | null = null;
  #ready: Promise<string> | null = null;
  #version: string | null = null;
  #waiting = new Map<number, Waiting>();
  /** Runs asked for of this worker: the worker holds a filter until the next run. */
  #runs = 0;
  #filter: { name: string; condition: string; runs: number; answer: Filtered } | null = null;
  /**
   * The script whose frames the worker holds: that of its last run not made aside, or `null`
   * where it has made none since it was started or the project opened (release 0.4, step 7;
   * open decision #298, point 6). The Data place shows the frames of every script's latest
   * run, and the worker holds one script's at a time, so the frames of another are made
   * again by a run of its text before its rows are asked for.
   */
  #framesOf: string | null = null;
  #nextId = 1;
  #flag: CancelFlag | null = null;
  #running: Running | null = null;
  #project: string | null = null;
  /** Resolves when the run that is going ends; resolved where none is. */
  #idle: Promise<void> = Promise.resolve();
  /** The example of Help that is running: who hears it, and the flag that stops it. */
  #example: { listener: ((event: RunEvent) => void) | null; flag: CancelFlag | null } | null = null;

  /**
   * `spawn` starts a worker; the browser's is in `browser.ts`. `files` has the three files of
   * the engine's build. A start fetches none of them (release 0.5, step 4; open decision
   * #384, point 2): the engine is ready as it travels, with its messages, one lines, usages
   * and names. Its help pages and its sample datasets are given when they have come
   * (`bring`: the window asks once it is at rest, a page of Help when it is opened, a run
   * when it stops for a dataset), and its readers when a file or a run first wants them. A
   * worker started in a window that holds the first two already is given them before it is
   * ready. Without `files` the engine is used as its worker has it. `given` is what the app
   * around the engine gives in place of a browser's own ([`Given`]).
   */
  constructor(spawn: () => WorkerLike, files?: EngineFiles, given: Given = {}) {
    this.#spawn = spawn;
    this.#files = files ?? null;
    this.#given = given;
  }

  /** A cancel flag: the one the app around gives, or the browser's shared memory. */
  #newFlag(): CancelFlag | null {
    return this.#given.flag === undefined ? sharedFlag() : this.#given.flag();
  }

  /**
   * The keeping of a run's files, where the app around the engine has taken it over
   * ([`Given`]); `null` in a browser, where the interface keeps them itself.
   */
  get keeps(): ((paths: readonly string[]) => Promise<void>) | null {
    return this.#given.keep ?? null;
  }

  /** The version of the Zeff engine in the worker, once it has started. */
  get version(): string | null {
    return this.#version;
  }

  /** The project open in the worker, by its name, or `null`. */
  get project(): string | null {
    return this.#project;
  }

  /** Whether a run is going. */
  get running(): boolean {
    return this.#running !== null;
  }

  /**
   * Whether a run can be cancelled between two of its steps: through memory the two sides
   * share, or through the flag the app around the engine gave. Where the page is not
   * cross-origin isolated there is no such memory, and a run is stopped only by ending the
   * worker ([`stop`]).
   */
  get cancellable(): boolean {
    return this.#flag !== null;
  }

  /** Start the worker, if it is not started, and give the engine's version. */
  start(): Promise<string> {
    if (this.#ready !== null) {
      return this.#ready;
    }
    const worker = this.#spawn();
    this.#worker = worker;
    // A new worker holds no filter, and no frames.
    this.#filter = null;
    this.#framesOf = null;
    this.#later = new Map();
    const awake = new Promise<string>((resolve, reject) => {
      worker.onerror = (event) => {
        const error = new EngineFailed(
          `the engine's worker failed: ${event.message ?? "no reason given"}`,
        );
        reject(error);
        this.#end(error);
      };
      worker.onmessage = (event) => {
        const said = event.data as FromWorker;
        if (said.type === "ready") {
          this.#version = said.version;
          resolve(said.version);
          return;
        }
        this.#hear(said);
      };
    });
    // The engine is ready once it is known which files of its build it is without, and has
    // those of them this window already holds.
    const ready = awake.then(async (version) => {
      await this.#learn(worker);
      return version;
    });
    // A file the engine refused: the worker is ended, so that the next start begins afresh.
    ready.catch((error: unknown) => {
      if (this.#worker === worker)
        this.#end(error instanceof Error ? error : new Error(String(error)));
    });
    this.#ready = ready;
    return ready;
  }

  /**
   * Ask a worker that has just started which files of the engine's build it is without, and
   * give it those this window holds already: its help pages and its sample datasets, where
   * they were fetched here earlier. Nothing is fetched.
   */
  async #learn(worker: WorkerLike): Promise<void> {
    const files = this.#files;
    if (files === null) return;
    const asked = expect(await this.#ask({ type: "engineFiles" }), "engineFiles");
    for (const which of ENGINE_FILES) {
      if (!asked[which].waiting) continue;
      const held = which === "readers" ? null : files.held(asked[which].name);
      if (held === null) this.#later.set(which, { name: asked[which].name, coming: null });
      else await this.#give(worker, which, held);
    }
  }

  /** Give a worker one file of the engine's build: the engine takes it, or its refusal is thrown. */
  async #give(worker: WorkerLike, which: EngineFile, bytes: Uint8Array): Promise<void> {
    if (this.#worker !== worker) throw new EngineError("the engine's worker was ended");
    expect(await this.#ask({ type: "supply", which, bytes }, [bytes.buffer]), "supplied");
  }

  /** The size a file of the engine's build travels at, in bytes, where the build says it. */
  travels(which: EngineFile): number | null {
    return this.#files?.travels?.(which) ?? null;
  }

  /**
   * Whether the worker's engine is still without a file of its build. `false` before the
   * worker has started, and where this engine was given no way to its files.
   */
  without(which: EngineFile): boolean {
    return this.#later.has(which);
  }

  /**
   * Have the engine given a file of its build it is without: fetched and given to the
   * worker, once, and whoever wants it while it comes waits for the same fetching. `true`
   * when the engine has it (it took it now, or had it already); `false` where there is no
   * way to it (no worker is started, or this engine was given no way to its files). Rejects
   * where the file did not come or the engine refused it: the next asking begins again.
   */
  async bring(which: EngineFile): Promise<boolean> {
    const files = this.#files;
    const worker = this.#worker;
    if (files === null || worker === null || this.#ready === null) return false;
    // What the engine is without is known once its worker is ready.
    try {
      await this.#ready;
    } catch {
      return false;
    }
    if (this.#worker !== worker) return false;
    const one = this.#later.get(which);
    if (one === undefined) return true;
    if (one.coming === null) {
      const coming = (async () => {
        await this.#give(worker, which, await files.fetch(one.name));
        if (this.#later.get(which) === one) this.#later.delete(which);
        this.onfile(which);
        return true;
      })();
      one.coming = coming;
      coming.catch(() => {
        if (one.coming === coming) one.coming = null;
      });
    }
    return one.coming;
  }

  /** Open a project called `name` in the worker; the one that was open there is gone. */
  async open(name: string): Promise<void> {
    await this.start();
    this.#flag = this.#newFlag();
    const reply = await this.#ask({
      type: "open",
      name,
      cancel: this.#flag?.shared ?? null,
      // The memory its runs may use, only where the app around gives it.
      ...(this.#given.budget === undefined ? {} : { budget: this.#given.budget }),
      ...(this.#given.keptFrom === undefined ? {} : { keptFrom: this.#given.keptFrom }),
    });
    expect(reply, "opened");
    this.#project = name;
    this.#framesOf = null;
  }

  /**
   * Put a file into the project, by its path from the project's folder; a file of that path
   * is replaced. The bytes are passed to the worker and are no longer the caller's.
   */
  async put(path: string, bytes: Uint8Array): Promise<void> {
    const filed = expect(await this.#ask({ type: "file", path, bytes }, [bytes.buffer]), "filed");
    // A file the readers' file reads (Parquet, a workbook), while the engine is without its
    // readers: they are fetched now, so that they are there when a script asks for the file.
    // The run that wants the readers asks again where the fetching failed.
    if (filed.readers === true && this.without("readers")) {
      // Said once: by the file that begins the fetching, not by those put in while they come.
      const begins = this.#later.get("readers")?.coming === null;
      const tell = (state: "coming" | "came" | "failed", why?: unknown) => {
        if (begins) this.onfetching(["readers"], state, why, "file");
      };
      tell("coming");
      this.bring("readers").then(
        (came) => tell(came ? "came" : "failed"),
        (error: unknown) => tell("failed", error),
      );
    }
  }

  /**
   * Forget a file of the project, or a folder with all it holds, by its path from the
   * project's folder: one renamed, moved or deleted in the project itself. The frames of the
   * last run are kept. Whether the engine had one to forget.
   */
  async remove(path: string): Promise<boolean> {
    return expect(await this.#ask({ type: "remove", path }), "removed").was;
  }

  /**
   * Run the text of a script of the project (`script` is its path there). `listener` hears
   * the statements of the text first, then each step as it starts and ends, each pass of a
   * loop, and each piece of output. `width` is the characters tables are printed at, 0 for the
   * engine's own; `only`, where given, the lines of the statements to run alone. One run goes
   * at a time. Every run reads from the result cache each binding that printed nothing,
   * where its statement and all it rests on are as they were; `fresh` reads nothing kept
   * (release 0.5, step 27).
   */
  run(
    script: string,
    text: string,
    listener?: (event: RunEvent) => void,
    width = 0,
    only?: number[],
    aside = false,
    record = false,
    fresh = false,
  ): Promise<Outcome> {
    if (this.#running !== null) {
      return Promise.reject(new EngineError("a run is already going in this window"));
    }
    if (this.#project === null) {
      return Promise.reject(new EngineError("no project is open in the engine"));
    }
    this.#runs += 1;
    if (!aside) this.#framesOf = script;
    // The flag is the interface's: cleared before a run is asked for.
    this.#flag?.lower();
    // The reader's run goes before an example of Help: one that is running is stopped before
    // its next step, and whoever asked for it runs it again afterwards (`examples.ts`).
    this.stopExample();
    let ended: () => void = () => {};
    this.#idle = new Promise<void>((resolve) => (ended = resolve));
    return new Promise<Outcome>((resolve, reject) => {
      const running: Running = {
        listener: listener ?? null,
        stdout: "",
        stderr: "",
        stop: (outcome) => {
          ended();
          resolve(outcome);
        },
      };
      this.#running = running;
      // This run is over; a run started since is not touched.
      const over = () => {
        ended();
        if (this.#running === running) {
          this.#running = null;
        }
      };
      const asked: Request = { type: "run", script, text, width };
      if (only !== undefined) asked.only = only;
      if (aside) asked.aside = true;
      if (record) asked.record = true;
      if (fresh) asked.fresh = true;
      const worker = this.#worker;
      // Whether this run is still the one going in the worker it was asked of: not so once
      // the worker was ended under it, which has given the run its outcome already (`stop`).
      const mine = () => this.#running === running && this.#worker === worker;
      const failed = (error: Error) => {
        over();
        reject(error);
      };
      // The files of the engine's build this run has had fetched: each once at most.
      const brought = new Set<EngineFile>();
      // Have files fetched and given to the engine for this run, which waits and says so.
      // Whether all came; one that did not is not asked for again by this run.
      const fetched = (wanted: EngineFile[]): Promise<boolean> => {
        for (const which of wanted) brought.add(which);
        this.onfetching(wanted, "coming");
        return Promise.all(wanted.map((which) => this.bring(which))).then(
          (given) => {
            const came = !given.includes(false);
            this.onfetching(wanted, came ? "came" : "failed");
            return came;
          },
          (error: unknown) => {
            this.onfetching(wanted, "failed", error);
            return false;
          },
        );
      };
      const ask = (): void => {
        this.#ask(asked).then((reply) => {
          let done: Extract<Reply, { type: "done" }>;
          try {
            done = expect(reply, "done");
          } catch (error) {
            failed(error as Error);
            return;
          }
          const finish = () => {
            over();
            resolve({
              exitCode: done.exit_code,
              stdout: done.stdout,
              stderr: done.stderr,
              statements: done.statements,
              frames: done.frames,
              written: done.written,
              recorded: done.recorded ?? [],
              letGo: done.let_go ?? [],
              stopped: false,
            });
          };
          const wanted = ENGINE_FILES.filter(
            (which) => done[which] === true && !brought.has(which) && this.without(which),
          );
          if (wanted.length === 0) {
            finish();
            return;
          }
          // The run stopped for want of a file of the engine's build, which the engine is
          // without (its readers, its sample datasets), or printed a help page short, and
          // nothing in its text had said so beforehand: the file is fetched and the run made
          // again from its first statement, once for each file, and heard again from its
          // first event. Where the file does not come, the run ends as it stopped, with the
          // engine's own words: to run the script again.
          void fetched(wanted).then((came) => {
            if (!mine()) return;
            if (!came) {
              finish();
              return;
            }
            running.stdout = "";
            running.stderr = "";
            this.#runs += 1;
            ask();
          });
        }, failed);
      };
      // What the run is known to want before it is made, so that it is made once: the sample
      // datasets where its text names one, the help pages where it prints one, and readers
      // that are on their way (a file that wants them was put in). Whether they came is the
      // run's own to find. A run that names neither goes at once.
      const first = wantedBy(text).filter((which) => this.without(which));
      if ((this.#later.get("readers")?.coming ?? null) !== null) first.push("readers");
      if (first.length === 0) ask();
      else {
        void fetched(first).then(() => {
          if (mine()) ask();
        });
      }
    });
  }

  /** Resolves once no run of the reader's is going: at once where none is. */
  whenIdle(): Promise<void> {
    return this.#idle;
  }

  /**
   * Run the text of an example of Help in a session of its own in the worker (release 0.3,
   * step 8): it sees the datasets the engine ships and the small files the engine's pages
   * read, and nothing of the project open here; what it writes is gone with it; and the
   * reader's run and everything kept of it stay as they were. `listener` hears its steps as a
   * run's are heard. It needs no project. One goes at a time (`examples.ts` keeps the queue);
   * it is stopped before its next step where it runs beyond `limit` milliseconds.
   */
  async example(
    text: string,
    listener?: (event: RunEvent) => void,
    width = 0,
    limit = EXAMPLE_LIMIT,
  ): Promise<ExampleOutcome> {
    await this.start();
    if (this.#example !== null) {
      throw new EngineError("an example is already running in this window");
    }
    const flag = this.#newFlag();
    const going = { listener: listener ?? null, flag };
    this.#example = going;
    try {
      // As a run is: what its text names is fetched before it is run, and an example that
      // stopped for want of a file of the engine's build all the same is run again once the
      // file has come, once for each file.
      const brought = new Set<EngineFile>();
      const first = wantedBy(text).filter((which) => this.without(which));
      if (first.length > 0) {
        for (const which of first) brought.add(which);
        await Promise.all(first.map((which) => this.bring(which))).catch(() => undefined);
      }
      for (;;) {
        const done = expect(
          await this.#ask({
            type: "example",
            text,
            width,
            limit,
            cancel: flag?.shared ?? null,
          }),
          "exampleDone",
        );
        const wanted = ENGINE_FILES.filter(
          (which) =>
            done.stopped === null &&
            done[which] === true &&
            !brought.has(which) &&
            this.without(which),
        );
        if (wanted.length > 0) {
          for (const which of wanted) brought.add(which);
          const given = await Promise.all(wanted.map((which) => this.bring(which))).catch(() => [
            false,
          ]);
          if (!given.includes(false) && this.#example === going) continue;
        }
        return {
          exitCode: done.exit_code,
          stdout: done.stdout,
          stderr: done.stderr,
          statements: done.statements,
          plots: done.plots,
          stopped: done.stopped,
        };
      }
    } finally {
      if (this.#example === going) this.#example = null;
    }
  }

  /**
   * Ask the example that is running to end before its next step. `false` where none is
   * running, or there is no memory shared with the worker to ask through: it then runs to its
   * end, or to its limit.
   */
  stopExample(): boolean {
    const flag = this.#example?.flag ?? null;
    if (flag === null) return false;
    flag.raise();
    return true;
  }

  /**
   * The plot the statement on `line` of the last example made, as an SVG on a page `width` by
   * `height` millimetres, as `plotSvg` gives a plot of the reader's run.
   */
  async examplePlot(
    line: number,
    width: number,
    height: number,
    screen?: ScreenForm,
  ): Promise<LaidOut> {
    const asked: Request = { type: "examplePlot", line, width, height };
    if (screen !== undefined) asked.screen = screen;
    return laidOut(expect(await this.#ask(asked), "plot"));
  }

  /**
   * Ask the run to end before its next step. The engine answers with its own message and the
   * project stays as it is. `false` where there is no run, or no memory shared with the
   * worker to ask through.
   */
  cancel(): boolean {
    if (this.#running === null || this.#flag === null) {
      return false;
    }
    this.#flag.raise();
    return true;
  }

  /**
   * End the worker at once: the way to stop a run inside one long step, or where it cannot
   * be cancelled. The run ends as stopped, with what it had printed; the project in the
   * worker is gone, and must be opened and filled again before the next run.
   */
  stop(): void {
    const running = this.#running;
    this.#end(new EngineError("the engine's worker was ended"));
    running?.stop({
      exitCode: null,
      stdout: running.stdout,
      stderr: running.stderr,
      statements: [],
      frames: [],
      written: [],
      stopped: true,
    });
  }

  /** Close the project: the worker is ended, and the next project starts a new one. */
  close(): void {
    this.stop();
  }

  /** The statements of a text as the engine reads them, without running it. */
  async statements(script: string, text: string): Promise<Ranged[]> {
    return expect(await this.#ask({ type: "statements", script, text }), "statements").statements;
  }

  /**
   * The engine's reading of a text, without running it: its statements, and its sections
   * (open decision #178), which are of the same text by the one question.
   */
  async reading(
    script: string,
    text: string,
  ): Promise<{ ranges: Ranged[]; sections: Sectioned[] }> {
    const read = expect(await this.#ask({ type: "statements", script, text }), "statements");
    return { ranges: read.statements, sections: read.sections ?? [] };
  }

  /**
   * What each statement of the last run printed, made again at `width` characters without a
   * new run: what `zeff run --width` prints for it, character for character. `null` where the
   * engine's last run was not of this text (a run of some statements alone, a console line, a
   * worker started afresh): the text is then run again to have it.
   */
  async printedAt(script: string, text: string, width: number): Promise<Reprinted[] | null> {
    return expect(await this.#ask({ type: "printedAt", script, text, width }), "printed")
      .statements;
  }

  /**
   * The plot the statement on `line` of the last run made, as an SVG on a page `width` by
   * `height` millimetres, laid out by the engine from what the run kept, with nothing run: at
   * a size, the file `export` writes for it, byte for byte. Not `held` where the engine's last
   * run was not of this text, or the statement gave no plot of its own.
   *
   * With `screen`, the app's light or dark, a plot whose script names no theme is laid out in
   * the theme `screen` in that form, as the viewer shows it (open decision #349, point 4), and
   * a plot whose script names a theme in that theme; without it, every plot in its own theme,
   * as `export` writes it.
   */
  async plotSvg(
    script: string,
    text: string,
    line: number,
    width: number,
    height: number,
    screen?: ScreenForm,
    view?: string,
  ): Promise<LaidOut> {
    const asked: Request = { type: "plotSvg", script, text, line, width, height };
    if (screen !== undefined) asked.screen = screen;
    if (view !== undefined) asked.view = view;
    return laidOut(expect(await this.#ask(asked), "plot"));
  }

  /**
   * The scene of the plot the statement on `line` of the last run made, under a view (open
   * decision #350): every mark in the units of the data, with the row it is drawn from. What
   * the viewer reads the values under the pointer from. Nothing is run.
   */
  async plotScene(script: string, text: string, line: number, view = "{}"): Promise<SceneOf> {
    const said = expect(await this.#ask({ type: "plotScene", script, text, line, view }), "scene");
    return {
      ran: said.ran,
      held: said.held,
      scene: said.scene,
      jitter: said.jitter ?? null,
      message: said.message,
    };
  }

  /**
   * What a script adds to the statement of a plot of the last run to draw it under a view
   * (open decision #350, point 5): `null` where the engine holds no plot for it or cannot
   * view it so, and `ran` false where it does not hold that run. Nothing is run.
   */
  async plotWrites(
    script: string,
    text: string,
    line: number,
    view: string,
  ): Promise<{ ran: boolean; writes: Writes | null }> {
    const said = expect(
      await this.#ask({ type: "plotWrites", script, text, line, view }),
      "writes",
    );
    const { ran, calls, rows = null, own = [], none = false, lines = false } = said;
    return { ran, writes: calls === undefined ? null : { calls, rows, own, none, lines } };
  }

  /** The engine's check of a text of the project, as `zeff check` makes it. */
  async check(script: string, text: string): Promise<Checked> {
    const checked = expect(await this.#ask({ type: "check", script, text }), "checked");
    return {
      exitCode: checked.exit_code,
      said: checked.said,
      found: checked.found,
      summary: checked.summary,
      findings: checked.findings,
      ranges: checked.ranges,
    };
  }

  /**
   * One message of the Language Server Protocol for the engine's language server, over the
   * project this engine holds; the bodies of the messages it answers with, in order.
   */
  async language(body: string): Promise<string[]> {
    return expect(await this.#ask({ type: "language", body }), "language").messages;
  }

  /**
   * The help page of a name in the project this engine holds, as the engine's record of it
   * (open decision #388): its kind, its parts, its notes and its text as `zeff help <name>`
   * prints it. `record` is null where nothing has the name, and `message` says so in the
   * engine's words. With `script`, a function that script defines itself is found first.
   */
  async help(name: string, script?: { path: string; text: string }): Promise<HelpFound> {
    const found = expect(
      await this.#ask(
        script === undefined ? { type: "help", name } : { type: "help", name, script },
      ),
      "help",
    );
    return { record: found.record, message: found.message };
  }

  /**
   * The index of the help: the packages the engine ships, their functions with their one
   * lines and their R and Stata names, and the shipped datasets. It needs no project.
   */
  async helpIndex(): Promise<HelpIndex> {
    const found = expect(await this.#ask({ type: "helpIndex" }), "helpIndex");
    return { engine: found.engine, packages: found.packages, datasets: found.datasets };
  }

  /** Every code with an explained page, by family, as `zeff explain` lists them. It needs no project. */
  async codes(): Promise<CodeFamily[]> {
    return expect(await this.#ask({ type: "codes" }), "codes").families;
  }

  /** The index of the methods, by topic (#211, stage 2). It needs no project. */
  async methodsIndex(): Promise<MethodsIndex> {
    const found = expect(await this.#ask({ type: "methodsIndex" }), "methodsIndex");
    return { version: found.version, topics: found.topics };
  }

  /** A method's page, by its name or its file name; an error for a name no method has. */
  async methodPage(name: string): Promise<MethodPage> {
    return expect(await this.#ask({ type: "methodPage", name }), "methodPage").page;
  }

  /** The pages of the language, each with the words it is found by. It needs no project. */
  async languageIndex(): Promise<LanguageIndex> {
    const found = expect(await this.#ask({ type: "languageIndex" }), "languageIndex");
    return { version: found.version, pages: found.pages };
  }

  /** A page of the language, by its name, its file name or a word of the language. */
  async languagePage(name: string): Promise<LanguagePage> {
    return expect(await this.#ask({ type: "languagePage", name }), "languagePage").page;
  }

  /** A code's explained page, as `zeff explain` gives it. It needs no project. */
  async explain(code: string): Promise<ExplainedPage> {
    return expect(await this.#ask({ type: "explain", code }), "explained").page;
  }

  /** What each statement of a text of the project needs, from the engine's dependency graph. */
  async dependencies(script: string, text: string): Promise<Needs[]> {
    return expect(await this.#ask({ type: "dependencies", script, text }), "dependencies")
      .statements;
  }

  /**
   * Rows of a frame of the last run as the data viewer shows it, from `offset`, at most
   * `limit`, each cell as the engine prints it: kept to the rows of `view.where` as
   * `name.where(…)` keeps them, sorted as `data.sort` sorts, and kept to the rows a search
   * finds. The worker holds a filter until the next run, so one is run again where a run has
   * been made since; a filter the engine cannot run leaves every row, with what it said.
   * `filtered` is told once the filter is over, before the rows are asked for.
   */
  async rows(
    name: string,
    offset: number,
    limit: number,
    view: View = { where: "", sort: null, search: "" },
    filtered: () => void = () => {},
  ): Promise<Rows> {
    const where = view.where.trim();
    // A run that comes between the filter and the rows takes the worker's filter with it, and
    // the rows asked for would then be the whole frame's under a condition's name: so where a
    // run has started meanwhile, the filter is made again on the new frames and the rows
    // asked again.
    let filter: Filtered | null;
    let found;
    for (let tries = 0; ; tries += 1) {
      const runs = this.#runs;
      filter = null;
      if (where !== "") {
        const held = this.#filter;
        filter =
          held !== null && held.name === name && held.condition === where && held.runs === runs
            ? held.answer
            : await this.filter(name, where);
      }
      // The filter is over, kept or stopped: what is still waited for is the rows.
      filtered();
      const asked: Request = {
        type: "rows",
        name,
        offset,
        limit,
        sort: view.sort?.variable ?? "",
        desc: view.sort?.desc ?? false,
        filtered: filter?.ok === true,
        search: view.search,
      };
      found = expect(await this.#ask(asked), "rows");
      if (filter?.ok !== true || this.#runs === runs || tries >= 4) break;
    }
    return {
      name: found.name,
      header: found.header,
      total: found.total,
      kept: found.kept,
      offset: found.offset,
      variables: found.variables,
      rows: found.rows,
      filter,
    };
  }

  /** The runs recorded in the project, the latest first, as `zeff runs list` gives them. */
  async runs(): Promise<RunsListed> {
    const found = expect(await this.#ask({ type: "runs" }), "runs");
    return { text: found.text, list: found.list, more: found.more };
  }

  /**
   * Whether each statement's result in the script's last recorded output still stands, for
   * the text as it stands and without a run (release 0.5, step 27; open decision #175, C3).
   * `width` is the width that run was printed at, which is part of how a run is asked for.
   */
  async standing(script: string, text: string, width: number): Promise<Standing> {
    const found = expect(await this.#ask({ type: "standing", script, text, width }), "standing");
    return { checked: found.checked, run: found.run, statements: found.statements };
  }

  /**
   * The last output of a script as the project's records have it, without a run (release
   * 0.5, step 26); `kept` is the text the interface kept of the script's last recorded run.
   */
  async lastOutput(script: string, kept: string | null): Promise<LastOutput> {
    const found = expect(await this.#ask({ type: "lastOutput", script, kept }), "lastOutput");
    return { last: found.last, began: found.began, script_text: found.script_text };
  }

  /** One recorded run, as `zeff runs show` gives it; a run is named as that command names it. */
  async runShown(run: string): Promise<RunShown> {
    const found = expect(await this.#ask({ type: "runShown", run }), "runShown");
    return found.ok
      ? {
          ok: true,
          run: found.run,
          text: found.text,
          output: found.output,
          script_text: found.script_text,
        }
      : { ok: false, message: found.message };
  }

  /** Two recorded runs compared, as `zeff runs diff` compares them. */
  async runsCompared(first: string, second: string): Promise<RunsCompared> {
    const found = expect(await this.#ask({ type: "runsCompared", first, second }), "runsCompared");
    return found.ok
      ? { ok: true, text: found.text, diff: found.diff }
      : { ok: false, message: found.message };
  }

  /**
   * Verify the replication package the project was opened from, as `zeff verify` verifies
   * one (release 0.5, step 31): `shown` is the package's name, `runs` its author's runs.
   * Where a script of it stopped for want of a file of the engine's build (its sample
   * datasets, its readers), the file is fetched and the package verified again, once; where
   * the file does not come, the answer says so and gives no verdict, since a verdict then
   * would be of the fetching and not of the package.
   */
  async verify(shown: string, runs: string[]): Promise<Verified> {
    const ask = async () => expect(await this.#ask({ type: "verify", shown, runs }), "verified");
    let found = await ask();
    const wanted = (["data", "readers"] as const).filter(
      (which) => found[which] === true && this.without(which),
    );
    if (wanted.length > 0) {
      for (const which of wanted) {
        const came = await this.bring(which).catch(() => false);
        if (!came) {
          return {
            ok: false,
            message: `The package was not verified: a script of it needs the engine's ${
              which === "data" ? "sample datasets" : "readers of data files"
            }, which could not be fetched. Try again with the network there.`,
          };
        }
      }
      found = await ask();
    }
    if (!found.ok) {
      return {
        ok: false,
        message: found.message,
        ...(found.pinned === undefined ? {} : { pinned: found.pinned, engine: found.engine }),
      };
    }
    return {
      ok: true,
      verdict: found.verdict,
      exit_code: found.exit_code,
      text: found.text,
      report: found.report,
    };
  }

  /** The bug report of a script's failure, as `zeff report-bug` builds it: built in the worker and sent nowhere. */
  async report(script: string, text: string): Promise<Report> {
    const found = expect(await this.#ask({ type: "report", script, text }), "report");
    return found.ok
      ? {
          ok: true,
          kind: found.kind,
          code: found.code,
          name: found.name,
          text: found.text,
          kept: found.kept,
          of: found.of,
          reduced: found.reduced,
        }
      : { ok: false, message: found.message };
  }

  /** The bindings of a text with their types, as `zeff repl`'s `:vars` lists them: what it prints and says. */
  async vars(script: string, text: string): Promise<{ printed: string; said: string }> {
    const found = expect(await this.#ask({ type: "vars", script, text }), "vars");
    return { printed: found.printed, said: found.said };
  }

  /**
   * Keep a frame of the last run to the rows of a condition, as `name.where(condition)` keeps
   * them: the rows of the frame the run left, with no second run of its script (release 0.5,
   * step 28).
   *
   * A filter can be cancelled ([`cancelFilter`]), by the flag a run is cancelled by. So that
   * the flag is one thing's at a time, a filter waits for a run that is going and for the
   * filter before it, and the flag is cleared as it is asked for. A run can still begin
   * while the worker filters, and that run's cancel then stops the filter too: a filter
   * stopped that nobody asked to stop is asked again, after the run.
   */
  async filter(name: string, condition: string): Promise<Filtered> {
    const before = this.#filtered;
    let done: () => void = () => {};
    this.#filtered = new Promise<void>((resolve) => (done = resolve));
    // `stop` is called where the filter is asked to stop, so that one that waits is woken.
    let stop: () => void = () => {};
    const asked = new Promise<void>((resolve) => (stop = resolve));
    const mine = { asked: false, posted: false, stop };
    this.#filters.add(mine);
    const stopped: Filtered = { ok: false, rows: 0, said: "", stopped: true };
    try {
      await Promise.race([before, asked]);
      for (let tries = 0; ; tries += 1) {
        while (this.#running !== null && !mine.asked) await Promise.race([this.#idle, asked]);
        // Asked to stop while it waited its turn: the worker is not asked at all.
        if (mine.asked) return stopped;
        const runs = this.#runs;
        let found;
        mine.posted = true;
        try {
          if (condition.trim() !== "") this.#flag?.lower();
          found = expect(await this.#ask({ type: "filter", name, condition }), "filter");
        } finally {
          mine.posted = false;
        }
        // Asked to stop: stopped, whatever the worker had come to meanwhile.
        if (mine.asked) {
          this.#filter = null;
          return stopped;
        }
        if (found.stopped === true && tries < 4) continue;
        const answer: Filtered = { ok: found.ok, rows: found.rows, said: found.said };
        if (found.stopped === true) answer.stopped = true;
        this.#filter = { name, condition, runs, answer };
        return answer;
      }
    } finally {
      this.#filters.delete(mine);
      done();
    }
  }

  /** Resolves when the filter that is going has ended; resolved where none is. */
  #filtered: Promise<void> = Promise.resolve();
  /**
   * The filters asked for and not yet answered: whether each was asked to stop, and whether
   * the worker has been asked for it.
   */
  #filters = new Set<{ asked: boolean; posted: boolean; stop: () => void }>();

  /** Whether a filter of rows is going, or waits its turn. */
  get filtering(): boolean {
    return this.#filters.size > 0;
  }

  /**
   * Whether the rows of this condition are already kept in the worker, for the frames it
   * holds: asking for them then waits for no filter.
   */
  hasFilter(name: string, condition: string): boolean {
    const held = this.#filter;
    return (
      held !== null &&
      held.name === name &&
      held.condition === condition.trim() &&
      held.runs === this.#runs
    );
  }

  /**
   * Ask the filter that is going to end before its next step (release 0.5, step 28), and
   * every filter that waits its turn not to begin. The answer of each is then that it was
   * stopped, and every row of the frame stays. `false` where no filter is going. Where the
   * worker shares no memory to ask through, the filter runs to its end and its rows are let
   * go.
   */
  cancelFilter(): boolean {
    if (this.#filters.size === 0) return false;
    let posted = false;
    for (const one of this.#filters) {
      one.asked = true;
      posted ||= one.posted;
      one.stop();
    }
    // The flag is a run's while one goes: the filter is then stopped by its answer alone.
    if (posted && this.#running === null) this.#flag?.raise();
    return true;
  }

  /**
   * A data file of the project read for the import preview (release 0.5, step 19): the engine
   * runs the one statement that binds `call`, the `import(…)` to be written, as it would run
   * it in `script`, and gives the first `rows` rows. It is run apart from the runs of the
   * page: the last run's frames, prints and plots stay as they are, and so does a filter.
   * With `look`, the path of the file, the answer has what there is to choose from in it, and
   * with `member` in that file of a zip archive.
   */
  async importPreview(
    script: string,
    call: string,
    rows: number,
    look = "",
    waits: () => void = () => {},
    member = "",
  ): Promise<Previewed> {
    const ask = async () =>
      expect(
        await this.#ask({ type: "importPreview", script, call, rows, look, member }),
        "preview",
      );
    let found = await ask();
    // The file wants the readers' file (a workbook), which the engine is without: it is
    // fetched, `waits` told first, and the file asked for again (release 0.5, step 20).
    // Rejects where it did not come.
    if (found.readers === true) {
      waits();
      if (await this.bring("readers")) found = await ask();
    }
    const { ok, total, variables, rows: cells, said, sheets } = found;
    const { members, arrays, lines, longest } = found;
    return {
      ok,
      total,
      variables,
      rows: cells,
      said,
      sheets,
      ...(members === undefined ? {} : { members }),
      ...(arrays === undefined ? {} : { arrays }),
      ...(lines === undefined ? {} : { lines }),
      ...(longest === undefined ? {} : { longest }),
    };
  }

  /** A frame of the last run, by the name of its binding, as the bytes of an Arrow stream. */
  async frame(name: string): Promise<Uint8Array> {
    return expect(await this.#ask({ type: "frame", name }), "frame").bytes;
  }

  /** A file of the project, one put in or one a run wrote, or `null` where there is none. */
  async read(path: string): Promise<Uint8Array | null> {
    return expect(await this.#ask({ type: "read", path }), "read").bytes;
  }

  #ask(request: Request, transfer?: Transferable[]): Promise<Reply> {
    const worker = this.#worker;
    if (worker === null) {
      return Promise.reject(new EngineError("the engine's worker is not started"));
    }
    const id = this.#nextId++;
    return new Promise<Reply>((resolve, reject) => {
      this.#waiting.set(id, { resolve, reject });
      worker.postMessage({ ...request, id }, transfer);
    });
  }

  #hear(said: Exclude<FromWorker, { type: "ready" }>): void {
    if (
      said.type === "ranges" ||
      said.type === "started" ||
      said.type === "finished" ||
      said.type === "pass" ||
      said.type === "output"
    ) {
      if (said.example === true) {
        // An example's, not the reader's run's.
        this.#example?.listener?.(said);
        return;
      }
      const running = this.#running;
      if (running !== null) {
        if (said.type === "output") {
          running.stdout += said.stdout;
          running.stderr += said.stderr;
        }
        running.listener?.(said);
      }
      return;
    }
    const waiting = said.id === undefined ? undefined : this.#waiting.get(said.id);
    if (said.id === undefined || waiting === undefined) {
      return;
    }
    this.#waiting.delete(said.id);
    waiting.resolve(said);
  }

  /** The script whose frames the worker holds, or `null` (see `#framesOf`). */
  get framesOf(): string | null {
    return this.#framesOf;
  }

  /** End the worker and everything that waits on it. */
  #end(error: Error): void {
    this.#worker?.terminate();
    this.#worker = null;
    this.#framesOf = null;
    this.#later = new Map();
    this.#ready = null;
    this.#project = null;
    this.#flag = null;
    this.#running = null;
    this.#example = null;
    const waiting = [...this.#waiting.values()];
    this.#waiting.clear();
    for (const one of waiting) {
      one.reject(error);
    }
  }
}

/** A plot laid out, as the worker's answer has it; what it says of the theme only where it does. */
function laidOut(plot: Extract<Reply, { type: "plot" }>): LaidOut {
  const laid: LaidOut = { ran: plot.ran, held: plot.held, svg: plot.svg, message: plot.message };
  if (plot.theme !== undefined) laid.theme = plot.theme;
  if (plot.dark !== undefined) laid.dark = plot.dark;
  if (plot.themed !== undefined) laid.themed = plot.themed;
  if (plot.frame !== undefined) laid.frame = plot.frame;
  if (plot.graph !== undefined) laid.graph = plot.graph;
  return laid;
}

/** The reply, where it is of the kind asked for; the worker's own words as an error otherwise. */
function expect<Kind extends Reply["type"]>(
  reply: Reply,
  kind: Kind,
): Extract<Reply, { type: Kind }> {
  if (reply.type === kind) {
    return reply as Extract<Reply, { type: Kind }>;
  }
  throw new EngineError(
    reply.type === "error"
      ? reply.message
      : `the worker answered \`${reply.type}\`, not \`${kind}\``,
  );
}

/**
 * The browser's cancel flag: four bytes the interface and the worker share. A browser gives
 * shared memory only to a page that is cross-origin isolated; elsewhere there is none.
 */
function sharedFlag(): CancelFlag | null {
  const isolated = (globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated;
  if (typeof SharedArrayBuffer === "undefined" || isolated === false) {
    return null;
  }
  const shared = new SharedArrayBuffer(4);
  const flag = new Int32Array(shared);
  return {
    raise: () => void Atomics.store(flag, 0, 1),
    lower: () => void Atomics.store(flag, 0, 0),
    shared,
  };
}
