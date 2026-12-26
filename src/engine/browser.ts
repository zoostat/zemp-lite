// The engine's worker in the browser: a module worker running `worker/js/worker.js`, which
// loads the WebAssembly build of the released Zeff engine (`npm run build:worker`).
//
// From Zeff 0.11.0 the engine a browser is sent is without its full help pages, its sample
// datasets and its large readers (open decision #384, point 2): three files of the same
// build, which the build puts among its files under the names the engine asks for them by.
// Each is fetched here as the Paper module's files are (`paper/fetching.ts`): asked for again
// where the host says "not yet", and held to the digest the build wrote, so that what the
// engine is given is the file of this release.
import files from "virtual:zemp-engine-files";
import workerUrl from "../../worker/js/worker.js?worker&url";
import { askingOfApp } from "../app/offline.svelte";
import { fetchAll, FetchError } from "../paper/fetching";
import { Engine, type WorkerLike } from "./engine";

let started = 0;

/** The files being fetched, by their names: two engines of a window ask for the same ones. */
const coming = new Map<string, Promise<Uint8Array>>();

/**
 * A file of the engine's build, by the name the engine asks for it by. Whoever asks is given
 * bytes of their own, since they are passed on to a worker.
 */
export async function engineFile(name: string): Promise<Uint8Array> {
  let one = coming.get(name);
  if (one === undefined) {
    const carried = Object.values(files ?? {}).find((file) => file.name === name);
    one = (async () => {
      if (carried === undefined) {
        throw new FetchError(`${name}: this build carries no such file of the engine`, "wrong");
      }
      const [bytes] = await fetchAll(
        [carried],
        (url) => fetch(url),
        undefined,
        undefined,
        askingOfApp(),
      );
      return bytes as Uint8Array;
    })();
    coming.set(name, one);
    const gone = () => {
      if (coming.get(name) === one) coming.delete(name);
    };
    one.then(gone, gone);
  }
  return (await one).slice();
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
  }, engineFile);
}
