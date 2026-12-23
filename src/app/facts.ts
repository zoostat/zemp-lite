// What the landing page says of the engine (release 0.2.4, step 4; open decision #220, item
// 3): its size as it travels, taken from the engine the release runs when the app is built
// (`tools/facts.mjs`), never written by hand. `null` only before the worker is built, where
// there is no build either. The example of a run that the front page showed from 0.3.1 went
// with that page (release 0.4.1, step 5; open decision #425, point 7).

/** The facts of the engine this build carries. */
export interface Facts {
  /** The engine as it travels to a browser, in bytes. */
  travels: number;
}

export const FACTS: Facts | null = __ZEMP_FACTS__;

/** A size as the screens write it: megabytes to one decimal, as "2.9 MB". */
export function megabytes(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
