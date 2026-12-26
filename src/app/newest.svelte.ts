// **Load the newest version** in this browser (release 0.5, step 6; open decision #456,
// point 2): what `newest.ts` decides, done with the browser's own keeper and its stores.
import { loadNewest, releaseIn, type HostRelease, type Newest, type Surroundings } from "./newest";
import { saidOf } from "./offline";
import { release, removeCopies } from "./offline.svelte";

/** How the loading stands, for Settings. */
export const newest = $state<{ now: Newest }>({ now: { state: "idle" } });

/** How long a newer release is waited for before the kept copy is said not to move. */
const LIMIT = 180_000;

/**
 * The host's release, from the keeper's file: asked of the host itself, past the browser's
 * own copy. The keeper never answers for its own file, so this is the host's word.
 */
async function host(): Promise<HostRelease | null> {
  const answer = await fetch("/sw.js", { cache: "no-store" });
  if (!answer.ok) return null;
  return releaseIn(await answer.text());
}

const registered = async (): Promise<ServiceWorkerRegistration | null> =>
  "serviceWorker" in navigator
    ? ((await navigator.serviceWorker.getRegistration("/")) ?? null)
    : null;

/** The release a keeper answers a page loaded now with, or `null` where it does not say. */
function answersWith(keeper: ServiceWorker): Promise<string | null> {
  return new Promise((done) => {
    const channel = new MessageChannel();
    const late = setTimeout(() => done(null), 4000);
    channel.port1.onmessage = (event: MessageEvent<unknown>) => {
      clearTimeout(late);
      done(saidOf(event.data)?.release ?? null);
    };
    keeper.postMessage({ zemp: "state" }, [channel.port2]);
  });
}

/** A keeper that is arriving, followed until it has taken over (true) or has failed. */
function arrived(keeper: ServiceWorker, limit: number): Promise<boolean> {
  return new Promise((done) => {
    const settle = () => {
      if (keeper.state === "activated") done(true);
      else if (keeper.state === "redundant") done(false);
    };
    keeper.addEventListener("statechange", settle);
    setTimeout(() => done(false), limit);
    settle();
  });
}

/**
 * Have the browser look at the keeper's file afresh, and wait until the keeper that answers
 * for the site answers with this release. A keeper keeps its release's starting files before
 * it takes over, so by then the browser keeps the release.
 */
async function bringUp(to: string): Promise<boolean> {
  const registration = await registered();
  if (registration === null) return false;
  await registration.update();
  const arriving = registration.installing ?? registration.waiting;
  if (arriving !== null && !(await arrived(arriving, LIMIT))) return false;
  // The keeper is asked only now, with none arriving (`offline.svelte.ts`, `asked`).
  const active = registration.active;
  return active !== null && (await answersWith(active)) === to;
}

const here: Surroundings = {
  get mine() {
    return release();
  },
  host,
  kept: async () => (await registered())?.active != null,
  bringUp,
  removeCopies,
  load: () => window.location.reload(),
};

/** Load the newest version; Settings reads `newest.now` as it goes. */
export function loadTheNewest(): Promise<void> {
  return loadNewest(here, (state) => (newest.now = state));
}
