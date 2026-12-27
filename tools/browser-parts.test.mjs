// The parts of the browser tests against the whole (release 0.5, step 13a): the tool that
// GitHub's check runs after the four parts says so when they add up, and names a test that
// was lost, run twice, or is not of the whole. The check runs the tool itself, so it is also
// run here as the check runs it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { compared, testsOf } from "./browser-parts.mjs";

/** A record as the test tool writes one: files, a group within a file, a test in each browser. */
const record = (tests) => {
  const files = new Map();
  for (const [file, id, title, project, group] of tests) {
    const suite = files.get(file) ?? { title: file, specs: [], suites: [] };
    files.set(file, suite);
    let into = suite;
    if (group !== undefined) {
      into = suite.suites.find((one) => one.title === group);
      if (into === undefined) suite.suites.push((into = { title: group, specs: [] }));
    }
    let spec = into.specs.find((one) => one.id === id);
    if (spec === undefined) into.specs.push((spec = { id, title, tests: [] }));
    spec.tests.push({ projectName: project });
  }
  return { suites: [...files.values()] };
};

const A = ["a.spec.ts", "a1", "opens", "chromium"];
const A2 = ["a.spec.ts", "a1", "opens", "webkit"];
const B = ["a.spec.ts", "a2", "closes", "chromium", "when kept"];
const B2 = ["a.spec.ts", "a2", "closes", "webkit", "when kept"];
const C = ["b.spec.ts", "b1", "prints", "chromium"];
const C2 = ["b.spec.ts", "b1", "prints", "webkit"];
const WHOLE = record([A, A2, B, B2, C, C2]);

test("a record's tests are read through its files and groups, each browser apart", () => {
  const tests = testsOf(WHOLE);
  assert.equal(tests.size, 6);
  assert.deepEqual(
    [...tests.values()].map((one) => one.name),
    [
      "[chromium] a.spec.ts › opens",
      "[webkit] a.spec.ts › opens",
      "[chromium] a.spec.ts › when kept › closes",
      "[webkit] a.spec.ts › when kept › closes",
      "[chromium] b.spec.ts › prints",
      "[webkit] b.spec.ts › prints",
    ],
  );
  assert.equal(testsOf({}).size, 0);
});

test("a test is known by its browser, its file and its titles, not by the tool's own identity", () => {
  // The test tool gives a test another identity in a part that runs one browser alone.
  const renamed = (tests) => tests.map(([file, id, ...rest]) => [file, `${id}-other`, ...rest]);
  const result = compared(WHOLE, [record(renamed([A, B, C])), record(renamed([A2, B2, C2]))]);
  assert.deepEqual(result, { whole: 6, parts: [3, 3], wrong: [] });
  // The same title in another file, or in another group of the file, is another test.
  const same = record([
    A,
    ["b.spec.ts", "a1", "opens", "chromium"],
    ["a.spec.ts", "a1", "opens", "chromium", "when kept"],
  ]);
  assert.equal(testsOf(same).size, 3);
});

test("parts that are the whole, each test once, have nothing wrong", () => {
  const result = compared(WHOLE, [record([A, B]), record([C]), record([A2]), record([B2, C2])]);
  assert.deepEqual(result, { whole: 6, parts: [2, 1, 1, 2], wrong: [] });
});

test("a test of the whole that ran in no part is named", () => {
  const result = compared(WHOLE, [record([A, B]), record([A2, B2, C2])]);
  assert.deepEqual(result.parts, [2, 3]);
  assert.deepEqual(result.wrong, [
    "1 of the whole ran in no part:\n  [chromium] b.spec.ts › prints",
  ]);
  // The same count with another test in its place is still a loss.
  const other = compared(WHOLE, [
    record([A, B, C]),
    record([A2, B2, ["c.spec.ts", "c1", "new", "webkit"]]),
  ]);
  assert.equal(
    other.parts.reduce((sum, one) => sum + one, 0),
    6,
  );
  assert.deepEqual(other.wrong, [
    "1 of the whole ran in no part:\n  [webkit] b.spec.ts › prints",
    "1 ran in a part and are not of the whole:\n  [webkit] c.spec.ts › new (part 2)",
  ]);
});

test("a test that ran in two parts, or twice in one, is named", () => {
  const two = compared(WHOLE, [record([A, B, C]), record([A2, B2, C2, C])]);
  assert.deepEqual(two.wrong, [
    "1 ran more than once:\n  [chromium] b.spec.ts › prints (parts 1 and 2)",
  ]);
  const twice = compared(WHOLE, [record([A, A, B, C]), record([A2, B2, C2])]);
  assert.deepEqual(twice.wrong, [
    "1 ran more than once:\n  [chromium] a.spec.ts › opens (2 times in part 1)",
  ]);
});

