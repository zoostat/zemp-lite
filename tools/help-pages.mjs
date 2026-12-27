// The build's check of Help's pages (release 0.5, step 11; open decision #388). Help sets
// every page of a function, a dataset, a code, a method and the language from its parts, as
// the engine this release carries gives them. This goes over every page that engine has and
// holds, for each, that its parts joined as the engine lays a page out are the page it prints,
// to the letter, and that it has the parts Help sets and no other (`src/help/written.ts`).
// Then it runs every example of every page as Help runs it, and holds that the engine prints
// what the page's data says it printed, line for line: Help shows an example's output from
// that data at once (the release plan's question 4). Where a page or an example fails, it
// says which and how, exits with 1, and the build stops (`vite.config.ts`): a page Help would
// set short of a part or in other words, or an output the reader's engine would not print,
// never ships.
//
// Usage: node tools/help-pages.mjs        (after `npm run build:worker`)
import { wholeEngine } from "./engine-lib.mjs";
import { everyRecord, ownRecord, pagesHeld } from "./help-lib.mjs";

let found;
let held;
try {
  const engine = wholeEngine();
  found = [
    ...everyRecord([], engine),
    { name: "a function of a script's own", record: ownRecord(engine), message: "" },
  ];
  held = pagesHeld(found, engine);
} catch (problem) {
  console.error(`Help's pages could not be checked: ${problem.message}.`);
  process.exit(1);
}
if (held.problem !== null) {
  console.error(held.problem);
  process.exit(1);
}
console.log(JSON.stringify({ pages: found.length, kinds: held.kinds, examples: held.examples }));
