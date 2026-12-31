// The engine's worker, tested under a worker thread of Node, as the Zeff repository tests its
// own: the messages of `host.mjs` on the WebAssembly build of `node worker/build.mjs`.
// Usage: node --test worker/js/worker.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { Worker } from "node:worker_threads";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.resolve(here, "..", "pkg", "node");
assert.ok(
  fs.existsSync(path.join(pkg, "zemp_worker.js")),
  "the worker is not built: run `npm run build:worker` first",
);
// The three files of the engine's build, as the build says them and as their bytes (open
// decision #384, point 2; Zeff 0.11.0): the engine in the worker is without them until it is
// given them, as the app gives it the first two before Start and the third when a run first
// wants it.
const files = JSON.parse(fs.readFileSync(path.resolve(here, "..", "pkg", "files.json"), "utf8"));
const fileOf = (which) =>
  new Uint8Array(fs.readFileSync(path.resolve(here, "..", "pkg", "files", files[which].name)));

// A worker, what it has said since it was last asked, and a way to wait for a message.
// The worker ends with its test, whether the test passes or fails: one left running would
// keep the whole run from ending.
function started(t, deviceBytes, clock) {
  const worker = new Worker(path.join(here, "worker.node.mjs"), {
    // `clock`, where a test sets the time: `{ from, step }`, in microseconds.
    workerData: { pkg, deviceBytes, clock },
  });
  t.after(() => worker.terminate());
  const said = [];
  let wake = null;
  worker.on("message", (message) => {
    said.push(message);
    if (wake) wake();
  });
  // The next message of a type, waited for; the others stay in `said`.
  const next = async (type) => {
    for (;;) {
      const at = said.findIndex((message) => message.type === type);
      if (at >= 0) return said.splice(at, 1)[0];
      await new Promise((resolve) => (wake = resolve));
    }
  };
  return { worker, said, next };
}

// Give a worker files of the engine's build, as the app does: its help pages and its sample
// datasets, unless others are named.
async function given({ worker, next }, which = ["help", "data"]) {
  for (const one of which) {
    worker.postMessage({ type: "supply", which: one, bytes: fileOf(one) });
    assert.deepEqual(await next("supplied"), {
      type: "supplied",
      which: one,
      name: files[one].name,
    });
  }
}

// A worker started and given its help pages and its sample datasets, as a window's is before
// its reader can do anything in it (or the files named, where a test says which).
async function begun(t, deviceBytes, which, clock) {
  const one = started(t, deviceBytes, clock);
  const ready = await one.next("ready");
  await given(one, which);
  return { ...one, ready };
}

// A worker with a project open.
async function opened(t, deviceBytes, which, clock) {
  const { worker, said, next, ready } = await begun(t, deviceBytes, which, clock);
  const cancel = new SharedArrayBuffer(4);
  worker.postMessage({ type: "open", name: "demo", cancel });
  await next("opened");
  return { worker, said, next, ready, flag: new Int32Array(cancel) };
}

const bytes = (text) => new TextEncoder().encode(text);
const text = (some) => new TextDecoder().decode(some);

test("the engine in the worker is the released Zeff 0.11.0", async (t) => {
  const { next } = started(t, 0);
  assert.deepEqual(await next("ready"), { type: "ready", version: "0.11.0" });
});

test("the engine is without three files of its build, asks for each by its name, and takes each", async (t) => {
  const one = await begun(t, 0, []);
  const { worker, next } = one;
  const asked = async () => {
    worker.postMessage({ type: "engineFiles", id: 3 });
    return next("engineFiles");
  };
  // The names are those the build wrote the files under: the version, and a digest of what
  // each holds, so that a file of another build has another name.
  assert.deepEqual(await asked(), {
    type: "engineFiles",
    id: 3,
    help: { name: files.help.name, waiting: true },
    data: { name: files.data.name, waiting: true },
    readers: { name: files.readers.name, waiting: true },
  });
  assert.match(files.help.name, /^zeff-help-0\.11\.0-[0-9a-f]{16}\.txt$/);
  assert.match(files.data.name, /^zeff-data-0\.11\.0-[0-9a-f]{16}\.bin$/);
  assert.match(files.readers.name, /^zeff-readers-0\.11\.0-[0-9a-f]{16}\.wasm$/);
  // The build says of each file what the host is to serve: its bytes and their digest.
  for (const which of ["help", "data", "readers"]) {
    const bytes = fileOf(which);
    assert.equal(files[which].bytes, bytes.length);
    assert.equal(files[which].sha256, createHash("sha256").update(bytes).digest("hex"));
    assert.ok(files[which].travels > 0 && files[which].travels < bytes.length);
  }
  // Each is taken by itself, in any order, and the engine then waits for it no longer.
  await given(one, ["data"]);
  assert.deepEqual(
    Object.entries(await asked())
      .filter(([, value]) => value?.waiting === true)
      .map(([which]) => which),
    ["help", "readers"],
  );
  await given(one, ["readers", "help"]);
  const after = await asked();
  assert.deepEqual(
    [after.help.waiting, after.data.waiting, after.readers.waiting],
    [false, false, false],
  );
  // Given again, a file changes nothing.
  await given(one, ["help", "data", "readers"]);
});