test("a part with no report, and a whole with no test, are told", () => {
  const empty = compared(WHOLE, [record([A, B, C]), {}]);
  assert.deepEqual(empty.parts, [3, 0]);
  assert.match(empty.wrong[0], /^3 of the whole ran in no part:/);
  assert.deepEqual(compared({}, [{}]).wrong, ["The listing of the whole has no test."]);
});

test("a file that is to stay undivided has its tests of one browser in one part", () => {
  // In two browsers it may stand in two parts, one for each.
  const apart = [record([A, B]), record([C]), record([A2, B2]), record([C2])];
  assert.deepEqual(compared(WHOLE, apart, ["a.spec.ts"]).wrong, []);
  assert.deepEqual(compared(WHOLE, apart, ["a.spec.ts", "b.spec.ts"]).wrong, []);
  // Cut within one browser, it is named with its parts.
  const cut = [record([A]), record([B, C]), record([A2, B2]), record([C2])];
  assert.deepEqual(compared(WHOLE, cut).wrong, []);
  assert.deepEqual(compared(WHOLE, cut, ["a.spec.ts"]).wrong, [
    "a.spec.ts is to stay undivided, and its tests in chromium are in parts 1 and 2.",
  ]);
  // A name the whole does not have is told, and not passed over.
  assert.deepEqual(compared(WHOLE, apart, ["kept.spec.ts"]).wrong, [
    "kept.spec.ts is to stay undivided, and the whole has no test of it.",
  ]);
});

test("more than twenty of a kind are counted and not all named", () => {
  const many = Array.from({ length: 25 }, (_, at) => [
    "m.spec.ts",
    `m${at}`,
    `test ${at}`,
    "chromium",
  ]);
  const [said] = compared(record(many), [{}]).wrong;
  assert.equal(said.split("\n").length, 22);
  assert.match(said, /^25 of the whole ran in no part:/);
  assert.match(said, /\n {2}and 5 more$/);
});

test("the tool, run as the check runs it, ends with 0 where the parts add up and with 1 where they do not", () => {
  const folder = mkdtempSync(join(tmpdir(), "browser-parts-"));
  const write = (name, what) => {
    const file = join(folder, name);
    writeFileSync(file, JSON.stringify(what));
    return file;
  };
  const tool = fileURLToPath(new URL("./browser-parts.mjs", import.meta.url));
  const whole = write("whole.json", WHOLE);
  const good = spawnSync(
    process.execPath,
    [tool, whole, write("1.json", record([A, B, C])), write("2.json", record([A2, B2, C2]))],
    { encoding: "utf8" },
  );
  assert.equal(good.status, 0);
  assert.equal(
    good.stdout,
    "The whole: 6 tests. The parts: 3 + 3 = 6.\nEvery test of the whole ran in exactly one part.\n",
  );
  const bad = spawnSync(
    process.execPath,
    [tool, whole, write("3.json", record([A, B])), write("4.json", record([A2, B2, C2]))],
    { encoding: "utf8" },
  );
  assert.equal(bad.status, 1);
  assert.equal(bad.stdout, "The whole: 6 tests. The parts: 2 + 3 = 5.\n");
  assert.equal(bad.stderr, "1 of the whole ran in no part:\n  [chromium] b.spec.ts › prints\n");
  // A file named as undivided is said, and fails the tool where it is cut.
  const kept = spawnSync(
    process.execPath,
    [tool, "--undivided=a.spec.ts", whole, join(folder, "1.json"), join(folder, "2.json")],
    { encoding: "utf8" },
  );
  assert.equal(kept.status, 0);
  assert.match(kept.stdout, /\na\.spec\.ts is undivided: one part for each browser\.\n$/);
  const cut = spawnSync(
    process.execPath,
    [
      tool,
      "--undivided=a.spec.ts",
      whole,
      write("5.json", record([A, C])),
      write("6.json", record([B, A2, B2, C2])),
    ],
    { encoding: "utf8" },
  );
  assert.equal(cut.status, 1);
  assert.equal(
    cut.stderr,
    "a.spec.ts is to stay undivided, and its tests in chromium are in parts 1 and 2.\n",
  );
  // With nothing to read it says how it is used.
  assert.equal(spawnSync(process.execPath, [tool], { encoding: "utf8" }).status, 2);
});
