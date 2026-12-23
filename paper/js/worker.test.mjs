// The paper's worker, tested under a worker thread of Node: the messages of `host.mjs` on the
// WebAssembly build of `node paper/build.mjs`, which is the build a browser runs.
// Usage: node --test paper/js/worker.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { Worker } from "node:worker_threads";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.resolve(here, "..", "pkg", "node");
assert.ok(
  fs.existsSync(path.join(pkg, "zemp_paper.js")),
  "the Paper module is not built: run `npm run build:paper` first",
);
const font = (name) => new Uint8Array(fs.readFileSync(path.resolve(here, "..", "fonts", name)));
// Every font of the folder, in the order of their names, as the page gives them.
const FACES = fs
  .readdirSync(path.resolve(here, "..", "fonts"))
  .filter((name) => /\.(otf|ttf)$/.test(name))
  .sort();
const MAIN = "paper/paper.typ";

// A worker, what it has said since it was last asked, and a way to wait for a message. The
// worker ends with its test, whether the test passes or fails.
function started(t) {
  const worker = new Worker(path.join(here, "worker.node.mjs"), { workerData: { pkg } });
  t.after(() => worker.terminate());
  const said = [];
  let wake = null;
  worker.on("message", (message) => {
    said.push(message);
    if (wake) wake();
  });
  const next = async (type) => {
    for (;;) {
      const at = said.findIndex((message) => message.type === type);
      if (at >= 0) return said.splice(at, 1)[0];
      await new Promise((resolve) => (wake = resolve));
    }
  };
  return { worker, said, next };
}

// A worker with the module's fonts given and a paper open.
async function opened(t) {
  const { worker, said, next } = started(t);
  await next("ready");
  for (const name of FACES) {
    worker.postMessage({ type: "font", bytes: font(name) });
    await next("fonted");
  }
  worker.postMessage({ type: "open", main: MAIN });
  await next("opened");
  return { worker, said, next };
}

test("the worker says it is ready, with Typst's version", async (t) => {
  const { next } = started(t);
  assert.deepEqual(await next("ready"), { type: "ready", typst: "0.15.1" });
});

test("a font is read before any paper is open, and a file that is no font is said to hold none", async (t) => {
  const { worker, next } = started(t);
  await next("ready");
  worker.postMessage({ type: "font", id: 1, bytes: font("LibertinusSerif-Regular.otf") });
  assert.deepEqual(await next("fonted"), {
    type: "fonted",
    id: 1,
    faces: 1,
    families: ["Libertinus Serif"],
  });
  worker.postMessage({ type: "font", id: 2, bytes: new TextEncoder().encode("not a font") });
  assert.deepEqual(await next("fonted"), { type: "fonted", id: 2, faces: 0, families: [] });
  worker.postMessage({ type: "font", id: 3 });
  assert.deepEqual(await next("error"), {
    type: "error",
    id: 3,
    message: "a font was sent without its bytes",
  });
});

test("a paper is set to pages in the fonts given before it was opened, and each page and the PDF are given", async (t) => {
  const { worker, said, next } = await opened(t);
  worker.postMessage({
    type: "text",
    id: 1,
    path: MAIN,
    text: '#set page(paper: "a4")\n= Returns to schooling\n\nA paragraph, with *weight* and _stress_.\n#pagebreak()\nA second page.\n',
  });
  assert.deepEqual(await next("put"), { type: "put", id: 1, path: MAIN });
  worker.postMessage({ type: "set", id: 2 });
  const set = await next("set");
  assert.equal(set.id, 2);
  assert.equal(set.ok, true);
  // Nothing is said: the fonts given are found, bold and italic among them.
  assert.deepEqual(set.said, []);
  // A mark for each page, each its own, and no file asked for that the paper lacks.
  assert.equal(set.marks.length, 2);
  assert.match(set.marks[0], /^[0-9a-f]{32}$/);
  assert.notEqual(set.marks[0], set.marks[1]);
  assert.deepEqual(set.missing, []);
  assert.equal(set.pages.length, 2);
  assert.ok(Math.abs(set.pages[0][0] - 595.276) < 0.001);
  worker.postMessage({ type: "page", id: 3, index: 0 });
  const first = await next("page");
  assert.equal(first.index, 0);
  assert.ok(first.svg.startsWith("<svg"));
  worker.postMessage({ type: "page", id: 4, index: 5 });
  assert.equal((await next("page")).svg, "");
  // The headings of the paper: the one there is, with its line and its place on the first page.
  worker.postMessage({ type: "outline", id: 8 });
  const outline = await next("outline");
  assert.equal(outline.id, 8);
  assert.equal(outline.headings.length, 1);
  const [heading] = outline.headings;
  assert.deepEqual(
    {
      level: heading.level,
      text: heading.text,
      file: heading.file,
      line: heading.line,
      page: heading.page,
    },
    { level: 1, text: "Returns to schooling", file: MAIN, line: 2, page: 0 },
  );
  assert.ok(heading.x > 0 && heading.y > 0 && heading.y < 841.89);
  // The PDF, its bytes passed and not copied; the same bytes when asked again at the same time.
  worker.postMessage({ type: "pdf", id: 5, created: 1_795_000_000 });
  const pdf = await next("pdf");
  assert.equal(Buffer.from(pdf.bytes.subarray(0, 5)).toString(), "%PDF-");
  worker.postMessage({ type: "pdf", id: 6, created: 1_795_000_000 });
  const again = await next("pdf");
  const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
  assert.equal(digest(again.bytes), digest(pdf.bytes));
  worker.postMessage({ type: "pdf", id: 7, created: null });
  assert.equal(Buffer.from((await next("pdf")).bytes.subarray(0, 5)).toString(), "%PDF-");
  assert.deepEqual(said, []);
});

