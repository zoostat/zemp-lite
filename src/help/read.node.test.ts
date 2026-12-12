// The reader of a help page (release 0.2.1, step 10a), held on every page the engine has: the
// names of the catalogue through `help` and every code through `explainPage`, asked of the
// worker as it is built for the browser (`npm run build:worker`). For each page the words of
// what was read, in order, are the words of the print: none lost, none added, none moved.
//
// A name with two functions has a page for each, which the engine prints one at a time, asked
// for by what the function is called on (`summary of a frame`; Zeff 0.10.0); for the bare name
// it prints a chooser of the two, which the reader keeps as printed.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { HelpIndex } from "../engine/messages";
import { askedFor, formsOf, severalOf } from "./forms";
import {
  outlineOf,
  pieces,
  readPage,
  seeAlsoOf,
  wordsOf,
  wordsOfPrint,
  type Block,
  type HelpDoc,
} from "./read";

const at = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const kept = (name: string) => readFileSync(at(`tests/scripts/${name}`), "utf8");

interface Built {
  Project: new (name: string) => { help(name: string): string };
  explainPage(code: string): string;
  helpIndex(): string;
}

/** The engine, as the worker is built for Node beside the browser's. */
function engine(): Built {
  const built = at("worker/pkg/node/zemp_worker.js");
  if (!existsSync(built)) throw new Error("the worker is not built: run `npm run build:worker`");
  (globalThis as Record<string, unknown>)["zeffHost"] = { event() {}, cancelled: () => false };
  return createRequire(import.meta.url)(built) as Built;
}

/** Every name of the catalogue, once. */
function names(): string[] {
  const rows = readFileSync(at("docs/spec/zeff_functions.csv"), "utf8").split("\n").slice(1);
  const all = rows.flatMap((row) => /^\d+,([^,]+),/.exec(row)?.[1] ?? []);
  return [...new Set(all)].sort();
}

/**
 * The pages of Zeff 0.10.0: the 601 names of the catalogue, each with a page or the line that
 * says when it arrives, the nine names of two functions counted once for each function (19).
 */
const PAGES = 611;
/** What the two pages of `summary` name under See also. */
const SEE_FRAME = ["mean", "sd", "describe"];
const SEE_RESULT = ["estimates", "export", "reg"];

const blocksOf = (doc: HelpDoc): Block[] =>
  doc.entries.flatMap((entry) => entry.sections.flatMap((section) => section.blocks));

