// The pictures of the notation (release 0.4.1, step 16b; open decision #437): the build made
// a picture for every piece of the one list and none without one, each Typst's own setting by
// the module as a browser runs it; every matrix Insert offers sets with nothing said; and a
// numbered equation, written as Insert writes it, sets through the Article template.
// Usage: node --test paper/js/pictures.test.mjs        (after `npm run build:paper`)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BRACKETS,
  FOUND,
  KINDS,
  MATRIX_MOST,
  ROWS,
  gridMatrix,
  keyOf,
  kindMatrix,
  pictureOf,
  wanted,
} from "../../src/paper/math/pieces.ts";
import { LOOK_TABLES, lookKey } from "../../src/paper/tables/looks.ts";
import {
  PicturesError,
  SIZE,
  documentOf,
  made,
  others,
  pictureFrom,
  picturesFile,
} from "../../tools/math-pictures.mjs";
import { setThroughTemplate } from "./through-template.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
assert.ok(
  fs.existsSync(picturesFile(root)),
  "the pictures of the notation are not made: run `npm run build:paper` first",
);
const file = JSON.parse(fs.readFileSync(picturesFile(root), "utf8"));

test("the build made a picture for every piece, and none without one", () => {
  assert.equal(file.typst, "0.15.1");
  assert.equal(file.size, SIZE);
  // Exactly the pictures the list wants, in its order: none is missing and none is left over.
  // After them, the four looks of a table's lines (step 17b).
  assert.deepEqual(Object.keys(file.pictures), [
    ...wanted().map((one) => keyOf(one.apart, one.text)),
    ...others().map((one) => one.key),
  ]);
  for (const one of FOUND) {
    const picture = pictureOf(one);
    assert.ok(file.pictures[keyOf(picture.apart, picture.text)], `no picture of ${one.name}`);
  }
  for (const row of ROWS) {
    if (row.sets !== null) assert.ok(file.pictures[keyOf(false, row.sets)], `none of ${row.typst}`);
  }
  // 154 pieces are found by name, and 25 rows of Typst beside LaTeX are set.
  assert.equal(FOUND.length, 154);
  assert.equal(wanted().length, 171);
  assert.equal(Object.keys(file.pictures).length, 175);
});

test("a table is pictured in each of the four looks of its lines, as wide and as high in each", () => {
  const looks = Object.keys(LOOK_TABLES);
  assert.deepEqual(looks, ["three", "all", "frame", "none"]);
  const drawn = looks.map((look) => file.pictures[lookKey(look)]);
  for (const picture of drawn) {
    assert.ok(picture, "a look has no picture");
    assert.equal(picture.base, null);
    // The size of a few words: it stands beside a look's name in a menu.
    assert.ok(picture.w > 30 && picture.w < 60 && picture.h > 18 && picture.h < 34, picture.w);
    assert.equal(picture.w, drawn[0].w);
    assert.equal(picture.h, drawn[0].h);
  }
  // The lines Typst drew of each: three across; every edge of four rows... of three by three
  // cells, each cell its own four; a frame and the line under the headings; none.
  const lines = (picture) => (picture.svg.match(/<path[^>]*stroke=/g) ?? []).length;
  const [three, all, frame, none] = drawn.map(lines);
  assert.equal(three, 3);
  assert.equal(frame, 5);
  assert.equal(none, 0);
  assert.ok(all > frame, `${all} lines where every cell is lined`);
  // The letters are the same in each: only the lines differ.
  const letters = (picture) => (picture.svg.match(/<use /g) ?? []).length;
  for (const picture of drawn) assert.equal(letters(picture), letters(drawn[0]));
});

test("each picture is Typst's own setting: its size, the line it stands on, and glyphs and lines alone", () => {
  for (const [key, picture] of Object.entries(file.pictures)) {
    assert.ok(picture.w > 0 && picture.h > 0, key);
    if (key.startsWith("apart:") || key.startsWith("look:")) assert.equal(picture.base, null, key);
    // The line of the text runs inside the picture, or at its foot.
    else assert.ok(picture.base > 0 && picture.base <= picture.h + 0.001, key);
    const view =
      /^<svg viewBox="0 0 ([\d.]+) ([\d.]+)" xmlns="http:\/\/www.w3.org\/2000\/svg"/.exec(
        picture.svg,
      );
    assert.ok(view, key);
    assert.ok(Math.abs(Number(view[1]) - picture.w) < 0.001, key);
    assert.ok(Math.abs(Number(view[2]) - picture.h) < 0.001, key);
    assert.ok(picture.svg.endsWith("</svg>"), key);
    // Nothing but what Typst draws of a formula: no text, no picture, nothing that runs.
    const elements = [...new Set(picture.svg.match(/<[a-zA-Z]+/g))].sort();
    for (const element of elements) {
      assert.ok(["<defs", "<g", "<path", "<svg", "<symbol", "<use"].includes(element), key);
    }
    // Every glyph it uses is its own, by a short name of the picture's own.
    const held = [...picture.svg.matchAll(/<symbol id="([^"]+)"/g)].map((found) => found[1]);
    const used = [...picture.svg.matchAll(/xlink:href="#([^"]+)"/g)].map((found) => found[1]);
    assert.ok(used.length > 0 || picture.svg.includes("<path"), key);
    for (const name of used) assert.ok(held.includes(name), `${key} uses ${name}`);
    for (const name of held) assert.match(name, /^g[0-9a-z]{1,2}$/, key);
    // The mark of the line is gone, and its glyph with it.
    assert.ok(!picture.svg.includes("#123457"), key);
    for (const name of held) assert.ok(used.includes(name), `${key} holds ${name} unused`);
  }
});

