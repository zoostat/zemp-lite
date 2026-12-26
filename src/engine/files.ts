// The files of the engine's build as a window has them (release 0.5, step 4; open decision
// #384, point 2). The engine a browser is sent is without its full help pages, its sample
// datasets and its large readers: three files of the same build, each fetched by the name the
// engine asks for it by and held to the digest the build wrote, so that what an engine is
// given is the file of this release and no other.
//
// The help pages and the datasets are fetched once in a window and held here: the window
// has two engines (one that runs, one that answers the editor), a project closed and another
// opened starts both afresh, and each new worker is given what the window holds without the
// network being asked again. The readers are several times the size of the other two and
// wanted by few projects: they are fetched for whoever wants them and not held here (the
// browser's keeper holds them).
import { fetchAll, FetchError, type Carried, type Fetching, type Get } from "../paper/fetching";
import type { EngineFiles } from "./engine";
import type { EngineFile } from "./messages";

/** The three files as the build carries them: each with its address and its digest. */
export type CarriedFiles = Record<EngineFile, Carried & { travels?: number }>;

/** Those a window holds once it has fetched them. */
export const HELD: readonly EngineFile[] = ["help", "data"];

export class WindowFiles implements EngineFiles {
  readonly #carried: CarriedFiles | null;
  readonly #get: Get;
  readonly #how: () => Fetching;
  readonly #digest: ((bytes: Uint8Array<ArrayBuffer>) => Promise<ArrayBuffer>) | undefined;
  /** The files being fetched, by their names: whoever asks meanwhile waits for the same one. */
  readonly #coming = new Map<string, Promise<Uint8Array>>();
  /** Those that have come and are held. */
  readonly #here = new Map<string, Uint8Array>();

  /**
   * `carried` is what the build says of the three (`null` where the app is run without a
   * built worker: the unit tests); `get` asks the host; `how` is how a file is asked for
   * again where the host says "not yet".
   */
  constructor(
    carried: CarriedFiles | null,
    get: Get,
    how: () => Fetching = () => ({}),
    digest?: (bytes: Uint8Array<ArrayBuffer>) => Promise<ArrayBuffer>,
  ) {
    this.#carried = carried;
    this.#get = get;
    this.#how = how;
    this.#digest = digest;
  }

  /** What the build says of one of the three, or `null`. */
  carried(which: EngineFile): Carried | null {
    return this.#carried?.[which] ?? null;
  }

  travels(which: EngineFile): number | null {
    return this.#carried?.[which].travels ?? null;
  }

  /** Whether the window holds one of the three. */
  has(which: EngineFile): boolean {
    const name = this.#carried?.[which].name;
    return name !== undefined && this.#here.has(name);
  }

  held(name: string): Uint8Array | null {
    return this.#here.get(name)?.slice() ?? null;
  }

  /**
   * A file by the name the engine asks for it by: fetched and checked, or what the window
   * holds. Whoever asks is given bytes of their own, since they are passed on to a worker. A
   * file that did not come, or came wrong, is not kept: the next asking begins again.
   */
  async fetch(name: string): Promise<Uint8Array> {
    const here = this.#here.get(name);
    if (here !== undefined) return here.slice();
    let one = this.#coming.get(name);
    if (one === undefined) {
      const found = Object.entries(this.#carried ?? {}).find(([, file]) => file.name === name);
      one = (async () => {
        if (found === undefined) {
          throw new FetchError(`${name}: this build carries no such file of the engine`, "wrong");
        }
        const [which, carried] = found as [EngineFile, Carried];
        const [bytes] = await fetchAll([carried], this.#get, undefined, this.#digest, this.#how());
        if (HELD.includes(which)) this.#here.set(name, bytes as Uint8Array);
        return bytes as Uint8Array;
      })();
      this.#coming.set(name, one);
      const gone = () => {
        if (this.#coming.get(name) === one) this.#coming.delete(name);
      };
      one.then(gone, gone);
    }
    return (await one).slice();
  }

  /**
   * Fetch the files a window holds, where it does not hold them yet: asked when the app has
   * started and the page is at rest. Rejects where one did not come.
   */
  async ahead(): Promise<void> {
    const carried = this.#carried;
    if (carried === null) return;
    await Promise.all(HELD.map((which) => this.fetch(carried[which].name)));
  }
}

/** What each file is, as a reader is told of it. */
const CALLED: Record<EngineFile, string> = {
  help: "the help pages",
  data: "the sample datasets",
  readers: "the readers of Parquet, Excel and OpenDocument files",
};

/** Megabytes to one decimal, as the Start screen writes the engine's size. */
const megabytes = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`;

/** `a`, `a and b`, `a, b and c`. */
function listed(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * The one line that says what is being fetched and why (release 0.5, step 4): the files by
 * what they are, that the script uses them (or that a file put into the project needs them),
 * and their size as they travel, which is fetched once. `travels` is each file's size
 * packed, where the build says it.
 */
export function fetchingWords(
  files: readonly EngineFile[],
  travels: (which: EngineFile) => number | null = () => null,
  whom: "run" | "file" = "run",
): string {
  const sizes = files.map(travels);
  const size = sizes.every((one): one is number => one !== null)
    ? ` (${megabytes(sizes.reduce((sum, one) => sum + one, 0))}, once)`
    : "";
  const why = whom === "file" ? "which a file of this project needs" : "which this script uses";
  return `fetching ${listed(files.map((which) => CALLED[which]))}, ${why}${size}`;
}

/**
 * Why files of the engine's build did not come, in plain words, as the Start screen and the
 * paper say it of theirs (release 0.4, step 24a): what happened and what to do, without its
 * last full stop. `what` is the thing as the sentence begins with it: "The rest of this page".
 */
export function notFetched(what: string, error: unknown): string {
  const why = error instanceof FetchError ? error.why : "refused";
  switch (why) {
    case "not-yet":
      return `${what} could not be fetched just now. Try again in a minute`;
    case "updated":
      return "Zemp Lite was updated while this window was open. Load the page again to use the new version";
    case "no-answer":
      return `${what} could not be fetched, because nothing answered. Check the network, then try again`;
    case "stopped":
      return `${what} stopped arriving before all of it had come. Try again`;
    case "wrong":
      return `${what} could not be fetched: what came was not the file of this version`;
    default:
      return `${what} could not be fetched. Try again`;
  }
}

/**
 * The files by what they are, to begin such a sentence: "The sample datasets"; or within
 * one, without the capital.
 */
export function calledOf(files: readonly EngineFile[], begins = true): string {
  const said = listed(files.map((which) => CALLED[which]));
  return begins ? said.charAt(0).toUpperCase() + said.slice(1) : said;
}
