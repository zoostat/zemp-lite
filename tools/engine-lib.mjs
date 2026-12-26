// The engine as the worker is built for Node (`worker/pkg/node`), given the three files of
// its build (open decision #384, point 2; Zeff 0.11.0). The engine a browser is sent is
// without its full help pages, its sample datasets and its large readers; the tools and the
// tests that use the engine under Node give it the three as the app does, so that what they
// check is the engine as a reader has it once it has started.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readersOf } from "../worker/js/readers.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Where the worker's build is. */
export const PKG = path.join(root, "worker", "pkg");

const UNBUILT = "the worker is not built: run `npm run build:worker` first";

/**
 * The three files of the engine's build as the build says them (`worker/pkg/files.json`):
 * `help`, `data` and `readers`, each with its name, its size, its SHA-256 and its size as it
 * travels.
 */
export function engineFiles() {
  const said = path.join(PKG, "files.json");
  if (!fs.existsSync(said)) throw new Error(UNBUILT);
  return JSON.parse(fs.readFileSync(said, "utf8"));
}

/** One of the three files, as its bytes. */
export function engineFile(which) {
  return new Uint8Array(fs.readFileSync(path.join(PKG, "files", engineFiles()[which].name)));
}

/**
 * The way to the readers' file, once an engine has taken it (`worker/js/readers.mjs`): one for
 * the process, as Node loads the engine once however often it is asked for.
 */
let readers = null;

/**
 * Give an engine the files of its build: all three, or those named. A file the engine waits
 * for no longer is not given again. The readers' file is started too, and `zeffHost.readers`
 * set to ask it. Throws, with the engine's own words, where the engine refuses one.
 */
export function give(engine, which = ["help", "data", "readers"]) {
  const waits = {
    help: () => JSON.parse(engine.help_file()).waiting > 0,
    data: () => JSON.parse(engine.data_file()).waiting === true,
    readers: () => JSON.parse(engine.readers_file()).waiting === true,
  };
  for (const one of which) {
    if (waits[one]()) {
      const bytes = engineFile(one);
      let taken;
      if (one === "readers") {
        readers = readersOf(engine);
        taken = readers.take(bytes);
      } else {
        taken = JSON.parse(one === "help" ? engine.supply_help(bytes) : engine.supply_data(bytes));
      }
      if (taken.type === "error") {
        throw new Error(`the engine refused its ${one} file: ${taken.message}`);
      }
    }
    // Whoever set the host anew since the readers were started has them still.
    if (one === "readers" && readers !== null) {
      globalThis.zeffHost = { ...globalThis.zeffHost, readers: readers.ask };
    }
  }
}

/**
 * The version of the engine a build carries, as that engine answers it (release 0.5, step 7;
 * Zemp Desktop's point 4): the build is asked, not a line of the source. `pkg` is where the
 * worker's build is, this repository's by default; a program built around the interface
 * gives the folder of its own.
 */
export function engineVersion(pkg = PKG) {
  const built = path.join(pkg, "node", "zemp_worker.js");
  if (!fs.existsSync(built)) throw new Error(UNBUILT);
  const version = createRequire(import.meta.url)(built).engineVersion();
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+/.test(version)) {
    throw new Error(`the engine gave no version: ${String(version)}`);
  }
  return version;
}

/**
 * The engine of the worker's build for Node, as it is sent: without its three files. `host`
 * is what the engine calls while it runs (`zeffHost`): `event`, with each event of a run as a
 * line of JSON, and `cancelled`; an engine that is told nothing and never cancelled where
 * none is given.
 */
export function bareEngine(host = {}) {
  const built = path.join(PKG, "node", "zemp_worker.js");
  if (!fs.existsSync(built)) throw new Error(UNBUILT);
  globalThis.zeffHost = { event() {}, cancelled: () => false, ...host };
  return createRequire(import.meta.url)(built);
}

/** The same engine once it has been given its three files, as a reader has it. */
export function wholeEngine(host = {}) {
  const engine = bareEngine(host);
  give(engine);
  return engine;
}
