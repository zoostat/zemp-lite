// A test that runs Typst itself, under Node, so it is named `.node.test.ts`; it needs the
// Paper module built (`npm run build:paper`).
//
// The papers of the eight studies of the example projects (release 0.4.1, step 18a; open
// decision #433, as amended): each sets through the Article template, from its settings file
// and with the tables and figures its scripts wrote, with nothing said and no file missing,
// and reads no file but its study's own. That the tables and figures are what the engine
// writes is held by the routine's check of the studies (`tools/check-studies.mjs`).
//
// And every table typed in a study's paper is one of those the table's bar was tried on at
// step 17b (`src/paper/tables/studies.typ`), each to the letter: a study's table that the bar
// had not met would be a table it could spoil.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { travels } from "../../tools/studies-lib.mjs";
import { typedAt } from "../paper/tables/changes";
import { argumentsOf, codeClose } from "../paper/tables/scan";
import tried from "../paper/tables/studies.typ?raw";
import { ARTICLE, ARTICLE_TEXT, LIST, LIST_TEXT, MAIN, mainOf } from "../paper/template";

const root = new URL("../../", import.meta.url);
const at = (path: string) => fileURLToPath(new URL(path, root));
const STUDIES = "examples/studies";

/** The eight, by their folders. */
const NAMES = [
  "cholera",
  "engagement",
  "orings",
  "return-to-schooling",
  "star",
  "training",
  "two-drugs-for-sleep",
  "working-from-home",
];
const PAPER = "paper/paper.typ";
const SETTINGS = "paper/paper.yml";

/** Every file under a folder of the repository, by its path from it. */
function filesOf(folder: string, under = ""): string[] {
  return readdirSync(at(`${folder}/${under}`))
    .filter((name) => name !== ".DS_Store")
    .sort()
    .flatMap((name) => {
      const path = under === "" ? name : `${under}/${name}`;
      return statSync(at(`${folder}/${path}`)).isDirectory() ? filesOf(folder, path) : [path];
    });
}

interface Paper {
  add_font(bytes: Uint8Array): number;
  put_text(path: string, text: string): boolean;
  put_bytes(path: string, bytes: Uint8Array): boolean;
  set(): string;
  outline(): string;
}
interface Set {
  ok: boolean;
  pages: [number, number][];
  said: unknown[];
  missing: string[];
  read: string[];
}

function typst(): { Paper: new (main: string) => Paper } {
  const built = at("paper/pkg/node/zemp_paper.js");
  expect(existsSync(built), "the Paper module is not built: run `npm run build:paper` first").toBe(
    true,
  );
  return createRequire(import.meta.url)(built) as { Paper: new (main: string) => Paper };
}

/** A study's paper set as the app sets it: its files, the template, and the faces a paper is set in. */
function set(name: string): { told: Set; paper: Paper; files: string[] } {
  const folder = `${STUDIES}/${name}`;
  const paper = new (typst().Paper)(MAIN);
  for (const face of readdirSync(at("paper/fonts")).sort()) {
    if (/\.(otf|ttf)$/.test(face)) paper.add_font(readFileSync(at(`paper/fonts/${face}`)));
  }
  paper.put_text(MAIN, mainOf(PAPER, SETTINGS));
  paper.put_text(ARTICLE, ARTICLE_TEXT);
  paper.put_text(LIST, LIST_TEXT);
  // What the reader is given: not the prints kept for the routine, nor the words for the list.
  const files = filesOf(folder).filter(travels);
  for (const file of files) {
    const bytes = readFileSync(at(`${folder}/${file}`));
    if (/\.(svg|png|jpg|jpeg|gif|webp|pdf)$/i.test(file)) paper.put_bytes(file, bytes);
    else paper.put_text(file, bytes.toString("utf8"));
  }
  return { told: JSON.parse(paper.set()) as Set, paper, files };
}

