// The browser tests on GitHub run in four parts, on four machines (release 0.5, step 13a; the
// owner's ruling of 27 December 2026). This tool holds the parts to the whole: every test of
// the whole listing ran in exactly one part, and no part ran a test the whole does not have.
// A test lost between the parts, by a change of how they are cut or of the test tool itself,
// fails the check and is named.
//
// It reads the test tool's own records: the listing of the whole, written before the parts
// start (`playwright test --list --reporter=json`), and each part's report of its run
// (`--reporter=list,json`). A test is known by its browser, its file and its title with the
// titles of the groups it stands in, which the test tool keeps apart within a file. The
// tool's own identity for a test is not used: it is not the same in a part that runs one
// browser as in the whole, which runs two.
//
// Usage: node tools/browser-parts.mjs <whole.json> <part-1.json> <part-2.json> ...
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The tests of a record of the test tool: each by its identity, with its name to be read. */
export function testsOf(record) {
  const found = new Map();
  const walk = (suite, above) => {
    const path = suite.title ? [...above, suite.title] : above;
    for (const spec of suite.specs ?? []) {
      for (const one of spec.tests ?? []) {
        const name = `[${one.projectName}] ${[...path, spec.title].join(" › ")}`;
        const id = name;
        // A test met twice in one record is counted, so that it can be told.
        found.set(id, { name, times: (found.get(id)?.times ?? 0) + 1 });
      }
    }
    for (const within of suite.suites ?? []) walk(within, path);
  };
  for (const suite of record.suites ?? []) walk(suite, []);
  return found;
}

/**
 * The parts against the whole: how many tests each has, and what is wrong, in sentences. A
 * test of the whole in no part, a test in two parts or twice in one, and a test of a part
 * that the whole does not list are each named, twenty at most of a kind.
 */
export function compared(whole, parts) {
  const all = testsOf(whole);
  const counts = [];
  const where = new Map();
  const wrong = [];
  const said = (kind, names) => {
    if (names.length === 0) return;
    const shown = names.slice(0, 20).map((name) => `  ${name}`);
    const more = names.length > 20 ? [`  and ${names.length - 20} more`] : [];
    wrong.push([`${names.length} ${kind}:`, ...shown, ...more].join("\n"));
  };
  const twice = [];
  const unknown = [];
  parts.forEach((part, at) => {
    const tests = testsOf(part);
    counts.push(tests.size);
    for (const [id, one] of tests) {
      if (!all.has(id)) unknown.push(`${one.name} (part ${at + 1})`);
      if (one.times > 1) twice.push(`${one.name} (${one.times} times in part ${at + 1})`);
      if (where.has(id)) twice.push(`${one.name} (parts ${where.get(id)} and ${at + 1})`);
      else where.set(id, at + 1);
    }
  });
  const lost = [...all].filter(([id]) => !where.has(id)).map(([, one]) => one.name);
  if (all.size === 0) wrong.push("The listing of the whole has no test.");
  said("of the whole ran in no part", lost);
  said("ran more than once", twice);
  said("ran in a part and are not of the whole", unknown);
  return { whole: all.size, parts: counts, wrong };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [wholeFile, ...partFiles] = process.argv.slice(2);
  if (wholeFile === undefined || partFiles.length === 0) {
    console.error("usage: node tools/browser-parts.mjs <whole.json> <part.json> ...");
    process.exit(2);
  }
  const read = (file) => JSON.parse(readFileSync(file, "utf8"));
  const result = compared(read(wholeFile), partFiles.map(read));
  const sum = result.parts.reduce((total, one) => total + one, 0);
  console.log(`The whole: ${result.whole} tests. The parts: ${result.parts.join(" + ")} = ${sum}.`);
  if (result.wrong.length > 0) {
    console.error(result.wrong.join("\n"));
    process.exit(1);
  }
  console.log("Every test of the whole ran in exactly one part.");
}
