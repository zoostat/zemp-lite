// The Paper module fetched ahead (release 0.4, step 19; open decision #384, point 1). Once the
// app has started, the browser has done keeping the app (step 18) and the page is at rest, the
// module and its fonts are fetched quietly and checked against the build's digests, as when a
// paper is opened; passing through the keeper they are kept with the release's other files,
// so that Paper opens at once, and with no network. Nothing is fetched where the browser says
// that its user is saving data or that the connection is metered: Paper is then fetched when
// a paper is opened, with its bar, as before.
import type { Kept } from "../app/offline";

/** What a browser says of its connection (`navigator.connection`), where it says anything. */
export interface Line {
  /** The user has asked the browser to save data. */
  saveData?: boolean;
  /** The kind of connection: a mobile network's is counted, and taken to be metered. */
  type?: string;
}

/**
 * Whether the browser says that its user is saving data, or that the connection is metered:
 * nothing is fetched ahead then, and a file is fetched when it is first wanted.
 */
export function sparing(line: Line | undefined): boolean {
  return line?.saveData === true || line?.type === "cellular";
}

/** Whether to fetch ahead now, later, or not in this window. */
export type Ahead = "fetch" | "wait" | "never";

/**
 * Whether the module is to be fetched ahead: never where the browser is saving data or the
 * connection is metered; not until the app has started and the browser has done keeping it
 * (its first visit fetches the engine first, then the app's own files); then, yes.
 */
export function aheadOf(started: boolean, kept: Kept, line: Line | undefined): Ahead {
  if (sparing(line)) return "never";
  if (!started || kept === "keeping") return "wait";
  return "fetch";
}

/** What the browser says of its connection, where it says anything. */
export function lineOf(navigatorOf: Navigator): Line | undefined {
  return (navigatorOf as Navigator & { connection?: Line }).connection;
}

/** Wait until the page is at rest: the browser's idle time, or a while where it has none. */
export function whenIdle(): Promise<void> {
  return new Promise((done) => {
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(() => done(), { timeout: 5000 });
    } else {
      setTimeout(done, 1500);
    }
  });
}

/**
 * Wait until a keeper answers this page, where one has kept the app: only then do the files
 * fetched pass through it and get kept. A while at most; then the files are fetched as the
 * browser would fetch them.
 */
export function answeredByKeeper(kept: Kept): Promise<void> {
  if (kept !== "kept" || !("serviceWorker" in navigator)) return Promise.resolve();
  if (navigator.serviceWorker.controller !== null) return Promise.resolve();
  return new Promise((done) => {
    navigator.serviceWorker.addEventListener("controllerchange", () => done(), { once: true });
    setTimeout(done, 10_000);
  });
}
