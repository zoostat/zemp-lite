// **Load the newest version** (release 0.5, step 6; open decision #456, point 2). Settings
// has the link beside the version. It asks the host at once for the newest release, waits
// until the browser keeps it, and loads the page again; where there is nothing newer it says
// so, with the version; where the copy the browser keeps cannot be brought up to date it
// removes the app's own copies (the keeper and the releases it holds) and loads the app from
// the host afresh. It touches the app's own copies alone: never a project, a file of one, a
// setting or a note.
//
// This file is what is decided, with the browser given from outside (`newest.svelte.ts`), so
// that each way it can go is tested with no browser.
//
// The handover from the keeper the browser has to the newer one is followed here too
// (`handOver`; step 41a). It can stand still at several points, each of which was made to
// happen: the browser's look at the keeper's file, the fetching of the newer release, the
// older keeper's work in hand (a file it is passing on, a question it is answering), during
// which no browser lets the newer one take over, and the newer keeper's first answer, which
// waits behind every other question asked of it. Each is waited for with a patience of its
// own, and only a copy that does not move through all of it is removed.
import { staged } from "./version";

/** A release as the host has it: its id and the version it says. */
export interface HostRelease {
  id: string;
  version: string;
}

/**
 * The release a keeper's file is of. The host is asked for the keeper's file itself
 * (`/sw.js`), which the keeper never answers and the host never lets a browser keep: the
 * build writes the release into it on one line (`tools/keep-lib.mjs`, `keeperOf`), and this
 * reads that line. `null` where the text is no keeper's.
 */
export function releaseIn(keeper: string): HostRelease | null {
  const found = /^const RELEASE = (\{.*\});$/m.exec(keeper);
  if (found === null) return null;
  try {
    const { id, version } = JSON.parse(found[1] ?? "") as Record<string, unknown>;
    if (typeof id !== "string" || id === "" || typeof version !== "string") return null;
    return { id, version };
  } catch {
    return null;
  }
}

/** How the loading of the newest version stands. */
export type Newest =
  /** Not asked for. */
  | { state: "idle" }
  /** The host is being asked. */
  | { state: "asking" }
  /** A newer release is being fetched and kept; the page loads again when it is. */
  | { state: "keeping"; version: string }
  /**
   * The newer release is kept, and its keeper waits for the one before it to end what it has
   * in hand; the page loads again when the browser has changed over.
   */
  | { state: "waiting"; version: string }
  /** The page is being loaded again. */
  | { state: "loading"; version: string }
  /** There is nothing newer than this window's release. */
  | { state: "newest" }
  /** The host did not answer: nothing is known, and nothing was changed. */
  | { state: "unknown" }
  /** The kept copy could not be brought up to date: it is removed, and the app loaded afresh. */
  | { state: "afresh"; version: string };

/** How a handover stands while it is waited for: the release arriving, or kept and waiting. */
export type Standing = "fetching" | "waiting";

/** A keeper, as the following of a handover reads it: the browser's `ServiceWorker` is one. */
export interface KeeperLike {
  readonly state: string;
  addEventListener(type: "statechange", heard: () => void): void;
  removeEventListener(type: "statechange", heard: () => void): void;
}

/** The browser's part in a handover, with its clock. */
export interface Handover<K extends KeeperLike> {
  /** The site's registration: the keeper arriving, the one waiting, the one that answers. */
  registration: {
    readonly installing: K | null;
    readonly waiting: K | null;
    readonly active: K | null;
    /** Have the browser look at the keeper's file afresh. */
    update(): Promise<unknown>;
  };
  /** The release a keeper says it answers with, or `null` where no word came within `within` ms. */
  answers(keeper: K, within: number): Promise<string | null>;
  /** Wait this long. */
  pause(ms: number): Promise<void>;
  /** The time now, in milliseconds. */
  now(): number;
}

