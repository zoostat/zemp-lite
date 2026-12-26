// The engine's worker in the browser: a module worker running `worker/js/worker.js`, which
// loads the WebAssembly build of the released Zeff engine (`npm run build:worker`).
//
// From Zeff 0.11.0 the engine a browser is sent is without its full help pages, its sample
// datasets and its large readers (open decision #384, point 2): three files of the same
// build, which the build puts among its files under the names the engine asks for them by.
// Each is fetched here as the Paper module's files are (`paper/fetching.ts`): asked for again
// where the host says "not yet", and held to the digest the build wrote, so that what the
// engine is given is the file of this release. The window holds the first two once they
// have come (`files.ts`).
import files from "virtual:zemp-engine-files";
import workerUrl from "../../worker/js/worker.js?worker&url";
import { askingOfApp } from "../app/offline.svelte";
import { Engine } from "./engine";
import { HELD, WindowFiles } from "./files";
import type { WorkerLike } from "./engine";

let started = 0;

/** Whether a keeper answers this page: what the page fetches then passes through it. */
const answered = (): boolean =>
  "serviceWorker" in navigator && navigator.serviceWorker.controller !== null;

/** The addresses fetched while a keeper answered: it has kept those as they passed. */
const passed = new Set<string>();

/** The files of the engine's build, as this window has them. */
export const engineFiles = new WindowFiles(
  files,
  (url) => {
    if (answered()) passed.add(url);
    return fetch(url);
  },
  askingOfApp,
);

/**
 * Ask for the files the window holds once more, through the browser's keeper, where one
 * answers this page: a file fetched before the keeper answered did not pass through it, and
 * is kept only when it does. The browser has the file from the first asking, so nothing
 * travels twice. Nothing is asked where no keeper answers, and a failure says nothing.
 */
export async function keepEngineFiles(): Promise<void> {
  if (!answered()) return;
  await Promise.all(
    HELD.map(async (which) => {
      const carried = engineFiles.carried(which);
      if (carried === null || !engineFiles.has(which) || passed.has(carried.url)) return;
      passed.add(carried.url);
      try {
        await (await fetch(carried.url)).arrayBuffer();
      } catch {
        // Not kept this time: the next visit fetches it through the keeper.
      }
    }),
  );
}

/** An engine for this window, its worker not yet started. */
export function browserEngine(): Engine {
  return new Engine(() => {
    // Each worker is asked for under an address of its own, so that the browser fetches its
    // script afresh and never revives a kept copy. A worker's script must arrive with the
    // page's isolation headers; a server's "not modified" answer may come without them, and
    // WebKit then refuses the worker: the second project opened in a window would have no
    // engine.
    started += 1;
    const address = `${workerUrl}?worker=${Date.now().toString(36)}-${started}`;
    return new Worker(address, { type: "module", name: "zeff-engine" }) as unknown as WorkerLike;
  }, engineFiles);
}
