// The pictures of a paper's notation (release 0.4.1, step 16b; open decision #437, point 9 of
// the revamp): every piece of the one list (`src/paper/math/pieces.ts`) set by the Typst this
// release carries, in the faces a paper is set in, and kept as Typst's own SVG. The build of
// the Paper module makes them (`paper/build.mjs`), so that what a reader is shown of a piece is
// what the piece prints. They travel with the module's files, fetched the first time a paper
// is opened. Nothing is drawn by hand, and the build stops where Typst says anything of a piece.
//
// Usage: node tools/math-pictures.mjs        (after the Paper module is built)
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { keyOf, wanted } from "../src/paper/math/pieces.ts";
import { LOOK_TABLES, lookKey, lookPage } from "../src/paper/tables/looks.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Why the pictures could not be made: the build says it and stops. */
export class PicturesError extends Error {}

/** The file of the pictures, beside the module's builds: one that the build of each leaves alone. */
export const picturesFile = (at = root) => path.join(at, "paper", "pkg", "math", "pictures.json");

/** The size of the letters the pictures are set in, in points: a picture's measures are of this size. */
export const SIZE = 11;

/** The colour of the mark that tells where the line of the text runs: no piece is of it. */
const MARK = "#123457";

// The faces of the Article template (`paper/templates/article.typ`), each line as high as its
// ink and no higher, on a page as large as what it holds.
const HEAD = [
  `#set text(font: "Libertinus Serif", size: ${SIZE}pt, top-edge: "bounds", bottom-edge: "bounds")`,
  '#show math.equation: set text(font: "Libertinus Math")',
  "#set page(width: auto, height: auto, margin: 0pt, fill: none)",
].join("\n");

/**
 * The pictures that are no notation (release 0.4.1, step 17b): a small table in each of the
 * four looks of a table's lines, for **Lines ▾** of the table's bar. Each has the name it is
 * kept under and what Typst sets.
 */
export function others() {
  return Object.entries(LOOK_TABLES).map(([look, table]) => ({
    key: lookKey(look),
    page: lookPage(table),
  }));
}

/** Every picture the build makes: those of the notation, then the others. */
export const everyPicture = () => [...wanted(), ...others()];

/** What a picture is kept under. */
const nameOf = (one) => one.key ?? keyOf(one.apart, one.text);

/**
 * The page of one picture. A piece in the line of the text is followed by a mark of no width
 * that stands on the line, from which the line's place in the picture is read. A picture
 * that is no notation is set as it stands, with a point of room so that a line on its edge
 * is whole.
 */
function pageOf(one) {
  if (one.page !== undefined) return `#page(margin: 1pt)[\n${one.page}\n]`;
  if (one.apart) return `#page[$ ${one.text} $]`;
  return `#page[$${one.text}$#box(width: 0pt, text(size: 1pt, fill: rgb("${MARK}"))[x])]`;
}

/** The document of some pictures: a page for each, in their order. */
export function documentOf(pictures) {
  return `${HEAD}\n${pictures.map(pageOf).join("\n")}\n`;
}

const number = (text) => Math.round(Number(text) * 1000) / 1000;
const VIEW = /^<svg viewBox="0 0 ([\d.]+) ([\d.]+)" width="[\d.]+pt" height="[\d.]+pt"/;
const MARKED = new RegExp(
  '<g transform="translate\\(([-\\d.]+)(?: ([-\\d.]+))?\\)"><g transform="matrix\\(1 0 0 -1 ([-\\d.]+) ([-\\d.]+)\\)">' +
    `<use xlink:href="#(g[0-9A-F]+)"[^>]*fill="${MARK}"[^>]*/></g></g>`,
);

/**
 * A picture from the page Typst set of it: its width and height in points, where the line of
 * the text runs in it (from its top; none for a piece set apart), and Typst's own SVG. The
 * SVG is Typst's as it stands, but for three things that change nothing of what is drawn: the
 * mark is taken out, the page's size in points is left to the measures given here, and each
 * glyph's long name is made a short one of the picture's own.
 */