test("what Typst refuses is said with its file, line and column, and the last pages stay", async (t) => {
  const { worker, next } = await opened(t);
  const put = async (path, text) => {
    worker.postMessage({ type: "text", path, text });
    await next("put");
  };
  await put(MAIN, "A page that sets.\n");
  worker.postMessage({ type: "set" });
  assert.equal((await next("set")).ok, true);
  await put(MAIN, 'A page that sets.\n\n#include "tables/fit.typ"\n');
  await put("paper/tables/fit.typ", "#nosuch()\n");
  worker.postMessage({ type: "set" });
  const refused = await next("set");
  assert.equal(refused.ok, false);
  assert.equal(refused.said[0].severity, "error");
  assert.equal(refused.said[0].file, "paper/tables/fit.typ");
  assert.equal(refused.said[0].line, 1);
  assert.equal(refused.said[0].column, 2);
  assert.match(refused.said[0].message, /unknown variable: nosuch/);
  assert.equal(refused.pages.length, 1);
  worker.postMessage({ type: "page", index: 0 });
  assert.ok((await next("page")).svg.startsWith("<svg"));
  // The file forgotten, Typst says it is not there, at the line that asks for it.
  worker.postMessage({ type: "remove", id: 9, path: "paper/tables/fit.typ" });
  assert.deepEqual(await next("removed"), {
    type: "removed",
    id: 9,
    path: "paper/tables/fit.typ",
    was: true,
  });
  worker.postMessage({ type: "set" });
  const absent = await next("set");
  assert.equal(absent.said[0].file, MAIN);
  assert.equal(absent.said[0].line, 3);
  assert.match(absent.said[0].message, /file not found/);
  // And it is named, for the page to look for in the project.
  assert.deepEqual(absent.missing, ["paper/tables/fit.typ"]);
});

test("a figure is given as bytes, a point of the page leads to its source, and the day is the one given", async (t) => {
  const { worker, next } = await opened(t);
  const figure = new TextEncoder().encode(
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
  );
  worker.postMessage({ type: "bytes", path: "output/figure.svg", bytes: figure });
  await next("put");
  worker.postMessage({
    type: "text",
    path: MAIN,
    text: '#set page(width: 300pt, height: 200pt, margin: 20pt)\n= Returns\n\n#image("../output/figure.svg", width: 40pt)\n#datetime.today().display()\n',
  });
  await next("put");
  worker.postMessage({ type: "today", year: 2026, month: 11, day: 27 });
  await next("dated");
  worker.postMessage({ type: "set" });
  const set = await next("set");
  assert.equal(set.ok, true, JSON.stringify(set.said));
  worker.postMessage({ type: "click", id: 4, page: 0, x: 30, y: 28 });
  const place = await next("place");
  assert.equal(place.id, 4);
  assert.equal(place.file, MAIN);
  assert.equal(place.line, 2);
  worker.postMessage({ type: "click", page: 0, x: 290, y: 190 });
  assert.equal((await next("place")).file, null);
  // And the other way (release 0.4, step 22, Show in page): the heading's line is set near
  // the top of the page, and a line past the text's end is set nowhere.
  worker.postMessage({ type: "spot", id: 5, path: MAIN, line: 2, column: 3 });
  const spots = await next("spots");
  assert.equal(spots.id, 5);
  assert.equal(spots.spots.length > 0, true);
  assert.equal(spots.spots[0].page, 0);
  assert.equal(spots.spots[0].y > 20 && spots.spots[0].y < 60, true, JSON.stringify(spots));
  worker.postMessage({ type: "spot", path: MAIN, line: 400, column: 1 });
  assert.deepEqual((await next("spots")).spots, []);
  // Another day, another page.
  worker.postMessage({ type: "page", index: 0 });
  const one = (await next("page")).svg;
  worker.postMessage({ type: "today", year: 2026, month: 11, day: 28 });
  await next("dated");
  worker.postMessage({ type: "set" });
  await next("set");
  worker.postMessage({ type: "page", index: 0 });
  assert.notEqual((await next("page")).svg, one);
});

