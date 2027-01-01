// Runs the eight studies of `examples/studies/` through this repository's worker build and
// holds each to what is kept of it, byte for byte (release 0.4.1, step 18a; open decision
// #433, as amended on 23 December 2026): every file a script writes to the one in the study's
// `output/`, and what each script prints and says to the pair kept for it in `expected/`.
// The files kept were written by the released Zeff this release carries, at its command line.
//
// And verifies each (release 0.5, step 41; #433, point 6 of what a study holds): the study
// as it travels, with the record of its author's runs, is given to the engine as the app's
// **Verify** gives it a package (step 31), every script is run again from nothing and
// compared with that record, and the answer must be *identical*, in the words the released
// `zeff verify` printed of the study's package. A study that is not the engine's, or is not
// verified, is not served.
//
// Usage: node tools/check-studies.mjs        (after `npm run build:worker`)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { wholeEngine } from "./engine-lib.mjs";
import { held, studies, verified, zipOf } from "./studies-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// The engine with the three files of its build, as a reader has it (`engine-lib.mjs`).
let engine;
try {
  engine = wholeEngine();
} catch (problem) {
  console.error(problem.message);
  process.exit(1);
}
const version = engine.engineVersion();

/** How many studies there are: the eight of open decision #433. */
const STUDIES = 8;

const rows = [];
const wrong = [];
let travelling = 0;
for (const name of studies(root)) {
  const found = held(engine, path.join(root, "examples", "studies", name), name);
  const again = await verified(engine, root, name);
  wrong.push(...[...found.said, ...again.said].map((one) => `${name}: ${one}`));
  // The size of each as it travels, where it may be published.
  const size = await zipOf(root, name).then(
    (made) => made.zip.length,
    () => null,
  );
  travelling += size ?? 0;
  rows.push(
    `| ${name} | ${found.scripts} | ${found.printed} | ${found.kept} | ${found.said.length === 0 ? "identical" : "**differs**"} | ${again.said.length === 0 ? "identical" : `**${again.verdict ?? "not verified"}**`} | ${size === null ? "not published" : size.toLocaleString("en-GB")} |`,
  );
}

const table = [
  `### The studies of the example projects, run through this worker on Zeff ${version}`,
  "",
  "| Study | Scripts | Lines printed | Files written | Against what is kept | Verified against its author's record | Bytes as it travels |",
  "| --- | ---: | ---: | ---: | --- | --- | ---: |",
  ...rows,
  "",
  wrong.length === 0
    ? `All ${rows.length} write, print and say what is kept of them, byte for byte, and each is verified identical to its author's record. Together they travel as ${travelling.toLocaleString("en-GB")} bytes.`
    : `**${wrong.length} differ${wrong.length === 1 ? "s" : ""}.**\n\n${wrong.map((one) => `- ${one}`).join("\n")}`,
  "",
].join("\n");
console.log(table);
if (process.env.GITHUB_STEP_SUMMARY)
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, table + "\n");
if (wrong.length > 0 || rows.length !== STUDIES) {
  if (rows.length !== STUDIES) {
    console.error(`${STUDIES} studies are kept, and ${rows.length} were found`);
  }
  process.exit(1);
}
