// Zemp Lite with no network (release 0.4, step 18; open decision #247, K2). The browser keeps
// the release's own files, each checked against the digest the build gives it, through the
// keeper the build writes beside the app (`tools/keeper.js`, served as `/sw.js`). This file
// is what the page knows of it: whether its release is kept, whether a newer one has arrived,
// and what the screens say of each.

/** How the keeping of the app stands for this window. */
export type Kept =
  /** The browser has no keeper, or the page is not a built release: nothing is kept. */
  | "cannot"
  /** The keeper is fetching the release, or has not said yet. */
  | "keeping"
  /** The release this window is of is kept whole: it opens with no network. */
  | "kept"
  /** The keeping failed: a file did not arrive, or was not the file. It is tried again at the next visit. */
  | "not";

/** What the keeper says when asked (`tools/keeper.js`, `state`). */
export interface Said {
  /** The release the keeper answers with for a page loaded now. */
  release: string;
  /** Every release kept. */
  releases: string[];
  /** The bytes kept in all. */
  bytes: number;
}

/** What the keeper said, if it is what a keeper says. */
export function saidOf(data: unknown): Said | null {
  if (typeof data !== "object" || data === null) return null;
  const { release, releases, bytes } = data as Record<string, unknown>;
  if (typeof release !== "string" || !Array.isArray(releases)) return null;
  if (!releases.every((one): one is string => typeof one === "string")) return null;
  return { release, releases, bytes: typeof bytes === "number" && bytes >= 0 ? bytes : 0 };
}

/**
 * How this window stands, from what the keeper said: `mine` is the release the page is of,
 * and `arriving` whether a keeper is still at work. A newer release has arrived where the
 * keeper would answer a page loaded now with another release than this window's, and no
 * keeper is still at work.
 */
export function standing(
  mine: string,
  said: Said | null,
  arriving: boolean,
): { kept: Kept; newer: boolean } {
  if (said === null) return { kept: arriving ? "keeping" : "not", newer: false };
  const kept: Kept = said.releases.includes(mine) ? "kept" : arriving ? "keeping" : "not";
  return { kept, newer: said.release !== mine && !arriving };
}

/** The words of Settings for the app's own keeping, with whether they are good news. */
export function keptWords(kept: Kept, newer: boolean): { words: string; good: boolean } {
  if (kept === "kept") {
    return {
      words: newer
        ? "Kept in this browser. A newer version has arrived: load the page again to use it"
        : "Kept in this browser: it opens and runs with no network",
      good: true,
    };
  }
  if (kept === "keeping") {
    return { words: "Being fetched, to be kept in this browser", good: true };
  }
  if (kept === "not") {
    return {
      words:
        "Not kept: a file of it did not arrive. It needs the network to open, and is fetched again at the next visit",
      good: false,
    };
  }
  return { words: "Not kept: in this browser it needs the network to open", good: false };
}

/**
 * The space the projects take, from the browser's figure for the whole site less what the
 * keeper holds of the app itself; never less than nothing. `null` where the browser gives none.
 */
export function withoutTheApp<E extends { usage?: number; quota?: number }>(
  estimate: E | null | undefined,
  bytes: number,
): E | null | undefined {
  if (estimate === null || estimate === undefined || typeof estimate.usage !== "number") {
    return estimate;
  }
  return { ...estimate, usage: Math.max(0, estimate.usage - bytes) };
}