/** The tables typed in a paper: each figure that holds a `table(` of its own, with its label. */
function typedTables(text: string): { written: string; read: boolean }[] {
  const found: { written: string; read: boolean }[] = [];
  for (const match of text.matchAll(/^[ \t]*#figure\(/gm)) {
    const hash = match.index + match[0].indexOf("#");
    const open = match.index + match[0].length - 1;
    const close = codeClose(text, open + 1, "(");
    expect(close, "a figure is not closed").toBeGreaterThan(open);
    // A table a script exports is a file the figure includes: it is not typed here.
    const items = argumentsOf(text, open + 1, close) ?? [];
    if (!items.some((item) => text.startsWith("table(", item.from))) continue;
    const lineEnd = text.indexOf("\n", close);
    found.push({
      written: text.slice(hash, lineEnd < 0 ? text.length : lineEnd),
      read: typedAt(text, hash + 2) !== null,
    });
  }
  return found;
}

describe("the eight studies of the example projects are here, each a whole project", () => {
  it("as eight folders, with no other", () => {
    const here = readdirSync(at(STUDIES)).filter((name) => name !== ".DS_Store");
    expect(here.sort()).toEqual(NAMES);
  });

  for (const name of NAMES) {
    it(`${name}: pinned to the engine this release carries, with its scripts, its paper, its references, its first page, and the prints of each script`, () => {
      const files = filesOf(`${STUDIES}/${name}`);
      const toml = readFileSync(at(`${STUDIES}/${name}/zeff.toml`), "utf8");
      expect(/^name = "([^"]*)"/m.exec(toml)?.[1]).toBe(name);
      expect(/^zeff = "([^"]*)"/m.exec(toml)?.[1]).toBe("0.11.0");
      for (const needed of ["README.md", "refs.bib", "zeff.toml", PAPER, SETTINGS]) {
        expect(files, needed).toContain(needed);
      }
      const scripts = files.filter((file) => /^scripts\/\d_[a-z_]+\.zeff$/.test(file));
      expect(scripts.length).toBeGreaterThanOrEqual(3);
      // Numbered from 1 with none left out, as a reader is to take them.
      expect(
        scripts.map((file) => Number(file.slice("scripts/".length, "scripts/".length + 1))),
      ).toEqual(scripts.map((_, index) => index + 1));
      for (const script of scripts) {
        const stem = script.slice("scripts/".length, -".zeff".length);
        expect(files).toContain(`expected/${stem}.stdout`);
        expect(files).toContain(`expected/${stem}.stderr`);
      }
      // Nothing but these: no cache of the engine's, no packed copy, no PDF, no hidden file.
      // From step 18b, the words the list of example projects shows for the study too.
      const kinds =
        /^(about\.json|README\.md|refs\.bib|zeff\.toml|data\/[^/]+\.(csv|zeff|dta)|scripts\/[^/]+\.zeff|output\/[^/]+\.(typ|svg)|paper\/paper\.(typ|yml)|expected\/[^/]+\.(stdout|stderr))$/;
      expect(files.filter((file) => !kinds.test(file))).toEqual([]);
      // Where the data come from, and by what licence they may be passed on, is said in the
      // study's first page, beside its data.
      const first = readFileSync(at(`${STUDIES}/${name}/README.md`), "utf8");
      expect(first).toMatch(/^# \S/);
      expect(first).toMatch(/^## The data$/m);
      expect(first).toMatch(/public domain|Creative Commons|CC0|CC BY/i);
    });
  }
});

describe("the paper of each study sets through the Article template", () => {
  for (const name of NAMES) {
    it(`${name}: with nothing said and no file missing, reading its own files alone`, () => {
      const { told, files } = set(name);
      expect(told.said, name).toEqual([]);
      expect(told.missing, name).toEqual([]);
      expect(told.ok).toBe(true);
      expect(told.pages.length).toBeGreaterThanOrEqual(3);
      // A4, upright, on its first page.
      expect(Math.round(told.pages[0]?.[0] ?? 0)).toBe(595);
      expect(Math.round(told.pages[0]?.[1] ?? 0)).toBe(842);
      const own = new Set([LIST, ARTICLE, ...files]);
      expect(told.read.filter((file) => !own.has(file))).toEqual([]);
      // Every table and figure its scripts write is used by the paper, and its references.
      for (const file of [PAPER, SETTINGS, "refs.bib"]) expect(told.read, file).toContain(file);
    });
  }
});

describe("every table typed in a study's paper is one the table's bar was tried on", () => {
  const all = NAMES.map((name) => ({
    name,
    tables: typedTables(readFileSync(at(`${STUDIES}/${name}/${PAPER}`), "utf8")),
  }));

  it("six papers hold one each, which the bar reads", () => {
    expect(
      all.filter((one) => one.tables.length > 0).map((one) => [one.name, one.tables.length]),
    ).toEqual([
      ["cholera", 1],
      ["engagement", 1],
      ["orings", 1],
      ["star", 1],
      ["two-drugs-for-sleep", 1],
      ["working-from-home", 1],
    ]);
    for (const one of all) for (const table of one.tables) expect(table.read, one.name).toBe(true);
  });

  it("each stands in the tables of step 17b to the letter, and those hold no other", () => {
    const written = all.flatMap((one) => one.tables.map((table) => table.written));
    for (const table of written) expect(tried.includes(table), table).toBe(true);
    expect(
      typedTables(tried)
        .map((table) => table.written)
        .sort(),
    ).toEqual([...written].sort());
  });
});
