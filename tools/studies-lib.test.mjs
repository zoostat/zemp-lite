// The check of the studies, held to studies made wrong (release 0.4.1, step 18a; open decision
// #433, as amended). Until Zemp Lite 0.5 the check stands where `zeff verify` will, so it is
// shown here to say each way a study can differ from what is kept of it: a file a script
// writes, a print, a note, a kept file that no script writes, a script whose print is not
// kept, an engine other than the one the study names. It needs the worker built for Node
// (`npm run build:worker`).
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { filesOf, held, scriptsOf, studies, travels } from "./studies-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const built = path.join(root, "worker", "pkg", "node", "zemp_worker.js");
assert.ok(fs.existsSync(built), "the worker is not built: run `npm run build:worker` first");
globalThis.zeffHost = { event() {}, cancelled: () => false };
const engine = createRequire(import.meta.url)(built);

/** The smallest of the studies, copied to a folder of the test's own and changed there. */
const STUDY = "orings";
function copy(change) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-study-"));
  fs.cpSync(path.join(root, "examples", "studies", STUDY), folder, { recursive: true });
  change(folder);
  try {
    return held(engine, folder, STUDY).said;
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}
const edit = (folder, file, change) =>
  fs.writeFileSync(
    path.join(folder, file),
    change(fs.readFileSync(path.join(folder, file), "utf8")),
  );

test("the seven studies are found, in order, each with its numbered scripts", () => {
  assert.deepEqual(studies(root), [
    "cholera",
    "engagement",
    "orings",
    "return-to-schooling",
    "star",
    "training",
    "two-drugs-for-sleep",
  ]);
  assert.deepEqual(scriptsOf(path.join(root, "examples", "studies", STUDY)), [
    "scripts/1_the_flights.zeff",
    "scripts/2_the_model.zeff",
    "scripts/3_the_launch.zeff",
  ]);
});

test("the prints kept for the routine do not travel, and every other file of a study does", () => {
  const files = filesOf(path.join(root, "examples", "studies", STUDY));
  assert.deepEqual(
    files.filter((file) => !travels(file)),
    [
      "expected/1_the_flights.stderr",
      "expected/1_the_flights.stdout",
      "expected/2_the_model.stderr",
      "expected/2_the_model.stdout",
      "expected/3_the_launch.stderr",
      "expected/3_the_launch.stdout",
    ],
  );
  assert.ok(files.filter(travels).includes("data/flights.csv"));
  assert.ok(files.filter(travels).includes("output/model.typ"));
});

test("a study as it is kept differs in nothing", () => {
  assert.deepEqual(
    copy(() => {}),
    [],
  );
});

test("a number changed in a kept table is said, by its file", () => {
  assert.deepEqual(
    copy((folder) => edit(folder, "output/model.typ", (text) => text.replace("-0.116", "-0.117"))),
    ["output/model.typ differs"],
  );
});

test("one byte changed in a kept figure is said", () => {
  const said = copy((folder) =>
    edit(folder, "output/whole.svg", (text) => text.replace("<svg", "<svg ")),
  );
  assert.deepEqual(said, ["output/whole.svg differs"]);
});

test("a print or a note that is not the engine's is said", () => {
  assert.deepEqual(
    copy((folder) => {
      edit(folder, "expected/2_the_model.stdout", (text) => `${text}\n`);
      edit(folder, "expected/1_the_flights.stderr", (text) => text.replace("note", "Note"));
    }),
    ["expected/1_the_flights.stderr differs", "expected/2_the_model.stdout differs"],
  );
});

test("a kept file that no script writes is said, and a file written that is not kept", () => {
  assert.deepEqual(
    copy((folder) => fs.writeFileSync(path.join(folder, "output", "old.typ"), "#let x = 1\n")),
    ["output/old.typ is kept, and no script writes it"],
  );
  assert.deepEqual(
    copy((folder) => fs.rmSync(path.join(folder, "output", "model.typ"))),
    ["scripts/2_the_model.zeff writes output/model.typ, which is not kept"],
  );
});

test("a script whose prints are not kept is said", () => {
  assert.deepEqual(
    copy((folder) => fs.rmSync(path.join(folder, "expected", "3_the_launch.stdout"))),
    ["expected/3_the_launch.stdout is not kept"],
  );
});

test("a script changed so that it finds another number is said by what it printed and wrote", () => {
  const said = copy((folder) =>
    edit(folder, "scripts/1_the_flights.zeff", (text) => {
      const changed = text.replace("cold = temperature < 65", "cold = temperature < 70");
      assert.notEqual(changed, text);
      return changed;
    }),
  );
  assert.deepEqual(said, ["expected/1_the_flights.stdout differs", "output/flights.typ differs"]);
});

test("a script changed so that it draws another figure is said by the figure, and by the print that names it", () => {
  const said = copy((folder) =>
    edit(folder, "scripts/1_the_flights.zeff", (text) => {
      const changed = text.replaceAll("alpha: 0.6", "alpha: 0.5");
      assert.notEqual(changed, text);
      return changed;
    }),
  );
  assert.deepEqual(said, [
    "expected/1_the_flights.stdout differs",
    "output/part.svg differs",
    "output/whole.svg differs",
  ]);
});

test("a comment changed in a script changes nothing that is kept", () => {
  assert.deepEqual(
    copy((folder) =>
      edit(folder, "scripts/1_the_flights.zeff", (text) =>
        text.replace("// 1. The flights.", "// 1. Flights."),
      ),
    ),
    [],
  );
});

test("a study that names another engine than the one carried is said", () => {
  const said = copy((folder) =>
    edit(folder, "zeff.toml", (text) => text.replace('zeff = "0.10.0"', 'zeff = "0.9.0" ')),
  );
  assert.ok(
    said.includes(`zeff.toml names Zeff 0.9.0, and the engine is ${engine.engineVersion()}`),
    said.join("; "),
  );
});