test("a paper opened after another has the fonts, and nothing of the paper before", async (t) => {
  const { worker, next } = await opened(t);
  worker.postMessage({ type: "text", path: MAIN, text: "The first paper.\n" });
  await next("put");
  worker.postMessage({ type: "open", id: 1, main: "paper/second.typ" });
  assert.deepEqual(await next("opened"), { type: "opened", id: 1, main: "paper/second.typ" });
  worker.postMessage({ type: "text", path: "paper/second.typ", text: '#include "paper.typ"\n' });
  await next("put");
  worker.postMessage({ type: "set" });
  const set = await next("set");
  // The first paper's file is not in this one; and where the second sets, its fonts are there.
  assert.equal(set.ok, false);
  assert.match(set.said[0].message, /file not found/);
  worker.postMessage({ type: "text", path: "paper/second.typ", text: "*Bold* and _italic_.\n" });
  await next("put");
  worker.postMessage({ type: "set" });
  const again = await next("set");
  assert.equal(again.ok, true);
  assert.deepEqual(again.said, []);
});

test("a font of a project's own is the open paper's alone: a paper opened after it has not that face", async (t) => {
  // The module's fonts but the face of code, which stands for a font Zemp Lite does not carry.
  const { worker, next } = started(t);
  await next("ready");
  for (const name of FACES.filter((one) => !one.startsWith("DejaVu"))) {
    worker.postMessage({ type: "font", bytes: font(name) });
    await next("fonted");
  }
  const CODE = '#set text(font: "DejaVu Sans Mono")\nSet in the face of code.\n';
  const set = async (main) => {
    worker.postMessage({ type: "open", main });
    await next("opened");
    worker.postMessage({ type: "text", path: main, text: CODE });
    await next("put");
    worker.postMessage({ type: "set" });
    return next("set");
  };
  const without = await set(MAIN);
  assert.equal(without.ok, true);
  assert.deepEqual(
    without.said.map((one) => one.message),
    ["unknown font family: dejavu sans mono"],
  );
  // Given as the open paper's own, the face is there, and the paper is set in it.
  worker.postMessage({ type: "font", id: 1, own: true, bytes: font("DejaVuSansMono.ttf") });
  const read = await next("fonted");
  assert.equal(read.faces, 1);
  assert.ok(read.families.includes("DejaVu Sans Mono"));
  worker.postMessage({ type: "set" });
  assert.deepEqual((await next("set")).said, []);
  // Another paper opened: the face is not among its fonts, and the module's own still are.
  const other = await set("paper/second.typ");
  assert.deepEqual(
    other.said.map((one) => one.message),
    ["unknown font family: dejavu sans mono"],
  );
  worker.postMessage({ type: "text", path: "paper/second.typ", text: "*Bold* and _italic_.\n" });
  await next("put");
  worker.postMessage({ type: "set" });
  assert.deepEqual((await next("set")).said, []);
});

test("a message the worker cannot act on is answered, not passed over", async (t) => {
  const { worker, said, next } = started(t);
  await next("ready");
  worker.postMessage({ type: "set", id: 1 });
  assert.deepEqual(await next("error"), {
    type: "error",
    id: 1,
    message: "a setting was asked for before a paper was opened",
  });
  worker.postMessage({ type: "nosuch", id: 2 });
  assert.deepEqual(await next("error"), {
    type: "error",
    id: 2,
    message: "no such message: nosuch",
  });
  worker.postMessage({ type: "open", main: MAIN });
  await next("opened");
  worker.postMessage({ type: "text", id: 3, path: "../outside.typ", text: "x" });
  assert.deepEqual(await next("error"), {
    type: "error",
    id: 3,
    message: "the path `../outside.typ` is not inside the project",
  });
  worker.postMessage({ type: "bytes", id: 4, path: "output/figure.svg" });
  assert.deepEqual(await next("error"), {
    type: "error",
    id: 4,
    message: "a file was sent without its bytes",
  });
  // No paper has set: there is no PDF, in Typst's module's own words.
  worker.postMessage({ type: "pdf", id: 5, created: null });
  assert.deepEqual(await next("error"), { type: "error", id: 5, message: "no paper is set" });
  assert.deepEqual(said, []);
});

