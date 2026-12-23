// The Paper module in the browser: its files as the build carries them, fetched the first
// time a paper is opened, and its worker, a module worker running `paper/js/worker.js`, which
// loads the WebAssembly build of Typst (`npm run build:paper`). Nothing of this file is
// fetched by the app's start: it is a part of the app that is asked for when Paper is. From
// release 0.4.1, step 16b, the pictures of the notation are one of the files: the module's
// build made them, and they are fetched, checked and kept as the fonts are.
import type { WorkerLike } from "../engine/engine";
import workerUrl from "../../paper/js/worker.js?worker&url";
import picturesUrl from "../../paper/pkg/math/pictures.json?url";
import moduleUrl from "../../paper/pkg/web/zemp_paper_bg.wasm?url";
import { askingOfApp } from "../app/offline.svelte";
import { fetchAll, type Carried, type Progress } from "./fetching";
import { pictures } from "./math/pictures.svelte";
import { PaperModule } from "./module";

/** The fonts a paper is set in, each by its file's name with its address in the build. */
const fontUrls = import.meta.glob<string>("../../paper/fonts/*.{otf,ttf}", {
  eager: true,
  query: "?url",
  import: "default",
});

const facts = __PAPER_FACTS__;
const said = (name: string) =>
  [facts?.module, ...(facts?.fonts ?? []), facts?.pictures].find((one) => one?.name === name) ??
  null;

/** The module's WebAssembly, then each font in the order of their names, then the pictures. */
export const FILES: Carried[] = [
  { name: "zemp_paper_bg.wasm", url: moduleUrl },
  ...Object.entries(fontUrls)
    .map(([path, url]) => ({ name: path.slice(path.lastIndexOf("/") + 1), url }))
    .sort((a, b) => (a.name < b.name ? -1 : 1)),
  { name: "pictures.json", url: picturesUrl },
].map(({ name, url }) => ({
  name,
  url,
  bytes: said(name)?.bytes ?? null,
  sha256: said(name)?.sha256 ?? null,
}));

let started = 0;

/** What the keeper keeps a release under, and the header of a file it checked (`tools/keeper.js`). */
const KEPT = "zemp-lite-kept-";
const CHECKED = "X-Zemp-Sha256";

/**
 * Whether the keeper keeps every file of the module with this page's release, each checked
 * against the build's digest when it was kept: then nothing need be fetched ahead. Nothing is
 * opened where the release is not kept, so that nothing is made in the browser's store.
 */
export async function keptAlready(): Promise<boolean> {
  if (typeof caches === "undefined") return false;
  const id = document.querySelector('meta[name="zemp-release"]')?.getAttribute("content") ?? "";
  if (id === "" || !(await caches.has(KEPT + id))) return false;
  const cache = await caches.open(KEPT + id);
  for (const file of FILES) {
    const kept = await cache.match(new URL(file.url, location.href).pathname);
    if (file.sha256 === null || kept?.headers.get(CHECKED) !== file.sha256) return false;
  }
  return true;
}

/**
 * Fetch the module and its fonts ahead of a paper (release 0.4, step 19): each checked against
 * the build's digest, and kept by the browser; nothing is started. Where the keeper keeps them
 * already, nothing is fetched. Throws where a file does not arrive or is not the build's.
 */
export async function fetchAhead(tell?: (progress: Progress) => void): Promise<void> {
  if (await keptAlready()) return;
  await fetchAll(FILES, (url) => fetch(url), tell, undefined, askingOfApp());
}

/**
 * Fetch the module and its fonts, telling how far the fetching has gone, check each against
 * the build's digest, start the worker and give it the fonts. A file the host says is not
 * there yet is asked for again, unless the browser keeps a newer release (step 24a). The browser has the module's
 * file by then, so the worker's own asking for it is answered from what the browser keeps.
 */
export async function loadPaper(tell?: (progress: Progress) => void): Promise<PaperModule> {
  const fetched = await fetchAll(FILES, (url) => fetch(url), tell, undefined, askingOfApp());
  const fonts = fetched.slice(1, -1);
  // The pictures of the notation are the last file: read here, and the window's from now on.
  pictures.take(new TextDecoder().decode(fetched[fetched.length - 1]));
  const module = new PaperModule(() => {
    // Each worker is asked for under an address of its own, as the engine's is
    // (`engine/browser.ts`): a kept copy answered "not modified" may come without the page's
    // isolation headers, and WebKit then refuses the worker.
    started += 1;
    const address = `${workerUrl}?worker=${Date.now().toString(36)}-${started}`;
    return new Worker(address, { type: "module", name: "zemp-paper" }) as unknown as WorkerLike;
  });
  await module.start();
  for (const bytes of fonts) await module.font(bytes);
  return module;
}
