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
  /** The page is being loaded again. */
  | { state: "loading"; version: string }
  /** There is nothing newer than this window's release. */
  | { state: "newest" }
  /** The host did not answer: nothing is known, and nothing was changed. */
  | { state: "unknown" }
  /** The kept copy could not be brought up to date: it is removed, and the app loaded afresh. */
  | { state: "afresh"; version: string };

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
   * for the site with that release.
   */
  bringUp(release: string): Promise<boolean>;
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
  if (!kept || (await browser.bringUp(host.id).catch(() => false))) {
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
  now.state === "loading" ||
  now.state === "afresh";