test("the sample paper's PDF with no time in it is the kept file, and with a time the desktop Typst's", async (t) => {
  // The same two digests the module's own tests hold natively (`tests/pdf.rs`): here of the
  // module as the browser loads it. From release 0.4, step 20, the sample is set by the
  // Article template from its settings file, through the app's main file: the three lines
  // `src/paper/template.ts` writes, whose test holds the same.
  const { worker, next } = await opened(t);
  const scratch = (file) => fs.readFileSync(path.resolve(here, "../../examples/scratch", file));
  const own = ".zemp/typst";
  worker.postMessage({ type: "open", main: `${own}/main.typ` });
  await next("opened");
  for (const [file, text] of [
    [
      `${own}/main.typ`,
      '#import "/.zemp/typst/article.typ": article\n' +
        '#show: article.with(yaml("/paper/paper.yml"), folder: "/paper")\n' +
        '#include "/paper/paper.typ"\n',
    ],
    [
      `${own}/article.typ`,
      fs.readFileSync(path.resolve(here, "../templates/article.typ")).toString(),
    ],
    // The list of the settings the template reads, beside it (release 0.4.1, step 11).
    [
      `${own}/article.json`,
      fs.readFileSync(path.resolve(here, "../templates/article.json")).toString(),
    ],
    [MAIN, scratch("paper/paper.typ").toString()],
    ["paper/paper.yml", scratch("paper/paper.yml").toString()],
    ["refs.bib", scratch("refs.bib").toString()],
  ]) {
    worker.postMessage({ type: "text", path: file, text });
    await next("put");
  }
  worker.postMessage({
    type: "text",
    path: "output/returns.typ",
    text: scratch("output/returns.typ").toString(),
  });
  await next("put");
  worker.postMessage({
    type: "bytes",
    path: "output/schooling.svg",
    bytes: new Uint8Array(scratch("output/schooling.svg")),
  });
  await next("put");
  worker.postMessage({ type: "set" });
  const set = await next("set");
  assert.equal(set.ok, true);
  assert.deepEqual(set.said, []);
  assert.equal(set.pages.length, 2);
  const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
  worker.postMessage({ type: "pdf", created: null });
  assert.equal(
    digest((await next("pdf")).bytes),
    "cb1adc5b9d6034b54fa7df1a083f72eca2d1e75989e1c59477213bd8b92bcb91",
  );
  worker.postMessage({ type: "pdf", created: 1_796_126_400 });
  assert.equal(
    digest((await next("pdf")).bytes),
    "27c0f177d7f3e466f5ecac96eb34de4cab396e3c39e64b5f90bbf411c5254b28",
  );
});

// Spelling (release 0.4, step 23; open decision #303, point 5): a word list is given once,
// by its name, and a source's misspelt words come back by their places. No paper need be open.
const listed = (name) => {
  const folder = path.resolve(here, "..", "..", "node_modules", name);
  return {
    aff: fs.readFileSync(path.join(folder, "index.aff"), "utf8"),
    dic: fs.readFileSync(path.join(folder, "index.dic"), "utf8"),
    more: fs.readFileSync(path.resolve(here, "..", "words", "statistics.txt"), "utf8"),
  };
};

