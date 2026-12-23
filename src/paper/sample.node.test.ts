// A test that runs the engine and Typst themselves, under Node, so it is named
// `.node.test.ts`; it needs both built (`npm run build:worker`, `npm run build:paper`).
//
// The sample paper of the Scratch project (release 0.3, step 15c): the table and the figure
// kept with it are, byte for byte, what its script writes when the engine runs it; and the
// paper sets, with those two files and the fonts the page carries, with nothing said: from
// release 0.4, step 20, by the Article template from its settings file, to two pages. With
// `ZEMP_KEEP_SAMPLE_PAPER=1` the two files are written afresh from the engine.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { exportsOf } from "./exports";
import { entriesOf, labelsOf, named } from "./references";
import { SAMPLE } from "./sample";
import { ARTICLE, ARTICLE_TEXT, LIST, LIST_TEXT, MAIN, mainOf } from "./template";

const root = new URL("../../", import.meta.url);
const at = (path: string) => fileURLToPath(new URL(path, root));
const read = (path: string) => readFileSync(at(path));
const SCRIPT = "scripts/paper.zeff";
const WRITTEN = ["output/returns.typ", "output/schooling.svg"];

interface Project {
  add_file(path: string, bytes: Uint8Array): boolean;
  run(script: string, text: string, deviceBytes: number): string;
  file(path: string): Uint8Array | undefined;
}
interface Paper {
  add_font(bytes: Uint8Array): number;
  put_text(path: string, text: string): boolean;
  put_bytes(path: string, bytes: Uint8Array): boolean;
  set(): string;
  outline(): string;
}

function engine(): { Project: new (name: string) => Project } {
  const built = at("worker/pkg/node/zemp_worker.js");
  expect(existsSync(built), "the worker is not built: run `npm run build:worker` first").toBe(true);
  (globalThis as { zeffHost?: unknown }).zeffHost = { event() {}, cancelled: () => false };
  return createRequire(import.meta.url)(built) as { Project: new (name: string) => Project };
}

function typst(): { Paper: new (main: string) => Paper } {
  const built = at("paper/pkg/node/zemp_paper.js");
  expect(existsSync(built), "the Paper module is not built: run `npm run build:paper` first").toBe(
    true,
  );
  return createRequire(import.meta.url)(built) as { Paper: new (main: string) => Paper };
}

describe("the sample paper of the Scratch project", () => {
  it("has a script that exports its table and its figure, and nothing else", () => {
    expect(exportsOf(read(`examples/scratch/${SCRIPT}`).toString("utf8"))).toEqual(WRITTEN);
  });

  it("keeps the table and the figure its script writes, byte for byte as the engine writes them", () => {
    const project = new (engine().Project)("scratch");
    project.add_file("zeff.toml", read("examples/scratch/zeff.toml"));
    const text = read(`examples/scratch/${SCRIPT}`).toString("utf8");
    project.add_file(SCRIPT, new TextEncoder().encode(text));
    const done = JSON.parse(project.run(SCRIPT, text, 0)) as {
      exit_code: number;
      stderr: string;
      written: string[];
    };
    expect(done.exit_code, done.stderr).toBe(0);
    expect(done.written).toEqual(WRITTEN);
    for (const path of WRITTEN) {
      const written = project.file(path);
      expect(written, path).toBeDefined();
      if (process.env["ZEMP_KEEP_SAMPLE_PAPER"] === "1") {
        writeFileSync(at(`examples/scratch/${path}`), written as Uint8Array);
      }
      expect(
        Buffer.from(written as Uint8Array).equals(read(`examples/scratch/${path}`)),
        path,
      ).toBe(true);
    }
  });

  it("sets by the Article template from its settings file with nothing said, reading its table and its figure and no other file", () => {
    const paper = new (typst().Paper)(MAIN);
    for (const name of readdirSync(at("paper/fonts")).sort()) {
      if (/\.(otf|ttf)$/.test(name)) paper.add_font(read(`paper/fonts/${name}`));
    }
    const PAPER = "paper/paper.typ";
    const SETTINGS = "paper/paper.yml";
    const REFERENCES = "refs.bib";
    paper.put_text(MAIN, mainOf(PAPER, SETTINGS));
    paper.put_text(ARTICLE, ARTICLE_TEXT);
    paper.put_text(LIST, LIST_TEXT);
    paper.put_text(PAPER, read(`examples/scratch/${PAPER}`).toString("utf8"));
    paper.put_text(SETTINGS, read(`examples/scratch/${SETTINGS}`).toString("utf8"));
    paper.put_text(REFERENCES, read(`examples/scratch/${REFERENCES}`).toString("utf8"));
    paper.put_text(
      "output/returns.typ",
      read("examples/scratch/output/returns.typ").toString("utf8"),
    );
    paper.put_bytes("output/schooling.svg", read("examples/scratch/output/schooling.svg"));
    const set = JSON.parse(paper.set()) as {
      ok: boolean;
      pages: [number, number][];
      said: unknown[];
      missing: string[];
      read: string[];
    };
    expect(set.ok).toBe(true);
    expect(set.said).toEqual([]);
    expect(set.missing).toEqual([]);
    expect(set.read).toEqual([LIST, ARTICLE, ...WRITTEN, PAPER, SETTINGS, REFERENCES].sort());
    // Two pages of A4: the title, the abstract and the figure on the first, the table on
    // the second.
    expect(set.pages).toHaveLength(2);
    expect(Math.round(set.pages[0]?.[0] ?? 0)).toBe(595);
    const outline = JSON.parse(paper.outline()) as {
      headings: { text: string; page: number }[];
      figures: { kind: string; page: number }[];
    };
    expect(outline.headings.map((one) => [one.text, one.page])).toEqual([
      ["Introduction", 0],
      ["The estimates", 0],
      // The list of the two works it cites, set by the template at its end (step 21).
      ["References", 1],
    ]);
    expect(outline.figures.map((one) => [one.kind, one.page])).toEqual([
      ["image", 0],
      ["table", 1],
    ]);
  });

  it("holds only its writing, its title and its page in its settings file", () => {
    const writing = read("examples/scratch/paper/paper.typ").toString("utf8");
    expect(writing).not.toMatch(/#(import|show|set)\b/);
    const settings = read("examples/scratch/paper/paper.yml").toString("utf8");
    expect(settings).toContain("\ntitle: What a year of schooling adds to the wage\n");
    expect(settings).toContain("\ntemplate: article\n");
    expect(settings).toMatch(/\npaper: a4\b/);
  });

  it("cites two works from its file of references, and refers to its figure and its table by their labels", () => {
    const writing = read("examples/scratch/paper/paper.typ").toString("utf8");
    const settings = read("examples/scratch/paper/paper.yml").toString("utf8");
    const works = entriesOf(read("examples/scratch/refs.bib").toString("utf8"));
    expect(settings).toContain("\nbibliography: ../refs.bib\n");
    expect(works.map((one) => [one.key, named(one)])).toEqual([
      ["mincer1974", "Mincer (1974)"],
      ["card2001", "Card (2001)"],
    ]);
    for (const work of works) expect(writing).toContain(`@${work.key}`);
    expect(labelsOf(writing)).toEqual(["fig-schooling", "tbl-returns"]);
    expect(writing).toContain("@fig-schooling shows");
    expect(writing).toContain("@tbl-returns gives");
    // And the file is among those a first visitor is given.
    expect(SAMPLE.map((file) => file.path)).toContain("refs.bib");
  });
});
