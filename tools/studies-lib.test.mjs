// The check of the studies, held to studies made wrong (release 0.4.1, step 18a; open decision
// #433, as amended). Until Zemp Lite 0.5 the check stands where `zeff verify` will, so it is
// shown here to say each way a study can differ from what is kept of it: a file a script
// writes, a print, a note, a kept file that no script writes, a script whose print is not
// kept, an engine other than the one the study names. It needs the worker built for Node
// (`npm run build:worker`).
//
// And, from step 18b, what the build makes of the studies: the words each says of itself for
// the list, one zip a study that is the same bytes twice and opens to the files a reader is
// given, and the list in the order of the studies' places.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { readZip } from "../src/project/zip.ts";
import {
  ABOUT,
  aboutOf,
  addressOf,
  filesOf,
  held,
  LICENCES,
  listOf,
  scriptsOf,
  studies,
  travels,
  zipOf,
} from "./studies-lib.mjs";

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

test("the words for the list and the prints kept for the routine do not travel, and every other file of a study does", () => {
  const files = filesOf(path.join(root, "examples", "studies", STUDY));
  assert.deepEqual(
    files.filter((file) => !travels(file)),
    [
      "about.json",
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

// ---- What the build makes of the studies (step 18b). ----

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const folderOf = (name) => path.join(root, "examples", "studies", name);

/** A repository of the test's own that holds copies of some of the studies, changed there. */
async function among(names, change, then) {
  const made = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-studies-"));
  try {
    for (const name of names) {
      fs.cpSync(folderOf(name), path.join(made, "examples", "studies", name), { recursive: true });
    }
    change((name) => path.join(made, "examples", "studies", name));
    return await then(made);
  } finally {
    fs.rmSync(made, { recursive: true, force: true });
  }
}
const about = (folder, change) => {
  const file = path.join(folder, ABOUT);
  fs.writeFileSync(file, JSON.stringify(change(JSON.parse(fs.readFileSync(file, "utf8")))));
};

test("a study says for the list its place, its title, its question, the study, its data and their licence", () => {
  assert.deepEqual(aboutOf(folderOf(STUDY)), {
    place: 3,
    title: "The O-rings of the Challenger",
    question: "Could the damage in the cold have been foreseen?",
    study: "Dalal, Fowlkes and Hoadley, 1989",
    data: "23 flights",
    licence: "CC BY 4.0",
  });
  for (const name of studies(root)) {
    const said = aboutOf(folderOf(name));
    assert.ok(LICENCES.includes(said.licence), name);
    // The licence the list shows is the one the study's first page gives beside its data.
    const first = fs.readFileSync(path.join(folderOf(name), "README.md"), "utf8");
    const data = first.slice(first.indexOf("## The data"));
    const inWords = {
      "Public domain": /public domain/i,
      CC0: /CC0 1\.0/,
      "CC BY 4.0": /Creative Commons Attribution 4\.0/,
    }[said.licence];
    assert.match(data.slice(0, data.indexOf("\n## ", 4)), inWords, name);
  }
});

test("words that are not those of a study are refused, by the file and what is wrong with it", async () => {
  const refused = (change) =>
    among(
      [STUDY],
      (at) => change(at(STUDY)),
      (made) => {
        try {
          aboutOf(path.join(made, "examples", "studies", STUDY));
        } catch (error) {
          assert.ok(error.message.includes(path.join(STUDY, ABOUT)), error.message);
          return error.message.slice(error.message.indexOf(ABOUT) + ABOUT.length + 1);
        }
        return "taken";
      },
    );
  const changed = (change) => refused((folder) => about(folder, change));
  assert.equal(await changed((said) => said), "taken");
  assert.equal(
    await changed((said) =>
      Object.fromEntries(Object.entries(said).filter(([word]) => word !== "question")),
    ),
    "does not say question",
  );
  assert.equal(
    await changed((said) => ({ ...said, size: "53 kB" })),
    "says size, which the list does not show",
  );
  assert.equal(
    await changed((said) => ({ ...said, place: "3" })),
    "gives a place that is not a whole number from 1",
  );
  assert.equal(
    await changed((said) => ({ ...said, place: 0 })),
    "gives a place that is not a whole number from 1",
  );
  assert.equal(
    await changed((said) => ({ ...said, study: " Dalal " })),
    "gives no study that is one line of words",
  );
  assert.equal(
    await changed((said) => ({ ...said, data: "" })),
    "gives no data that is one line of words",
  );
  assert.equal(
    await changed((said) => ({ ...said, question: "One line\nand another" })),
    "gives no question that is one line of words",
  );
  assert.equal(
    await changed((said) => ({ ...said, title: "A".repeat(81) })),
    "gives a title of more than 80 characters",
  );
  assert.equal(
    await changed((said) => ({ ...said, licence: "MIT" })),
    "gives the licence MIT, and the list knows Public domain, CC0, CC BY 4.0",
  );
  assert.equal(
    await refused((folder) => fs.writeFileSync(path.join(folder, ABOUT), "[1, 2]")),
    "does not hold the words of a study",
  );
  assert.match(
    await refused((folder) => fs.writeFileSync(path.join(folder, ABOUT), "{ not json")),
    /^cannot be read: /,
  );
  assert.match(await refused((folder) => fs.rmSync(path.join(folder, ABOUT))), /^cannot be read: /);
});

test("a study's zip is the same bytes twice, and opens to the files its reader is given, each byte for byte", async () => {
  for (const name of studies(root)) {
    const folder = folderOf(name);
    const one = await zipOf(folder);
    const two = await zipOf(folder);
    assert.ok(Buffer.from(one.zip).equals(Buffer.from(two.zip)), `${name}: the same twice`);
    const given = filesOf(folder).filter(travels);
    assert.equal(one.files, given.length, name);
    assert.equal(
      one.unpacked,
      given.reduce((sum, file) => sum + fs.statSync(path.join(folder, file)).size, 0),
      name,
    );
    // Read by the app's own reader, held to no more than the zip is said to hold.
    const held = await readZip(one.zip, { whole: one.unpacked, entries: one.files });
    assert.deepEqual(held.folders, [], name);
    assert.deepEqual(
      held.files.map((file) => file.path),
      given,
      name,
    );
    for (const file of held.files) {
      assert.ok(
        Buffer.from(file.bytes).equals(fs.readFileSync(path.join(folder, file.path))),
        `${name}: ${file.path}`,
      );
    }
    // Nothing of the repository's own: not the prints, not the words for the list.
    assert.ok(held.files.every((file) => travels(file.path)));
    assert.ok(held.files.some((file) => file.path === "zeff.toml"));
    // Smaller than what it holds, and none so large that it is long in coming.
    assert.ok(one.zip.length < one.unpacked / 2, `${name}: ${one.zip.length} of ${one.unpacked}`);
    assert.ok(one.zip.length < 600_000, `${name}: ${one.zip.length} bytes`);
  }
});

test("a zip is the same when the files are written again on another day, and another when one byte of the study changes", async () => {
  const before = await zipOf(folderOf(STUDY));
  const after = await among(
    [STUDY],
    (at) => {
      // Written again, later: the files' own times are not the zip's.
      const later = new Date(Date.now() + 86_400_000);
      for (const file of filesOf(at(STUDY)))
        fs.utimesSync(path.join(at(STUDY), file), later, later);
    },
    (made) => zipOf(path.join(made, "examples", "studies", STUDY)),
  );
  assert.ok(Buffer.from(after.zip).equals(Buffer.from(before.zip)));
  const changed = await among(
    [STUDY],
    (at) => edit(at(STUDY), "README.md", (text) => text.replace("Challenger", "challenger")),
    (made) => zipOf(path.join(made, "examples", "studies", STUDY)),
  );
  assert.equal(changed.unpacked, before.unpacked);
  assert.notEqual(sha256(changed.zip), sha256(before.zip));
  // What stays in the repository changes no zip.
  const prints = await among(
    [STUDY],
    (at) => {
      edit(at(STUDY), "expected/1_the_flights.stdout", (text) => `${text}more\n`);
      about(at(STUDY), (said) => ({ ...said, question: "Another question?" }));
    },
    (made) => zipOf(path.join(made, "examples", "studies", STUDY)),
  );
  assert.ok(Buffer.from(prints.zip).equals(Buffer.from(before.zip)));
});

test("the list is the seven studies in the order of their places, each with its words and its zip's address, size and digest", async () => {
  const { list, zips } = await listOf(root);
  assert.deepEqual(
    list.map((one) => one.name),
    [
      "cholera",
      "two-drugs-for-sleep",
      "orings",
      "star",
      "return-to-schooling",
      "training",
      "engagement",
    ],
  );
  assert.deepEqual(
    [...zips.keys()],
    list.map((one) => one.url),
  );
  for (const one of list) {
    const said = aboutOf(folderOf(one.name));
    assert.deepEqual(
      Object.keys(one),
      [
        "name",
        "title",
        "question",
        "study",
        "data",
        "licence",
        "url",
        "bytes",
        "sha256",
        "files",
        "unpacked",
      ],
      one.name,
    );
    for (const word of ["title", "question", "study", "data", "licence"]) {
      assert.equal(one[word], said[word], `${one.name}: ${word}`);
    }
    const zip = zips.get(one.url);
    assert.equal(one.bytes, zip.length, one.name);
    assert.equal(one.sha256, sha256(zip), one.name);
    assert.match(one.sha256, /^[0-9a-f]{64}$/);
    // Its address holds its name and the head of its digest, under the built files.
    assert.equal(one.url, `/assets/study-${one.name}-${one.sha256.slice(0, 10)}.zip`);
    assert.equal(one.url, addressOf(one.name, one.sha256));
    const made = await zipOf(folderOf(one.name));
    assert.ok(Buffer.from(made.zip).equals(Buffer.from(zip)), one.name);
    assert.equal(one.files, made.files);
    assert.equal(one.unpacked, made.unpacked);
  }
  // Made again, it is the same list.
  assert.deepEqual((await listOf(root)).list, list);
});

test("a study changed has another digest and another address, and the others keep theirs", async () => {
  const { list } = await listOf(root);
  const changed = await among(
    ["cholera", STUDY, "two-drugs-for-sleep"],
    (at) => edit(at(STUDY), "README.md", (text) => `${text}\nOne line more.\n`),
    (made) => listOf(made),
  );
  const was = (name) => list.find((one) => one.name === name);
  assert.deepEqual(
    changed.list.map((one) => one.name),
    ["cholera", "two-drugs-for-sleep", STUDY],
  );
  for (const one of changed.list) {
    if (one.name === STUDY) {
      assert.notEqual(one.sha256, was(STUDY).sha256);
      assert.notEqual(one.url, was(STUDY).url);
      assert.equal(one.files, was(STUDY).files);
    } else {
      assert.deepEqual(one, was(one.name));
    }
  }
});

test("places that are not 1, 2, 3 with none twice are refused, by the studies and their places", async () => {
  await assert.rejects(
    among(
      ["cholera", STUDY],
      (at) => about(at(STUDY), (said) => ({ ...said, place: 1 })),
      (made) => listOf(made),
    ),
    /the studies' places are not 1 to 2, each once: cholera 1, orings 1$/,
  );
  await assert.rejects(
    among(
      ["cholera", STUDY],
      () => {},
      (made) => listOf(made),
    ),
    /the studies' places are not 1 to 2, each once: cholera 1, orings 3$/,
  );
});