test("a text's misspelt words come back by their places, by the word list of its language", async (t) => {
  const { worker, next } = started(t);
  await next("ready");
  const text =
    '#set text(lang: "en", region: "gb")\n' +
    "= Returns to schoolng <sec-retrns>\n\n" +
    "This page estimtes the colour of a covariate, $alhpa$, in `cde` by @tbl-wge.\n";
  const at = (word) => [text.indexOf(word), text.indexOf(word) + word.length];
  // Before any list is given: the language, and nothing judged.
  worker.postMessage({ type: "spell", id: 1, text, list: "en-GB" });
  assert.deepEqual(await next("spelt"), {
    type: "spelt",
    id: 1,
    lang: "en",
    region: "gb",
    list: null,
    marks: [],
  });
  worker.postMessage({
    type: "words",
    id: 2,
    name: "en-GB",
    british: true,
    ...listed("dictionary-en-gb"),
  });
  assert.deepEqual(await next("listed"), { type: "listed", id: 2, name: "en-GB" });
  // The misspelt words of the text; never the label, the equation, the code or the reference.
  worker.postMessage({ type: "spell", id: 3, text, list: "en-GB" });
  assert.deepEqual(await next("spelt"), {
    type: "spelt",
    id: 3,
    lang: "en",
    region: "gb",
    list: "en-GB",
    marks: [at("schoolng"), at("estimtes")],
  });
  // The American list knows `color` and not `colour`; the British one, the reverse.
  worker.postMessage({ type: "words", name: "en-US", british: false, ...listed("dictionary-en") });
  await next("listed");
  const both = "The colour and the color.";
  worker.postMessage({ type: "spell", text: both, list: "en-US" });
  assert.deepEqual((await next("spelt")).marks, [[4, 10]]);
  worker.postMessage({ type: "spell", text: both, list: "en-GB" });
  const british = await next("spelt");
  assert.deepEqual(british.marks, [[19, 24]]);
  assert.deepEqual([british.lang, british.region], [null, null]);
  // Another file of the paper is in the language its main file names.
  worker.postMessage({
    type: "spell",
    text: "Ein Kapitel.",
    of: '#set text(lang: "de")',
    list: "en-GB",
  });
  assert.equal((await next("spelt")).lang, "de");
  // A list sent without its files is refused.
  worker.postMessage({ type: "words", name: "en-GB", aff: "SET UTF-8" });
  assert.equal((await next("error")).message, "a word list was sent without its name or its files");
});

// A change tried on the page (release 0.4.1, step 16a; open decision #437, point 8).
test("a text is tried apart from the paper: its pages, where the change stands, and the paper as it was", async (t) => {
  const { worker, said, next } = await opened(t);
  // Letters a browser counts as one or two and Typst as two, three and four bytes stand
  // before the change: its place is given as a browser counts it.
  const text =
    "#set page(width: 300pt, height: 200pt, margin: 20pt)\n" +
    "= Returns\n\nA café, a dash — and 𝑥, in a paragraph of the paper.\n\nThe last words.\n";
  worker.postMessage({ type: "text", path: MAIN, text });
  await next("put");
  worker.postMessage({ type: "set" });
  const set = await next("set");
  assert.equal(set.ok, true);
  worker.postMessage({ type: "page", index: 0 });
  const page = (await next("page")).svg;

  const at = text.indexOf("The last");
  const piece = "== The data\n\n";
  const tried = text.slice(0, at) + piece + text.slice(at);
  worker.postMessage({
    type: "try",
    id: 1,
    path: MAIN,
    text: tried,
    from: at,
    to: at + piece.length,
  });
  const told = await next("tried");
  assert.equal(told.id, 1);
  assert.equal(told.ok, true);
  assert.deepEqual(told.said, []);
  assert.deepEqual(told.missing, []);
  assert.deepEqual(told.pages, set.pages);
  assert.equal(told.marks.length, 1);
  assert.notEqual(told.marks[0], set.marks[0]);
  // One rectangle, round the heading: at the left edge of the text, a line of words high.
  assert.equal(told.areas.length, 1);
  const [index, x, y, width, height] = told.areas[0];
  assert.equal(index, 0);
  assert.ok(Math.abs(x - 20) < 0.01 && y > 40 && y < 100, `${x} ${y}`);
  assert.ok(width > 30 && width < 80 && height > 8 && height < 20, `${width} ${height}`);
  // The trial's page, and the paper's own page, which is the page it was.
  worker.postMessage({ type: "tried-page", id: 2, index: 0 });
  const trial = await next("tried-page");
  assert.equal(trial.id, 2);
  assert.ok(trial.svg.startsWith("<svg"));
  assert.notEqual(trial.svg, page);
  worker.postMessage({ type: "page", index: 0 });
  assert.equal((await next("page")).svg, page);
  worker.postMessage({ type: "tried-page", index: 3 });
  assert.equal((await next("tried-page")).svg, "");
  // Set again, the paper is the paper.
  worker.postMessage({ type: "set" });
  assert.deepEqual((await next("set")).marks, set.marks);
  // Written for good, the text sets the page that was tried, and Typst lists the heading
  // inside the rectangle.
  worker.postMessage({ type: "text", path: MAIN, text: tried });
  await next("put");
  worker.postMessage({ type: "set" });
  assert.deepEqual((await next("set")).marks, told.marks);
  worker.postMessage({ type: "page", index: 0 });
  assert.equal((await next("page")).svg, trial.svg);
  worker.postMessage({ type: "outline" });
  const heading = (await next("outline")).headings[1];
  assert.equal(heading.text, "The data");
  assert.ok(Math.abs(heading.x - x) < 0.01 && heading.y >= y - 0.01 && heading.y <= y + height);
  // The trial is held until it is let go.
  worker.postMessage({ type: "untry", id: 3 });
  assert.deepEqual(await next("untried"), { type: "untried", id: 3, was: true });
  worker.postMessage({ type: "tried-page", index: 0 });
  assert.equal((await next("tried-page")).svg, "");
  worker.postMessage({ type: "untry" });
  assert.deepEqual(await next("untried"), { type: "untried", was: false });
  // A text Typst refuses sets no trial, and says why; a file it lacks is named.
  worker.postMessage({
    type: "try",
    path: MAIN,
    text: `${text}#nosuch()\n`,
    from: text.length,
    to: text.length + 10,
  });
  const refused = await next("tried");
  assert.equal(refused.ok, false);
  assert.deepEqual(refused.areas, []);
  assert.equal(refused.said[0].message, "unknown variable: nosuch");
  const lacking = `${text}#include "tables/none.typ"\n`;
  worker.postMessage({
    type: "try",
    path: MAIN,
    text: lacking,
    from: text.length,
    to: lacking.length,
  });
  assert.deepEqual((await next("tried")).missing, ["paper/tables/none.typ"]);
  assert.deepEqual(said, []);
});