test("a file that is not the build's is refused in the engine's words, and changes nothing", async (t) => {
  const { worker, next } = await begun(t, 0, []);
  const refused = async (which, bytes, words) => {
    worker.postMessage({ type: "supply", id: 4, which, bytes });
    const said = await next("error");
    assert.equal(said.id, 4);
    assert.match(said.message, words, `${which}: ${said.message}`);
  };
  // One byte changed: the file's digest is no longer the build's.
  const changed = (bytes) => {
    const other = new Uint8Array(bytes);
    other[other.length >> 1] ^= 1;
    return other;
  };
  const half = (bytes) => bytes.slice(0, bytes.length >> 1);
  const [help, data, readers] = [fileOf("help"), fileOf("data"), fileOf("readers")];
  await refused("help", changed(help), /^the help file is of another build of Zeff: its page of `/);
  await refused("help", half(help), /^the help file is cut short in its page \d+$/);
  await refused("help", data, /^this is not a help file of Zeff$/);
  await refused(
    "data",
    changed(data),
    /^the sample data file is of another build of Zeff: its `[^`]+` is not the file of this engine$/,
  );
  await refused("data", half(data), /^the sample data file is cut short in its file \d+$/);
  await refused("data", help, /^this is not a sample data file of Zeff$/);
  await refused(
    "readers",
    changed(readers),
    /^the readers' file is damaged: its bytes are not those the build wrote$/,
  );
  await refused("readers", half(readers), /^the readers' file is cut short$/);
  await refused("readers", help, /^this is not a readers' file of Zeff$/);
  // The readers of another build of the same version, as the engine's own tool writes one.
  const another = new Uint8Array(
    fs.readFileSync(
      path.resolve(here, "..", "pkg", "refused", "zeff-readers-of-another-build.wasm"),
    ),
  );
  await refused(
    "readers",
    another,
    /^the readers' file is of another build of Zeff: its readers are not those of this engine$/,
  );
  await refused("pages", help, /^no such file of the engine: pages$/);
  worker.postMessage({ type: "engineFiles" });
  const still = await next("engineFiles");
  assert.deepEqual(
    [still.help.waiting, still.data.waiting, still.readers.waiting],
    [true, true, true],
  );
});

// A frame saved in the three formats a reader brings from elsewhere, and read back.
const SAVED =
  'let pay = frame(id = [1, 2, 3], region = ["north", "south", "north"], wage = [23.5, 19.0, 31.25])\n' +
  'pay.save("output/pay.parquet")\npay.save("output/pay.xlsx")\npay.save("output/pay.dta")\n';

test("a run that wants a file of the build that has not come says so, and goes once the file is there", async (t) => {
  const one = await opened(t, 0, []);
  const { worker, next } = one;
  const ran = async (text) => {
    worker.postMessage({ type: "run", script: "scripts/main.zeff", text });
    return next("done");
  };
  // Nothing of the three is needed by a script that asks for none of them.
  assert.equal((await ran("print(1 + 1)\n")).stdout, "2\n");
  // A sample dataset before the data file: the engine's own refusal.
  const wages = "print(dataset(wages).n_rows())\n";
  const without = await ran(wages);
  assert.equal(without.exit_code, 1);
  assert.match(without.stderr, /^error\[Z0721\]: the sample dataset `wages` has not arrived yet\n/);
  assert.equal(without.readers, undefined);
  // Its outcome says that the datasets are what it stopped for (release 0.5, step 4), which is
  // how the interface knows to fetch them and to make the run again; and an example of Help
  // says the same.
  assert.equal(without.data, true);
  assert.equal(without.help, undefined);
  const example = async (text) => {
    worker.postMessage({ type: "example", text, width: 0, limit: 20_000, cancel: null });
    return next("exampleDone");
  };
  const exampleWithout = await example(wages);
  assert.equal(exampleWithout.exit_code, 1);
  assert.equal(exampleWithout.data, true);
  await given(one, ["data"]);
  const withData = await ran(wages);
  assert.equal(withData.stdout, "18412\n");
  assert.equal(withData.data, undefined);
  const exampleWith = await example(wages);
  assert.equal(exampleWith.stdout, "18412\n");
  assert.equal(exampleWith.data, undefined);
  // A help page printed by a script before the help file: the page comes without the rest of
  // it, under the engine's own heading, and the outcome says that the help file is wanted.
  const short = await ran("help(reg)\n");
  assert.equal(short.exit_code, 0);
  assert.match(
    short.stdout,
    /^THE REST OF THIS PAGE\n {4}The rest of this page is in the help file/m,
  );
  assert.doesNotMatch(short.stdout, /^IN BRIEF$/m);
  assert.equal(short.help, true);
  assert.equal(short.data, undefined);
  // A script that prints that heading itself is taken for one only while the file is wanted.
  assert.equal((await ran('print("THE REST OF THIS PAGE")\n')).help, true);
  await given(one, ["help"]);
  const whole = await ran("help(reg)\n");
  assert.match(whole.stdout, /^IN BRIEF$/m);
  assert.doesNotMatch(whole.stdout, /^THE REST OF THIS PAGE$/m);
  assert.equal(whole.help, undefined);
  assert.equal((await ran('print("THE REST OF THIS PAGE")\n')).help, undefined);
  // A Parquet file before the readers' file: the run stops at it, and its outcome says that
  // the readers are what it stopped for, which is how the interface knows to fetch them and
  // to make the run again.
  const stopped = await ran(SAVED);
  assert.equal(stopped.exit_code, 1);
  assert.match(
    stopped.stderr,
    /^error\[Z0723\]: the writer of Parquet files has not arrived yet\n/,
  );
  assert.match(stopped.stderr, /Run the script again when they are here/);
  assert.equal(stopped.readers, true);
  await given(one, ["readers"]);
  const went = await ran(`${SAVED}print(import("output/pay.parquet").mean(wage))\n`);
  assert.equal(went.exit_code, 0, went.stderr);
  assert.equal(went.stdout, "24.58333\n");
  assert.equal(went.readers, undefined);
  worker.postMessage({ type: "read", path: "output/pay.parquet" });
  assert.equal(text((await next("read")).bytes.slice(0, 4)), "PAR1");
  // Another failure of a run is not taken for the want of the readers.
  const failed = await ran("print(nosuch)\n");
  assert.equal(failed.exit_code, 1);
  assert.equal(failed.readers, undefined);
  assert.equal(failed.data, undefined);
  assert.equal(failed.help, undefined);
});

test("a Parquet file or a workbook put into the project wants the readers, and a Stata file is read without them", async (t) => {
  // The three files, written by an engine that has its readers.
  const maker = await opened(t, 0, ["help", "data", "readers"]);
  maker.worker.postMessage({ type: "run", script: "scripts/main.zeff", text: SAVED });
  assert.equal((await maker.next("done")).exit_code, 0);
  const made = {};
  const kept = (file) => fs.readFileSync(path.resolve(here, "../../tests/scripts/readers", file));
  for (const name of ["pay.parquet", "pay.xlsx", "pay.dta"]) {
    maker.worker.postMessage({ type: "read", path: `output/${name}` });
    made[name] = new Uint8Array((await maker.next("read")).bytes);
    assert.ok(made[name].length > 0, name);
    // Byte for byte the file the released command line of this engine wrote for the same
    // three statements (`tests/scripts/readers`): the readers apart write what the engine
    // built whole writes.
    assert.ok(Buffer.from(made[name]).equals(kept(`output/${name}`)), name);
  }
  // And that project's own script, which reads the three back, prints and says through the
  // worker what the command line printed and said.
  const whole = kept("scripts/main.zeff").toString("utf8");
  assert.ok(
    whole.endsWith(
      SAVED +
        'print(import("output/pay.parquet").mean(wage))\n' +
        'print(import("output/pay.xlsx").mean(wage))\nprint(import("output/pay.dta").mean(wage))\n',
    ),
  );
  maker.worker.postMessage({ type: "run", script: "scripts/main.zeff", text: whole });
  const back = await maker.next("done");
  assert.equal(back.exit_code, 0, back.stderr);
  assert.equal(back.stdout, kept("expected/main.stdout").toString("utf8"));
  assert.equal(back.stderr, kept("expected/main.stderr").toString("utf8"));

  // A window whose engine is without its readers, as every window is until a run or a file
  // first wants them.
  const one = await opened(t, 0);
  const { worker, next } = one;
  const put = async (name, some) => {
    worker.postMessage({ type: "file", id: 5, path: `data/${name}`, bytes: some });
    return next("filed");
  };
  const ran = async (script) => {
    worker.postMessage({ type: "run", script: "scripts/main.zeff", text: script });
    return next("done");
  };
  assert.deepEqual(await put("pay.parquet", made["pay.parquet"]), {
    type: "filed",
    id: 5,
    path: "data/pay.parquet",
    readers: true,
  });
  assert.equal((await put("pay.xlsx", made["pay.xlsx"])).readers, true);
  // A Stata file is read by the engine itself, and a text file too.
  assert.deepEqual(await put("pay.dta", made["pay.dta"]), {
    type: "filed",
    id: 5,
    path: "data/pay.dta",
  });
  assert.equal((await put("pay.csv", bytes("id,wage\n1,23.5\n"))).readers, undefined);
  const stata = await ran('print(import("data/pay.dta").mean(wage))\n');
  assert.equal(stata.exit_code, 0, stata.stderr);
  assert.equal(stata.stdout, "24.58333\n");
  assert.match(
    stata.stderr,
    /^note: data\/pay\.dta read as Stata, version 118: 3 rows × 3 variables\./,
  );
  // The Parquet file and the workbook wait for the readers.
  const reads =
    'print(import("data/pay.parquet").mean(wage))\nprint(import("data/pay.xlsx").mean(wage))\n';
  const waiting = await ran(reads);
  assert.equal(waiting.exit_code, 1);
  assert.match(
    waiting.stderr,
    /^error\[Z0723\]: the reader of Parquet files has not arrived yet\n/,
  );
  assert.equal(waiting.readers, true);
  await given(one, ["readers"]);
  const read = await ran(reads);
  assert.equal(read.exit_code, 0, read.stderr);
  assert.equal(read.stdout, "24.58333\n24.58333\n");
  // Once the readers are there, a file put in wants nothing more.
  assert.equal((await put("more.parquet", made["pay.parquet"])).readers, undefined);
});

test("a run tells its steps and what it prints, then its outcome", async (t) => {
  const { worker, said, next } = await opened(t, 0);
  worker.postMessage({
    type: "run",
    script: "scripts/main.zeff",
    text: 'print("one")\nlet d = frame(x = [1.0, NA, 3])\nprint(d.mean(x))\n',
  });
  const done = await next("done");
  assert.equal(done.exit_code, 0, done.stderr);
  assert.equal(done.stdout, "one\n2\n");
  assert.match(done.stderr, /warning\[W0201\]/);
  assert.deepEqual(
    said.map((message) => message.type),
    [
      "ranges",
      "started",
      "output",
      "finished",
      "started",
      "finished",
      "started",
      "output",
      "finished",
    ],
  );
  // First the statements as the engine reads them, then each step.
  assert.deepEqual(said[0], {
    type: "ranges",
    statements: [1, 2, 3].map((line) => ({ line, end: line, kind: "statement" })),
  });
  assert.deepEqual(said[1], { type: "started", statement: 1, of: 3, line: 1 });
  // The outcome gives each statement with what it printed and made.
  assert.deepEqual(
    done.statements.map((one) => [one.line, one.name, one.type, one.stdout]),
    [
      // A statement that gives nothing has no type (release 0.3, step 6a: the engine's own
      // facts name the type of a result).
      [1, null, null, "one\n"],
      [2, "d", "Frame", ""],
      [3, null, null, "2\n"],
    ],
  );
  assert.deepEqual(done.statements[1].frame, { rows: 3, variables: 1 });
  const pieces = said.filter((message) => message.type === "output");
  assert.equal(pieces.map((piece) => piece.stdout).join(""), done.stdout);
  assert.equal(pieces.map((piece) => piece.stderr).join(""), done.stderr);
});

test("the example prints, in the worker, what `zeff run` 0.11.0 prints, byte for byte", async (t) => {
  const example = path.resolve(here, "..", "..", "tests", "scripts", "example");
  const read = (file) => fs.readFileSync(path.join(example, file), "utf8");
  const { worker, said, next } = await opened(t, 0);
  worker.postMessage({ type: "run", script: "scripts/main.zeff", text: read("scripts/main.zeff") });
  const done = await next("done");
  assert.equal(done.exit_code, 0, done.stderr);
  assert.equal(done.stdout, read("expected/stdout.txt"));
  assert.equal(done.stderr, read("expected/stderr.txt"));
  // The pieces told while it ran are the whole of it, and each statement began on its line.
  const pieces = said.filter((message) => message.type === "output");
  assert.equal(pieces.map((piece) => piece.stdout).join(""), done.stdout);
  assert.deepEqual(
    said.filter((message) => message.type === "started").map((message) => message.line),
    [4, 5, 8, 12, 13, 16, 17, 20, 21],
  );
  assert.deepEqual(
    done.frames.map((frame) => frame.name),
    ["wages", "w2010"],
  );
});

test("a run prints at the width asked, as `zeff run --width` does", async (t) => {
  const root = path.resolve(here, "..", "..");
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const { worker, next } = await opened(t, 0);
  for (const width of [40, 80]) {
    worker.postMessage({
      type: "run",
      script: "scripts/main.zeff",
      text: read("tests/scripts/example/scripts/main.zeff"),
      width,
    });
    const done = await next("done");
    assert.equal(done.stdout, read(`tests/scripts/widths/example-${width}.stdout`));
    assert.equal(done.stderr, read(`tests/scripts/widths/example-${width}.stderr`));
  }
});

test("the statements of a text, and its sections, are given without a project and without a run", async (t) => {
  const { worker, next } = await begun(t, 0);
  worker.postMessage({
    type: "statements",
    id: 7,
    script: "scripts/main.zeff",
    text: "// a note\nlet w = dataset(wages)\n    .where(year == 2010)\n\nw\n",
  });
  assert.deepEqual(await next("statements"), {
    type: "statements",
    id: 7,
    statements: [
      { line: 2, end: 3, kind: "statement" },
      { line: 5, end: 5, kind: "statement" },
    ],
    // A comment that is no heading begins no section.
    sections: [],
  });
  // The sections of the same text, as the engine reads them (release 0.3, step 6c; #178).
  worker.postMessage({
    type: "statements",
    id: 8,
    script: "scripts/main.zeff",
    text: "// # Sample\nlet w = dataset(wages)\n// ## One year\nlet y = w.where(year == 2010)\n// # Print\ny\n",
  });
  assert.deepEqual((await next("statements")).sections, [
    { line: 1, end: 4, level: 1, title: "Sample" },
    { line: 3, end: 4, level: 2, title: "One year" },
    { line: 5, end: 6, level: 1, title: "Print" },
  ]);
});

test("the check of a text is what `zeff check` says of it, and runs nothing", async (t) => {
  const root = path.resolve(here, "..", "..");
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const { worker, said, next } = await opened(t, 0);
  worker.postMessage({
    type: "check",
    id: 3,
    script: "scripts/main.zeff",
    text: read("tests/scripts/refused.zeff"),
  });
  const checked = await next("checked");
  assert.equal(checked.id, 3);
  assert.equal(checked.exit_code, 1);
  assert.equal(checked.said, read("tests/scripts/check/refused.stderr"));
  assert.equal(checked.summary, "scripts/main.zeff: 1 error, 0 warnings");
  assert.equal(checked.findings[0].code, "Z0103");
  assert.deepEqual(checked.ranges, [
    { line: 1, end: 1, kind: "statement" },
    { line: 2, end: 2, kind: "statement" },
  ]);
  assert.equal(said.filter((message) => message.type === "started").length, 0);
});

test("what each statement needs, and a run of the statements one needs alone", async (t) => {
  const { worker, next } = await opened(t, 0);
  const text = "let a = 2\nlet b = 3\nprint(a * 10)\nprint(b)\n";
  worker.postMessage({ type: "dependencies", script: "scripts/main.zeff", text });
  const graph = await next("dependencies");
  assert.deepEqual(
    graph.statements.map((one) => [one.line, one.makes, one.needs]),
    [
      [1, "a", [1]],
      [2, "b", [2]],
      [3, null, [1, 3]],
      [4, null, [2, 4]],
    ],
  );
  worker.postMessage({ type: "run", script: "scripts/main.zeff", text, only: [1, 3] });
  const done = await next("done");
  assert.equal(done.exit_code, 0, done.stderr);
  assert.equal(done.stdout, "20\n");
  assert.deepEqual(
    done.statements.map((one) => one.line),
    [1, 3],
  );
});

test("a code's explained page is given without a project, as `zeff explain` prints it", async (t) => {
  const root = path.resolve(here, "..", "..");
  const { worker, next } = await begun(t, 0);
  worker.postMessage({ type: "explain", id: 4, code: "W0201" });
  const explained = await next("explained");
  assert.equal(explained.id, 4);
  assert.equal(
    explained.page.text,
    fs.readFileSync(path.join(root, "tests/scripts/explain-W0201.txt"), "utf8"),
  );
  worker.postMessage({ type: "explain", id: 5, code: "Q9999" });
  assert.match((await next("error")).message, /no code `Q9999` has an explained page/);
});

test("the index of the help is given without a project: the packages, their functions, the datasets", async (t) => {
  const root = path.resolve(here, "..", "..");
  const { worker, next } = await begun(t, 0);
  worker.postMessage({ type: "helpIndex", id: 6 });
  const index = await next("helpIndex");
  assert.equal(index.id, 6);
  assert.equal(index.engine, "0.11.0");
  assert.deepEqual(
    index.packages.map((one) => one.name),
    [
      "core",
      "time",
      "text",
      "data",
      "dist",
      "results",
      "stats",
      "plot",
      "datasets",
      "publish",
      "regress",
      "glm",
      "measure",
      "identify",
    ],
  );
  // A package's functions are those the released `zeff help package stats` lists, in its order.
  const printed = fs
    .readFileSync(path.join(root, "tests/scripts/packages/stats.txt"), "utf8")
    .split("\n")
    .filter((line) => line.startsWith("  "))
    .map((line) => line.trim().split(/\s+/)[0]);
  const stats = index.packages.find((one) => one.name === "stats");
  assert.deepEqual(
    stats.functions.map((one) => one.name),
    printed,
  );
  // A function with its one line, and the names a reader of R or of Stata knows it by.
  const reg = index.packages
    .find((one) => one.name === "regress")
    .functions.find((one) => one.name === "reg");
  assert.ok(reg.summary.length > 0);
  // Its page has the table of Coming from R or Stata from Zeff 0.10.0: the page's names, in
  // its order (from Zeff 0.11.0 the page gives every one of them).
  assert.deepEqual(reg.names, [
    { of: "R", name: "lm", shown: "lm()", from: "page" },
    { of: "Stata", name: "regress", shown: "regress", from: "page" },
    { of: "R", name: "vcovHC", shown: "sandwich::vcovHC()", from: "page" },
    { of: "Stata", name: "vce", shown: "vce()", from: "page" },
    { of: "R", name: "feols", shown: "fixest::feols()", from: "page" },
    { of: "Stata", name: "reghdfe", shown: "reghdfe", from: "page" },
    { of: "Stata", name: "absorb", shown: "absorb()", from: "page" },
    { of: "Stata", name: "areg", shown: "areg", from: "page" },
  ]);
  // Then the catalogue's names that a page does not give.
  const map = index.packages
    .find((one) => one.name === "core")
    .functions.find((one) => one.name === "map");
  assert.deepEqual(map.names, [
    { of: "R", name: "lapply", shown: "lapply()", from: "page" },
    { of: "Stata", name: "foreach", shown: "foreach", from: "page" },
    { of: "R", name: "map", shown: "purrr::map()", from: "catalogue" },
  ]);
  // What a function is called on, in the engine's words (Zeff 0.10.0), which tell two
  // functions of one name apart.
  assert.equal(reg.called, "of a frame");
  assert.deepEqual(
    index.packages
      .flatMap((one) => one.functions.map((each) => [one.name, each]))
      .filter(([, each]) => each.name === "plot")
      .map(([home, each]) => `${home}: ${each.called}`),
    ["plot: of a frame", "plot: of a result", "identify: of a causal graph"],
  );
  assert.deepEqual(
    index.datasets.map((one) => one.name),
    ["engagement", "firms", "sleep", "staff", "wages"],
  );
});

test("the codes with an explained page are given by family, without a project", async (t) => {
  const { worker, next } = await begun(t, 0);
  worker.postMessage({ type: "codes", id: 7 });
  const codes = await next("codes");
  assert.equal(codes.id, 7);
  assert.equal(codes.families.length, 12);
  assert.deepEqual(codes.families[1].name, "Z01xx");
  assert.equal(codes.families[1].area, "Names: variables, bindings, functions, packages");
  assert.deepEqual(codes.families[1].codes[0], {
    code: "Z0101",
    kind: "error",
    title: "no such name",
  });
  assert.equal(
    codes.families.reduce((sum, one) => sum + one.codes.length, 0),
    175,
  );
});

test("the methods and the language are given, each index and a page of each, without a project", async (t) => {
  const { worker, next } = await begun(t, 0);
  worker.postMessage({ type: "methodsIndex", id: 8 });
  const methods = await next("methodsIndex");
  assert.equal(methods.id, 8);
  assert.equal(methods.topics.length, 17);
  assert.equal(
    methods.topics.reduce((sum, one) => sum + one.methods.length, 0),
    98,
  );
  worker.postMessage({ type: "methodPage", name: "adjustment-sets", id: 9 });
  const method = await next("methodPage");
  assert.equal(method.page.name, "Adjustment sets");
  assert.equal(method.page.topic, "Causal graphs");
  worker.postMessage({ type: "languageIndex", id: 10 });
  const language = await next("languageIndex");
  assert.equal(language.pages.length, 18);
  worker.postMessage({ type: "languagePage", name: "NA", id: 11 });
  const page = await next("languagePage");
  assert.equal(page.page.name, "Missing values");
  worker.postMessage({ type: "methodPage", name: "Nothing of the kind", id: 12 });
  const none = await next("error");
  assert.equal(none.id, 12);
  assert.match(none.message, /no method is called/);
});

test("the prints of the last run are given again at another width, and nothing is run for them", async (t) => {
  // Release 0.3, step 6b (open decision #175, C6).
  const root = path.resolve(here, "..", "..");
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const script = read("tests/scripts/example/scripts/main.zeff");
  const { worker, said, next } = await opened(t, 0);
  worker.postMessage({ type: "run", id: 1, script: "scripts/main.zeff", text: script });
  const done = await next("done");
  assert.equal(done.exit_code, 0);
  // What the run told is set aside: nothing more of it may come.
  said.length = 0;
  for (const width of [40, 80]) {
    worker.postMessage({
      type: "printedAt",
      id: width,
      script: "scripts/main.zeff",
      text: script,
      width,
    });
    const printed = await next("printed");
    assert.equal(printed.id, width);
    assert.equal(printed.width, width);
    assert.equal(
      printed.statements.map((one) => one.stdout).join(""),
      read(`tests/scripts/widths/example-${width}.stdout`),
    );
  }
  assert.deepEqual(
    said.filter((message) => ["started", "finished", "output", "ranges"].includes(message.type)),
    [],
  );
  // Another text than the one last run: nothing is given.
  worker.postMessage({
    type: "printedAt",
    id: 9,
    script: "scripts/main.zeff",
    text: "print(1)\n",
    width: 80,
  });
  assert.equal((await next("printed")).statements, null);
  // Under 40 characters there is no print.
  worker.postMessage({
    type: "printedAt",
    id: 10,
    script: "scripts/main.zeff",
    text: script,
    width: 20,
  });
  const refused = await next("error");
  assert.equal(refused.id, 10);
  assert.equal(refused.message, "a print is at least 40 characters wide, and 20 was asked for");
});

test("a plot of the last run is laid out at a size, as export writes it, and nothing is run for it", async (t) => {
  // Release 0.3, step 7a (open decision #197).
  const root = path.resolve(here, "..", "..");
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const script = read("tests/scripts/example/scripts/main.zeff");
  const { worker, said, next } = await opened(t, 0);
  worker.postMessage({ type: "run", id: 1, script: "scripts/main.zeff", text: script });
  const done = await next("done");
  assert.deepEqual(
    done.plots.map((one) => [one.line, one.name]),
    [
      [16, "schooling"],
      [17, null],
      [20, "shape"],
      [21, null],
    ],
  );
  // The script gives none of them a theme (Zeff 0.10.0, open decision #349): each says so,
  // and is listed with the theme `export` writes it in.
  assert.deepEqual(
    done.plots.map((one) => [one.theme, one.themed, one.mode]),
    Array.from({ length: 4 }, () => ["journal", false, undefined]),
  );
  said.length = 0;
  // The size in millimetres that `export` was given for the kept figures.
  const ask = (id, line, more = {}) =>
    worker.postMessage({
      type: "plotSvg",
      id,
      script: "scripts/main.zeff",
      text: script,
      line,
      width: 150.02,
      height: 93.13,
      ...more,
    });
  ask(2, 16);
  const first = await next("plot");
  assert.equal(first.id, 2);
  assert.equal(first.held, true);
  assert.equal(first.svg, read("tests/scripts/figures/example-figure-1.svg"));
  ask(3, 20);
  assert.equal((await next("plot")).svg, read("tests/scripts/figures/example-figure-2.svg"));
  assert.deepEqual(
    said.filter((message) => ["started", "finished", "output", "ranges"].includes(message.type)),
    [],
  );
  // A page too small: the engine's words, and that the size is at fault.
  ask(4, 16, { width: 8, height: 6 });
  const small = await next("plot");
  assert.equal(small.svg, null);
  assert.equal(small.of_size, true);
  assert.ok(small.message.length > 0);
  // A statement that made no plot is not held, in a run that was of this text.
  ask(5, 4);
  const none = await next("plot");
  assert.equal(none.held, false);
  // As the viewer shows them (open decision #349, point 4): asked with a form of `screen`,
  // a plot its script gives no theme is the file the released command line wrote for
  // `.theme(screen)` and `.theme(screen, mode: dark)` at that size
  // (`tests/scripts/figures/screen-figures.sha256`), with nothing run.
  const digests = new Map(
    read("tests/scripts/figures/screen-figures.sha256")
      .trim()
      .split("\n")
      .map((line) => line.split(/\s+/).reverse()),
  );
  said.length = 0;
  let id = 10;
  for (const [line, name] of [
    [16, "schooling"],
    [17, "schooling"],
    [20, "shape"],
    [21, "shape"],
  ]) {
    for (const form of ["light", "dark"]) {
      ask((id += 1), line, { screen: form });
      const shown = await next("plot");
      assert.equal(shown.theme, "screen");
      assert.equal(shown.dark, form === "dark");
      assert.equal(shown.themed, false);
      assert.equal(
        createHash("sha256").update(shown.svg).digest("hex"),
        digests.get(`screen-${name}-${form}.svg`),
        `line ${line} in ${form}`,
      );
    }
  }
  assert.deepEqual(
    said.filter((message) => ["started", "finished", "output", "ranges"].includes(message.type)),
    [],
  );
  // With no form it is in its own theme, as before; and a word that is no form is refused.
  ask(30, 16);
  const own = await next("plot");
  assert.equal(own.theme, "journal");
  assert.equal(own.dark, false);
  ask(31, 16, { screen: "auto" });
  assert.match((await next("error")).message, /`auto` is no form of the theme `screen`/);
  assert.equal(none.ran, true);
  assert.equal(first.ran, true);
});

test("the prints are not asked for before a project is opened", async (t) => {
  const { worker, next } = await begun(t, 0);
  worker.postMessage({ type: "printedAt", id: 1, script: "s.zeff", text: "", width: 80 });
  assert.equal(
    (await next("error")).message,
    "the prints were asked for at another width before a project was opened",
  );
});

test("the engine's language server is spoken to through the worker, over the project", async (t) => {
  const { worker, next } = await opened(t, 0);
  const send = (id, body) =>
    worker.postMessage({ type: "language", id, body: JSON.stringify(body) });
  send(1, { jsonrpc: "2.0", id: 1, method: "initialize", params: { capabilities: {} } });
  const started = await next("language");
  assert.equal(JSON.parse(started.messages[0]).id, 1);
  send(2, {
    jsonrpc: "2.0",
    method: "textDocument/didOpen",
    params: {
      textDocument: {
        uri: "file:///project/scripts/main.zeff",
        languageId: "zeff",
        version: 1,
        text: "let z = nosuch(3)\n",
      },
    },
  });
  const told = (await next("language")).messages.map((one) => JSON.parse(one));
  const published = told.find((one) => one.method === "textDocument/publishDiagnostics");
  assert.equal(published.params.diagnostics[0].code, "Z0103");
});

test("a help page is given as the engine's record of it, its parts and its text as `zeff help` prints it, or the engine's reason", async (t) => {
  const root = path.resolve(here, "..", "..");
  const kept = (name) => fs.readFileSync(path.join(root, "tests/scripts", name), "utf8");
  const { worker, next } = await opened(t, 0);
  worker.postMessage({ type: "help", id: 8, name: "summary" });
  const found = await next("help");
  assert.equal(found.id, 8);
  // The record of a page (open decision #388; release 0.5, step 11): its format, its kind,
  // its parts, and its text as printed.
  assert.equal(found.record.format, 1);
  assert.equal(found.record.text, kept("help-summary.txt"));
  // A name with two functions is a chooser of them (Zeff 0.10.0); one of them is asked for
  // by what it is called on, and its page says which it is.
  assert.equal(found.record.kind, "functions");
  assert.deepEqual(
    found.record.page.functions.map((one) => one.ask),
    ["summary of a frame", "summary of a result"],
  );
  worker.postMessage({ type: "help", id: 10, name: "summary of a frame" });
  const one = await next("help");
  assert.equal(one.id, 10);
  assert.equal(one.record.kind, "function");
  assert.equal(one.record.text, kept("help-summary-of-a-frame.txt"));
  assert.equal(one.record.page.on, "of a frame");
  assert.equal(one.record.page.summary, "Table of N, missing, mean, SD, min and max");
  assert.ok(one.record.page.examples.length > 1);
  worker.postMessage({ type: "help", id: 9, name: "nosuch" });
  const none = await next("help");
  assert.equal(none.record, null);
  assert.match(none.message, /no function or package is called `nosuch`/);
  // A function a script defines itself has its page where the script is given with the name.
  const script = {
    path: "scripts/main.zeff",
    text: "/// Twice a number.\nfn twice(x: Float) -> Float { x * 2 }\n",
  };
  worker.postMessage({ type: "help", id: 12, name: "twice", script });
  const own = await next("help");
  assert.equal(own.id, 12);
  assert.equal(own.record.kind, "project");
  assert.equal(own.record.page.functions[0].summary, "Twice a number.");
  worker.postMessage({ type: "help", id: 13, name: "twice" });
  assert.equal((await next("help")).record, null);
});

test("rows of a frame of the last run are given a page at a time, as the engine prints them", async (t) => {
  const { worker, next } = await opened(t, 0);
  worker.postMessage({
    type: "run",
    script: "scripts/main.zeff",
    text: "let pay = frame(id = [1, 2, 3], wage = [11.5, NA, 26])\n",
  });
  await next("done");
  worker.postMessage({ type: "rows", id: 11, name: "pay", offset: 1, limit: 5 });
  const page = await next("rows");
  assert.equal(page.id, 11);
  assert.equal(page.total, 3);
  assert.equal(page.offset, 1);
  assert.deepEqual(
    page.variables.map((one) => [one.name, one.missing, one.right]),
    [
      ["id", 0, true],
      ["wage", 1, true],
    ],
  );
  assert.deepEqual(page.rows, [
    ["2", "NA"],
    ["3", "26"],
  ]);
});

test("a frame is kept to the rows of a condition, sorted and searched as the viewer asks", async (t) => {
  const { worker, next } = await opened(t, 0);
  worker.postMessage({
    type: "run",
    script: "scripts/main.zeff",
    text: 'let pay = frame(region = ["north", "south", "north"], wage = [23.5, NA, 31.25])\n',
  });
  await next("done");
  worker.postMessage({ type: "filter", id: 12, name: "pay", condition: 'region == "north"' });
  const filtered = await next("filter");
  assert.equal(filtered.id, 12);
  assert.equal(filtered.ok, true);
  assert.equal(filtered.rows, 2);
  worker.postMessage({
    type: "rows",
    name: "pay",
    offset: 0,
    limit: 10,
    sort: "wage",
    desc: true,
    filtered: true,
  });
  const page = await next("rows");
  assert.equal(page.total, 3);
  assert.equal(page.kept, 2);
  assert.deepEqual(page.rows, [
    ["north", "31.25"],
    ["north", "23.5"],
  ]);
  worker.postMessage({ type: "rows", name: "pay", offset: 0, limit: 10, search: "SOUTH" });
  const found = await next("rows");
  assert.equal(found.kept, 1);
  assert.deepEqual(found.rows, [["south", "NA"]]);
  assert.deepEqual(found.variables[0].bars, { counts: [2, 1], levels: ["north", "south"] });
});

test("the bug report of a failure is built in the worker, and nothing to report is said", async (t) => {
  const { worker, next } = await opened(t, 0);
  worker.postMessage({
    type: "report",
    id: 21,
    script: "scripts/main.zeff",
    text: 'print("a")\nlet w = import("data/none.csv")\n',
  });
  const report = await next("report");
  assert.equal(report.id, 21);
  assert.equal(report.ok, true);
  assert.equal(report.kind, "error");
  assert.equal(report.code, "Z0715");
  assert.match(report.name, /^main-Z0715-[0-9a-f]{8}\.md$/);
  assert.match(report.text, /^# Zeff bug report: an error, Z0715\n/);
  assert.match(report.text, /- platform: wasm32 browser\n/);
  worker.postMessage({ type: "report", script: "scripts/main.zeff", text: "print(1)\n" });
  const none = await next("report");
  assert.equal(none.ok, false);
  assert.equal(none.message, "the script ran without an error: there is nothing to report");
});

test("the plots of every script's latest run are kept, and a run made aside keeps its plots and leaves the last run's frames as they were", async (t) => {
  // Open decision #298 (Zemp Lite 0.4, step 6): the Plots place shows the plots of each
  // script's latest run, so the engine keeps them by script; and the interface brings back
  // the plots of a script that is not the one its page shows by a run made aside.
  const { worker, said, next } = await opened(t, 0);
  const first = "let d = frame(x = [1.0, 2, 3], y = [2.0, 4, 7])\nlet p = d.scatter(x, y)\n";
  const second = "let e = frame(u = [1.0, 2, 3, 4], v = [1.0, 0, 1, 0])\nlet q = e.scatter(u, v)\n";
  const run = (id, script, text, more = {}) =>
    worker.postMessage({ type: "run", id, script, text, ...more });
  const plot = (id, script, text, line) =>
    worker.postMessage({
      type: "plotSvg",
      id,
      script,
      text,
      line,
      width: 120,
      height: 80,
      screen: "light",
    });
  run(1, "scripts/first.zeff", first);
  assert.equal((await next("done")).exit_code, 0);
  run(2, "scripts/second.zeff", second);
  const last = await next("done");
  assert.equal(last.exit_code, 0);
  assert.deepEqual(
    last.plots.map((one) => one.name),
    ["q"],
  );
  assert.deepEqual(
    last.frames.map((one) => one.name),
    ["e"],
  );
  // Both scripts' plots are held, with nothing run.
  said.length = 0;
  plot(3, "scripts/first.zeff", first, 2);
  const kept = await next("plot");
  assert.equal(kept.ran, true);
  assert.equal(kept.held, true);
  assert.ok(kept.svg.startsWith("<svg") || kept.svg.startsWith("<?xml"));
  plot(4, "scripts/second.zeff", second, 2);
  assert.equal((await next("plot")).held, true);
  assert.deepEqual(
    said.filter((message) => ["started", "finished", "output", "ranges"].includes(message.type)),
    [],
  );
  // The first script edited and run aside: its plots are those of the new text, and the
  // frame of the last run is still the second script's.
  const edited = first.replace("2.0, 4, 7", "9.0, 4, 7");
  run(5, "scripts/first.zeff", edited, { aside: true });
  const aside = await next("done");
  assert.equal(aside.exit_code, 0);
  assert.deepEqual(aside.frames, []);
  assert.deepEqual(
    aside.plots.map((one) => one.name),
    ["p"],
  );
  plot(6, "scripts/first.zeff", edited, 2);
  const again = await next("plot");
  assert.equal(again.held, true);
  assert.notEqual(again.svg, kept.svg);
  plot(7, "scripts/first.zeff", first, 2);
  assert.equal((await next("plot")).ran, false);
  worker.postMessage({ type: "rows", id: 8, name: "e", offset: 0, limit: 2 });
  const rows = await next("rows");
  assert.equal(rows.total, 4);
  // The frame the run made aside bound is none of the last run's.
  worker.postMessage({ type: "rows", id: 9, name: "d", offset: 0, limit: 2 });
  assert.match((await next("error")).message, /no frame called `d` in the last run/);
  // A script removed from the project takes its plots with it.
  worker.postMessage({ type: "remove", id: 10, path: "scripts/second.zeff" });
  await next("removed");
  plot(11, "scripts/second.zeff", second, 2);
  assert.equal((await next("plot")).ran, false);
});

test("a file a run wrote is given back, and passed to the interface, not copied", async (t) => {
  const { worker, said, next } = await opened(t, 0);
  const script =
    "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n" +
    'pay.plot(x: educ, y: wage).points().export("output/figure.svg", size: [120, 80])\n';
  worker.postMessage({ type: "run", script: "scripts/main.zeff", text: script });
  const done = await next("done");
  assert.equal(done.exit_code, 0);
  // The run's outcome names what it wrote, for the interface to bring into the project.
  assert.deepEqual(done.written, ["output/figure.svg"]);
  said.length = 0;
  worker.postMessage({ type: "read", path: "output/figure.svg", id: 7 });
  const read = await next("read");
  assert.equal(read.path, "output/figure.svg");
  assert.equal(read.id, 7);
  assert.ok(read.bytes instanceof Uint8Array);
  assert.ok(!(read.bytes.buffer instanceof SharedArrayBuffer));
  const figure = text(read.bytes);
  // A figure is written in points: 120 mm by 80 mm are 340.157 by 226.772.
  assert.match(figure, /^<\?xml[^>]*\?>\n<svg [^>]*width="340\.157pt" height="226\.772pt"/);
  assert.ok(figure.trimEnd().endsWith("</svg>"));
  // A file put in is read back as it was put; one that is not there is `null`, not an error.
  worker.postMessage({ type: "file", path: "data/pay.csv", bytes: bytes("id\n1\n"), id: 8 });
  assert.deepEqual(await next("filed"), { type: "filed", path: "data/pay.csv", id: 8 });
  worker.postMessage({ type: "read", path: "data/pay.csv" });
  assert.equal(text((await next("read")).bytes), "id\n1\n");
  worker.postMessage({ type: "read", path: "output/none.svg", id: 9 });
  assert.deepEqual(await next("read"), {
    type: "read",
    path: "output/none.svg",
    bytes: null,
    id: 9,
  });
  // A file forgotten is gone for the engine, and said to have been there; one that is not
  // there, and a path above the project, are said not to have been.
  worker.postMessage({ type: "remove", path: "data/pay.csv", id: 10 });
  assert.deepEqual(await next("removed"), {
    type: "removed",
    path: "data/pay.csv",
    was: true,
    id: 10,
  });
  worker.postMessage({ type: "read", path: "data/pay.csv" });
  assert.equal((await next("read")).bytes, null);
  worker.postMessage({ type: "remove", path: "data/pay.csv" });
  assert.deepEqual(await next("removed"), { type: "removed", path: "data/pay.csv", was: false });
  worker.postMessage({ type: "remove", path: "../secret" });
  assert.deepEqual(await next("removed"), { type: "removed", path: "../secret", was: false });
  // A folder goes with what it holds.
  worker.postMessage({ type: "remove", path: "output" });
  assert.equal((await next("removed")).was, true);
  worker.postMessage({ type: "read", path: "output/figure.svg" });
  assert.equal((await next("read")).bytes, null);
  // Nothing above the project is read or written.
  worker.postMessage({ type: "read", path: "../secret" });
  assert.deepEqual(await next("read"), { type: "read", path: "../secret", bytes: null });
  worker.postMessage({ type: "file", path: "../secret", bytes: bytes("x") });
  assert.deepEqual(await next("error"), {
    type: "error",
    message: "the path `../secret` is not inside the project",
  });
  assert.deepEqual(said, []);
});

test("a run is cancelled between two steps through the flag the two sides share", async (t) => {
  const { worker, next, flag } = await opened(t, 0);
  worker.postMessage({
    type: "run",
    script: "scripts/main.zeff",
    text: 'print("started")\nfor i in 1..200000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint("never")\n',
  });
  await next("pass");
  Atomics.store(flag, 0, 1);
  const done = await next("done");
  assert.equal(done.exit_code, 1);
  assert.equal(done.stdout, "started\n");
  assert.match(
    done.stderr,
    /^error\[Z0705\]: the run was cancelled before pass \d+ of this loop\n/,
  );
  // The flag is the interface's: cleared, the next run goes to its end.
  Atomics.store(flag, 0, 0);
  worker.postMessage({ type: "run", script: "scripts/main.zeff", text: "print(1 + 1)\n" });
  const again = await next("done");
  assert.equal(again.exit_code, 0);
  assert.equal(again.stdout, "2\n");
});

test("a filter keeps rows of the frame the run left, and is stopped through the flag", async (t) => {
  // Release 0.5, step 28: the script draws at random and sets no seed, so a second run of it
  // would draw other numbers. The filter's rows are among those the run left.
  const { worker, next, flag } = await opened(t, 0);
  worker.postMessage({
    type: "run",
    script: "scripts/main.zeff",
    text: "let d = frame(x = dist.normal(0, 1).draw(300))\nprint(d.n_rows())\n",
  });
  const done = await next("done");
  assert.equal(done.exit_code, 0, done.stderr);
  const rows = async (filtered) => {
    worker.postMessage({ type: "rows", id: 7, name: "d", offset: 0, limit: 300, filtered });
    return (await next("rows")).rows.map((row) => row[0]);
  };
  const drawn = await rows(false);
  assert.equal(drawn.length, 300);
  const positive = drawn.filter((cell) => Number(cell) > 0);
  // Stopped: the flag is set before the worker comes to it.
  Atomics.store(flag, 0, 1);
  worker.postMessage({ type: "filter", id: 8, name: "d", condition: "x > 0" });
  assert.deepEqual(await next("filter"), {
    type: "filter",
    id: 8,
    ok: false,
    rows: 0,
    said: "",
    stopped: true,
  });
  // The flag is the interface's: cleared, the filter keeps its rows, which are the run's.
  Atomics.store(flag, 0, 0);
  worker.postMessage({ type: "filter", id: 9, name: "d", condition: "x > 0" });
  const kept = await next("filter");
  assert.equal(kept.ok, true, kept.said);
  assert.equal(kept.stopped, false);
  assert.equal(kept.rows, positive.length);
  assert.deepEqual(await rows(true), positive);
});

test("the window has a memory budget by default, and the project's own comes first", async (t) => {
  const script = 'let w = import("zeff:wages.csv")\nprint(w.n_rows())\n';
  const small = await opened(t, 4_000_000);
  small.worker.postMessage({ type: "run", script: "scripts/main.zeff", text: script });
  const refused = await small.next("done");
  assert.equal(refused.exit_code, 1);
  assert.match(
    refused.stderr,
    /error\[Z0704\]: this statement may need .* more than the budget of 2\.0 MB/,
  );
  const manifest = `[project]\nname = "demo"\nzeff = "${small.ready.version}"\nedition = "preview"\nmemory = "64MB"\n`;
  small.worker.postMessage({ type: "file", path: "zeff.toml", bytes: bytes(manifest) });
  small.worker.postMessage({ type: "run", script: "scripts/main.zeff", text: script });
  const ran = await small.next("done");
  assert.equal(ran.exit_code, 0, ran.stderr);
  assert.equal(ran.stdout, "18412\n");
});

test("a budget the app around the engine gives is the project's, for a run and a filter alike; a project opened without one has the worker's own", async (t) => {
  // Release 0.5, step 7 (Zemp Desktop's point 9). This test is the second caller: a
  // browser's page names no budget, and the worker reckons from the device.
  const script = 'let w = import("zeff:wages.csv")\nprint(w.n_rows())\n';
  const { worker, next, ready } = await begun(t, 0);
  const open = async (budget) => {
    worker.postMessage({ type: "open", name: "demo", cancel: null, ...budget });
    await next("opened");
  };
  const run = async () => {
    worker.postMessage({ type: "run", script: "scripts/main.zeff", text: script });
    return next("done");
  };
  // No device size and no budget: the browser's flat default, and the dataset is read.
  await open({});
  assert.equal((await run()).exit_code, 0);
  // Two megabytes given with the project: the run is refused, with that budget named.
  await open({ budget: 2_000_000 });
  const refused = await run();
  assert.equal(refused.exit_code, 1);
  assert.match(
    refused.stderr,
    /error\[Z0704\]: this statement may need .* more than the budget of 2\.0 MB/,
  );
  // A filter keeps rows of the frame a run left (release 0.5, step 28), and is judged
  // against the same budget. The dataset is bound within it, and counting its rows is not.
  worker.postMessage({
    type: "run",
    script: "scripts/main.zeff",
    text: "let w = dataset(wages)\nprint(w.n_rows())\n",
  });
  const bound = await next("done");
  assert.equal(bound.exit_code, 1);
  assert.deepEqual(bound.frames, [{ name: "w", rows: 18412, variables: 11 }]);
  worker.postMessage({ type: "filter", name: "w", condition: "year >= 2010", id: 41 });
  const filtered = await next("filter");
  assert.equal(filtered.ok, false);
  assert.match(filtered.said, /Z0704/);
  // The project's own `memory` comes first.
  const manifest = `[project]\nname = "demo"\nzeff = "${ready.version}"\nedition = "preview"\nmemory = "64MB"\n`;
  worker.postMessage({ type: "file", path: "zeff.toml", bytes: bytes(manifest) });
  assert.equal((await run()).exit_code, 0);
  // Opened again with none given, and with what is no budget: the worker's own once more.
  for (const none of [{}, { budget: 0 }, { budget: "2000000" }]) {
    await open(none);
    assert.equal((await run()).exit_code, 0, JSON.stringify(none));
  }
});

test("a frame of the last run is passed to the interface as an Arrow stream", async (t) => {
  const { worker, next } = await opened(t, 0);
  worker.postMessage({
    type: "run",
    script: "scripts/main.zeff",
    text: 'let pay = frame(region = ["north", "south", "north"], wage = [23.5, NA, 31.25])\nlet n = pay.n_rows()\n',
  });
  const done = await next("done");
  assert.deepEqual(done.frames, [{ name: "pay", rows: 3, variables: 2 }]);
  worker.postMessage({ type: "frame", name: "pay", id: "a" });
  const frame = await next("frame");
  assert.equal(frame.id, "a");
  assert.deepEqual([...frame.bytes.subarray(0, 4)], [0xff, 0xff, 0xff, 0xff]);
  worker.postMessage({ type: "frame", name: "n", id: "b" });
  assert.deepEqual(await next("error"), {
    type: "error",
    message: "no frame called `n` in the last run",
    id: "b",
  });
});

test("a message the worker cannot act on is answered, not passed over", async (t) => {
  const { worker, said, next } = await begun(t, 0);
  worker.postMessage({ type: "run", script: "scripts/main.zeff", text: "print(1)\n" });
  worker.postMessage({ type: "file", path: "data/x.csv", bytes: new Uint8Array() });
  worker.postMessage({ type: "read", path: "data/x.csv" });
  worker.postMessage({ type: "dance", id: 3 });
  const answers = [
    await next("error"),
    await next("error"),
    await next("error"),
    await next("error"),
  ];
  assert.deepEqual(answers, [
    { type: "error", message: "a run was asked for before a project was opened" },
    { type: "error", message: "a file was sent before a project was opened" },
    { type: "error", message: "a file was asked for before a project was opened" },
    { type: "error", message: "no such message: dance", id: 3 },
  ]);
  assert.deepEqual(said, []);
});

test("an example of Help runs in a session of its own, with no project open, and tells its steps marked as an example's", async (t) => {
  const { worker, said, next } = await begun(t, 0);
  worker.postMessage({
    type: "example",
    id: 1,
    text: 'let pay = import("data/wages.csv")\nprint(pay.mean(wage))\nprint(today())\n',
    limit: 10_000,
  });
  const done = await next("exampleDone");
  assert.equal(done.id, 1);
  assert.equal(done.exit_code, 0);
  assert.equal(done.stdout, "24.53333\n2026-11-01\n");
  assert.equal(done.stopped, null);
  assert.deepEqual(
    done.statements.map((one) => [one.line, one.stdout]),
    [
      [1, ""],
      [2, "24.53333\n"],
      [3, "2026-11-01\n"],
    ],
  );
  // Its events, each marked as an example's: the statements first, then each step.
  const events = said.filter((message) => message.type !== "exampleDone");
  assert.ok(events.length > 0);
  assert.ok(events.every((message) => message.example === true));
  assert.equal(events[0].type, "ranges");
  assert.deepEqual(
    events
      .filter((message) => message.type === "output" && message.stdout !== "")
      .map((message) => message.stdout),
    ["24.53333\n", "2026-11-01\n"],
  );
  assert.ok(events.some((message) => message.type === "started"));
  assert.ok(events.some((message) => message.type === "finished"));
});

test("an example sees nothing of the reader's project and leaves the reader's run as it was", async (t) => {
  const { worker, said, next } = await opened(t, 0);
  // The reader's project: a file, a name, a frame and a plot that an example's would clash with.
  worker.postMessage({
    type: "file",
    path: "data/wages.csv",
    bytes: bytes("id,wage,hours\n9,1000,1\n"),
  });
  await next("filed");
  const script =
    'let pay = import("data/wages.csv")\nlet own = 7\nprint(pay.mean(wage))\n' +
    "let p = dataset(wages).where(year == 2010).scatter(educ, log(wage))\n";
  worker.postMessage({ type: "run", script: "scripts/main.zeff", text: script });
  const ran = await next("done");
  assert.equal(ran.stdout, "1000\n");
  const ask = (id, message) => worker.postMessage({ id, ...message });
  const kept = async () => {
    ask(50, { type: "printedAt", script: "scripts/main.zeff", text: script, width: 60 });
    const printed = await next("printed");
    ask(51, {
      type: "plotSvg",
      script: "scripts/main.zeff",
      text: script,
      line: 4,
      width: 120,
      height: 80,
    });
    const plot = await next("plot");
    ask(52, { type: "frame", name: "pay" });
    const frame = await next("frame");
    ask(53, { type: "read", path: "data/wages.csv" });
    const file = await next("read");
    return {
      printed: printed.statements,
      plot: plot.svg,
      frame: [...frame.bytes],
      file: [...file.bytes],
    };
  };
  const before = await kept();
  assert.ok(before.plot.includes("<svg"));
  said.length = 0;

  // The example: the page's own small file at the reader's path, a name of the reader's that
  // is none here, a file written, and a plot.
  ask(60, {
    type: "example",
    text: 'let pay = import("data/wages.csv")\nprint(pay.mean(wage))\npay.save("output/made.csv")\npay.scatter(hours, wage)\n',
    limit: 10_000,
  });
  const done = await next("exampleDone");
  assert.equal(done.exit_code, 0);
  assert.match(done.stdout, /^24\.53333\n/);
  assert.deepEqual(
    done.plots.map((one) => one.line),
    [4],
  );
  // Nothing of it reached the reader's run: every event was the example's.
  assert.ok(said.every((message) => message.example === true));
  said.length = 0;
  ask(61, { type: "examplePlot", line: 4, width: 120, height: 80 });
  const drawn = await next("plot");
  assert.equal(drawn.held, true);
  assert.ok(drawn.svg.includes("<svg"));
  assert.notEqual(drawn.svg, before.plot);
  assert.equal(drawn.theme, "journal");
  // An example's plot as Help shows it: in `screen`, in the form asked for.
  ask(611, { type: "examplePlot", line: 4, width: 120, height: 80, screen: "dark" });
  const night = await next("plot");
  assert.equal(night.theme, "screen");
  assert.equal(night.dark, true);
  assert.ok(night.svg.includes('fill="#15171D"'));
  ask(62, { type: "example", text: "print(own)\n", limit: 10_000 });
  const unknown = await next("exampleDone");
  assert.notEqual(unknown.exit_code, 0);
  assert.match(unknown.stderr, /own/);
  assert.match(unknown.stderr, / --> examples\.zeff:1:/);
  said.length = 0;

  // The reader's project has no file of the example's, and its run is as it was: its
  // prints, its plot, its frame and its file.
  ask(63, { type: "read", path: "output/made.csv" });
  assert.equal((await next("read")).bytes, null);
  assert.deepEqual(await kept(), before);
});

test("an example that runs beyond its time is stopped before its next step, and the worker goes on", async (t) => {
  const { worker, next, flag } = await opened(t, 0);
  const slow =
    'print("started")\nfor i in 1..200000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint("never")\n';
  worker.postMessage({ type: "example", id: 1, text: slow, limit: 300 });
  const done = await next("exampleDone");
  assert.equal(done.stopped, "slow");
  assert.equal(done.exit_code, 1);
  assert.equal(done.stdout, "started\n");
  assert.match(
    done.stderr,
    /^error\[Z0705\]: the run was cancelled before pass \d+ of this loop\n/,
  );
  // Stopped by the interface, through a flag of its own: the reader's flag is not touched.
  const cancel = new SharedArrayBuffer(4);
  worker.postMessage({ type: "example", id: 2, text: slow, limit: 60_000, cancel });
  await next("pass");
  Atomics.store(new Int32Array(cancel), 0, 1);
  const asked = await next("exampleDone");
  assert.equal(asked.stopped, "asked");
  assert.equal(Atomics.load(flag, 0), 0);
  // The worker is usable: the next example runs to its end, and so does a run of the reader's.
  worker.postMessage({ type: "example", id: 3, text: "print(1 + 1)\n", limit: 10_000 });
  const again = await next("exampleDone");
  assert.equal(again.stopped, null);
  assert.equal(again.stdout, "2\n");
  worker.postMessage({ type: "run", script: "scripts/main.zeff", text: "print(2 + 2)\n" });
  const run = await next("done");
  assert.equal(run.exit_code, 0);
  assert.equal(run.stdout, "4\n");
});

test("a plot of an example is not asked for before an example is run", async (t) => {
  const { worker, next } = await begun(t, 0);
  worker.postMessage({ type: "examplePlot", id: 4, line: 1, width: 100, height: 80 });
  assert.deepEqual(await next("error"), {
    type: "error",
    id: 4,
    message: "a plot of an example was asked for before an example was run",
  });
});

// The clock of a reader's project (release 0.5, step 5; Language Reference, section 3.8).

const CLOCK = "print(now())\nprint(today())\nlet two = timer(1 + 1)\nprint(two)\nprint(now())\n";

/** The wall clock's time of an instant here, with no zone, as the engine prints a time. */
const wall = (at) => {
  const two = (n) => String(n).padStart(2, "0");
  const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  return {
    day,
    time: `${day}T${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`,
  };
};

test("a project's run reads the clock it is given, afresh at each asking, and each use is noted", async (t) => {
  // 27 December 2026, 14:03:22 by the wall, and a second more at each asking.
  const { worker, next } = await opened(t, 0, undefined, {
    from: 1_798_380_202_000_000,
    step: 1_000_000,
  });
  worker.postMessage({ type: "run", script: "scripts/main.zeff", text: CLOCK });
  const done = await next("done");
  assert.equal(done.exit_code, 0, done.stderr);
  const printed = done.stdout.trimEnd().split("\n");
  assert.equal(printed.length, 4);
  assert.match(printed[0], /^2026-12-27T14:\d\d:\d\d$/);
  assert.equal(printed[1], "2026-12-27");
  assert.equal(printed[2], "2");
  assert.match(printed[3], /^2026-12-27T14:\d\d:\d\d$/);
  // Read afresh: the second reading is later than the first.
  assert.ok(printed[3] > printed[0], `${printed[0]} then ${printed[3]}`);
  const said = done.statements.map((one) => one.stderr);
  assert.ok(said[0].startsWith(`note[W0703]: now() read the clock: ${printed[0]} (line 1)\n`));
  assert.ok(said[1].startsWith("note[W0703]: today() read the clock: 2026-12-27 (line 2)\n"));
  assert.equal(said[2], "note: elapsed time 1.000 s (line 3)\n");
  assert.equal(said[3], "");
  assert.ok(said[4].startsWith(`note[W0703]: now() read the clock: ${printed[3]} (line 5)\n`));
  // A second run reads it again.
  worker.postMessage({ type: "run", script: "scripts/main.zeff", text: CLOCK });
  const again = await next("done");
  assert.ok(again.stdout.split("\n")[0] > printed[3]);
  // An example of Help, in the same worker, keeps the fixed clock of the engine's examples:
  // its page prints what it says, whatever the day is.
  worker.postMessage({
    type: "example",
    id: 7,
    text: "print(today())\nprint(now())\n",
    limit: 10_000,
  });
  const example = await next("exampleDone");
  assert.equal(example.exit_code, 0, example.stderr);
  assert.equal(example.stdout, "2026-11-01\n2026-11-01T09:30:00\n");
  // And the project's own clock is not the examples' after it.
  worker.postMessage({ type: "run", script: "scripts/main.zeff", text: "print(today())\n" });
  assert.equal((await next("done")).stdout, "2026-12-27\n");
});

test("with no clock set, a project's run reads the device's local wall clock, with no zone", async (t) => {
  const { worker, next } = await opened(t, 0);
  const before = wall(new Date());
  worker.postMessage({
    type: "run",
    script: "scripts/main.zeff",
    text: "print(today())\nprint(now())\n",
  });
  const done = await next("done");
  const after = wall(new Date());
  assert.equal(done.exit_code, 0, done.stderr);
  const [day, time] = done.stdout.trimEnd().split("\n");
  // The day and the time are the wall's, between the moments before and after the run. (A
  // time is printed without its fraction of a second where that is nought, and with six
  // digits of it otherwise.)
  assert.ok(day === before.day || day === after.day, `${day} is not ${before.day}`);
  assert.match(time, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{6})?$/);
  const whole = time.slice(0, 19);
  assert.ok(
    whole >= before.time && whole <= after.time,
    `${before.time} ≤ ${whole} ≤ ${after.time}`,
  );
});

test("the device's clock is the wall's: the instant's count less the zone's offset then, in microseconds", async () => {
  const { deviceClock } = await import("./host.mjs");
  const before = Date.now();
  const read = deviceClock();
  const after = Date.now();
  assert.ok(Number.isInteger(read));
  // Read back as if it were an instant, its parts in universal time are the wall's parts here.
  const at = new Date(read / 1000);
  const here = [new Date(before), new Date(after)].map((one) => wall(one).time);
  const two = (n) => String(n).padStart(2, "0");
  const shown = `${at.getUTCFullYear()}-${two(at.getUTCMonth() + 1)}-${two(at.getUTCDate())}T${two(at.getUTCHours())}:${two(at.getUTCMinutes())}:${two(at.getUTCSeconds())}`;
  assert.ok(shown >= here[0] && shown <= here[1], `${here[0]} ≤ ${shown} ≤ ${here[1]}`);
});

test("a causal graph of the last run says where its variables stand, and is drawn with them moved, with nothing run", async (t) => {
  // Open decisions #350, point 8, and #193 (Zemp Lite 0.5, step 17): the viewer finds the
  // variable under the pointer from where the engine drew it, and a variable dragged is
  // the kept plot laid out again with the places of the view.
  const root = path.resolve(here, "..", "..");
  const script = fs.readFileSync(path.join(root, "tests/scripts/figures/diagram.zeff"), "utf8");
  const { worker, said, next } = await opened(t, 0);
  worker.postMessage({ type: "run", id: 1, script: "scripts/main.zeff", text: script });
  await next("done");
  said.length = 0;
  const line = script.trimEnd().split("\n").length;
  const sized = {
    script: "scripts/main.zeff",
    text: script,
    line,
    type: "plotSvg",
    width: 150.02,
    height: 93.13,
    screen: "light",
  };
  worker.postMessage({ ...sized, id: 2, view: "{}" });
  const seen = await next("plot");
  assert.deepEqual(Object.keys(seen.graph), ["nodes", "edges", "step", "at", "placed"]);
  assert.ok(seen.graph.nodes.length > 1);
  assert.deepEqual(Object.keys(seen.graph.nodes[0]), ["left", "top", "width", "height"]);
  assert.equal(seen.graph.at.length, seen.graph.nodes.length);
  assert.ok(seen.graph.step.every((step) => step > 0));
  // The first two variables change places: the figure is another, and says so.
  const at = seen.graph.at.map((place) => [...place]);
  [at[0], at[1]] = [at[1], at[0]];
  worker.postMessage({ ...sized, id: 3, view: JSON.stringify({ at }) });
  const moved = await next("plot");
  assert.equal(moved.id, 3);
  assert.notEqual(moved.svg, seen.svg);
  assert.deepEqual(moved.graph.at, at);
  // A place for each variable, or the engine's words on what is missing.
  worker.postMessage({ ...sized, id: 4, view: JSON.stringify({ at: at.slice(1) }) });
  const refused = await next("error");
  assert.match(refused.message, /places every node of the diagram/);
  // Nothing was run for any of it.
  assert.deepEqual(
    said.filter((message) => ["started", "finished", "output", "ranges"].includes(message.type)),
    [],
  );
});

test("a plot of the last run is drawn under a view with the frame of its layout, and gives its scene, with nothing run", async (t) => {
  // Open decision #350 (Zemp Lite 0.5, step 15): the viewer finds the mark under the pointer
  // from the frame, and reads its values from the engine's scene.
  const root = path.resolve(here, "..", "..");
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const script = read("tests/scripts/example/scripts/main.zeff");
  const { worker, said, next } = await opened(t, 0);
  worker.postMessage({ type: "run", id: 1, script: "scripts/main.zeff", text: script });
  await next("done");
  said.length = 0;
  const plot = { script: "scripts/main.zeff", text: script, line: 16 };
  const sized = { ...plot, type: "plotSvg", width: 150.02, height: 93.13, screen: "light" };
  worker.postMessage({ ...sized, id: 2 });
  const plain = await next("plot");
  assert.equal(plain.frame, undefined);
  // A view that asks nothing: the same figure, byte for byte, with its frame.
  worker.postMessage({ ...sized, id: 3, view: "{}" });
  const seen = await next("plot");
  assert.equal(seen.id, 3);
  assert.equal(seen.svg, plain.svg);
  assert.equal(seen.frame.coord, "cartesian");
  assert.deepEqual(Object.keys(seen.frame.panels[0]), [
    "panel",
    "left",
    "top",
    "width",
    "height",
    "across",
    "up",
  ]);
  assert.deepEqual(seen.frame.limits, { x: null, y: null });
  // The scene of the same plot: its marks in the units of the data, each with its row.
  worker.postMessage({ ...plot, type: "plotScene", id: 4, view: "{}" });
  const scene = await next("scene");
  assert.equal(scene.id, 4);
  assert.equal(scene.held, true);
  const layers = scene.scene.panels[0].layers;
  assert.deepEqual(
    scene.jitter,
    layers.map(() => false),
  );
  const points = layers.find((layer) => layer.mark === "points");
  assert.equal(points.rows.length, points.x.length);
  assert.ok(points.rows.every((row) => Number.isInteger(row) && row >= 1));
  // What is no view is refused in the engine's words.
  worker.postMessage({ ...plot, type: "plotScene", id: 5, view: '{"z": 1}' });
  const refused = await next("error");
  assert.match(refused.message, /`z` is no part of a view/);
  // Nothing was run for any of it.
  assert.deepEqual(
    said.filter((message) => ["started", "finished", "output", "ranges"].includes(message.type)),
    [],
  );
});

test("what a view of a plot of the last run writes into its statement is told with nothing run", async (t) => {
  // Open decision #350, point 5 (Zemp Lite 0.5, step 18): Save shows the statement that makes
  // the figure as it is looked at.
  const { worker, said, next } = await opened(t, 0);
  const text =
    "let t = frame(a = [1, 2, 3], b = [2, 4, 9], g = [true, false, true])\nt.plot(x: a, y: b, color: g).points()\n";
  worker.postMessage({ type: "run", id: 1, script: "scripts/main.zeff", text });
  await next("done");
  said.length = 0;
  const asked = { type: "plotWrites", script: "scripts/main.zeff", text, line: 2 };
  const view = { x: [1, 2.5], y: [0, 5], hidden: [{ scale: "color", place: 1 }] };
  worker.postMessage({ ...asked, id: 2, view: JSON.stringify(view) });
  assert.deepEqual(await next("writes"), {
    type: "writes",
    id: 2,
    line: 2,
    ran: true,
    held: true,
    calls: [".scale_x(limits: [1, 2.5])", ".scale_y(limits: [0, 5])", '.scale(color: ["#56B4E9"])'],
    rows: "g == true",
    own: [],
    none: false,
    lines: false,
    message: "",
  });
  // With no view it adds nothing, and a statement with no plot has none to write of.
  worker.postMessage({ ...asked, id: 3 });
  assert.deepEqual((await next("writes")).calls, []);
  worker.postMessage({ ...asked, id: 4, line: 1 });
  const nothing = await next("writes");
  assert.deepEqual([nothing.ran, nothing.held], [true, false]);
  // A text that is not the last run of the script: the engine says that it holds no run.
  worker.postMessage({ ...asked, id: 5, text: `${text}let u = 1\n` });
  assert.equal((await next("writes")).ran, false);
  assert.deepEqual(
    said.filter((message) => ["started", "finished", "output", "ranges"].includes(message.type)),
    [],
  );
});

test("a data file is read for the import preview apart from the runs, and one that cannot be read is said in the engine's words", async (t) => {
  // Release 0.5, step 19.
  const { worker, said, next } = await opened(t, 0);
  const put = async (path, some) => {
    worker.postMessage({ type: "file", id: 1, path, bytes: bytes(some) });
    await next("filed");
  };
  await put("data/pay.csv", "Region Name;wage\nnorth;23.5\nsouth;NA\nnorth;31.25\n");
  await put("data/empty.csv", "");
  const text = "let pay = frame(id = [1, 2, 3])\npay\n";
  worker.postMessage({ type: "run", script: "scripts/main.zeff", text });
  await next("done");
  const page = async () => {
    worker.postMessage({ type: "rows", name: "pay", offset: 0, limit: 10 });
    const rows = await next("rows");
    worker.postMessage({ type: "printedAt", script: "scripts/main.zeff", text, width: 80 });
    return [rows, await next("printed")];
  };
  const before = await page();
  const steps = () =>
    said.filter((message) =>
      ["started", "finished", "output", "ranges", "done"].includes(message.type),
    ).length;
  const told = steps();
  const asked = { type: "importPreview", script: "scripts/main.zeff", rows: 2 };
  worker.postMessage({ ...asked, id: 7, call: 'import("data/pay.csv", names: snake)' });
  const read = await next("preview");
  assert.deepEqual(
    { ...read, said: "" },
    {
      type: "preview",
      id: 7,
      ok: true,
      total: 3,
      variables: [
        { name: "region_name", type: "Str", missing: 0, right: false },
        { name: "wage", type: "Float", missing: 1, right: true },
      ],
      rows: [
        ["north", "23.5"],
        ["south", null],
      ],
      said: "",
      sheets: [],
    },
  );
  assert.match(
    read.said,
    /^note: data\/pay\.csv read as text delimited by `;`: 3 rows × 2 variables/,
  );
  assert.match(read.said, /note: delimiter `;` detected from the first line/);
  assert.match(read.said, /note: `names: snake` renamed 1 column: `Region Name` to `region_name`/);
  // A file the reader cannot read: the engine's error and its help, and no rows.
  worker.postMessage({ ...asked, id: 8, call: 'import("data/empty.csv")' });
  const refused = await next("preview");
  assert.deepEqual(
    [refused.ok, refused.total, refused.variables, refused.rows],
    [false, 0, [], []],
  );
  assert.match(refused.said, /^error\[Z0605\]: /);
  assert.match(refused.said, /= help: /);
  // The page's frame and prints are as the run left them, and no step of a run was told.
  assert.deepEqual(await page(), before);
  assert.equal(steps(), told);
});

test("a preview of a data file is not asked for before a project is opened", async (t) => {
  const { worker, next } = await begun(t, 0);
  worker.postMessage({ type: "importPreview", id: 1, script: "s.zeff", call: "", rows: 8 });
  assert.equal(
    (await next("error")).message,
    "a preview of a data file was asked for before a project was opened",
  );
});

test("a workbook's preview says it wants the readers, and then has the names of the sheets", async (t) => {
  // Release 0.5, step 20: the engine as a browser is sent it, without its readers.
  const { worker, next } = await opened(t, 0);
  const path = "data/made.xlsx";
  const book = fs.readFileSync(new URL("../../tests/workbooks/made.xlsx", import.meta.url));
  worker.postMessage({ type: "file", id: 1, path, bytes: new Uint8Array(book) });
  assert.equal((await next("filed")).readers, true);
  const call = 'import("data/made.xlsx")';
  const asked = { type: "importPreview", script: "scripts/main.zeff", call, rows: 2, look: path };
  worker.postMessage({ ...asked, id: 2 });
  const stopped = await next("preview");
  assert.equal(stopped.ok, false);
  assert.equal(stopped.readers, true);
  assert.deepEqual(stopped.sheets, []);
  assert.match(stopped.said, /^error\[Z0723\]: /);
  await given({ worker, next }, ["readers"]);
  worker.postMessage({ ...asked, id: 3 });
  const read = await next("preview");
  assert.equal(read.ok, true, read.said);
  assert.equal(read.readers, undefined);
  assert.equal(read.sheets.length, 3);
  assert.equal(read.sheets[0], "kinds");
  assert.equal(read.rows.length, 2);
});

test("a damaged Arrow file ends the engine in its preview, and a new worker goes on", async (t) => {
  // Release 0.5, step 21; open decision #454: the engine cannot refuse this file in a
  // browser, and stops. The interface hears of it by the worker's own error, starts another
  // and gives it the project again (`workspace.importRead`).
  const damaged = new Uint8Array(
    fs.readFileSync(new URL("../../tests/data-files/r_frame.arrow", import.meta.url)),
  );
  damaged[1568] = 255;
  const path = "data/damaged.arrow";
  const asked = { type: "importPreview", id: 2, script: "scripts/main.zeff", rows: 2 };
  const first = await opened(t, 0);
  const failed = new Promise((resolve) => first.worker.once("error", resolve));
  first.worker.postMessage({ type: "file", id: 1, path, bytes: damaged.slice() });
  await first.next("filed");
  first.worker.postMessage({ ...asked, call: `import("${path}")` });
  assert.match(String(await failed), /unreachable/);
  const second = await opened(t, 0);
  second.worker.postMessage({ type: "file", id: 1, path, bytes: damaged });
  await second.next("filed");
  second.worker.postMessage({ type: "file", id: 1, path: "data/a.csv", bytes: bytes("a\n1\n") });
  await second.next("filed");
  second.worker.postMessage({ ...asked, call: 'import("data/a.csv")' });
  assert.equal((await second.next("preview")).ok, true);
});
