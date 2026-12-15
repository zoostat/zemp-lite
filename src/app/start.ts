// What the loading screen shows of the engine's start (release 0.2.4, step 6b; open decision
// #220, item 10): a bar that glides however fast the steps finish, steps that are marked done
// as the bar passes them, and a first step that says truly how the engine came: over the
// network, with the bytes that travelled, or from the browser's own keeping.
import { FetchError, type Why } from "../paper/fetching";

export type State = "waiting" | "going" | "done" | "failed";

/** How long the bar takes to fill where nothing holds it back, in milliseconds. */
export const GLIDE_MS = 1000;

/** The share of the bar each step has: the fetching is the long one. */
export const SHARE = { fetching: 70, checking: 15, starting: 15 } as const;

/** Where the three steps have got to, of a hundred: the fetching counted by the share that has come. */
export function reached(steps: Steps, share: number | null): number {
  return (
    (steps.fetching === "done" ? SHARE.fetching : ((share ?? 0) * SHARE.fetching) / 100) +
    (steps.checking === "done" ? SHARE.checking : 0) +
    (steps.starting === "done" ? SHARE.starting : 0)
  );
}

/**
 * The bar a moment later: it moves towards where the steps have got to, never faster than
 * the whole bar in `GLIDE_MS`, and never backwards unless the steps begin again.
 */
export function glided(shown: number, target: number, elapsed: number): number {
  if (target < shown) return target;
  return Math.min(target, shown + (Math.max(0, elapsed) / GLIDE_MS) * 100);
}

export interface Steps {
  fetching: State;
  checking: State;
  starting: State;
}

/**
 * The steps as the screen marks them: a step is done once it is done and the bar has reached
 * its end of the bar; until then it runs. So the marks and the bar never disagree, and
 * **Start** opens when the bar is full. A step that failed is marked at once.
 */
export function marked(steps: Steps, shown: number): Steps {
  /** A step after the first: it waits until the one before it is marked done. */
  const at = (state: State, end: number, before: State): State =>
    state === "failed"
      ? "failed"
      : before !== "done" || state === "waiting"
        ? "waiting"
        : state === "done" && shown >= end - 0.001
          ? "done"
          : "going";
  const fetching: State =
    steps.fetching === "failed"
      ? "failed"
      : steps.fetching === "done" && shown >= SHARE.fetching - 0.001
        ? "done"
        : steps.fetching === "waiting"
          ? "waiting"
          : "going";
  const checking = at(steps.checking, SHARE.fetching + SHARE.checking, fetching);
  const starting = at(steps.starting, 100, checking);
  return { fetching, checking, starting };
}

/** How the engine's file came, as the browser's own record of the fetch says. */
export type Came =
  /** Over the network: the bytes that travelled. */
  | { how: "fetched"; bytes: number }
  /** From the browser's keeping: nothing of it travelled. */
  | { how: "kept" }
  /** The browser's record does not say. */
  | null;

/**
 * Read from the browser's record of a fetch (Resource Timing). A file taken from the browser's
 * keeping has a body but no transfer, or the transfer of a short answer that says it has not
 * changed; a file fetched travelled about as many bytes as its body, as it was sent.
 */
export function came(entry: { transferSize?: number; encodedBodySize?: number } | undefined): Came {
  const sent = entry?.transferSize;
  const body = entry?.encodedBodySize;
  if (typeof sent !== "number" || typeof body !== "number" || body <= 0) return null;
  if (sent < body / 2) return { how: "kept" };
  return { how: "fetched", bytes: body };
}

/** What the screen says where the engine did not start, and what mends it. */
export interface Problem {
  /** The sentence, without its last full stop: the screen sets one, then the control. */
  words: string;
  /** The control: asking again, or the page loaded again where a newer release is kept. */
  mend: "try-again" | "load-again";
  /** The file and what the server answered, kept out of the sentence; `null` where there is none. */
  particulars: string | null;
}

/**
 * Why the engine did not come, in plain words (release 0.4, step 24a): what happened and what
 * to do, with no status of the host in the sentence.
 */
const NOT_FETCHED: Record<Why, string> = {
  "not-yet": "The engine could not be fetched just now. Try again in a minute",
  updated:
    "Zemp Lite was updated as this page was loading. Load the page again to use the new version",
  refused: "The engine could not be fetched",
  "no-answer":
    "The engine could not be fetched, because nothing answered. Check the network, then try again",
  stopped: "The engine stopped arriving before all of it had come",
  wrong: "The engine could not be fetched: what came was not the engine of this version",
};

/**
 * The problem as the screen says it: a file that did not come by why it did not, with its
 * particulars apart; any other fault (the engine came and could not be started) by its own
 * message, as before.
 */
export function problemOf(error: unknown): Problem {
  if (error instanceof FetchError) {
    return {
      words: NOT_FETCHED[error.why],
      mend: error.why === "updated" ? "load-again" : "try-again",
      particulars: error.message,
    };
  }
  const words = error instanceof Error ? error.message : String(error);
  return { words, mend: "try-again", particulars: null };
}

/** What the screen says while the engine is asked for again. */
export const ASKING_AGAIN =
  "The server did not send the engine just now. Asking again, for up to half a minute.";
