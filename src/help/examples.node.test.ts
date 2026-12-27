// Every example of every page of the engine, run as the page runs it (release 0.3, step 10;
// open decision #211, item 11): the examples of a page as one script in the examples'
// session, and what each prints held to what its page's data says, line for line, and to a
// time. From release 0.5, step 11, Help shows an example's output from that data at once
// (the plan's question 4), and the build holds the same (`tools/help-pages.mjs`, which this
// test's work is shared with: `tools/help-lib.mjs`). The engine is the worker as it is built
// for the browser (`npm run build:worker`), under Node; the script and the reading of its
// output are the page's own (`examples.ts`), so what is held here is what a reader sees
// under an example.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { apartFrom, asPages, composed, givenBy } from "./examples";
import { illustrationOf } from "./parts";
import { everyRecord, examplesHeld, ranIn } from "../../tools/help-lib.mjs";
import { wholeEngine } from "../../tools/engine-lib.mjs";

const at = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

const built = wholeEngine();
const found = everyRecord([], built);

/** The lines an example shows under its statements, a line's trailing spaces apart. */
const shownBy = (given: ReturnType<typeof givenBy>[number]) =>
  given.parts
    .flatMap((part) => (part.kind === "text" ? part.lines : []))
    .map((line) => line.trimEnd());

/**
 * The time a page's examples may take here, in milliseconds. A reader's browser stops them
 * after ten seconds; under Node on the machine of the routine the slowest page takes under
 * half a second, so this leaves a browser on a slow machine six times the room.
 */
const MOST = 1_500;

describe("every example of every page of the engine, run as its page runs it", () => {
  it("prints what its page's data says, line for line, and in time", () => {
    // Each page once: a function reached by two names (a word of the language) is one page.
    const seen = new Set<string>();
    const pages = found.filter((one) => {
      if (one.record === null) return false;
      const key = JSON.stringify([one.record.kind, one.record.page]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const held = examplesHeld(pages, built);
    expect(held.differ, held.differ.join("\n")).toEqual([]);
    // The engine's count at Zeff 0.11.0: every function and every dataset has a page with
    // examples (286 functions and 5 datasets, of 1,547 examples; 287 pages of 1,499 at
    // 0.10.0), and each of the 98 methods and the 18 pages of the language has one.
    expect({ pages: held.pages, examples: held.examples }).toEqual({
      pages: PAGES,
      examples: EXAMPLES,
    });
    expect(held.slowest.ms, held.slowest.name).toBeLessThan(MOST);
  }, 600_000);

  it("an explained code's example is an illustration: which of them print what their page says is as it is kept", () => {
    const codes = found
      .flatMap((one) => (one.record?.kind === "code" ? [one.record.page] : []))
      .sort((a, b) => a.code.localeCompare(b.code));
    const listed = codes.map((page) => {
      const all = illustrationOf(page.example).filter((one) => one.code.length > 0);
      if (all.length === 0) return `${page.code} none`;
      const script = composed(all.map((one) => one.code.join("\n")));
      const { outcome } = ranIn(built, script.text);
      const given = givenBy(outcome, script.ranges);
      const same = all.every(
        (one, index) =>
          JSON.stringify(asPages(one.kept.map((line) => line.trimEnd()))) ===
          JSON.stringify(given[index] === undefined ? [] : shownBy(apartFrom(given[index]))),
      );
      return `${page.code} ${same ? "as its page says" : "otherwise"}`;
    });
    const now = `${listed.join("\n")}\n`;
    // The kept list is written by this test when asked to (`tests/scripts/README.md`), at a
    // new engine, and read in the change it makes.
    if (process.env["ZEMP_KEEP_CODE_EXAMPLES"] === "1") writeFileSync(at(KEPT), now);
    expect(now).toBe(readFileSync(at(KEPT), "utf8"));
  }, 600_000);
});

/** Which explained codes' examples print what their page says, a line for each code. */
const KEPT = "tests/scripts/code-examples.txt";
/** The pages with examples and their examples, at the engine this app carries. */
const PAGES = 407;
const EXAMPLES = 1663;
