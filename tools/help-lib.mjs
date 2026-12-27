// Every help page of the engine this release carries, as the engine gives it (open decision
// #388; release 0.5, step 11): what the build's check goes over (`tools/help-pages.mjs`) and
// what the tests of Help's pages are held on. The engine is the worker as it is built for
// Node, with the files of its build (`engine-lib.mjs`).
import { apartFrom, asPages, composed, givenBy } from "../src/help/examples.ts";
import { faultOf } from "../src/help/written.ts";
import { wholeEngine } from "./engine-lib.mjs";

/**
 * Every name the engine answers with a page: each function by its name and, where two share
 * it, each by what it is called on; each dataset; each package, by its name and as `package
 * <name>`; each code; the index of methods and each method; the list of the pages of the
 * language, each page, and each word a page is found by. `more` adds names of one's own (the
 * names of the catalogue that arrive with a later release, which have a line and no page).
 */
export function everyName(engine, more = []) {
  const index = JSON.parse(engine.helpIndex());
  const names = new Set(["methods", "language", ...more]);
  const seen = new Set();
  const several = new Set();
  for (const pkg of index.packages) {
    for (const one of pkg.functions) {
      if (seen.has(one.name)) several.add(one.name);
      seen.add(one.name);
    }
  }
  for (const pkg of index.packages) {
    names.add(pkg.name);
    names.add(`package ${pkg.name}`);
    for (const one of pkg.functions) {
      names.add(one.name);
      if (several.has(one.name)) names.add(`${one.name} ${one.called}`);
    }
  }
  for (const one of index.datasets) names.add(one.name);
  for (const family of JSON.parse(engine.codesExplained()).families) {
    for (const one of family.codes) names.add(one.code);
  }
  for (const topic of JSON.parse(engine.methodsIndex()).topics) {
    for (const one of topic.methods) names.add(`method ${one.name}`);
  }
  for (const page of JSON.parse(engine.languageIndex()).pages) {
    names.add(`language ${page.name}`);
    for (const word of page.words) names.add(word);
  }
  return [...names].sort();
}

/**
 * The engine's answer for each name, in the names' order: its record, or `null` and the
 * engine's sentence where nothing has the name. `engine` is one already made, or none for
 * the engine of the worker's build with its files.
 */
export function everyRecord(more = [], engine = wholeEngine()) {
  const project = new engine.Project("help-pages");
  return everyName(engine, more).map((name) => {
    const found = JSON.parse(project.help(name));
    return { name, record: found.record, message: found.message };
  });
}

/** A project of the engine with one script: what its own functions are asked of. */
export const OWN_SCRIPT = [
  "/// Twice a number.",
  "///",
  "/// It doubles what it is given.",
  "/// x: the number",
  "/// returns: twice it",
  "fn twice(x: Float) -> Float {",
  "    x * 2",
  "}",
  "twice(2)",
  "",
].join("\n");

/** The record of a function a script defines itself (`OWN_SCRIPT`'s `twice`). */
export function ownRecord(engine = wholeEngine()) {
  const project = new engine.Project("help-own");
  return JSON.parse(project.helpIn("scripts/main.zeff", OWN_SCRIPT, "twice")).record;
}

/** A text run in a session of the examples made afresh, and how long the engine took. */
export function ranIn(engine, text) {
  const session = new engine.Example();
  const from = performance.now();
  const done = JSON.parse(session.run(text, 0, 0));
  const ms = performance.now() - from;
  session.free();
  return {
    outcome: {
      exitCode: done.exit_code,
      stdout: done.stdout,
      stderr: done.stderr,
      statements: done.statements,
      plots: done.plots,
      stopped: null,
    },
    ms,
  };
}

/**
 * The examples of a page that are run: its own, one after another, and its common mistake's.
 * A method's page and a page of the language have one, without a caption.
 */
export function examplesIn(record) {
  if (record === null) return { chain: [], apart: [] };
  if (record.kind === "method" || record.kind === "language_page") {
    const one = record.page.example;
    const runs = one !== null && one.code.length > 0;
    return {
      chain: runs ? [{ caption: null, code: one.code, output: one.output }] : [],
      apart: [],
    };
  }
  if (record.kind !== "function" && record.kind !== "dataset") return { chain: [], apart: [] };
  const chain = record.page.examples.filter((one) => one.code.length > 0);
  const wrong = record.kind === "function" ? (record.page.mistake?.example ?? null) : null;
  return { chain, apart: wrong === null || wrong.code.length === 0 ? [] : [wrong] };
}

