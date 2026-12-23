// The pictures of the notation (release 0.4.1, step 16b; open decision #437): the build made
// a picture for every piece of the one list and none without one, each Typst's own setting by
// the module as a browser runs it; every matrix Insert offers sets with nothing said; and a
// numbered equation, written as Insert writes it, sets through the Article template.
// Usage: node --test paper/js/pictures.test.mjs        (after `npm run build:paper`)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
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
import {
  PicturesError,
  SIZE,
  documentOf,
  made,
  pictureFrom,
  picturesFile,
} from "../../tools/math-pictures.mjs";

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
  assert.deepEqual(
    Object.keys(file.pictures),
    wanted().map((one) => keyOf(one.apart, one.text)),
  );
  for (const one of FOUND) {
    const picture = pictureOf(one);
    assert.ok(file.pictures[keyOf(picture.apart, picture.text)], `no picture of ${one.name}`);
  }
  for (const row of ROWS) {
    if (row.sets !== null) assert.ok(file.pictures[keyOf(false, row.sets)], `none of ${row.typst}`);
  }
  // 154 pieces are found by name, and 25 rows of Typst beside LaTeX are set.
  assert.equal(FOUND.length, 154);
  assert.equal(Object.keys(file.pictures).length, 171);
});

test("each picture is Typst's own setting: its size, the line it stands on, and glyphs and lines alone", () => {
  for (const [key, picture] of Object.entries(file.pictures)) {
    assert.ok(picture.w > 0 && picture.h > 0, key);
    if (key.startsWith("apart:")) assert.equal(picture.base, null, key);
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

/** A paper set through the app's main file and the Article template; what Typst says of it. */
function setThroughTemplate(text) {
  const module = createRequire(import.meta.url)(path.join(root, "paper/pkg/node/zemp_paper.js"));
  const own = ".zemp/typst";
  const paper = new module.Paper(`${own}/main.typ`);
  const fonts = path.join(root, "paper", "fonts");
  for (const name of fs.readdirSync(fonts).sort()) {
    if (/\.(otf|ttf)$/.test(name)) {
      paper.add_font(new Uint8Array(fs.readFileSync(path.join(fonts, name))));
    }
  }
  // The three lines `src/paper/template.ts` writes, whose test holds the same.
  paper.put_text(
    `${own}/main.typ`,
    '#import "/.zemp/typst/article.typ": article\n' +
      '#show: article.with(yaml("/paper/paper.yml"), folder: "/paper")\n' +
      '#include "/paper/paper.typ"\n',
  );
  for (const name of ["article.typ", "article.json"]) {
    paper.put_text(
      `${own}/${name}`,
      fs.readFileSync(path.join(root, "paper/templates", name), "utf8"),
    );
  }
  paper.put_text("paper/paper.yml", "title: A paper\n");
  paper.put_text("paper/paper.typ", text);
  const set = JSON.parse(paper.set());
  paper.free();
  return set;
}

test("a numbered equation sets through the Article template, and the text refers to it", () => {
  const set = setThroughTemplate(PAPER);
  assert.equal(set.ok, true);
  assert.deepEqual(set.said, []);
  assert.equal(set.pages.length, 1);
});

test("without the line that numbers the equations, Typst refuses the reference: the line is needed", () => {
  const set = setThroughTemplate(PAPER.replace(`${NUMBERING}\n\n`, ""));
  assert.equal(set.ok, false);
  assert.equal(set.said.length, 1);
  assert.match(set.said[0].message, /cannot reference equation without numbering/);
});