/** How long each part of a handover is waited for, in milliseconds. */
export const PATIENCE = {
  /**
   * The whole of it, after which the kept copy is said not to move. Three minutes, as at step
   * 6: a release's starting files on a slow line, or a large file the older keeper is still
   * passing on, take minutes and end by themselves, and a copy removed sooner is one that was
   * in good order.
   */
  whole: 180_000,
  /** The browser's look at the keeper's file: what has arrived by then is followed all the same. */
  look: 30_000,
  /** One asking of a keeper. */
  asking: 5_000,
  /** A keeper is asked again for this long: its answer waits behind every other question. */
  answer: 30_000,
  /** How often the browser looks where no newer keeper has arrived, and the wait between. */
  looks: 3,
  between: 2_000,
  /** A keeper that has stood waiting this long is said to be waiting. */
  settled: 2_000,
} as const;

/** Follow a keeper that is arriving until it has taken over, has failed, or time is out. */
function followed<K extends KeeperLike>(
  keeper: K,
  browser: Handover<K>,
  within: number,
  stands: (how: Standing) => void,
): Promise<"activated" | "redundant" | "late"> {
  return new Promise((done) => {
    let over = false;
    const end = (how: "activated" | "redundant" | "late"): void => {
      if (over) return;
      over = true;
      keeper.removeEventListener("statechange", heard);
      done(how);
    };
    let settling = false;
    const heard = (): void => {
      if (keeper.state === "activated") return end("activated");
      if (keeper.state === "redundant") return end("redundant");
      if (over) return;
      if (keeper.state === "activating") return;
      if (keeper.state !== "installed") return stands("fetching");
      // It keeps its release, and waits for the keeper before it. That is a moment where
      // that one has nothing in hand, and is said only where it lasts.
      if (settling) return;
      settling = true;
      void browser.pause(PATIENCE.settled).then(() => {
        if (!over && keeper.state === "installed") stands("waiting");
      });
    };
    keeper.addEventListener("statechange", heard);
    void browser.pause(within).then(() => end("late"));
    heard();
  });
}

/** Ask a keeper which release it answers with, and again while no word comes, for a while. */
async function asked<K extends KeeperLike>(
  keeper: K,
  browser: Handover<K>,
  within: number,
): Promise<string | null> {
  const until = browser.now() + within;
  for (;;) {
    const rest = until - browser.now();
    if (rest <= 0) return null;
    const says = await browser.answers(keeper, Math.min(PATIENCE.asking, rest));
    if (says !== null) return says;
  }
}

/**
 * Have the browser look at the keeper's file afresh, and follow the handover: whether the
 * keeper that answers for the site then answers with this release. A keeper keeps its
 * release's starting files before it takes over, so by then the browser keeps the release.
 *
 * Where it can stand still, and what is done (release 0.5, step 41a; open decision #456):
 * - the browser's look does not answer, or is refused: what has arrived is followed all the
 *   same, and where nothing has, the browser is asked to look again, a few times;
 * - nothing newer arrives and the keeper answers with another release: a place of the host
 *   may still have the older file for some seconds, so the browser looks again likewise;
 * - the newer release is arriving: waited for, for the whole patience;
 * - it is kept, and its keeper waits for the one before it to end what it has in hand:
 *   waited for likewise, and said (`waiting`), since nothing is being fetched any more;
 * - it has taken over and its word does not come: it is asked again, for half a minute.
 * A keeper that fails, one that answers with a third release, and one that gives no word at
 * all end it at once: the kept copy does not move.
 */
export async function handOver<K extends KeeperLike>(
  to: string,
  browser: Handover<K>,
  stands: (how: Standing) => void = () => {},
): Promise<boolean> {
  const { registration } = browser;
  const until = browser.now() + PATIENCE.whole;
  const left = (): number => Math.max(0, until - browser.now());
  for (let looked = 1; ; looked += 1) {
    const look = Promise.resolve()
      .then(() => registration.update())
      .then(
        () => {},
        () => {},
      );
    await Promise.race([look, browser.pause(Math.min(PATIENCE.look, left()))]);
    const arriving = registration.installing ?? registration.waiting;
    if (arriving !== null) {
      if ((await followed(arriving, browser, left(), stands)) !== "activated") return false;
    }
    const active = registration.active;
    const says =
      active === null ? null : await asked(active, browser, Math.min(PATIENCE.answer, left()));
    if (says === to) return true;
    // One that arrived and says another release, and one that says nothing, do not move.
    if (arriving !== null || (active !== null && says === null)) return false;
    if (looked >= PATIENCE.looks || left() === 0) return false;
    await browser.pause(Math.min(PATIENCE.between, left()));
  }
}

