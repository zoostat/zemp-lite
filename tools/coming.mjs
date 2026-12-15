// Prints, as one line of JSON, the page "Coming from R or Stata" of Help (release 0.4, step
// 24; open decision #247, K1): every function's rows under _Coming from R or Stata_, one table
// for each package, read from the pages of the engine this release carries with Help's own
// reader (`src/help/read.ts`, `src/help/coming.ts`). The build asks for it (`vite.config.ts`).
// Where a row calls a name the engine does not have, or the engine is not built, it says so
// and exits with 1, and the build stops (#211, item 12).
//
// Usage: node tools/coming.mjs        (after `npm run build:worker`)
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { comingFrom, namesOf, unknownIn, unknownWords } from "../src/help/coming.ts";
import { readPage } from "../src/help/read.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const built = path.join(root, "worker", "pkg", "node", "zemp_worker.js");

/** Why the page could not be made: the build says it and stops. */
class ComingError extends Error {}

try {
  if (!fs.existsSync(built)) {
    throw new ComingError("the worker is not built: run `npm run build:worker` first");
  }
  globalThis.zeffHost = { event() {}, cancelled: () => false };
  const engine = createRequire(import.meta.url)(built);
  const index = JSON.parse(engine.helpIndex());
  const language = JSON.parse(engine.languageIndex());
  if (index.packages.length === 0) throw new ComingError("the engine's index of the help is empty");
  const project = new engine.Project("coming");
  // A name with two functions has a page for each, asked for by what it is called on (`summary
  // of a frame`), as Help asks for it; the bare name prints the chooser of the two.
  const coming = comingFrom(index, (_pkg, one, several) => {
    const asked = several ? `${one.name} ${one.called}` : one.name;
    const page = JSON.parse(project.help(asked)).page;
    return typeof page === "string" ? readPage(page) : null;
  });
  const unknown = unknownIn(coming, namesOf(index, language));
  if (unknown.length > 0) throw new ComingError(unknownWords(unknown, index.engine));
  console.log(JSON.stringify(coming));
} catch (error) {
  if (!(error instanceof ComingError)) throw error;
  console.error(`The page Coming from R or Stata could not be made: ${error.message}.`);
  process.exit(1);
}
