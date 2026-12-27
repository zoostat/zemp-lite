// A help page written from its parts (release 0.5, step 11; open decision #388), on every
// page the carried engine has: the parts of each record, joined as the engine lays a page
// out, are the page it prints, to the letter. This is what the build holds
// (`tools/help-pages.mjs`); here the same is held page by page, with the kept prints of the
// released command line, and a record changed in a part is seen to fail.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { HelpRecord } from "./record";
import { MEMBERS, faultOf, firstDifference, written } from "./written";
import { everyRecord, ownRecord } from "../../tools/help-lib.mjs";

const at = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const kept = (name: string) => readFileSync(at(`tests/scripts/${name}`), "utf8");

/** Every name of the catalogue, once: those of a later release have a line and no page. */
function catalogue(): string[] {
  const rows = readFileSync(at("docs/spec/zeff_functions.csv"), "utf8").split("\n").slice(1);
  return [...new Set(rows.flatMap((row) => /^\d+,([^,]+),/.exec(row)?.[1] ?? []))];
}

describe("a page written from its parts, on every page of the engine", () => {
  const found = everyRecord(catalogue());
  const records = found.flatMap((one) => (one.record === null ? [] : [one.record]));
  const of = (name: string): HelpRecord => {
    const record = found.find((one) => one.name === name)?.record;
    if (record === null || record === undefined) throw new Error(`no page of ${name}`);
    return record;
  };

  it("has the pages to write: every kind the engine gives", () => {
    const counts: Record<string, number> = {};
    for (const one of records) counts[one.kind] = (counts[one.kind] ?? 0) + 1;
    // Zeff 0.11.0: 286 functions, 9 names of two functions, 5 datasets, 14 packages each
    // by two names, the codes, the 98 methods, the 18 pages of the language and the words
    // they are found by, the two indexes, and the names of the catalogue still to come.
    expect(counts["function"]).toBeGreaterThanOrEqual(286);
    expect(counts["functions"]).toBe(9);
    expect(counts["dataset"]).toBe(5);
    expect(counts["package"]).toBeGreaterThanOrEqual(14);
    expect(counts["code"]).toBeGreaterThanOrEqual(154);
    expect(counts["method"]).toBe(98);
    expect(counts["language_page"]).toBeGreaterThanOrEqual(18);
    expect(counts["methods"]).toBe(1);
    expect(counts["language"]).toBe(1);
    expect(counts["notice"]).toBeGreaterThan(100);
    // Every name asked has a record: none is nobody's.
    expect(found.filter((one) => one.record === null).map((one) => one.name)).toEqual([]);
  });

  it("is, for every page, the page the engine prints, to the letter", () => {
    const differ = records.flatMap((record) => {
      const apart = firstDifference(record.text, written(record));
      return apart === null ? [] : [`${record.name}: ${apart}`];
    });
    expect(differ, differ.join("\n")).toEqual([]);
  });

  it("finds no fault with any page: its format, its parts by name, and its text", () => {
    const faults = records.flatMap((record) => {
      const fault = faultOf(record);
      return fault === null ? [] : [`${record.name}: ${fault}`];
    });
    expect(faults, faults.join("\n")).toEqual([]);
  });

  it("writes the kept prints of the released command line", () => {
    for (const [asked, file] of [
      ["add", "help-add.txt"],
      ["summary", "help-summary.txt"],
      ["summary of a frame", "help-summary-of-a-frame.txt"],
      ["summary of a result", "help-summary-of-a-result.txt"],
      ["W0201", "explain-W0201.txt"],
    ] as const) {
      expect(written(of(asked)), asked).toBe(kept(file));
    }
  });

  it("writes the page of a function a script defines itself", () => {
    const record = ownRecord();
    expect(record.kind).toBe("project");
    expect(written(record)).toBe(record.text);
    expect(record.text.startsWith("twice: Twice a number.")).toBe(true);
    expect(faultOf(record)).toBeNull();
  });

  it("fails a record whose part came in other words, was left out, or is one Help does not set", () => {
    const reg = of("reg");
    if (reg.kind !== "function") throw new Error("reg is a function");
    // Other words in a part: the first line where the two part is said.
    const reworded = { ...reg, page: { ...reg.page, summary: "Another line" } };
    expect(faultOf(reworded)).toMatch(
      /^its parts, joined, are not the page the engine prints, line 1:\n {2}the page: reg: Linear/,
    );
    // A part left out of the text the parts were joined to.
    const shorter = { ...reg, page: { ...reg.page, see_also: reg.page.see_also.slice(1) } };
    expect(faultOf(shorter)).toMatch(/^its parts, joined, are not the page the engine prints/);
    // A part this release does not know, and one it sets that is not there.
    const more = { ...reg, page: { ...reg.page, caveats: [] } } as unknown as HelpRecord;
    expect(faultOf(more)).toBe("its page has a part Help does not set: caveats");
    const less = Object.fromEntries(
      Object.entries(reg.page).filter(([name]) => name !== "related"),
    );
    expect(faultOf({ ...reg, page: less } as unknown as HelpRecord)).toBe(
      "its page is without a part Help sets: related",
    );
    // Another format, and a kind of page this release has not.
    expect(faultOf({ ...reg, format: 2 })).toBe("its format is 2, and this release reads 1");
    expect(faultOf({ ...reg, kind: "essay" } as unknown as HelpRecord)).toBe(
      "a page of the kind essay",
    );
  });

  it("names the parts of every kind of page", () => {
    expect(Object.keys(MEMBERS).sort()).toEqual([
      "code",
      "dataset",
      "function",
      "functions",
      "language",
      "language_page",
      "method",
      "methods",
      "package",
      "project",
    ]);
    expect(firstDifference("a\nb\n", "a\nb\n")).toBeNull();
    expect(firstDifference("a\nb", "a\nb\nc")).toBe("2 lines and 3 lines");
  });
});