/** The browser, as the loading needs it. */
export interface Surroundings {
  /** The release this page is of; `null` where the page is not a built release. */
  mine: string | null;
  /** The newest release, asked of the host past every copy; `null` where it did not answer. */
  host(): Promise<HostRelease | null>;
  /** Whether a keeper answers for the site in this browser. */
  kept(): Promise<boolean>;
  /**
   * Have the browser fetch and keep the release, and wait: whether its keeper then answers
   * for the site with that release. `stands` hears how the handover stands as it is waited
   * for.
   */
  bringUp(release: string, stands: (how: Standing) => void): Promise<boolean>;
  /** Remove the app's own copies: the keeper, and every release it holds. Nothing else. */
  removeCopies(): Promise<void>;
  /** Load the page again. */
  load(): void;
}

/**
 * Load the newest version. Each state is said as it is reached; the last one said is where
 * it ended: `newest` or `unknown` with the page as it was, `loading` or `afresh` with the
 * page being loaded again.
 */
export async function loadNewest(
  browser: Surroundings,
  say: (state: Newest) => void,
): Promise<void> {
  say({ state: "asking" });
  const host = await browser.host().catch(() => null);
  if (host === null) return say({ state: "unknown" });
  if (host.id === browser.mine) return say({ state: "newest" });
  const version = host.version;
  say({ state: "keeping", version });
  // A browser with no keeper keeps no copy: the page is the host's as soon as it is loaded.
  const kept = await browser.kept().catch(() => false);
  let following = true;
  const stands = (how: Standing): void => {
    if (following) say({ state: how === "waiting" ? "waiting" : "keeping", version });
  };
  const brought = kept && (await browser.bringUp(host.id, stands).catch(() => false));
  following = false;
  if (!kept || brought) {
    say({ state: "loading", version });
    return browser.load();
  }
  // The kept copy did not move. It is removed only while the host still answers: with no
  // network the kept copy is the only one there is.
  const still = await browser.host().catch(() => null);
  if (still === null) return say({ state: "unknown" });
  say({ state: "afresh", version: still.version });
  try {
    await browser.removeCopies();
  } catch {
    // What could be removed has been; the page is loaded again either way.
  }
  browser.load();
}

/** What Settings says of each state, beside the link; nothing before it is asked for. */
export function newestWords(now: Newest, mine: string): { words: string; good: boolean } {
  switch (now.state) {
    case "idle":
      return { words: "", good: true };
    case "asking":
      return { words: "Asking the host for the newest version", good: true };
    case "keeping":
      return {
        words: `Zemp Lite ${staged(now.version)} is being fetched: the page loads again when this browser keeps it`,
        good: true,
      };
    case "waiting":
      return {
        words: `Zemp Lite ${staged(now.version)} is kept in this browser. The page loads again as soon as the browser changes over to it`,
        good: true,
      };
    case "loading":
      return { words: `Loading Zemp Lite ${staged(now.version)}`, good: true };
    case "newest":
      return { words: `This is the newest version: Zemp Lite ${staged(mine)}`, good: true };
    case "unknown":
      return {
        words:
          "The host did not answer, so the newest version is not known. Check the network, then try again",
        good: false,
      };
    case "afresh":
      return {
        words: `The copy this browser keeps could not be brought up to date. It is being removed, and Zemp Lite ${staged(now.version)} loaded afresh. No project, file or setting is touched`,
        good: true,
      };
  }
}

/** Whether the link can be pressed: not while it is at work, or the page is loading again. */
export const newestBusy = (now: Newest): boolean =>
  now.state === "asking" ||
  now.state === "keeping" ||
  now.state === "waiting" ||
  now.state === "loading" ||
  now.state === "afresh";