export function pictureFrom(svg, apart) {
  const view = VIEW.exec(svg);
  if (view === null) throw new PicturesError("a page is not the SVG that is expected of Typst");
  let drawn = svg.replace(VIEW, '<svg viewBox="0 0 $1 $2"');
  let base = null;
  if (!apart) {
    const mark = MARKED.exec(drawn);
    if (mark === null) throw new PicturesError("a page has no mark of where its line runs");
    base = number(Number(mark[2] ?? 0) + Number(mark[4]));
    drawn = drawn.replace(mark[0], "");
    // The mark's glyph is no part of the picture.
    const glyph = new RegExp(`<symbol id="${mark[5]}"[^>]*>.*?</symbol>`, "s");
    if (!drawn.includes(`"#${mark[5]}"`)) drawn = drawn.replace(glyph, "");
  }
  if (drawn.includes(MARK)) throw new PicturesError("a picture still holds the mark of its line");
  drawn = drawn.replace(' xmlns:h5="http://www.w3.org/1999/xhtml"', "");
  // A glyph's name is a long one of Typst's making, written where it is drawn and where it is used.
  const names = [...drawn.matchAll(/<symbol id="(g[0-9A-F]{9,})"/g)].map((found) => found[1]);
  names.forEach((name, index) => {
    const short = `g${index.toString(36)}`;
    drawn = drawn
      .replaceAll(`"#${name}"`, `"#${short}"`)
      .replaceAll(`id="${name}"`, `id="${short}"`);
  });
  if (/"#?g[0-9A-F]{9,}"/.test(drawn)) {
    throw new PicturesError("a picture names a glyph that it does not hold");
  }
  return { w: number(view[1]), h: number(view[2]), base, svg: drawn };
}

/** The fonts a paper is set in: those of `paper/fonts/`, in the order of their names. */
function fonts(at) {
  const folder = path.join(at, "paper", "fonts");
  return fs
    .readdirSync(folder)
    .filter((name) => /\.(otf|ttf)$/.test(name))
    .sort()
    .map((name) => new Uint8Array(fs.readFileSync(path.join(folder, name))));
}

/**
 * Every picture the list wants (or those asked for), set by the module as it is built for
 * Node, which is the very Typst a browser runs. Throws a `PicturesError` where the module is
 * not built, where Typst says anything of the pictures (a mistake or a warning), or where a
 * page is missing.
 */
export function made(at = root, all = everyPicture()) {
  const built = path.join(at, "paper", "pkg", "node", "zemp_paper.js");
  if (!fs.existsSync(built)) {
    throw new PicturesError("the Paper module is not built: run `npm run build:paper` first");
  }
  const module = createRequire(import.meta.url)(built);
  const paper = new module.Paper("pictures.typ");
  for (const font of fonts(at)) paper.add_font(font);
  paper.put_text("pictures.typ", documentOf(all));
  const set = JSON.parse(paper.set());
  if (!set.ok || set.said.length > 0) {
    // What Typst said, with the piece it said it of: the page of a picture is a line of its own.
    const said = set.said.map((one) => {
      const picture = all[one.line - 1 - HEAD.split("\n").length];
      return `${one.severity}: ${one.message}${picture ? ` (of ${nameOf(picture)})` : ""}`;
    });
    throw new PicturesError(`Typst did not set the pictures cleanly: ${said.join("; ")}`);
  }
  if (set.pages.length !== all.length) {
    throw new PicturesError(`${all.length} pictures are wanted and Typst set ${set.pages.length}`);
  }
  const pictures = {};
  all.forEach((one, index) => {
    pictures[nameOf(one)] = pictureFrom(paper.page_svg(index), one.page !== undefined || one.apart);
  });
  paper.free();
  return { typst: module.typstVersion(), size: SIZE, pictures };
}

/** The pictures written to their file, a line of the file for each; the file's path and what it holds. */
export function written(at = root) {
  const { typst, size, pictures } = made(at);
  const file = picturesFile(at);
  const lines = Object.entries(pictures).map(
    ([key, picture]) => `${JSON.stringify(key)}:${JSON.stringify(picture)}`,
  );
  const text = `{"typst":${JSON.stringify(typst)},"size":${size},"pictures":{\n${lines.join(",\n")}\n}}\n`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return { file, count: lines.length, bytes: Buffer.byteLength(text) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const { file, count, bytes } = written();
    console.log(
      `The pictures of the notation are made: ${count} of them, ${bytes} bytes, in ${path.relative(root, file)}.`,
    );
  } catch (error) {
    if (!(error instanceof PicturesError)) throw error;
    console.error(`The pictures of the notation could not be made: ${error.message}.`);
    process.exit(1);
  }
}