describe("the reader of a help page, on every page of the engine", () => {
  const built = engine();
  const project = new built.Project("pages");
  const index = JSON.parse(built.helpIndex()) as HelpIndex;
  const several = severalOf(index);
  const print = (asked: string) =>
    (JSON.parse(project.help(asked)) as { page: string | null }).page;
  // What the engine is asked for each page: a name, or one function of a name that has two.
  const pages = names()
    .flatMap((name): { name: string; asked: string; of: string | null }[] =>
      several.has(name)
        ? formsOf(index, name).map((one) => ({
            name,
            asked: askedFor(one),
            of: one.function.called,
          }))
        : [{ name, asked: name, of: null }],
    )
    .flatMap((one) => {
      const page = print(one.asked);
      return page === null ? [] : [{ ...one, page }];
    });
  // What it prints for the bare name of two functions: a chooser of them.
  const choosers = [...several].sort().map((name) => ({ name, page: print(name) ?? "" }));
  const codes = ["W", "Z"].flatMap((letter) =>
    Array.from({ length: 10000 }, (_, n) => `${letter}${String(n).padStart(4, "0")}`).flatMap(
      (code) => {
        const found = JSON.parse(built.explainPage(code)) as { page?: { text: string } };
        return found.page === undefined ? [] : [{ name: code, page: found.page.text }];
      },
    ),
  );

  it("has the pages to read: the catalogue's functions and the engine's codes", () => {
    expect(pages.length).toBeGreaterThanOrEqual(PAGES);
    expect(codes.length).toBeGreaterThanOrEqual(154);
    // Each of the nine names of two functions has a page for each function, and a chooser.
    expect(choosers.map((one) => one.name)).toEqual([
      "append",
      "boxplot",
      "density",
      "histogram",
      "max",
      "min",
      "plot",
      "quantile",
      "summary",
    ]);
    expect(pages.filter((one) => one.of !== null)).toHaveLength(19);
  });

  it("is given the kept pages as the worker gives them", () => {
    for (const [asked, file] of [
      ["add", "help-add.txt"],
      ["summary of a frame", "help-summary-of-a-frame.txt"],
      ["summary of a result", "help-summary-of-a-result.txt"],
    ] as const) {
      expect(pages.find((one) => one.asked === asked)?.page, asked).toBe(kept(file));
    }
    expect(choosers.find((one) => one.name === "summary")?.page).toBe(kept("help-summary.txt"));
    expect(codes.find((one) => one.name === "W0201")?.page).toBe(kept("explain-W0201.txt"));
  });

  it("knows the shape of every page", () => {
    const unknown = [...pages, ...codes].filter((one) => readPage(one.page).plain !== null);
    expect(unknown.map((one) => ("asked" in one ? one.asked : one.name))).toEqual([]);
  });

  it("keeps the engine's chooser of a name with two functions as printed", () => {
    // The Help place sets its own chooser from the index in its place (`chooserPage`).
    for (const one of choosers) {
      expect(one.page, one.name).toMatch(
        new RegExp(
          `^${one.name} is (two|three) functions\\. Choose one by what it is called on\\.\n`,
        ),
      );
      const doc = readPage(one.page);
      expect(doc.plain, one.name).toBe(one.page);
      expect(doc.entries, one.name).toEqual([]);
      // It names each function's page by the words the index gives for it.
      for (const form of formsOf(index, one.name)) {
        expect(one.page, one.name).toContain(`its page: zeff help ${askedFor(form)}\n`);
      }
    }
  });

  it("loses, adds and moves no word of any page", () => {
    for (const one of [...pages, ...codes]) {
      expect(wordsOf(readPage(one.page)), one.name).toEqual(wordsOfPrint(one.page));
    }
  });

  it("reads each function's first line, and each code's", () => {
    for (const one of pages) {
      const doc = readPage(one.page);
      // A function that arrives with a later release has a line, and no page yet.
      if (doc.entries.length === 0) {
        expect(doc.notes.map((note) => note.text).join("\n"), one.name).toBe(one.page.trimEnd());
        continue;
      }
      // One function to a page, from Zeff 0.10.0.
      expect(doc.entries, one.asked).toHaveLength(1);
      for (const entry of doc.entries) {
        expect(entry.name, one.asked).toBe(one.name);
        // The first line says what the function is called on where its name has two.
        expect(entry.of, one.asked).toBe(one.of);
        expect(entry.does, one.name).not.toBe("");
        expect(entry.facts, one.name).toHaveLength(5);
        expect(
          entry.sections.map((section) => section.heading),
          one.name,
        ).toContain("USAGE");
      }
    }
    for (const one of codes) {
      const doc = readPage(one.page);
      expect(doc.entries.map((entry) => entry.name)).toEqual([one.name]);
      expect(doc.entries[0]?.facts).toEqual([]);
      expect(doc.entries[0]?.sections.map((section) => section.heading)).toEqual([
        "MEANING",
        "COMMON CAUSES",
        "EXAMPLE",
        "FIX",
      ]);
    }
  });

  it("reads each section as what its heading promises", () => {
    const by = (kind: Block["kind"]) =>
      pages.flatMap((one) => blocksOf(readPage(one.page)).filter((block) => block.kind === kind));
    // Nothing of a function's page is left as printed for want of a shape.
    expect(by("printed")).toEqual([]);
    for (const block of by("arguments")) {
      if (block.kind !== "arguments") continue;
      for (const row of block.rows) {
        expect(row.name).toMatch(/^(\.\.\.|[a-z_][a-z0-9_]*:?)$/);
        expect(row.type).not.toBe("");
      }
    }
    for (const block of by("names")) {
      if (block.kind === "names") expect(block.names.length).toBeGreaterThan(0);
    }
    for (const block of by("table")) {
      if (block.kind !== "table") continue;
      expect(block.head).toEqual(["Zeff", "R", "Stata"]);
      for (const row of block.rows) expect(row).toHaveLength(3);
    }
    // Each function has its usage, one statement however many lines the print gave it.
    const functions = pages.flatMap((one) => readPage(one.page).entries);
    expect(by("usage")).toHaveLength(functions.length);
  });

  it("reads the references one by one, each from the line the engine begins it on", () => {
    // Zeff 0.10.0 prints each reference from a line of its own at the section's edge, four
    // spaces in, and sets its further lines in under it: the print itself says where one
    // ends and the next begins, and the reader guesses at nothing.
    let sections = 0;
    let references = 0;
    for (const one of pages) {
      const lines = one.page.split("\n");
      const head = lines.indexOf("REFERENCES");
      const read = blocksOf(readPage(one.page)).filter((block) => block.kind === "references");
      if (head < 0) {
        expect(read, one.asked).toEqual([]);
        continue;
      }
      const printed: string[] = [];
      for (const line of lines.slice(head + 1)) {
        if (line === "") break;
        if (/^ {4}\S/.test(line)) printed.push(line.trim());
        else printed[printed.length - 1] += ` ${line.trim()}`;
      }
      expect(read, one.asked).toEqual([{ kind: "references", items: printed }]);
      expect(printed.length, one.asked).toBeGreaterThan(0);
      // Among them works that open with no author and a year (a standard, by its number),
      // which no rule of how a reference opens would have told apart.
      sections += 1;
      references += printed.length;
    }
    expect(sections).toBeGreaterThanOrEqual(135);
    expect(references).toBeGreaterThanOrEqual(270);
  });
});

