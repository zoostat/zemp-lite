// A help page set from its parts (release 0.5, step 11; open decision #388), held on every
// page the carried engine has: every word of every part the engine gives is on the page
// Help sets, a function's page stands in the order ruled (the plan's question 1), and its
// examples are those of the page's data, in its order. The engine is the worker as it is
// built for Node, with the files of its build (`tools/help-lib.mjs`).
import { describe, expect, it } from "vitest";
import { docOf, setOf } from "./parts";
import { outlineOf, pieces, seeAlsoOf, type Block, type HelpDoc } from "./read";
import type { HelpRecord } from "./record";
import { everyRecord, ownRecord } from "../../tools/help-lib.mjs";

/** The order ruled for a function's page: In brief leads, See also closes. */
const ORDER = [
  "In brief",
  "Usage",
  "Example",
  "Options",
  "Result",
  "How it works",
  "Missing values",
  "Details",
  "Messages",
  "From R and Stata",
  "Accuracy",
  "Next steps",
  "More examples",
  "References",
  "See also",
];

/** Every text a page shows, each on a line of its own. */
function shownBy(doc: HelpDoc): string {
  const said: string[] = [];
  const blocks = (all: Block[]) => {
    for (const block of all) {
      switch (block.kind) {
        case "usage":
          said.push(block.code);
          break;
        case "arguments":
          for (const row of block.rows) said.push(row.name, row.type, row.standing ?? "", row.text);
          break;
        case "codes":
          for (const row of block.rows) said.push(row.key, row.text);
          break;
        case "answers":
          for (const group of block.groups) said.push(group.label, ...group.names);
          break;
        case "references":
        case "list":
          said.push(...block.items);
          break;
        case "names":
          said.push(...block.names);
          break;
        case "example":
          for (const one of block.examples) said.push(one.caption ?? "", ...one.code, ...one.kept);
          break;
        case "paragraph":
        case "subheading":
          said.push(block.text);
          break;
        case "table":
          for (const row of [block.head, ...block.rows]) said.push(...row);
          break;
        case "uses":
          for (const row of block.rows) {
            said.push(row.name, row.on ?? "", row.text);
            for (const option of row.options) said.push(option.name, option.text);
          }
          break;
        case "links":
          said.push(...block.items.map((item) => item.label));
          break;
      }
    }
  };
  for (const note of doc.notes) said.push(note.text);
  for (const entry of doc.entries) {
    said.push(entry.name, entry.of ?? "", entry.does, ...entry.facts);
    for (const section of entry.sections) blocks(section.blocks);
    for (const note of entry.notes) said.push(note.text);
  }
  return said.join("\n");
}

/**
 * The parts of a page Help knowingly does not show: a code's kind, its link and its page
 * in other forms; the file names of a method and of a page of the language, the words a
 * page is found by, and the page's own text.
 */
const LEFT = new Set(["kind", "link", "text", "markdown", "slug", "topic_slug", "words"]);
/**
 * And inside a part: the kind of a block of prose, which is no word of the page, and how an
 * argument of the project's own function is given, which its usage says.
 */
const WITHIN = new Set(["kind", "given"]);

/** Every text of a record's parts, by the member it is in. */
function leaves(value: unknown, member = "", top = true): { member: string; text: string }[] {
  if (typeof value === "string") return value === "" ? [] : [{ member, text: value }];
  if (Array.isArray(value)) return value.flatMap((one) => leaves(one, member, false));
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([name, one]) =>
    (top ? LEFT : WITHIN).has(name) ? [] : leaves(one, name, false),
  );
}

