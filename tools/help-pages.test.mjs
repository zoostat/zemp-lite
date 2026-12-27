// The build's check of Help's pages (release 0.5, step 11; open decision #388): the tool
// passes on the engine this release carries, and the check it makes fails, in words that
// name the page, where a page's parts joined are not the page the engine prints, where a
// part is one Help does not set, where a name has no page, where the engine gave too few
// pages, and where an example prints otherwise than its page's data says.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { wholeEngine } from "./engine-lib.mjs";
import { everyRecord, pagesHeld } from "./help-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tool = path.join(root, "tools", "help-pages.mjs");
const engine = wholeEngine();
const found = everyRecord([], engine);

/** The records with one of them changed. */
const withOne = (name, change) =>
  found.map((one) => (one.name === name ? { ...one, record: change(one.record) } : one));

test("the tool passes on the engine this release carries, and says what it went over", () => {
  const ran = spawnSync(process.execPath, [tool], { encoding: "utf8" });
  assert.equal(ran.status, 0, ran.stderr);
  const said = JSON.parse(ran.stdout);
  // Every name the engine answers, and a function of a script's own.
  assert.equal(said.pages, found.length + 1);
  assert.equal(said.kinds.function, 286);
  assert.equal(said.kinds.dataset, 5);
  assert.equal(said.kinds.method, 98);
  assert.equal(said.kinds.project, 1);
  assert.ok(said.kinds.code >= 154);
  assert.deepEqual(said.examples, { pages: 407, run: 1663 });
});

test("every page of the engine holds, and so does every example", () => {
  const held = pagesHeld(found, engine);
  assert.equal(held.problem, null);
  assert.deepEqual(held.examples, { pages: 407, run: 1663 });
});

test("a page whose part came in other words stops the build, and the build says which and where", () => {
  const held = pagesHeld(
    withOne("reg", (record) => ({ ...record, page: { ...record.page, usage: "data.reg()" } })),
    engine,
  );
  assert.match(
    held.problem,
    /^Help's pages are not the engine's: 1 of \d+ differ\.\nthe page of `reg`: its parts, joined, are not the page the engine prints, line \d+:\n {2}the page: /,
  );
  // The examples are not run where a page is not the engine's.
  assert.equal(held.examples, null);
});

test("a part Help does not set, a format it does not read and a name with no page stop the build", () => {
  const more = pagesHeld(
    withOne("mean", (record) => ({ ...record, page: { ...record.page, caveats: [] } })),
    engine,
  );
  assert.match(more.problem, /the page of `mean`: its page has a part Help does not set: caveats$/);
  const later = pagesHeld(
    withOne("W0201", (record) => ({ ...record, format: 2 })),
    engine,
  );
  assert.match(later.problem, /the page of `W0201`: its format is 2, and this release reads 1$/);
  const none = pagesHeld(
    [...found, { name: "nosuch", record: null, message: "no function is called `nosuch`." }],
    engine,
  );
  assert.match(none.problem, /`nosuch` has no page: no function is called `nosuch`\.$/);
});

test("too few pages of a kind stop the build", () => {
  const held = pagesHeld(
    found.filter((one) => one.record?.kind !== "dataset"),
    engine,
  );
  assert.match(held.problem, /the engine gave 0 pages of the kind dataset, fewer than 5$/);
});

test("an example that prints otherwise than its page's data says stops the build", () => {
  // The data of a page says its first example printed another number: the page still joins
  // to a text that says the same, so the page holds, and the example does not.
  const changed = withOne("mean", (record) => {
    const [first, ...rest] = record.page.examples;
    const said = first.output[0];
    const output = [`${said}1`, ...first.output.slice(1)];
    return {
      ...record,
      page: { ...record.page, examples: [{ ...first, output }, ...rest] },
      text: record.text.replace(`    ${said}\n`, `    ${said}1\n`),
    };
  });
  const held = pagesHeld(changed, engine);
  assert.match(
    held.problem,
    /^Help's examples do not print what their pages say: 1 differ\.\nmean, example 1:\n {2}page: \[/,
  );
  assert.deepEqual(held.examples, { pages: 407, run: 1663 });
});
