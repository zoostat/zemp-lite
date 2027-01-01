// The check of the studies, held to studies made wrong (release 0.4.1, step 18a; open decision
// #433, as amended). Until Zemp Lite 0.5 the check stands where `zeff verify` will, so it is
// shown here to say each way a study can differ from what is kept of it: a file a script
// writes, a print, a note, a kept file that no script writes, a script whose print is not
// kept, an engine other than the one the study names. It needs the worker built for Node
// (`npm run build:worker`).
//
// From release 0.5, step 41, each study travels with the record of its author's runs and is
// verified by the engine against it, so the check is shown here to say each way a study may
// not be published with its record, and a record that the engine's run does not agree with.
//
// And, from step 18b, what the build makes of the studies: the words each says of itself for
// the list, one zip a study that is the same bytes twice and opens to the files a reader is
// given, and the list in the order of the studies' places.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { readZip, writeZip } from "../src/project/zip.ts";
import {
  ABOUT,
  aboutOf,
  addressOf,
  answerOf,
  filesOf,
  held,
  LICENCES,
  listOf,
  packageOf,
  recordOf,
  scriptsOf,
  studies,
  travels,
  verified,
  zipOf,
} from "./studies-lib.mjs";
import { wholeEngine } from "./engine-lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const engine = wholeEngine();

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

