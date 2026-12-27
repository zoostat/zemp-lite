import { describe, expect, it } from "vitest";
import type { ExampleOutcome, StatementInfo } from "../engine/messages";
import { docOf } from "./parts";
import type { HelpDoc } from "./read";
import { MEAN, RECORDS } from "./records-fixture";
import { PageRuns, exampleBlocks, examplesKey, type ExampleRuns, type Ran } from "./runs.svelte";

/**
 * The page of `mean` set from its parts (`records-fixture.ts`): its first example under
 * Example, the wrong call of its common mistake, which stands apart, and its two other
 * examples under More examples.
 */
function pageOf(page = MEAN): HelpDoc {
  const doc = docOf({ ...RECORDS.mean, page });
  if (doc === null) throw new Error("no page");
  return doc;
}
const PAGE = pageOf();

const statement = (line: number, stdout: string, more: Partial<StatementInfo> = {}) =>
  ({ line, end: line, ran: true, stdout, stderr: "", error: null, ...more }) as StatementInfo;

/** A stand-in for the app: it keeps the scripts asked for, and answers each as a test says. */
class Stand implements ExampleRuns {
  seconds = 10;
  asked: string[] = [];
  dropped: string[] = [];
  answer: (text: string) => ExampleOutcome | null = (text) => ({
    exitCode: 0,
    stdout: "",
    stderr: "",
    statements: text
      .trimEnd()
      .split("\n")
      .map((line, index) => statement(index + 1, line.startsWith("let ") ? "" : `<${line}>\n`)),
    plots: [],
    stopped: null,
  });

  run(_owner: string, text: string, _width: number, began?: () => void): Promise<Ran | null> {
    this.asked.push(text);
    began?.();
    const outcome = this.answer(text);
    return Promise.resolve(outcome === null ? null : { outcome, figures: {}, ms: 7 });
  }

  drop(owner: string): void {
    this.dropped.push(owner);
  }
}

const shown = (page: PageRuns) =>
  page.all.map((item) => [
    item.held.phase,
    item.held.parts.flatMap((part) => (part.kind === "text" ? part.lines : [])).join("|"),
  ]);

describe("the examples of a page, as the page holds them", () => {
  it("open with the page's own output, and are run quietly as the page opens: its examples as one script, a call that stands apart after them", async () => {
    const stand = new Stand();
    const page = new PageRuns(PAGE, stand);
    expect(page.chain.map((item) => item.held.own)).toEqual([
      "let wages = dataset(wages)\nwages.mean(wage)",
      "wages.mean(union)",
      "wages.mean(educ)",
    ]);
    expect(page.apart.map((item) => item.held.own)).toEqual(["dataset(wages).mean(log(wage))"]);
    const first = [
      ["kept", "27.3695"],
      ["kept", "0.318053"],
      ["kept", "13.2"],
      ["kept", "error[Z0401]: `var` of `mean` takes a variable of the frame, not an expression"],
    ];
    expect(shown(page)).toEqual(first);
    await page.open();
    const whole =
      "let wages = dataset(wages)\nwages.mean(wage)\nwages.mean(union)\nwages.mean(educ)\n";
    expect(stand.asked).toEqual([whole, `${whole}dataset(wages).mean(log(wage))\n`]);
    // The run its page makes as it opens leaves each showing what the page's data says: the
    // build holds that the engine prints the same (the plan's question 4).
    expect(shown(page)).toEqual(first.map(([, lines]) => ["ran", lines]));
    expect(page.all.every((item) => item.held.ms === null)).toBe(true);
  });

  it("run an example with those above it, as the page has them, and leave those under it as they were", async () => {
    const stand = new Stand();
    const page = new PageRuns(PAGE, stand);
    const [first, second] = page.chain;
    await page.run(first!);
    expect(stand.asked).toEqual(["let wages = dataset(wages)\nwages.mean(wage)\n"]);
    // Run by the reader, it shows what the engine printed here.
    expect(page.chain.map((item) => [item.held.phase, item.held.ms])).toEqual([
      ["ran", 7],
      ["kept", null],
      ["kept", null],
    ]);
    expect(shown(page)[0]).toEqual(["ran", "<wages.mean(wage)>"]);
    // The second runs with the first above it; neither is edited, before or after.
    await page.run(second!);
    expect(stand.asked.at(-1)).toBe(
      "let wages = dataset(wages)\nwages.mean(wage)\nwages.mean(union)\n",
    );
    expect(page.chain.map((item) => item.held.own)).toEqual([
      "let wages = dataset(wages)\nwages.mean(wage)",
      "wages.mean(union)",
      "wages.mean(educ)",
    ]);
  });

  it("are found by the place of their block in the page, and are the same page's where it is set again from the same parts", () => {
    const doc = pageOf();
    const again = pageOf();
    const page = new PageRuns(doc, new Stand());
    // Example, the common mistake, More examples.
    expect(exampleBlocks(doc)).toHaveLength(3);
    // The blocks of the page set again are other objects, in the same places.
    expect(exampleBlocks(again)[0]).not.toBe(exampleBlocks(doc)[0]);
    expect(page.of(0).map((item) => item.held.own)).toEqual([
      "let wages = dataset(wages)\nwages.mean(wage)",
    ]);
    expect(page.of(1).map((item) => item.held.own)).toEqual(["dataset(wages).mean(log(wage))"]);
    expect(page.of(2)).toHaveLength(2);
    expect(page.of(3)).toEqual([]);
    expect(examplesKey(again)).toBe(examplesKey(doc));
    const other = pageOf({
      ...MEAN,
      examples: MEAN.examples.map((one) => ({
        ...one,
        code: one.code.map((line) => line.replace("wages.mean(union)", "wages.mean(hours)")),
      })),
    });
    expect(examplesKey(other)).not.toBe(examplesKey(doc));
  });

  it("are illustrations on a code's page: not run as it opens, and they stand as the page has them", async () => {
    const stand = new Stand();
    const page = new PageRuns(PAGE, stand, true);
    await page.open();
    expect(stand.asked).toEqual([]);
    expect(page.all.map((item) => item.held.phase)).toEqual(["kept", "kept", "kept", "kept"]);
  });

  it("have no deed but to be run: nothing copies, tries, resets or edits one (#392)", () => {
    const page = new PageRuns(PAGE, new Stand());
    for (const gone of ["copy", "try", "reset"]) {
      expect(gone in page, gone).toBe(false);
    }
    expect("note" in page.chain[0]!).toBe(false);
    expect("text" in page.chain[0]!.held).toBe(false);
  });

  it("keep what they showed where they are dropped or the engine cannot be asked, and ask for nothing once the page is left", async () => {
    const stand = new Stand();
    const page = new PageRuns(PAGE, stand);
    stand.answer = () => null;
    await page.run(page.chain[0]!);
    expect(shown(page)[0]).toEqual(["kept", "27.3695"]);
    stand.run = () => Promise.reject(new Error("the engine's worker was ended"));
    await page.run(page.chain[0]!);
    expect(page.chain[0]!.held.phase).toBe("refused");
    expect(page.chain[0]!.held.problem).toBe("the engine's worker was ended");
    page.leave();
    expect(stand.dropped).toEqual([page.owner]);
    const asked = stand.asked.length;
    await page.open();
    expect(stand.asked).toHaveLength(asked);
  });
});