describe("the reader of a help page, on the kept pages", () => {
  const frame = kept("help-summary-of-a-frame.txt");
  const result = kept("help-summary-of-a-result.txt");

  it("reads the page of one function of a name that has two, with what it is called on", () => {
    for (const [page, of, home] of [
      [frame, "of a frame", "data"],
      [result, "of a result", "results"],
    ] as const) {
      const doc = readPage(page);
      expect(doc.plain).toBeNull();
      expect(doc.entries.map((entry) => `${entry.name} · ${entry.of} · ${entry.facts[0]}`)).toEqual(
        [`summary · ${of} · ${home}`],
      );
      expect(doc.entries[0]?.line).toBe(0);
      expect(doc.entries[0]?.sections[0]?.title).toBe("In brief");
      expect(doc.entries[0]?.sections.map((section) => section.title)).toContain("Usage");
      for (const section of doc.entries[0]?.sections ?? []) {
        expect(page.split("\n")[section.line]).toBe(section.heading);
      }
    }
  });

  it("reads the functions of a print that holds two, one after the other", () => {
    // No print of Zeff 0.10.0 holds two (until then `zeff help summary` did): the reader
    // still reads one that does, each function with its own sections.
    const both = `${frame}\n${result}`;
    const doc = readPage(both);
    expect(doc.entries.map((entry) => `${entry.name} · ${entry.facts[0]}`)).toEqual([
      "summary · data",
      "summary · results",
    ]);
    for (const entry of doc.entries) {
      for (const section of entry.sections) {
        expect(both.split("\n")[section.line]).toBe(section.heading);
      }
    }
    expect(wordsOf(doc)).toEqual(wordsOfPrint(both));
  });

  it("gives the outline: the sections, each function named over its own where there are two", () => {
    const outline = outlineOf(readPage(`${frame}\n${result}`));
    expect(outline.filter((one) => one.entry).map((one) => one.title)).toEqual([
      "summary · data",
      "summary · results",
    ]);
    expect(outline[0]).toEqual({ title: "summary · data", line: 0, entry: true });
    expect(outline[1]?.title).toBe("In brief");
    // A page of one function names no function in its outline, and keeps a name's own capitals.
    for (const page of [kept("help-add.txt"), frame, result]) {
      expect(outlineOf(readPage(page)).every((item) => !item.entry)).toBe(true);
    }
    const one = outlineOf(readPage(kept("help-add.txt")));
    expect(one.map((item) => item.title)).toContain("Coming from R or Stata");
    expect(outlineOf(readPage("no such page"))).toEqual([]);
    // The engine's chooser of a name with two functions has no outline.
    expect(outlineOf(readPage(kept("help-summary.txt")))).toEqual([]);
  });

  it("gives the names under See also, in the page's order and each once", () => {
    expect(seeAlsoOf(readPage(kept("help-add.txt")))).toEqual([
      "update",
      "select",
      "rename",
      "aggregate",
    ]);
    expect(seeAlsoOf(readPage(frame))).toEqual(SEE_FRAME);
    expect(seeAlsoOf(readPage(result))).toEqual(SEE_RESULT);
    // A print of two functions: those of the first, then those of the second.
    expect(seeAlsoOf(readPage(`${frame}\n${result}`))).toEqual([...SEE_FRAME, ...SEE_RESULT]);
    // A page with no such section, and what is no page.
    const page = readPage(kept("help-add.txt"));
    const without = {
      ...page,
      entries: page.entries.map((entry) => ({
        ...entry,
        sections: entry.sections.filter((section) => section.heading !== "SEE ALSO"),
      })),
    };
    expect(seeAlsoOf(without)).toEqual([]);
    expect(seeAlsoOf(readPage("no such page"))).toEqual([]);
  });

  it("reads every kind of part of a function's page", () => {
    const [entry] = readPage(kept("help-add.txt")).entries;
    const kinds = (heading: string) =>
      entry?.sections
        .find((section) => section.heading === heading)
        ?.blocks.map((block) => block.kind);
    expect(kinds("IN BRIEF")).toEqual(["list"]);
    expect(kinds("DETAILS")).toEqual(["subheading", "paragraph", "subheading", "paragraph"]);
    expect(kinds("A COMMON MISTAKE")).toEqual(["paragraph", "example", "paragraph"]);
    expect(kinds("COMING FROM R OR STATA")).toEqual(["paragraph", "table", "paragraph"]);
    // Another function of the name, to come: said after this one's sections.
    expect(entry?.notes.map((note) => note.text.slice(0, 13))).toEqual(["Another `add`"]);
  });

  it("reads a code's page: what it means, its causes as a list, an example, the fix", () => {
    const doc = readPage(kept("explain-W0201.txt"));
    const [entry] = doc.entries;
    expect(entry?.name).toBe("W0201");
    expect(entry?.sections.map((section) => section.title)).toEqual([
      "Meaning",
      "Common causes",
      "Example",
      "Fix",
    ]);
    expect(entry?.sections[1]?.blocks[0]?.kind).toBe("list");
    expect(entry?.sections[2]?.blocks[0]?.kind).toBe("example");
  });

  it("gives the engine's sentence for a name it has not as a line of its own", () => {
    const said = kept("help-nosuch.stderr").trimEnd();
    const doc = readPage(said);
    expect(doc.plain).toBeNull();
    expect(doc.entries).toEqual([]);
    expect(doc.notes.map((note) => note.text)).toEqual(said.split("\n"));
  });

  it("keeps as printed a page it does not know, a package's list among them", () => {
    const list =
      "regress · tier 2 · 2 of 10 functions\n\n  reg     Linear regression\n  ivreg   Two-stage least squares\n";
    expect(readPage(list)).toEqual({ entries: [], notes: [], plain: list });
    expect(readPage("").plain).toBe("");
  });
});

