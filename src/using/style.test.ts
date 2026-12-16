import { describe, expect, it } from "vitest";
import { USING, usingText } from "./pages";
import { readUsing } from "./read";
import { LONGEST, slips } from "./style";

/** The rules a page breaks, with a title and a line that break none. */
const rulesOf = (body: string) =>
  slips(readUsing(`# A page\n\nWhat the page is for.\n\n${body}\n`)).map((slip) => slip.rule);

describe("the house style of the app's own pages (#386)", () => {
  it("finds a semicolon between clauses, and leaves one inside brackets", () => {
    expect(rulesOf("Press Run; the script runs.")).toEqual(["a semicolon between clauses"]);
    expect(rulesOf("Press Run. The script runs.")).toEqual([]);
    expect(rulesOf("The sizes (one column; two columns; a slide) are fixed.")).toEqual([]);
  });

  it("finds a second colon in a sentence, and none in two sentences", () => {
    expect(rulesOf("The foot says one thing: the run ended: with an error.")).toEqual([
      "a second colon",
    ]);
    expect(rulesOf("The foot says one thing: the run ended. It ended so: with an error.")).toEqual(
      [],
    );
  });

  it("does not count the label that opens an item of a list", () => {
    const list = [
      "- <kbd>⌘K</kbd>: open the list of commands: every command is there: all of them.",
      "- **Run**: run the script.",
      "- Theme: light or dark.",
    ].join("\n");
    expect(rulesOf(list)).toEqual(["a second colon"]);
    expect(rulesOf("- <kbd>⌘K</kbd>: open the list of commands: every command is there.")).toEqual(
      [],
    );
  });

  it("counts a sentence's words, code, a key and a control each as one", () => {
    const words = (count: number) => `${Array.from({ length: count }, () => "word").join(" ")}.`;
    expect(rulesOf(words(LONGEST))).toEqual([]);
    expect(rulesOf(words(LONGEST + 1))).toEqual([`a sentence of ${LONGEST + 1} words`]);
    expect(
      rulesOf(`${words(LONGEST - 3).slice(0, -1)} \`a + b + c\` <kbd>⌘ ⇧ ↵</kbd> **Run to here**.`),
    ).toEqual([]);
  });

  it("finds a raised dot and an arrow in running text, never in code or on a key", () => {
    expect(rulesOf("The note says the kind · and the size.")).toEqual(["a raised dot"]);
    expect(rulesOf("Go from Data → Plots.")).toEqual(["an arrow"]);
    expect(rulesOf("The note says `m3 RegFit · N 15,366`. Press <kbd>→</kbd>.")).toEqual([]);
  });

  it("finds the four words used in a private sense", () => {
    expect(rulesOf("The engine carried here is held to its shipped output, and mended.")).toEqual([
      'the word "carried"',
      'the word "held"',
      'the word "shipped"',
      'the word "mended"',
    ]);
    expect(rulesOf("The engine this release uses is kept, built-in and fixed.")).toEqual([]);
  });

  it("reads the page's one line, its headings and its pictures' words too", () => {
    expect(
      slips(readUsing("# A page\n\nOne thing; another.\n\n## A heading\n\nWords.\n")).map(
        (slip) => slip.rule,
      ),
    ).toEqual(["a semicolon between clauses"]);
    expect(
      rulesOf("![The Script place after a run; a note beside each statement here](a-picture)"),
    ).toEqual(["a semicolon between clauses"]);
  });
});

describe("every page of Using Zemp Lite in the house style (#386, point 3; release 0.4, step 27c)", () => {
  // A place that keeps its form on purpose would be named here with its reason. There is none.
  const KEPT: { slug: string; sentence: string; reason: string }[] = [];
  it.each(USING.map((page) => page.slug))("%s: the check finds nothing", async (slug) => {
    const text = await usingText(slug);
    expect(text).not.toBeNull();
    const found = slips(readUsing(text ?? "")).filter(
      (slip) => !KEPT.some((kept) => kept.slug === slug && kept.sentence === slip.sentence),
    );
    expect(found).toEqual([]);
  });
});