test("a text cannot be tried before a paper is opened", async (t) => {
  const { worker, said, next } = started(t);
  await next("ready");
  worker.postMessage({ type: "try", id: 1, path: MAIN, text: "x", from: 0, to: 1 });
  assert.deepEqual(await next("error"), {
    type: "error",
    id: 1,
    message: "a text was to be tried before a paper was opened",
  });
  worker.postMessage({ type: "tried-page", id: 2, index: 0 });
  assert.deepEqual(await next("error"), {
    type: "error",
    id: 2,
    message: "a page of a trial was asked for before a paper was opened",
  });
  worker.postMessage({ type: "untry", id: 3 });
  assert.deepEqual(await next("error"), {
    type: "error",
    id: 3,
    message: "a trial was to be let go before a paper was opened",
  });
  assert.deepEqual(said, []);
});

// The cells of a table on the pages (release 0.4.1, step 17b; open decision #437, revamped,
// point 7).
test("the cells of a table are found on the pages, with the paper and a trial as they were", async (t) => {
  const { worker, said, next } = await opened(t);
  // Letters a browser counts as one or two and Typst as two, three and four bytes stand
  // before the table: its place is given as a browser counts it.
  const head =
    "#set page(width: 300pt, height: 200pt, margin: 20pt)\n" +
    "A café, a dash — and 𝑥, before the table.\n\n";
  const table = (fill) =>
    `#table(${fill}columns: 2, stroke: none, [Group], [Mean], table.cell(colspan: 2)[Both], [a], [b])\n`;
  const text = head + table("");
  worker.postMessage({ type: "text", path: MAIN, text });
  await next("put");
  worker.postMessage({ type: "set" });
  const set = await next("set");
  assert.equal(set.ok, true);
  worker.postMessage({ type: "page", index: 0 });
  const page = (await next("page")).svg;
  // A change is tried and held, as when a choice of the bar is pointed at.
  const tried = text + "\nMore.\n";
  worker.postMessage({ type: "try", path: MAIN, text: tried, from: text.length, to: tried.length });
  assert.equal((await next("tried")).ok, true);
  worker.postMessage({ type: "tried-page", index: 0 });
  const trial = (await next("tried-page")).svg;

  // The table with a fill, and where its `table(` begins as a browser counts it.
  const filled = head + table("fill: black, ");
  const at = filled.indexOf("table(");
  worker.postMessage({ type: "cells", id: 7, path: MAIN, text: filled, at });
  const found = await next("cells");
  assert.equal(found.id, 7);
  assert.equal(found.ok, true);
  // Five cells: each with its page, its rectangle, its column and row and what it spans.
  // (Typst draws them a column at a time: they are read here a row at a time.)
  const cells = [...found.cells].sort((a, b) => a[6] - b[6] || a[5] - b[5]);
  assert.deepEqual(
    cells.map((cell) => cell.slice(5)),
    [
      [0, 0, 1, 1],
      [1, 0, 1, 1],
      [0, 1, 2, 1],
      [0, 2, 1, 1],
      [1, 2, 1, 1],
    ],
  );
  for (const cell of cells) {
    const [index, x, y, width, height] = cell;
    assert.equal(index, 0);
    assert.ok(x >= 20 && y > 20 && width > 5 && height > 5, cell.join(" "));
  }
  // The merged cell is as wide as the two over it, and begins where the first begins.
  const [first, second, both] = cells;
  assert.ok(Math.abs(both[1] - first[1]) < 0.01);
  assert.ok(Math.abs(both[3] - (first[3] + second[3])) < 0.01, `${both[3]}`);
  assert.deepEqual(found.lines, []);

  // Nothing of the paper or of the trial was touched: each page is the page it was.
  worker.postMessage({ type: "page", index: 0 });
  assert.equal((await next("page")).svg, page);
  worker.postMessage({ type: "tried-page", index: 0 });
  assert.equal((await next("tried-page")).svg, trial);
  worker.postMessage({ type: "set" });
  assert.deepEqual((await next("set")).marks, set.marks);

  // Where no table begins, where the table has no fill, and where Typst refuses the text.
  worker.postMessage({ type: "cells", path: MAIN, text: filled, at: at + 1 });
  assert.deepEqual(await next("cells"), { type: "cells", ok: false, cells: [], lines: [] });
  worker.postMessage({ type: "cells", path: MAIN, text, at });
  assert.deepEqual(await next("cells"), { type: "cells", ok: true, cells: [], lines: [] });
  worker.postMessage({ type: "cells", path: MAIN, text: filled + "#nosuch()\n", at });
  assert.equal((await next("cells")).ok, false);
  // A place that is no number is the text's beginning, where no table stands.
  worker.postMessage({ type: "cells", path: MAIN, text: filled });
  assert.equal((await next("cells")).ok, false);
  assert.deepEqual(said, []);
});

