// A file the host does not have yet, asked for again (release 0.4, step 24a). The host's
// function answers a built file's address "not yet" (503, not to be kept, with a time to ask
// again) where the host gives its own page in place of the file (`tools/host-worker.js`; risk
// R13). That is so for some seconds after a deployment, and it is so for good where the file
// is of an older release than the host now serves, which the host cannot tell apart: it sees
// a name it does not hold, and cannot know whether the name is newer than its files or older.
// The window can: it knows whether its browser has kept a newer release than its own. So the
// app asks again for a bounded time, and stops at once where a newer release is known, which
// the window then offers to load.

/** An answer, as far as asking again reads it: the browser's own, or a stand-in for it. */
export interface Answered {
  ok: boolean;
  status: number;
  headers?: { get(name: string): string | null };
  body?: { cancel(): Promise<void> } | null;
}

/** The status the host's function answers "not yet" with. */
export const NOT_YET = 503;

/** How long a file is asked for again, in all, in milliseconds. */
export const BOUND = 30_000;

/** The wait before asking again: what the answer gives, never under the first nor over the second. */
const SHORTEST = 1_000;
const LONGEST = 10_000;
/** The wait where the answer gives none: the host's own. */
const USUAL = 5_000;
/** How often, during a wait, it is looked whether to stop. */
const STEP = 250;

/** The wait an answer of "not yet" asks for, in milliseconds (`Retry-After`, in seconds). */
export function pauseOf(answer: Answered): number {
  const said = answer.headers?.get("retry-after") ?? null;
  if (said === null || !/^\s*\d+\s*$/.test(said)) return USUAL;
  return Math.min(LONGEST, Math.max(SHORTEST, Number(said) * 1000));
}

/** How a file is asked for again. */
export interface Asking {
  /** The longest the asking goes on, in milliseconds; `BOUND` where none is given. */
  bound?: number;
  /** The clock and the wait: the browser's, or a test's. */
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  /** Told `true` at the first "not yet", and `false` when the asking then ends. */
  waiting?: (is: boolean) => void;
  /** Whether to stop asking: looked at after every "not yet" and through every wait. */
  stop?: () => boolean;
}

/** What the asking came to. */
export interface Asked<A> {
  /** The last answer: the file's, any other refusal, or the last "not yet". */
  answer: A;
  /** How many times the file was asked for. */
  times: number;
  /** Whether the asking was stopped (`Asking.stop`) at an answer of "not yet". */
  stopped: boolean;
}

/**
 * Ask for a file, and again while the answer is "not yet": after the wait the answer gives,
 * for no longer than the bound in all. Any other answer ends the asking at once, the file's
 * own among them. What `ask` throws (no network) is thrown on, and not asked again.
 */
export async function askAgain<A extends Answered>(
  ask: () => Promise<A>,
  how: Asking = {},
): Promise<Asked<A>> {
  const now = how.now ?? (() => performance.now());
  const sleep = how.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  const stop = how.stop ?? (() => false);
  const bound = how.bound ?? BOUND;
  const began = now();
  let times = 0;
  let told = false;
  try {
    for (;;) {
      const answer = await ask();
      times += 1;
      if (answer.status !== NOT_YET) return { answer, times, stopped: false };
      if (!told) {
        told = true;
        how.waiting?.(true);
      }
      if (stop()) return { answer, times, stopped: true };
      const pause = pauseOf(answer);
      if (now() - began + pause > bound) return { answer, times, stopped: false };
      // What is not the file is not read.
      void answer.body?.cancel().catch(() => {});
      const until = now() + pause;
      while (now() < until) {
        await sleep(Math.min(STEP, until - now()));
        if (stop()) return { answer, times, stopped: true };
      }
    }
  } finally {
    if (told) how.waiting?.(false);
  }
}
