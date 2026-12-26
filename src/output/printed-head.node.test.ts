// A test that reads the kept prints from the disk, under Node, so it is named `.node.test.ts`.
//
// The first line the engine prints, read into its parts (release 0.5, step 2). The cases are
// lines the released command line of the carried engine printed: those written out below, and
// every heading of the prints the repository keeps (the tests' own project, the kept scripts
// and the seven studies), each of which must come apart and go together again to the letter.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  AFTER_NAME,
  afterName,
  firstLine,
  headOf,
  isFrame,
  isPlot,
  panelOf,
  plotTitle,
} from "./printed-head";

const root = new URL("../../", import.meta.url);
const folder = (path: string) => fileURLToPath(new URL(path, root));

/** The prints the repository keeps, as the released command line wrote them. */
function keptPrints(): { file: string; text: string }[] {
  const folders = [
    "tests/scripts/",
    "tests/sandbox/expected/",
    ...readdirSync(folder("examples/studies/")).map(
      (study) => `examples/studies/${study}/expected/`,
    ),
  ];
  return folders.flatMap((one) =>
    readdirSync(folder(one))
      .filter((name) => name.endsWith(".stdout"))
      .map((name) => ({
        file: `${one}${name}`,
        text: readFileSync(folder(`${one}${name}`), "utf8"),
      })),
  );
}

/** A line that begins a result: a name of the engine's at the first column, then its sign. */
const HEADED = /^[a-z_][\w² ]*? · /;

describe("a heading read into its name and what follows", () => {
  it("a frame, a panel, a summary, a fit and a table of counts", () => {
    expect(headOf("frame · 23 rows × 5 variables")).toEqual({
      name: "frame",
      rest: "23 rows × 5 variables",
    });
    expect(headOf("frame · 15,571 rows × 13 variables · panel worker × year")).toEqual({
      name: "frame",
      rest: "15,571 rows × 13 variables · panel worker × year",
    });
    expect(headOf("summary · by female")).toEqual({ name: "summary", rest: "by female" });
    expect(headOf("glm · union ~ educ + exper + female · binomial, logit")).toEqual({
      name: "glm",
      rest: "union ~ educ + exper + female · binomial, logit",
    });
    expect(headOf("tabulate · the frame · drew_small × small · row %")).toEqual({
      name: "tabulate",
      rest: "the frame · drew_small × small · row %",
    });
    expect(headOf("t_test · Welch two-sample · score by offer")).toEqual({
      name: "t_test",
      rest: "Welch two-sample · score by offer",
    });
  });

  it("a line that is no heading is left whole", () => {
    expect(headOf("4.66667")).toBeNull();
    expect(headOf("a text with no sign in it")).toBeNull();
    expect(headOf("")).toBeNull();
    // A sign with no name before it heads nothing.
    expect(headOf(`${AFTER_NAME}23 rows`)).toBeNull();
    // A dot with no spaces round it is not the engine's sign.
    expect(headOf("a·b")).toBeNull();
  });

  it("every heading of the kept prints comes apart and goes together again", () => {
    const names = new Set<string>();
    let headings = 0;
    for (const { file, text } of keptPrints()) {
      for (const line of text.split("\n")) {
        if (!HEADED.test(line)) continue;
        const head = headOf(line);
        expect(head, `${file}: ${line}`).not.toBeNull();
        if (head === null) continue;
        expect(`${head.name}${AFTER_NAME}${head.rest}`, file).toBe(line);
        expect(head.name, file).not.toContain("·");
        expect(afterName(line, head.name), file).toBe(head.rest);
        names.add(head.name);
        headings += 1;
      }
    }
    // The kinds of result the app shows are all among them.
    for (const name of ["frame", "plot", "summary", "tabulate", "reg", "glm", "t_test"]) {
      expect(names, name).toContain(name);
    }
    expect(headings).toBeGreaterThan(100);
  });
});

describe("what stands after a name", () => {
  it("is given for the first line of a whole print, and only for that name", () => {
    const printed = "frame · 2 rows × 1 variable\n\n      id\n  1   a1\n  2   a2\n";
    expect(afterName(printed, "frame")).toBe("2 rows × 1 variable");
    expect(afterName(printed, "plot")).toBeNull();
    // A name that only begins the same way is another name.
    expect(afterName("frames · 2", "frame")).toBeNull();
    expect(afterName("pay · 3 rows × 1 variable", "pay")).toBe("3 rows × 1 variable");
    expect(firstLine(printed)).toBe("frame · 2 rows × 1 variable");
  });

  it("says a plot and gives its title", () => {
    const printed = "plot · w1 · log(wage) against educ\n\n  axis   title\n";
    expect(isPlot(printed)).toBe(true);
    expect(plotTitle(printed)).toBe("w1 · log(wage) against educ");
    expect(isPlot("summary · wages\n")).toBe(false);
    expect(plotTitle("summary · wages\n")).toBeNull();
    expect(isPlot("plotted")).toBe(false);
  });

  it("says a frame", () => {
    expect(isFrame("frame · 0 rows × 1 variable")).toBe(true);
    expect(isFrame("summary · reviews")).toBe(false);
    expect(isFrame("frame")).toBe(false);
  });
});

describe("a frame's panel", () => {
  it("is its unit and its time, where the heading names one", () => {
    expect(panelOf("wages · 15,571 rows × 13 variables · panel worker × year")).toEqual({
      unit: "worker",
      time: "year",
    });
    expect(panelOf("staff · 2,400 rows × 9 variables")).toBeNull();
    // A variable named `panel` is not the fact.
    expect(panelOf("panel · 3 rows × 2 variables")).toBeNull();
  });
});

describe("the engine's sign", () => {
  /** Every file of the app's own code under a folder, tests apart. */
  const sources = (path: string): string[] =>
    readdirSync(folder(path), { withFileTypes: true }).flatMap((one) =>
      one.isDirectory()
        ? sources(`${path}${one.name}/`)
        : /\.(ts|svelte)$/.test(one.name) && !/\.test\.ts$/.test(one.name)
          ? [`${path}${one.name}`]
          : [],
    );

  it("is read in this one module and nowhere else in the app", () => {
    // The ways a line of the engine's was cut at its sign until this step: a heading's first
    // word with the sign after it, the sign looked for or split at, and a frame's panel.
    const cuts = [/["`/^](plot|frame) · /, /\.indexOf\(" · "\)/, /\.split\(" · "\)/, /· panel /];
    const found = sources("src/")
      // Help's reader of a page's first line stands alone (see the head of the module).
      .filter((file) => file !== "src/output/printed-head.ts" && file !== "src/help/read.ts")
      .filter((file) => {
        const text = readFileSync(folder(file), "utf8");
        return cuts.some((cut) => cut.test(text));
      });
    expect(found).toEqual([]);
  });
});