test("the cells of a table cannot be asked for before a paper is opened", async (t) => {
  const { worker, said, next } = started(t);
  await next("ready");
  worker.postMessage({ type: "cells", id: 1, path: MAIN, text: "#table([a])", at: 1 });
  assert.deepEqual(await next("error"), {
    type: "error",
    id: 1,
    message: "the cells of a table were asked for before a paper was opened",
  });
  assert.deepEqual(said, []);
});

// How long a change may take to be tried on a paper of 30 pages, with the page it stands on
// drawn: the least of five trials, each of a change Typst has not set before. Measured at
// 130 to 240 ms for the trial and 15 to 35 ms for the page on the computer the step was
// built on, while other programs had it at five times its processors (docs/decisions.md, 23
// December 2026); the bound leaves room for a slower machine, and is well under the second
// that a reader would wait for.
const TRIED_IN_MS = 600;

/** A paper of some thirty pages, as a paper is written: sections of text with a note, an equation and a table. */
function longPaper() {
  const words =
    "the returns to a year of schooling are estimated from the panel of wages with the usual equation of earnings on schooling and experience and its square for workers of twenty five and over in the years from two thousand and twelve".split(
      " ",
    );
  const paragraph = (seed, count) =>
    `${Array.from({ length: count }, (_, at) => words[(seed * 7 + at * 13 + (at >> 3)) % words.length]).join(" ")}.`;
  let text =
    '#set page(paper: "a4", numbering: "1")\n#set text(font: "Libertinus Serif", size: 11pt)\n' +
    '#show math.equation: set text(font: "Libertinus Math")\n#set heading(numbering: "1.1")\n#set par(justify: true)\n\n';
  for (let section = 0; section < 36; section += 1) {
    text +=
      `= Section ${section + 1}\n\n${paragraph(section, 120)}#footnote[${paragraph(section + 3, 14)}]\n\n` +
      `${paragraph(section + 1, 110)}\n\n` +
      `$ ln(w_i) = alpha + beta "educ"_i + gamma_1 "exper"_i + gamma_2 "exper"_i^2 + epsilon_i $ <eq-${section}>\n\n` +
      `${paragraph(section + 2, 130)}\n\n` +
      "#figure(\n  table(columns: 3, [], [(1)], [(2)], [educ], [0.081], [0.079], [exper], [0.031], [0.030], [N], [4,120], [4,120]),\n" +
      `  caption: [The fit of section ${section + 1}.],\n) <tbl-${section}>\n\n${paragraph(section + 4, 140)}\n\n`;
  }
  return text;
}