const textOf = (example) => example.code.join("\n");
const flush = (lines) => lines.map((line) => line.trimEnd());
/** The lines an example shows under its statements, a line's trailing spaces apart. */
const shownBy = (given) =>
  flush(given.parts.flatMap((part) => (part.kind === "text" ? part.lines : [])));

/**
 * Every example of every page, run as its page runs it in Help (the plan's question 4): the
 * page's own examples as one script, and its common mistake's wrong call after all of them,
 * each held to what the page's data says the engine printed, line for line. What comes back:
 * how many pages have examples and how many examples were run; each that printed otherwise,
 * in words; and the longest a page's script took, in milliseconds, with its name.
 */
export function examplesHeld(found, engine = wholeEngine()) {
  const differ = [];
  let pages = 0;
  let examples = 0;
  let slowest = { ms: 0, name: "" };
  const timed = (name, text) => {
    const { outcome, ms } = ranIn(engine, text);
    if (ms > slowest.ms) slowest = { ms, name };
    return outcome;
  };
  const said = (name, which, kept, shown) => {
    examples += 1;
    if (JSON.stringify(shown) === JSON.stringify(kept)) return;
    differ.push(
      `${name}, ${which}:\n  page: ${JSON.stringify(kept)}\n  here: ${JSON.stringify(shown)}`,
    );
  };
  // Each page once: a page of the language is reached by its name and by each of its words.
  const seen = new Set();
  for (const { name, record } of found) {
    const { chain, apart } = examplesIn(record);
    if (chain.length + apart.length === 0) continue;
    const key = JSON.stringify([record.kind, record.page]);
    if (seen.has(key)) continue;
    seen.add(key);
    pages += 1;
    if (chain.length > 0) {
      const script = composed(chain.map(textOf));
      givenBy(timed(name, script.text), script.ranges).forEach((given, at) =>
        said(name, `example ${at + 1}`, flush(chain[at].output), shownBy(given)),
      );
    }
    // A call that stands apart (a common mistake), after the page's examples: shown without
    // the excerpt of the script, as the engine's pages show it.
    for (const one of apart) {
      const script = composed([...chain, one].map(textOf));
      const given = givenBy(timed(name, script.text), script.ranges).at(-1);
      said(
        name,
        `the call \`${one.code.join(" ")}\``,
        asPages(flush(one.output)),
        given === undefined ? [] : shownBy(apartFrom(given)),
      );
    }
  }
  return { pages, examples, differ, slowest };
}

/** The pages this release was written for, by kind: fewer means the check went over too few. */
const LEAST = { function: 280, dataset: 5, code: 150, method: 90, language_page: 18, package: 14 };

/** The examples the pages of this engine have: fewer means the check ran too few. */
const LEAST_EXAMPLES = 1600;

/**
 * The build's check of Help's pages, over the records `found`: each has a page whose parts,
 * joined as the engine lays a page out, are the page it prints, with the parts Help sets and
 * no other; there are as many of each kind as this release was written for; and every
 * example prints what its page's data says. What comes back: `problem`, in words for the
 * build's log, or `null` where all hold; the pages by kind; and the examples run.
 */
export function pagesHeld(found, engine = wholeEngine()) {
  const faults = [];
  const kinds = {};
  for (const { name, record, message } of found) {
    if (record === null) {
      faults.push(`\`${name}\` has no page: ${message}`);
      continue;
    }
    kinds[record.kind] = (kinds[record.kind] ?? 0) + 1;
    const fault = faultOf(record);
    if (fault !== null) faults.push(`the page of \`${name}\`: ${fault}`);
  }
  for (const [kind, least] of Object.entries(LEAST)) {
    if ((kinds[kind] ?? 0) < least) {
      faults.push(
        `the engine gave ${kinds[kind] ?? 0} pages of the kind ${kind}, fewer than ${least}`,
      );
    }
  }
  const listed = (all, most) =>
    `${all.slice(0, most).join("\n")}${all.length > most ? `\nand ${all.length - most} more` : ""}`;
  if (faults.length > 0) {
    return {
      problem: `Help's pages are not the engine's: ${faults.length} of ${found.length} differ.\n${listed(faults, 20)}`,
      kinds,
      examples: null,
    };
  }
  const held = examplesHeld(found, engine);
  const few =
    held.examples < LEAST_EXAMPLES
      ? [`the pages gave ${held.examples} examples to run, fewer than ${LEAST_EXAMPLES}`]
      : [];
  const all = [...few, ...held.differ];
  return {
    problem:
      all.length === 0
        ? null
        : `Help's examples do not print what their pages say: ${all.length} differ.\n${listed(all, 10)}`,
    kinds,
    examples: { pages: held.pages, run: held.examples },
  };
}
