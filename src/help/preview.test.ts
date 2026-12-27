// The preview beside a search's results (release 0.5, step 14; open decision #387, point 2):
// what each kind of match shows, from the index at once and from the engine's page after.
import { describe, expect, it } from "vitest";
import type { HelpIndex, LanguagePage, MethodPage } from "../engine/messages";
import { FOUND_WORDS, previewOf, severalTyped, shortOf, type Detail } from "./preview";
import { RECORDS } from "./records-fixture";
import type { HelpRecord } from "./record";
import type { Entry } from "./search";

const fn = (name: string, called: string, summary: string, usage: string) => ({
  name,
  summary,
  usage,
  method: true,
  first: null,
  called,
  names: [],
});
const index: HelpIndex = {
  engine: "0.11.0",
  packages: [
    {
      name: "plot",
      tier: 1,
      functions: [
        fn("histogram", "of a frame", "Bars of a variable", "data.histogram(var)"),
        fn("histogram", "of a plot", "A layer of bars", "plot.histogram()"),
        fn("line", "of a plot", "A layer of lines", "plot.line()"),
      ],
    },
  ],
  datasets: [],
};
const entry = (kind: Entry["kind"], name: string, more: Partial<Entry> = {}): Entry => ({
  kind,
  name,
  words: `about ${name}`,
  to: { kind: "home" },
  packages: [],
  foreign: [],
  ...more,
});
const of = (record: HelpRecord | null): Detail => ({ kind: "record", record });

describe("the preview of a match", () => {
  it("shows what the index says before the engine's page has come", () => {
    const one = entry("function", "mean", { packages: ["stats"], usage: "data.mean(var)" });
    expect(previewOf(one, index, null)).toEqual({
      name: "mean",
      mono: true,
      of: null,
      what: "A function of the package `stats`",
      does: "about mean",
      usage: "data.mean(var)",
      parts: [],
      names: [],
      example: null,
      short: false,
    });
  });

  it("adds a function's usage and the statements of its first example, without what they print", () => {
    const shown = previewOf(
      entry("function", "mean", { packages: ["stats"] }),
      index,
      of(RECORDS.mean),
    );
    expect(shown.usage).toBe("data.mean(var, by:, weights:)");
    expect(shown.example).toEqual(["let wages = dataset(wages)", "wages.mean(wage)"]);
    expect(shown.short).toBe(false);
  });

  it("says that the example is still to come while the engine is without its help file", () => {
    const shown = previewOf(entry("function", "mean"), index, of(RECORDS.waiting));
    expect(shown.example).toBeNull();
    expect(shown.short).toBe(true);
  });

  it("gives a message its meaning, its fix and its example", () => {
    const shown = previewOf(entry("code", "W0201"), index, of(RECORDS.code));
    expect(shown.what).toBe("A warning");
    expect(shown.parts.map((one) => one.heading)).toEqual(["Meaning", "Fix"]);
    expect(shown.parts[1]?.text).toBe("Nothing, if skipping is what you mean.");
    expect(shown.example).toEqual(["wages.mean(hours)"]);
    expect(shortOf(entry("code", "Z0101"), index).what).toBe("An error");
  });

  it("gives a dataset its size, and a package its functions, a name of two once", () => {
    const wages = previewOf(entry("dataset", "wages"), index, of(RECORDS.wages));
    expect(wages.what).toBe("A dataset that comes with the engine: 18,412 rows × 3 variables");
    expect(wages.example).toEqual(["dataset(wages).n_rows()"]);
    const plot = previewOf(entry("package", "plot"), index, null);
    expect(plot.names).toEqual(["histogram", "line"]);
    expect(plot.example).toBeNull();
  });

  it("gives a method its topic, its call and its example, and a page of the language its example", () => {
    const example = { code: ["d.reg(y ~ x)"], output: ["printed"] };
    const method = previewOf(entry("method", "Least squares", { usage: "d.reg(f)" }), index, {
      kind: "method",
      page: { topic: "Linear regression", example } as unknown as MethodPage,
    });
    expect(method.what).toBe("A method, of the topic Linear regression");
    expect(method.usage).toBe("d.reg(f)");
    expect(method.example).toEqual(["d.reg(y ~ x)"]);
    const language = previewOf(entry("language", "Loops"), index, {
      kind: "language",
      page: { example } as unknown as LanguagePage,
    });
    expect(language.example).toEqual(["d.reg(y ~ x)"]);
    expect(language.mono).toBe(false);
  });

  it("keeps to the index where the engine has no page, and for a page of the app", () => {
    const one = entry("function", "mean", { packages: ["stats"] });
    expect(previewOf(one, index, of(null))).toEqual(shortOf(one, index));
    expect(previewOf(entry("page", "Finding help"), index, null).what).toBe(
      "A page of Using Zemp Lite",
    );
  });
});

describe("a name typed that several functions have (#215)", () => {
  it("gives them side by side, each with what it is called on", () => {
    expect(severalTyped("histogram", index)).toEqual({
      name: "histogram",
      forms: [
        { of: "of a frame", does: "Bars of a variable", usage: "data.histogram(var)" },
        { of: "of a plot", does: "A layer of bars", usage: "plot.histogram()" },
      ],
    });
  });
  it("gives nothing for a name of one function, a name begun, or none", () => {
    for (const typed of ["line", "histo", "", "nothing"]) {
      expect(severalTyped(typed, index)).toBeNull();
    }
  });
});

describe("the words at the foot of the panel", () => {
  it("name the keys of the keyboard there is", () => {
    expect(FOUND_WORDS.keys(true)).toContain("⌘Return copies the example");
    expect(FOUND_WORDS.keys(false)).toContain("Ctrl Return copies the example");
  });
});