test("a change is tried on a paper of 30 pages, and its page drawn, within the time recorded for it", async (t) => {
  const { worker, next } = await opened(t);
  const text = longPaper();
  worker.postMessage({ type: "text", path: MAIN, text });
  await next("put");
  let began = performance.now();
  worker.postMessage({ type: "set" });
  const set = await next("set");
  const first = performance.now() - began;
  assert.equal(set.ok, true);
  assert.deepEqual(set.said, []);
  assert.ok(set.pages.length >= 30, `${set.pages.length} pages`);
  // A heading written in the middle of the paper: every heading after it takes another
  // number, and every page after it is set again.
  const at = text.indexOf("= Section 18");
  const times = [];
  for (let turn = 0; turn < 5; turn += 1) {
    const piece = `= Heading ${turn}\n\n`;
    const tried = text.slice(0, at) + piece + text.slice(at);
    began = performance.now();
    worker.postMessage({ type: "try", path: MAIN, text: tried, from: at, to: at + piece.length });
    const told = await next("tried");
    assert.equal(told.ok, true);
    assert.equal(told.areas.length, 1, JSON.stringify(told.areas));
    const [page] = told.areas[0];
    // In the middle of the paper, on a page that is not the paper's own page there.
    assert.ok(page > 10 && page < 20, `page ${page}`);
    assert.notEqual(told.marks[page], set.marks[page]);
    // The pages before the change are the paper's own, mark for mark: nothing is drawn for them.
    assert.deepEqual(told.marks.slice(0, 10), set.marks.slice(0, 10));
    worker.postMessage({ type: "tried-page", index: page });
    assert.ok((await next("tried-page")).svg.startsWith("<svg"));
    times.push(performance.now() - began);
  }
  const least = Math.min(...times);
  t.diagnostic(
    `the paper of ${set.pages.length} pages first set in ${first.toFixed(0)} ms; a change tried and its page drawn in ${times.map((ms) => ms.toFixed(0)).join(", ")} ms`,
  );
  assert.ok(
    least <= TRIED_IN_MS,
    `the least of five was ${least.toFixed(0)} ms, over ${TRIED_IN_MS} ms`,
  );
  // A trial costs less than the paper's first setting: it uses what Typst worked out for it.
  assert.ok(least < first, `${least.toFixed(0)} ms against ${first.toFixed(0)} ms`);
  // And the paper is the paper after them.
  worker.postMessage({ type: "untry" });
  await next("untried");
  worker.postMessage({ type: "set" });
  assert.deepEqual((await next("set")).marks, set.marks);
});

// How long the cells of a table may take to be found on a paper of 30 pages: the least of
// five, each of a table Typst has not set with a fill before. The paper is set a second time
// for it, apart, with what Typst worked out for the paper (release 0.4.1, step 17b). The
// bound is the trial's: the cells are asked for once for each setting of the paper while the
// cursor is in a table, and once for each change of the bar that is tried.
const CELLS_IN_MS = 600;

test("the cells of a table are found on a paper of 30 pages within the time recorded for it", async (t) => {
  const { worker, next } = await opened(t);
  const text = longPaper();
  worker.postMessage({ type: "text", path: MAIN, text });
  await next("put");
  let began = performance.now();
  worker.postMessage({ type: "set" });
  const set = await next("set");
  const first = performance.now() - began;
  assert.equal(set.ok, true);
  assert.ok(set.pages.length >= 30, `${set.pages.length} pages`);
  const times = [];
  for (let turn = 0; turn < 5; turn += 1) {
    // The table of a section in the middle of the paper, another at each turn.
    const at = text.indexOf("table(", text.indexOf(`= Section ${16 + turn}`));
    const filled = `${text.slice(0, at)}table(fill: black, ${text.slice(at + "table(".length)}`;
    began = performance.now();
    worker.postMessage({ type: "cells", path: MAIN, text: filled, at });
    const found = await next("cells");
    times.push(performance.now() - began);
    assert.equal(found.ok, true);
    // Its twelve cells, on one page in the middle of the paper.
    assert.equal(found.cells.length, 12, JSON.stringify(found.cells));
    const pages = new Set(found.cells.map((cell) => cell[0]));
    assert.equal(pages.size, 1);
    const [page] = pages;
    assert.ok(page > 8 && page < 22, `page ${page}`);
  }
  const least = Math.min(...times);
  t.diagnostic(
    `the paper of ${set.pages.length} pages first set in ${first.toFixed(0)} ms; the cells of a table found in ${times.map((ms) => ms.toFixed(0)).join(", ")} ms`,
  );
  assert.ok(
    least <= CELLS_IN_MS,
    `the least of five was ${least.toFixed(0)} ms, over ${CELLS_IN_MS} ms`,
  );
  // It costs less than the paper's first setting: it uses what Typst worked out for it.
  assert.ok(least < first, `${least.toFixed(0)} ms against ${first.toFixed(0)} ms`);
  // And the paper is the paper after them.
  worker.postMessage({ type: "set" });
  assert.deepEqual((await next("set")).marks, set.marks);
});
