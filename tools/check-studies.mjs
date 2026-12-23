// Runs the seven studies of `examples/studies/` through this repository's worker build and
// holds each to what is kept of it, byte for byte (release 0.4.1, step 18a; open decision
// #433, as amended on 23 December 2026): every file a script writes to the one in the study's
// `output/`, and what each script prints and says to the pair kept for it in `expected/`.
// The files kept were written by the released Zeff this release carries, at its command line.
// Until Zemp Lite 0.5 this stands in the place of `zeff verify`, which that engine does not
// have: a study whose outputs are not the engine's is not served.
//
// Usage: node tools/check-studies.mjs        (after `npm run build:worker`)
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { held, studies } from "./studies-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const built = path.join(root, "worker", "pkg", "node", "zemp_worker.js");
if (!fs.existsSync(built)) {
  console.error("the worker is not built: run `npm run build:worker` first");
  process.exit(1);
}

globalThis.zeffHost = { event() {}, cancelled: () => false };
const engine = createRequire(import.meta.url)(built);
const version = engine.engineVersion();

const rows = [];
const wrong = [];
for (const name of studies(root)) {
  const found = held(engine, path.join(root, "examples", "studies", name), name);
  wrong.push(...found.said.map((one) => `${name}: ${one}`));
  rows.push(
    `| ${name} | ${found.scripts} | ${found.printed} | ${found.kept} | ${found.said.length === 0 ? "identical" : "**differs**"} |`,
  );
}

const table = [
  `### The studies of the example projects, run through this worker on Zeff ${version}`,
  "",
  "| Study | Scripts | Lines printed | Files written | Against what is kept |",
  "| --- | ---: | ---: | ---: | --- |",
  ...rows,
  "",
  wrong.length === 0
    ? `All ${rows.length} write, print and say what is kept of them, byte for byte.`
    : `**${wrong.length} differ${wrong.length === 1 ? "s" : ""}.**\n\n${wrong.map((one) => `- ${one}`).join("\n")}`,
  "",
].join("\n");
console.log(table);
if (process.env.GITHUB_STEP_SUMMARY)
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, table + "\n");
if (wrong.length > 0 || rows.length !== 7) {
  if (rows.length !== 7) console.error(`seven studies are kept, and ${rows.length} were found`);
  process.exit(1);
}
