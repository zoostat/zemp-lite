// Prints, as one line of JSON, the page "Coming from R or Stata" of Help (release 0.4, step
// 24; open decision #247, K1): every function's rows under _Coming from R or Stata_, one table
// for each package, read from the pages of the engine this release carries with Help's own
// reader (`src/help/read.ts`, `src/help/coming.ts`). The build asks for it (`vite.config.ts`).
// Where a row calls a name the engine does not have, or the engine is not built, it says so
// and exits with 1, and the build stops (#211, item 12).
//
// Usage: node tools/coming.mjs        (after `npm run build:worker`)
import { comingFrom, namesOf, unknownIn, unknownWords } from "../src/help/coming.ts";
import { readPage } from "../src/help/read.ts";
import { wholeEngine } from "./engine-lib.mjs";

/** Why the page could not be made: the build says it and stops. */
class ComingError extends Error {}

try {
  // The engine with the files of its build, as a reader has it: the rows are read from the
  // whole pages, which are in its help file (Zeff 0.11.0).
  let engine;
  try {
    engine = wholeEngine();
  } catch (problem) {
    throw new ComingError(problem.message);
  }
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