test("the pictures are those the module sets of the list now", () => {
  // A list changed without the pictures made again would show a piece that is not what it writes.
  const now = made(root);
  assert.deepEqual(file, { typst: now.typst, size: now.size, pictures: now.pictures });
});

test("a picture set apart is larger than the same piece in the line of the text", () => {
  const line = file.pictures[keyOf(false, "y &= a \\ &= b")];
  const apart = file.pictures[keyOf(true, "y &= a \\\n  &= b")];
  assert.ok(line && apart);
  assert.equal(line.base !== null, true);
  assert.equal(apart.base, null);
});

test("every matrix Insert offers sets with nothing said: each size, each bracket, the three of a kind", () => {
  const all = [];
  for (const { bracket } of BRACKETS) {
    for (let rows = 1; rows <= MATRIX_MOST; rows += 1) {
      for (let columns = 1; columns <= MATRIX_MOST; columns += 1) {
        all.push({ apart: true, text: gridMatrix(rows, columns, bracket).writes });
      }
    }
    for (const kind of KINDS) all.push({ apart: true, text: kindMatrix(kind, bracket).writes });
  }
  assert.equal(all.length, 3 * (36 + 3));
  // `made` throws where Typst says anything of one.
  const set = made(root, all);
  assert.equal(Object.keys(set.pictures).length, all.length);
  // A matrix of six rows is higher than one of one row, and square brackets are drawn.
  const high = (rows) => set.pictures[keyOf(true, gridMatrix(rows, 2, "(").writes)].h;
  assert.ok(high(6) > 4 * high(1));
});

test("the build stops where Typst says anything of a piece, and says of which", () => {
  assert.throws(
    () =>
      made(root, [
        { apart: false, text: "x" },
        { apart: false, text: "nosuchword(x)" },
      ]),
    (error) =>
      error instanceof PicturesError &&
      /error: unknown variable: nosuchword \(of line:nosuchword\(x\)\)/.test(error.message),
  );
  // A warning stops it as a mistake does: a name Typst has given up.
  assert.throws(
    () => made(root, [{ apart: false, text: "A sect B" }]),
    (error) => error instanceof PicturesError && /\(of line:A sect B\)/.test(error.message),
  );
  assert.throws(() => made(path.join(root, "no-such-folder")), /the Paper module is not built/);
});

test("a page that is not Typst's, or has no mark of its line, is refused", () => {
  assert.throws(() => pictureFrom("<p>not a page</p>", false), PicturesError);
  const page =
    '<svg viewBox="0 0 5 7" width="5pt" height="7pt" xmlns="http://www.w3.org/2000/svg"><path d="M 0 0h 5"/></svg>';
  assert.throws(() => pictureFrom(page, false), /no mark of where its line runs/);
  // Set apart, it needs none.
  assert.deepEqual(pictureFrom(page, true), {
    w: 5,
    h: 7,
    base: null,
    svg: '<svg viewBox="0 0 5 7" xmlns="http://www.w3.org/2000/svg"><path d="M 0 0h 5"/></svg>',
  });
  assert.match(documentOf([{ apart: true, text: "y" }]), /\n#page\[\$ y \$\]\n$/);
});

// A numbered equation as Insert writes it (`src/paper/math/write.ts`, whose unit tests hold
// these very lines): the line that has Typst number the equations, the label, the reference.
const NUMBERING = '#set math.equation(numbering: "(1)")';
const PAPER = `${NUMBERING}\n\n= Model\n\nWages follow\n\n$ y = a + b x $ <eq-1>\n\nand @eq-1 is the model.\n`;

test("a numbered equation sets through the Article template, and the text refers to it", () => {
  const { set } = setThroughTemplate(PAPER);
  assert.equal(set.ok, true);
  assert.deepEqual(set.said, []);
  assert.equal(set.pages.length, 1);
});

test("without the line that numbers the equations, Typst refuses the reference: the line is needed", () => {
  const { set } = setThroughTemplate(PAPER.replace(`${NUMBERING}\n\n`, ""));
  assert.equal(set.ok, false);
  assert.equal(set.said.length, 1);
  assert.match(set.said[0].message, /cannot reference equation without numbering/);
});