describe("a page set from its parts, on every page of the engine", () => {
  const found = everyRecord();
  const records = found.flatMap((one) => (one.record === null ? [] : [one.record]));
  const kind = <Kind extends HelpRecord["kind"]>(wanted: Kind) =>
    records.filter((one): one is Extract<HelpRecord, { kind: Kind }> => one.kind === wanted);
  const pageOf = (record: HelpRecord): HelpDoc => {
    const doc = docOf(record);
    if (doc === null) throw new Error(`${record.name} has no page of its own`);
    return doc;
  };

  it("shows every word of every part of a function's, a dataset's and a code's page", () => {
    const lost: string[] = [];
    for (const record of [...kind("function"), ...kind("dataset"), ...kind("code")]) {
      const shown = shownBy(pageOf(record));
      for (const leaf of leaves(record.page)) {
        // The accuracy's class opens its sentence with a capital; a dataset's unit and
        // values stand in what the page says of the variable.
        const text = leaf.member === "class" ? leaf.text.slice(1) : leaf.text;
        // A code's example is given as lines, a statement after its prompt.
        const word = leaf.member === "example" && text.startsWith("> ") ? text.slice(2) : text;
        if (!shown.includes(word)) lost.push(`${record.name}, ${leaf.member}: ${word}`);
      }
    }
    expect(lost.slice(0, 10), lost.slice(0, 10).join("\n")).toEqual([]);
  });

  it("shows every word of a method's page and of a page of the language", () => {
    const lost: string[] = [];
    for (const record of [...kind("method"), ...kind("language_page")]) {
      const shown = shownBy(pageOf(record));
      for (const leaf of leaves(record.page)) {
        // A method's topic stands among its facts, after the word that says what it is.
        if (!shown.includes(leaf.text)) lost.push(`${record.name}, ${leaf.member}: ${leaf.text}`);
      }
    }
    expect(lost.slice(0, 10), lost.slice(0, 10).join("\n")).toEqual([]);
  });

  it("sets every function's page in the order ruled, with the parts every page has", () => {
    const functions = kind("function");
    expect(functions.length).toBeGreaterThanOrEqual(286);
    const seen = new Set<string>();
    for (const record of functions) {
      const titles = outlineOf(pageOf(record)).map((item) => item.title);
      // Each is one of the order's, and they stand as the order has them.
      expect(
        titles.map((title) => ORDER.indexOf(title)),
        record.name,
      ).toEqual([...titles.map((title) => ORDER.indexOf(title))].sort((a, b) => a - b));
      expect(
        titles.every((title) => ORDER.includes(title)),
        record.name,
      ).toBe(true);
      for (const always of ["Usage", "Example", "Accuracy", "See also"]) {
        expect(titles, record.name).toContain(always);
      }
      // Usage is the first section but for In brief, and the example follows it.
      const from = titles[0] === "In brief" ? 1 : 0;
      expect(titles.slice(from, from + 2), record.name).toEqual(["Usage", "Example"]);
      for (const title of titles) seen.add(title);
    }
    // Every section of the order stands on some page of the engine.
    expect([...seen].sort()).toEqual([...ORDER].sort());
  });

  it("gives a page its examples from its data: the first under Example, the others after it", () => {
    let examples = 0;
    for (const record of kind("function")) {
      const blocks = pageOf(record)
        .entries.flatMap((entry) => entry.sections)
        .flatMap((section) => section.blocks)
        .flatMap((block) => (block.kind === "example" && block.chained ? [block] : []));
      const set = blocks.flatMap((block) => block.examples);
      expect(set, record.name).toEqual(
        record.page.examples.map((one) => ({
          caption: one.caption,
          code: one.code,
          kept: one.output,
        })),
      );
      expect(blocks[0]?.examples, record.name).toHaveLength(1);
      // Every example of a function's page says what it shows.
      for (const one of set) expect(one.caption, record.name).not.toBeNull();
      examples += set.length;
    }
    expect(examples).toBeGreaterThanOrEqual(1250);
  });

  it("gives each option its type and, where the page names one, what it is when left out", () => {
    let standing = 0;
    for (const record of kind("function")) {
      const rows = pageOf(record)
        .entries.flatMap((entry) => entry.sections)
        .flatMap((section) => section.blocks)
        .flatMap((block) => (block.kind === "arguments" ? block.rows : []));
      expect(rows.length, record.name).toBe(record.page.arguments.length);
      for (const row of rows) {
        expect(row.name, record.name).toMatch(/^(\.\.\.|[a-z_][a-z0-9_]*:?)$/);
        expect(row.type, record.name).not.toBe("");
        if (row.standing !== null) {
          expect(row.name.endsWith(":"), `${record.name} ${row.name}`).toBe(true);
          standing += 1;
        }
      }
    }
    expect(standing).toBeGreaterThan(150);
  });

  it("sets a table of R and Stata under three heads, and each reference as one item", () => {
    let tables = 0;
    let references = 0;
    for (const record of kind("function")) {
      const blocks = pageOf(record)
        .entries.flatMap((entry) => entry.sections)
        .flatMap((section) => section.blocks);
      for (const block of blocks) {
        if (block.kind === "table") {
          expect(block.head, record.name).toEqual(["Zeff", "R", "Stata"]);
          for (const row of block.rows) expect(row, record.name).toHaveLength(3);
          tables += 1;
        }
        if (block.kind === "references") {
          expect(block.items, record.name).toEqual(record.page.references);
          references += block.items.length;
        }
      }
      expect(seeAlsoOf(pageOf(record)), record.name).toEqual([...new Set(record.page.see_also)]);
    }
    expect(tables).toBeGreaterThanOrEqual(280);
    expect(references).toBeGreaterThanOrEqual(270);
  });

  it("sets each code's page as its meaning, its causes, its example and the fix, an illustration", () => {
    const codes = kind("code");
    expect(codes.length).toBeGreaterThanOrEqual(154);
    for (const record of codes) {
      const found = setOf(record);
      expect(found.kind === "doc" && found.illustrated, record.name).toBe(true);
      const doc = pageOf(record);
      expect(doc.entries.map((entry) => entry.name)).toEqual([record.page.code]);
      expect(doc.entries[0]?.facts).toEqual([]);
      expect(
        outlineOf(doc).map((item) => item.title),
        record.name,
      ).toEqual(["Meaning", "Common causes", "Example", "Fix"]);
      // The lines of its example, each a statement typed or a line printed, none lost.
      const lines = doc.entries[0]?.sections
        .flatMap((section) => section.blocks)
        .flatMap((block) => (block.kind === "example" ? block.examples : []))
        .flatMap((one) => [...one.code.map((line) => `> ${line}`), ...one.kept]);
      expect(lines, record.name).toEqual(record.page.example);
    }
  });

  it("sets each dataset's page with its facts and a row for each variable", () => {
    const datasets = kind("dataset");
    expect(datasets.map((one) => one.page.name).sort()).toEqual([
      "engagement",
      "firms",
      "sleep",
      "staff",
      "wages",
    ]);
    for (const record of datasets) {
      const doc = pageOf(record);
      expect(doc.entries[0]?.facts[0]).toBe("datasets");
      const rows = doc.entries[0]?.sections
        .flatMap((section) => section.blocks)
        .flatMap((block) => (block.kind === "arguments" ? block.rows : []));
      expect(
        rows?.map((row) => row.name),
        record.name,
      ).toEqual(record.page.format.map((one) => one.name));
    }
    const wages = datasets.find((one) => one.page.name === "wages");
    expect(wages === undefined ? [] : pageOf(wages).entries[0]?.facts).toEqual([
      "datasets",
      "synthetic",
      "18,412 rows × 11 variables",
      "panel worker × year",
      "CC0-1.0",
    ]);
  });

  it("sets the page of a function a script defines itself", () => {
    const doc = pageOf(ownRecord());
    expect(doc.entries[0]).toMatchObject({
      name: "twice",
      does: "Twice a number.",
      facts: ["scripts/main.zeff", "a function of this project"],
    });
    expect(outlineOf(doc).map((item) => item.title)).toEqual([
      "Usage",
      "Options",
      "Result",
      "How it works",
    ]);
  });

  it("leaves the lists to Help's own: a chooser, a package, the methods and the language", () => {
    const lists = records.filter((one) => docOf(one) === null).map((one) => one.kind);
    expect([...new Set(lists)].sort()).toEqual(["functions", "language", "methods", "package"]);
  });

  it("keeps every character of a part's prose but its marks", () => {
    // What a page's prose is cut into is the prose again, the backticks apart.
    let lines = 0;
    for (const record of kind("function").slice(0, 60)) {
      for (const leaf of leaves(record.page.description)) {
        const again = pieces(leaf.text)
          .map((piece) => piece.text)
          .join("");
        const paired = leaf.text.split("`").length % 2 === 1;
        expect(again, record.name).toBe(paired ? leaf.text.replaceAll("`", "") : leaf.text);
        lines += 1;
      }
    }
    expect(lines).toBeGreaterThan(60);
  });
});