describe("a line of prose in its pieces", () => {
  it("sets code apart, a function named as a call, and a code", () => {
    expect(
      pieces("as the base unless `base()` names another, `exper^2` is computed (W1001)."),
    ).toEqual([
      { kind: "text", text: "as the base unless " },
      { kind: "call", text: "base()", name: "base" },
      { kind: "text", text: " names another, " },
      { kind: "code", text: "exper^2" },
      { kind: "text", text: " is computed (" },
      { kind: "coded", text: "W1001" },
      { kind: "text", text: ")." },
    ]);
  });

  it("sets a title apart in a reference alone, where an asterisk is the print's mark", () => {
    expect(pieces("(2004). *Econometric Theory and Methods*. Oxford.", true)).toEqual([
      { kind: "text", text: "(2004). " },
      { kind: "title", text: "Econometric Theory and Methods" },
      { kind: "text", text: ". Oxford." },
    ]);
    expect(pieces("acos(x) * 180 / PI and x * 2")).toEqual([
      { kind: "text", text: "acos(x) * 180 / PI and x * 2" },
    ]);
  });

  it("gives a line whose backticks do not pair as it is", () => {
    expect(pieces("local xs `xs' 4")).toEqual([{ kind: "text", text: "local xs `xs' 4" }]);
  });

  it("keeps every character but the marks", () => {
    const line = "With `fe:` the effects (Z0802), as `r_squared()` gives.";
    expect(
      pieces(line)
        .map((piece) => piece.text)
        .join(""),
    ).toBe(line.replaceAll("`", ""));
  });
});