test("the eight studies are found, in order, each with its numbered scripts", () => {
  assert.deepEqual(studies(root), [
    "cholera",
    "engagement",
    "orings",
    "return-to-schooling",
    "star",
    "training",
    "two-drugs-for-sleep",
    "working-from-home",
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
    edit(folder, "zeff.toml", (text) => text.replace('zeff = "0.11.0"', 'zeff = "0.9.0" ')),
  );
  assert.ok(
    said.includes(`zeff.toml names Zeff 0.9.0, and the engine is ${engine.engineVersion()}`),
    said.join("; "),
  );
});

// ---- What the build makes of the studies (step 18b). ----

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const folderOf = (name) => path.join(root, "examples", "studies", name);

/**
 * A repository of the test's own that holds copies of some of the studies, each with its
 * author's package and the answer kept of it, changed there.
 */
async function among(names, change, then) {
  const made = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-studies-"));
  try {
    for (const name of names) {
      fs.cpSync(folderOf(name), path.join(made, "examples", "studies", name), { recursive: true });
      for (const kept of [packageOf, answerOf]) {
        fs.mkdirSync(path.dirname(kept(made, name)), { recursive: true });
        fs.copyFileSync(kept(root, name), kept(made, name));
      }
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

test("a study's zip is the same bytes twice, and opens to the files its reader is given and the record of its author's runs, each byte for byte", async () => {
  for (const name of studies(root)) {
    const folder = folderOf(name);
    const one = await zipOf(root, name);
    const two = await zipOf(root, name);
    assert.ok(Buffer.from(one.zip).equals(Buffer.from(two.zip)), `${name}: the same twice`);
    const own = filesOf(folder).filter(travels);
    const record = await recordOf(root, name);
    assert.deepEqual(record.said, [], name);
    assert.deepEqual(one.runs, record.runs, name);
    const given = [...own, ...record.files.map((file) => file.path)];
    assert.equal(one.files, given.length, name);
    assert.equal(
      one.unpacked,
      own.reduce((sum, file) => sum + fs.statSync(path.join(folder, file)).size, 0) +
        record.files.reduce((sum, file) => sum + file.bytes.length, 0),
      name,
    );
    // Read by the app's own reader, held to no more than the zip is said to hold.
    const held = await readZip(one.zip, { whole: one.unpacked, entries: one.files });
    assert.deepEqual(held.folders, [], name);
    assert.deepEqual(held.files.map((file) => file.path).sort(), [...given].sort(), name);
    // In the order a folder that held them all would be listed in.
    const listed = held.files.map((file) => file.path);
    assert.ok(listed.indexOf("README.md") < listed.indexOf("REPLICATION.md"), name);
    assert.ok(listed.indexOf("REPLICATION.md") < listed.indexOf("zeff.toml"), name);
    assert.ok(
      listed.findLastIndex((file) => file.startsWith(".zeff/")) < listed.indexOf("README.md"),
    );
    for (const file of held.files) {
      const from = record.files.find((one) => one.path === file.path);
      assert.ok(
        Buffer.from(file.bytes).equals(
          from === undefined
            ? fs.readFileSync(path.join(folder, file.path))
            : Buffer.from(from.bytes),
        ),
        `${name}: ${file.path}`,
      );
    }
    // Nothing of the repository's own: not the prints, not the words for the list.
    assert.ok(held.files.every((file) => travels(file.path)));
    assert.ok(held.files.some((file) => file.path === "zeff.toml"));
    // The record is the first page, the data manifest where the study reads a file, and the
    // record of one run of each script: what a replication package brings, and no more.
    assert.deepEqual(
      record.files.map((file) => file.path).sort(),
      [
        ...(own.some((file) => /^data\/.*\.(csv|dta)$/.test(file)) ? [".zeff/data.json"] : []),
        ...record.runs.map((run) => `.zeff/runs/${run}/run.json`),
        "REPLICATION.md",
      ].sort(),
      name,
    );
    assert.equal(record.runs.length, scriptsOf(folder).length, name);
    // Smaller than what it holds, and none so large that it is long in coming: working from
    // home, whose data are thirteen Stata files of 10.6 MB, is the one over 600 kB.
    assert.ok(one.zip.length < one.unpacked / 2, `${name}: ${one.zip.length} of ${one.unpacked}`);
    assert.ok(
      one.zip.length < (name === "working-from-home" ? 3_500_000 : 600_000),
      `${name}: ${one.zip.length} bytes`,
    );
  }
});

test("a zip is the same when the files are written again on another day, and another when one byte of the study changes", async () => {
  const before = await zipOf(root, STUDY);
  const after = await among(
    [STUDY],
    (at) => {
      // Written again, later: the files' own times are not the zip's.
      const later = new Date(Date.now() + 86_400_000);
      for (const file of filesOf(at(STUDY)))
        fs.utimesSync(path.join(at(STUDY), file), later, later);
    },
    (made) => zipOf(made, STUDY),
  );
  assert.ok(Buffer.from(after.zip).equals(Buffer.from(before.zip)));
  const changed = await among(
    [STUDY],
    (at) => edit(at(STUDY), "README.md", (text) => text.replace("Challenger", "challenger")),
    (made) => zipOf(made, STUDY),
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
    (made) => zipOf(made, STUDY),
  );
  assert.ok(Buffer.from(prints.zip).equals(Buffer.from(before.zip)));
});

test("the list is the eight studies in the order of their places, each with its words and its zip's address, size and digest", async () => {
  const { list, zips } = await listOf(root);
  assert.deepEqual(
    list.map((one) => one.name),
    [
      "cholera",
      "two-drugs-for-sleep",
      "orings",
      "star",
      "working-from-home",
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
    const made = await zipOf(root, one.name);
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

// ---- The record of a study's author, and the study verified (release 0.5, step 41). ----

/** The author's package of a study in a repository of the test's own, with one file changed. */
async function repacked(made, name, file, change) {
  const held = await readZip(new Uint8Array(fs.readFileSync(packageOf(made, name))), {
    whole: 50_000_000,
    entries: 1_000,
  });
  const files = held.files.map((one) =>
    one.path === file
      ? {
          path: one.path,
          bytes: new TextEncoder().encode(change(Buffer.from(one.bytes).toString("utf8"))),
        }
      : { path: one.path, bytes: one.bytes },
  );
  assert.ok(
    held.files.some((one) => one.path === file),
    file,
  );
  fs.writeFileSync(
    packageOf(made, name),
    await writeZip({ files, folders: [] }, new Date(1980, 0, 1)),
  );
}
const answer = (made, change) =>
  fs.writeFileSync(
    answerOf(made, STUDY),
    JSON.stringify(change(JSON.parse(fs.readFileSync(answerOf(made, STUDY), "utf8")))),
  );
/** Why a study changed in a repository of the test's own may not be published. */
const unpublished = (change) =>
  among([STUDY], change, async (made) => {
    const said = (await recordOf(made, STUDY)).said;
    // What the record says is why no zip is made, and why the list is not.
    if (said.length > 0) {
      const why = new RegExp(`^Error: the study ${STUDY} is not published: `);
      await assert.rejects(zipOf(made, STUDY), why);
      await assert.rejects(listOf(made), why);
      const checked = await verified(engine, made, STUDY);
      assert.equal(checked.verdict, null);
      assert.match(checked.said[0], /is not published: /);
    }
    return said;
  });

test("each study as it is kept may be published with its author's record, and is verified identical in the released command line's words", async () => {
  for (const name of studies(root)) {
    assert.deepEqual((await recordOf(root, name)).said, [], name);
    assert.deepEqual(await verified(engine, root, name), { verdict: "identical", said: [] }, name);
  }
});

test("a script or a data file changed since its author's run is said, and the study is not published", async () => {
  assert.deepEqual(
    await unpublished((at) =>
      edit(at(STUDY), "scripts/2_the_model.zeff", (text) => `${text}\nprint(1)\n`),
    ),
    ["scripts/2_the_model.zeff is not as its author ran it"],
  );
  assert.deepEqual(
    await unpublished((at) =>
      edit(at(STUDY), "data/flights.csv", (text) => text.replace("66", "67")),
    ),
    ["data/flights.csv is not as its author ran it"],
  );
  assert.deepEqual(
    await unpublished((at) =>
      edit(at(STUDY), "zeff.toml", (text) =>
        text.replace('edition = "preview"', 'edition = "2027"   '),
      ),
    ),
    ["zeff.toml is not as its author ran it"],
  );
});

test("a script its author never ran, and a file of the package that the study has not, are said", async () => {
  assert.deepEqual(
    await unpublished((at) =>
      fs.writeFileSync(path.join(at(STUDY), "scripts", "4_more.zeff"), "print(1)\n"),
    ),
    ["scripts/4_more.zeff is not in its author's package"],
  );
  assert.deepEqual(
    await unpublished((at) => fs.rmSync(path.join(at(STUDY), "data", "flights.csv"))),
    ["data/flights.csv is in its author's package and not in the study"],
  );
});

test("a study with no package, with no answer of the released command line, or with an answer that is not identical, is not published", async () => {
  assert.deepEqual(
    await among(
      [STUDY],
      () => {},
      async (made) => {
        fs.rmSync(packageOf(made, STUDY));
        await assert.rejects(zipOf(made, STUDY), /is not published: /);
        return (await recordOf(made, STUDY)).said;
      },
    ),
    [`tests/packages/study-${STUDY}.zip, the package of its author's runs, is not kept`],
  );
  assert.deepEqual(
    await among(
      [STUDY],
      () => {},
      async (made) => {
        fs.rmSync(answerOf(made, STUDY));
        await assert.rejects(listOf(made), /is not published: /);
        return (await recordOf(made, STUDY)).said;
      },
    ),
    ["what the released `zeff verify` answered of its package is not kept"],
  );
  assert.deepEqual(
    await among(
      [STUDY],
      () => {},
      async (made) => {
        answer(made, (kept) => ({
          ...kept,
          exit_code: 1,
          json: { ...kept.json, verdict: "differs" },
        }));
        return (await recordOf(made, STUDY)).said;
      },
    ),
    ["the released `zeff verify` answered differs of its package"],
  );
  // An answer kept of an earlier making of the package is not this package's.
  assert.deepEqual(
    await among(
      [STUDY],
      () => {},
      async (made) => {
        answer(made, (kept) => ({
          ...kept,
          json: {
            ...kept.json,
            scripts: kept.json.scripts.map((one) => ({ ...one, run: "2026-12-30T10-00-00" })),
          },
        }));
        return (await recordOf(made, STUDY)).said;
      },
    ),
    ["the answer kept of the released `zeff verify` is of other runs than its package's"],
  );
});

test("a study that keeps a record of its own beside its files is not published", async () => {
  await among(
    [STUDY],
    (at) => fs.writeFileSync(path.join(at(STUDY), "REPLICATION.md"), "# Mine\n"),
    (made) =>
      assert.rejects(zipOf(made, STUDY), /is not published: it keeps REPLICATION\.md itself$/),
  );
});

test("a record that the engine's run does not agree with is said by the verifying, with the engine's sentence", async () => {
  const found = await among(
    [STUDY],
    () => {},
    async (made) => {
      const record = (await recordOf(made, STUDY)).files.find((file) =>
        /run\.json$/.test(file.path),
      );
      // One result of the author's run, as the record has it, is another.
      await repacked(made, STUDY, record.path, (text) => {
        const at = text.indexOf('"result": "blake3:') + '"result": "blake3:'.length;
        assert.ok(at > 20);
        return `${text.slice(0, at)}${text[at] === "0" ? "1" : "0"}${text.slice(at + 1)}`;
      });
      // The package is still of the study as it is kept, so nothing says it may not be published.
      assert.deepEqual((await recordOf(made, STUDY)).said, []);
      return verified(engine, made, STUDY);
    },
  );
  assert.equal(found.verdict, "differs");
  assert.equal(found.said[0], "verified as differs");
  assert.match(found.said[1], /^scripts\/[^:]+\.zeff: /);
  assert.equal(
    found.said.at(-1),
    "the engine's answer is not, to the letter, what the released `zeff verify` printed",
  );
});
