// The methods and the language as the Help place shows them (release 0.4, step 4; open
// decision #211, stage 2), on the engine as the worker is built for the browser (`npm run
// build:worker`), under Node. The index of each read from the engine; every method and every
// page of the language opened, set from its parts with the sections its print has, in the
// print's order and with the print's example; the example of each run as its page runs it,
// printing what the page says, line for line; and the search finding them by their words.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type {
  CodeFamily,
  ExampleOutcome,
  HelpIndex,
  LanguageIndex,
  LanguagePage,
  MethodPage,
  MethodsIndex,
} from "../engine/messages";
import { composed, examplesOf, givenBy } from "./examples";
import { languageDoc, languageList, methodDoc, methodsIn, methodsList } from "./methods";
import type { HelpDoc } from "./read";
import { entriesOf, search } from "./search";

const at = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

interface Built {
  Example: new () => {
    run(text: string, deviceBytes: number, width: number): string;
    free(): void;
  };
  helpIndex(): string;
  codesExplained(): string;
  methodsIndex(): string;
  methodPage(name: string): string;
  languageIndex(): string;
  languagePage(name: string): string;
}

/** The engine, as the worker is built for Node beside the browser's. */
function engine(): Built {
  const built = at("worker/pkg/node/zemp_worker.js");
  if (!existsSync(built)) throw new Error("the worker is not built: run `npm run build:worker`");
  (globalThis as Record<string, unknown>)["zeffHost"] = { event() {}, cancelled: () => false };
  return createRequire(import.meta.url)(built) as Built;
}

const built = engine();
const methods = JSON.parse(built.methodsIndex()) as MethodsIndex;
const language = JSON.parse(built.languageIndex()) as LanguageIndex;
const methodOf = (name: string) =>
  (JSON.parse(built.methodPage(name)) as { type: string; page: MethodPage }).page;
const languageOf = (name: string) =>
  (JSON.parse(built.languagePage(name)) as { type: string; page: LanguagePage }).page;

/** The headings of a page as printed: its lines of capitals begun at the first column. */
const headingsOf = (text: string) =>
  text.split("\n").filter((line) => /^[A-Z][A-Z ]*[A-Z]$/.test(line));

/** The lines of a printed section, out of its indent; a statement typed keeps its prompt. */
function printedSection(text: string, heading: string): string[] {
  const lines = text.split("\n");
  const from = lines.indexOf(heading);
  const body: string[] = [];
  for (const line of lines.slice(from + 1)) {
    if (/^[A-Z][A-Z ]*[A-Z]$/.test(line)) break;
    body.push(line.startsWith("    ") ? line.slice(4) : line);
  }
  while (body.at(-1) === "") body.pop();
  return body;
}

/** A page's example block, as the print shows it: each statement after its prompt, then what it printed. */
function exampleShown(doc: HelpDoc): string[] {
  const block = doc.entries[0]?.sections
    .flatMap((section) => section.blocks)
    .find((one) => one.kind === "example");
  return block?.kind === "example"
    ? block.lines.map((line) => (line.typed ? `> ${line.text}` : line.text))
    : [];
}

/** An example run in a session of the examples made afresh, as its page runs it. */
function ranAsPage(doc: HelpDoc): { kept: string[]; shown: string[] } {
  const block = doc.entries[0]?.sections
    .flatMap((section) => section.blocks)
    .find((one) => one.kind === "example");
  if (block?.kind !== "example") return { kept: [], shown: [] };
  const examples = examplesOf(block.lines);
  const script = composed(examples.map((one) => one.code.join("\n")));
  const session = new built.Example();
  const done = JSON.parse(session.run(script.text, 0, 0)) as {
    exit_code: number;
    stdout: string;
    stderr: string;
    statements: ExampleOutcome["statements"];
    plots: ExampleOutcome["plots"];
  };
  session.free();
  const outcome: ExampleOutcome = {
    exitCode: done.exit_code,
    stdout: done.stdout,
    stderr: done.stderr,
    statements: done.statements,
    plots: done.plots,
    stopped: null,
  };
  const given = givenBy(outcome, script.ranges);
  return {
    kept: examples.flatMap((one) => one.kept).map((line) => line.trimEnd()),
    shown: given
      .flatMap((one) => one.parts.flatMap((part) => (part.kind === "text" ? part.lines : [])))
      .map((line) => line.trimEnd()),
  };
}

