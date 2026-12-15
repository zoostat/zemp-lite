// The Paper module as the app holds it: not there until a paper is opened, then fetched and
// started once, and the same module for every paper of the window afterwards (release 0.3,
// step 11b). The part of the app that knows the module's files (`browser.ts`) is itself
// asked for only then, so the app's start fetches no byte of the module. From release 0.4,
// step 19, the files may be fetched ahead once the app has started (`ahead.ts`), and opening
// a paper then only starts the module.
import type { Progress } from "./fetching";
import type { PaperModule } from "./module";

/** What the build says of the module as it travels; `null` before the module is built. */
export const PAPER_FACTS = __PAPER_FACTS__;

/** The bytes that travel the first time a paper is opened: the module and its fonts, packed. */
export const PAPER_TRAVELS: number | null = PAPER_FACTS?.travels ?? null;

/** What loads the module: the browser's, or a stand-in for it. */
export type Load = (tell?: (progress: Progress) => void) => Promise<PaperModule>;

/** What fetches the module's files ahead, without starting it: the browser's, or a stand-in. */
export type FetchAhead = (tell?: (progress: Progress) => void) => Promise<void>;

/** Whether the browser keeps the module's files already, each checked: the browser's, or a stand-in. */
export type KeptAlready = () => Promise<boolean>;

export class Papers {
  readonly #load: Load;
  readonly #fetchAhead: FetchAhead;
  readonly #keptAlready: KeptAlready;
  #loading: Promise<PaperModule> | null = null;
  #module: PaperModule | null = null;
  /** The fetching ahead, once begun: whether it brought every file. */
  #ahead: Promise<boolean> | null = null;
  #here = false;
  /** Who hears how far the fetching ahead has gone: a paper opened while it goes on. */
  #heard: ((progress: Progress) => void) | null = null;
  /** How far the fetching ahead last said it had gone, for whoever begins to hear of it then. */
  #said: Progress | null = null;

  constructor(
    load: Load = async (tell) => (await import("./browser")).loadPaper(tell),
    fetchAhead: FetchAhead = async (tell) => (await import("./browser")).fetchAhead(tell),
    keptAlready: KeptAlready = async () => (await import("./browser")).keptAlready(),
  ) {
    this.#load = load;
    this.#fetchAhead = fetchAhead;
    this.#keptAlready = keptAlready;
  }

  /** Whether the module is here: fetched and started. */
  get ready(): boolean {
    return this.#module !== null;
  }

  /**
   * Whether the module's files are in this browser, fetched ahead and checked (or the module
   * is started): opening a paper then fetches nothing, and shows no bar.
   */
  get here(): boolean {
    return this.#here || this.#module !== null;
  }

  /**
   * Whether the module's files are here: fetched ahead in this window, or kept by the browser
   * from before, each checked, which is looked for now. Looked for before a paper's fetching
   * is shown, so that a paper opened before this window's fetching ahead has run shows no bar
   * for files the browser has.
   */
  async lookForKept(): Promise<boolean> {
    if (this.here) return true;
    try {
      if (await this.#keptAlready()) this.#here = true;
    } catch {
      // Where the browser's store cannot be read, the files are fetched as before.
    }
    return this.here;
  }

  /**
   * Fetch the module's files ahead of a paper, once in a window (release 0.4, step 19): checked
   * and kept by the browser, not started. Whether every file is here; a failure is not said,
   * since opening a paper then fetches the files as before.
   */
  fetchAhead(): Promise<boolean> {
    if (this.#ahead === null) {
      if (this.#loading !== null)
        return this.#loading.then(
          () => true,
          () => false,
        );
      this.#ahead = this.#fetchAhead((progress) => {
        this.#said = progress;
        this.#heard?.(progress);
      }).then(
        () => (this.#here = true),
        () => false,
      );
    }
    return this.#ahead;
  }

  /**
   * The module, fetched and started the first time it is asked for. `tell` hears how far the
   * fetching has gone: where the files are being fetched ahead, that fetching, which is then
   * waited for; where they are here, there is nothing to tell. Whoever asks while the module
   * is being fetched waits for the same fetching, and does not hear of it. Where it fails, the
   * next asking fetches afresh.
   */
  module(tell?: (progress: Progress) => void): Promise<PaperModule> {
    if (this.#loading === null) {
      const ahead = this.#ahead;
      const fetched = async (): Promise<PaperModule> => {
        if (ahead !== null && !this.#here) {
          this.#heard = tell ?? null;
          // Where it stands now is told at once: a file being asked for again says nothing
          // more until it comes (release 0.4, step 24a).
          if (this.#said !== null) tell?.(this.#said);
          try {
            await ahead;
          } finally {
            this.#heard = null;
          }
        }
        return this.#load(this.#here ? undefined : tell);
      };
      const loading = fetched().then(
        (module) => {
          this.#module = module;
          return module;
        },
        (error: unknown) => {
          if (this.#loading === loading) this.#loading = null;
          throw error;
        },
      );
      this.#loading = loading;
    }
    return this.#loading;
  }

  /** End the module's worker, which returns its memory to the browser. */
  close(): void {
    this.#module?.close();
    this.#module = null;
    this.#loading = null;
  }
}
