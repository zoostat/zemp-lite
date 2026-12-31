// The first page of a replication package, read to be shown (`first-page.ts`).
import { describe, expect, it } from "vitest";
import { MOST_READ, codeIn, inlineOf, readFirstPage, wordsOf } from "./first-page";

describe("a line of a first page", () => {
  it("has its code and its stressed words set apart", () => {
    expect(inlineOf("Run `zeff verify` and read *identical*, or not.")).toEqual([
      { kind: "text", text: "Run " },
      { kind: "code", text: "zeff verify" },
      { kind: "text", text: " and read " },
      { kind: "stressed", text: "identical" },
      { kind: "text", text: ", or not." },
    ]);
  });

  it("keeps as written a mark that is not closed, a product and anything that looks like HTML", () => {
    for (const line of [
      "a ` alone",
      "2 * 3 * 4",
      "<b>bold</b> <script>alert(1)</script>",
      "[a link](https://example.org)",
      "**",
    ]) {
      expect(wordsOf(inlineOf(line)), line).toBe(
        line === "2 * 3 * 4" ? "2 * 3 * 4" : line.replace(/^\*\*$/, "**"),
      );
    }
    expect(inlineOf("<b>bold</b>")).toEqual([{ kind: "text", text: "<b>bold</b>" }]);
    expect(inlineOf("2 * 3 * 4")).toEqual([{ kind: "text", text: "2 * 3 * 4" }]);
  });
});

describe("a sentence of the engine's", () => {
  it("has what stands between backticks set as code, and nothing of it stressed", () => {
    expect(codeIn("The result of `es` (line 78) differs: a *b* c, then 2 * 3 * 4.")).toEqual([
      { kind: "text", text: "The result of " },
      { kind: "code", text: "es" },
      { kind: "text", text: " (line 78) differs: a *b* c, then 2 * 3 * 4." },
    ]);
    expect(codeIn("`a` and `b`")).toEqual([
      { kind: "code", text: "a" },
      { kind: "text", text: " and " },
      { kind: "code", text: "b" },
    ]);
    expect(codeIn("a ` alone")).toEqual([{ kind: "text", text: "a ` alone" }]);
    expect(codeIn("")).toEqual([]);
  });
});

describe("a first page", () => {
  it("is read into its title and its parts", () => {
    const page = readFirstPage(
      [
        "# Replication package of `panel`",
        "",
        "This package holds what is needed",
        "to run the analysis again.",
        "",
        "## How to run",
        "",
        "    zeff verify <this file>",
        "",
        "To run by hand, in this order:",
        "",
        "    zeff run scripts/a.zeff",
        "    zeff run scripts/b.zeff",
        "",
        "## Scripts",
        "",
        "1. `scripts/a.zeff`, run on 31 December.",
        "   It has 26 statements.",
        "2. `scripts/b.zeff`.",
        "",
        "- `data/a.csv`, 2.9 kB.",
        "- `data/b.csv`.",
        "",
      ].join("\n"),
    );
    expect(wordsOf(page.title)).toBe("Replication package of panel");
    expect(page.cut).toBe(false);
    expect(
      page.parts.map((part) =>
        part.kind === "code"
          ? ["code", ...part.lines]
          : part.kind === "list"
            ? [part.ordered ? "numbered" : "plain", ...part.items.map(wordsOf)]
            : [part.kind, wordsOf(part.pieces)],
      ),
    ).toEqual([
      ["paragraph", "This package holds what is needed to run the analysis again."],
      ["heading", "How to run"],
      ["code", "zeff verify <this file>"],
      ["paragraph", "To run by hand, in this order:"],
      ["code", "zeff run scripts/a.zeff", "zeff run scripts/b.zeff"],
      ["heading", "Scripts"],
      ["numbered", "scripts/a.zeff, run on 31 December. It has 26 statements.", "scripts/b.zeff."],
      ["plain", "data/a.csv, 2.9 kB.", "data/b.csv."],
    ]);
  });

  it("refuses nothing: a page with no title, with a second title, or of no form at all", () => {
    expect(readFirstPage("")).toEqual({ title: [], parts: [], cut: false });
    const untitled = readFirstPage("Just words.\n# Late title\n");
    expect(untitled.title).toEqual([]);
    expect(untitled.parts.map((part) => part.kind)).toEqual(["paragraph", "heading"]);
    const twice = readFirstPage("# One\n\n# Two\n");
    expect(wordsOf(twice.title)).toBe("One");
    expect(twice.parts).toEqual([{ kind: "heading", pieces: [{ kind: "text", text: "Two" }] }]);
    const odd = readFirstPage("\u0000\u0001 | table | of |\n|---|---|\n> quoted\r\nlast");
    expect(odd.parts).toHaveLength(1);
    expect(odd.parts[0]?.kind).toBe("paragraph");
  });

  it("is cut where it is longer than is read, at the end of a line, and says so", () => {
    const line = "A line of forty characters, with its end\n";
    const long = readFirstPage(`# Long\n\n${line.repeat(MOST_READ / line.length + 50)}`);
    expect(long.cut).toBe(true);
    expect(wordsOf(long.title)).toBe("Long");
    const words = long.parts.map((part) => (part.kind === "paragraph" ? wordsOf(part.pieces) : ""));
    expect(words.join(" ").length).toBeLessThanOrEqual(MOST_READ);
    expect(words.join(" ").endsWith("with its end")).toBe(true);
  });
});
