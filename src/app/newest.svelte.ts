// **Load the newest version** in this browser (release 0.5, step 6; open decision #456,
// point 2): what `newest.ts` decides, done with the browser's own keeper and its stores.
import {
  handOver,
  loadNewest,
  releaseIn,
  type HostRelease,
  type Newest,
  type Standing,
  type Surroundings,
} from "./newest";
import { saidOf } from "./offline";
import { release, removeCopies } from "./offline.svelte";

/** How the loading stands, for Settings. */
export const newest = $state<{ now: Newest }>({ now: { state: "idle" } });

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

/**
 * The release a keeper answers a page loaded now with, or `null` where it has not said within
 * `within` ms. Its answer waits behind every other question asked of it (`tools/keeper.js`).
 */
function answersWith(keeper: ServiceWorker, within: number): Promise<string | null> {
  return new Promise((done) => {
    const channel = new MessageChannel();
    const late = setTimeout(() => done(null), within);
    channel.port1.onmessage = (event: MessageEvent<unknown>) => {
      clearTimeout(late);
      done(saidOf(event.data)?.release ?? null);
    };
    keeper.postMessage({ zemp: "state" }, [channel.port2]);
  });
}

/**
 * Have the browser look at the keeper's file afresh, and follow the handover to the keeper of
 * this release (`newest.ts`, `handOver`, where each point it can stand still at is named).
 */
async function bringUp(to: string, stands: (how: Standing) => void): Promise<boolean> {
  const registration = await registered();
  if (registration === null) return false;
  return handOver<ServiceWorker>(
    to,
    {
      registration,
      answers: answersWith,
      pause: (ms) => new Promise((done) => setTimeout(done, ms)),
      now: () => Date.now(),
    },
    stands,
  );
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