describe("the methods and the language, from the engine", () => {
  it("reads the index of the methods: 98 methods in 17 topics, in the engine's order", () => {
    expect(methods.version).toBe("0.10.0");
    expect(methods.topics.length).toBe(17);
    expect(methodsIn(methods)).toBe(98);
    expect(methods.topics.map((one) => one.name).slice(0, 4)).toEqual([
      "Linear regression",
      "Panel data and fixed effects",
      "Instrumental variables",
      "Causal graphs",
    ]);
    const list = methodsList(methods);
    expect(list?.facts).toEqual(["98 methods in 17 topics", "Zeff 0.10.0"]);
    expect(list?.groups.map((group) => group.heading?.words)).toEqual(
      methods.topics.map((one) => one.name),
    );
    expect(list?.groups[3]?.rows.map((row) => row.name)).toEqual([
      "Writing a causal graph",
      "Adjustment sets",
      "Instruments from a graph",
      "Testing what a graph implies",
      "Checking a fit against a graph",
      "Checking an instrument against a graph",
      "Drawing a causal graph",
    ]);
  });

  it("reads the pages of the language: 18, each with the words it is found by", () => {
    expect(language.pages.length).toBe(18);
    expect(language.pages.map((one) => one.name).slice(0, 2)).toEqual([
      "Values and types",
      "Missing values",
    ]);
    expect(language.pages[1]?.words).toEqual(["NA", "Inf"]);
    expect(languageList(language)?.facts).toEqual(["18 pages", "Zeff 0.10.0"]);
  });

  it("opens every method, with the sections and the example of its print", () => {
    const wrong: string[] = [];
    let opened = 0;
    for (const topic of methods.topics) {
      for (const one of topic.methods) {
        const page = methodOf(one.slug);
        const doc = methodDoc(page);
        const entry = doc.entries[0];
        opened += 1;
        if (entry?.name !== one.name || page.topic !== topic.name) wrong.push(`${one.name}: name`);
        const headings = entry?.sections.map((section) => section.heading) ?? [];
        if (JSON.stringify(headings) !== JSON.stringify(headingsOf(page.text))) {
          wrong.push(`${one.name}: ${headings.join(", ")} | ${headingsOf(page.text).join(", ")}`);
        }
        const shown = exampleShown(doc);
        const printed = printedSection(page.text, "EXAMPLE");
        if (JSON.stringify(shown) !== JSON.stringify(printed)) wrong.push(`${one.name}: example`);
      }
    }
    expect(wrong, wrong.join("\n")).toEqual([]);
    expect(opened).toBe(98);
  });

  it("opens every page of the language, with the sections and the example of its print", () => {
    const wrong: string[] = [];
    for (const one of language.pages) {
      const page = languageOf(one.slug);
      const doc = languageDoc(page);
      if (doc.entries[0]?.name !== one.name) wrong.push(`${one.name}: name`);
      const headings = doc.entries[0]?.sections.map((section) => section.heading) ?? [];
      if (JSON.stringify(headings) !== JSON.stringify(headingsOf(page.text))) {
        wrong.push(`${one.name}: ${headings.join(", ")} | ${headingsOf(page.text).join(", ")}`);
      }
      if (
        JSON.stringify(exampleShown(doc)) !== JSON.stringify(printedSection(page.text, "EXAMPLE"))
      ) {
        wrong.push(`${one.name}: example`);
      }
    }
    expect(wrong, wrong.join("\n")).toEqual([]);
  });

  it("runs the example of every method and every page of the language as its page does, printing what the page says", () => {
    const differ: string[] = [];
    const pages: HelpDoc[] = [
      ...methods.topics.flatMap((topic) =>
        topic.methods.map((one) => methodDoc(methodOf(one.slug))),
      ),
      ...language.pages.map((one) => languageDoc(languageOf(one.slug))),
    ];
    for (const doc of pages) {
      const { kept, shown } = ranAsPage(doc);
      if (JSON.stringify(kept) !== JSON.stringify(shown)) {
        differ.push(
          `${doc.entries[0]?.name ?? ""}:\n  page: ${JSON.stringify(kept)}\n  here: ${JSON.stringify(shown)}`,
        );
      }
    }
    expect(differ, differ.join("\n")).toEqual([]);
    expect(pages.length).toBe(116);
  }, 600_000);

  it("is found by the search, a method by the words of its title or its line, a page of the language by its words", () => {
    const index = JSON.parse(built.helpIndex()) as HelpIndex;
    const families = (JSON.parse(built.codesExplained()) as { families: CodeFamily[] }).families;
    const entries = entriesOf(index, families, [], methods, language);
    expect(entries.filter((one) => one.kind === "method").length).toBe(98);
    expect(entries.filter((one) => one.kind === "language").length).toBe(18);
    const first = (typed: string) => {
      const one = search(entries, typed).matches[0];
      return one === undefined ? null : `${one.kind} ${one.name}`;
    };
    expect(first("adjustment sets")).toBe("method Adjustment sets");
    expect(first("instruments from")).toBe("method Instruments from a graph");
    // A method by a word of its title, and by a word of its line: `causal` in the line of
    // Adjustment sets, after the two methods whose titles have it.
    expect(
      search(entries, "causal")
        .matches.slice(0, 3)
        .map((one) => `${one.kind} ${one.name}`),
    ).toEqual([
      "method Drawing a causal graph",
      "method Writing a causal graph",
      "method Adjustment sets",
    ]);
    expect(search(entries, "welch").matches.map((one) => `${one.kind} ${one.name}`)).toEqual([
      "method One-way ANOVA and Welch's ANOVA",
      "method Two-sample t-test (Welch)",
    ]);
    // A method and a page of the language of one title are both found, each its own kind.
    expect(
      search(entries, "missing")
        .matches.slice(0, 2)
        .map((one) => `${one.kind} ${one.name}`),
    ).toEqual(["method Missing values", "language Missing values"]);
    // A page of the language by a word of the language it is found by.
    expect(first("while")).toBe("language Repeating to convergence");
    expect(first("NA")).toBe("language Missing values");
    expect(first("for loops")).toBe("language for loops");
    // The title of a page of the language is searched without its backticks.
    expect(search(entries, "attempt").matches.map((one) => `${one.kind} ${one.name}`)).toContain(
      "language Errors and attempt",
    );
  });
});
