// The names with two functions, on the engine the app carries (release 0.2.3, step 9g; open
// decision #215): which they are, the words that tell the two apart, each function's own page
// as the engine gives it alone (Zeff 0.10.0; release 0.4, step 2; as a record of its parts
// from release 0.5, step 11), and the hover of a script, which says which is meant. The
// engine is the worker as it is built for the browser (`npm run build:worker`).
import { describe, expect, it } from "vitest";
import type { HelpIndex } from "../engine/messages";
import { askedFor, askedOf, formOf, formsOf, severalOf, shownOf, type Form } from "./forms";
import { pageIn } from "./hover";
import { calledOn } from "./index-fixture";
import { chooserPage } from "./pages";
import { docOf } from "./parts";
import { outlineOf } from "./read";
import type { HelpFound, HelpRecord } from "./record";
import { wholeEngine } from "../../tools/engine-lib.mjs";

interface Built {
  Project: new (name: string) => { help(name: string): string; language(body: string): string };
  helpIndex(): string;
}

function engine(): Built {
  return wholeEngine<Built>();
}

describe("the names with two functions, on the whole index of Zeff 0.11.0", () => {
  const built = engine();
  const index = JSON.parse(built.helpIndex()) as HelpIndex;
  const project = new built.Project("forms");
  const record = (name: string): HelpRecord => {
    const found = (JSON.parse(project.help(name)) as HelpFound).record;
    if (found === null) throw new Error(`no page of ${name}`);
    return found;
  };
  const several = [...severalOf(index)].sort();

  it("are nine, each told apart by what it is called on, in the engine's own words", () => {
    const words = Object.fromEntries(
      several.map((name) => [
        name,
        formsOf(index, name).map((one) => `${one.words} (${one.form.package})`),
      ]),
    );
    expect(words).toEqual({
      append: ["of a list (core)", "of a frame (data)"],
      boxplot: ["of a plot (plot)", "of a frame (plot)"],
      density: ["of a plot (plot)", "of a frame (plot)"],
      histogram: ["of a plot (plot)", "of a frame (plot)"],
      max: ["of values (core)", "of a frame (data)"],
      min: ["of values (core)", "of a frame (data)"],
      // A causal graph drawn is the third `plot`, from Zeff 0.10.0.
      plot: ["of a frame (plot)", "of a result (plot)", "of a causal graph (identify)"],
      // The engine's words for the quantile of a distribution are these, from Zeff 0.10.0
      // (until then the app made "of a distribution" from the type of the value).
      quantile: ["of a frame (data)", "of values (dist)"],
      summary: ["of a frame (data)", "of a result (results)"],
    });
    // No two functions of a name read the same, and none says its package to be told apart.
    for (const name of several) {
      const forms = formsOf(index, name);
      expect(new Set(forms.map((one) => one.words)).size, name).toBe(forms.length);
      expect(
        forms.map((one) => one.words),
        name,
      ).toEqual(forms.map((one) => one.function.called));
    }
  });

  it("are worded, in an index a test writes by hand, as the engine words every function", () => {
    // `calledOn` of `index-fixture.ts`, by which the tests of the app give a function its
    // words: on every function of the engine's own index it gives the engine's.
    let held = 0;
    for (const one of index.packages) {
      for (const each of one.functions) {
        expect(calledOn(each.first?.type ?? null), `${one.name}.${each.name}`).toBe(each.called);
        held += 1;
      }
    }
    expect(held).toBe(286);
  });

  it("each have a page of their own, which the engine gives alone, with its own sections", () => {
    for (const name of several) {
      const forms = formsOf(index, name);
      // The bare name: the engine gives a chooser, and the Help place sets its own from the
      // index, each function with its usage and its one line, under the engine's first line.
      const bare = record(name);
      expect(bare.kind, name).toBe("functions");
      if (bare.kind !== "functions") continue;
      expect(shownOf(bare, index, name, undefined).kind, name).toBe("chooser");
      expect(askedOf(index, name, undefined)).toBe(name);
      const chooser = chooserPage(index, name)!;
      expect(chooser.lead, name).toBe(bare.text.split("\n")[0]);
      expect(chooser.lead).toBe(
        `${name} is ${forms.length === 3 ? "three" : "two"} functions. Choose one by what it is called on.`,
      );
      const taken = new Set<string>();
      for (const [at, one] of forms.entries()) {
        // The function's page, asked for by what it is called on.
        expect(askedOf(index, name, one.form)).toBe(askedFor(one));
        const found = record(askedFor(one));
        expect(found.kind, `${name} ${one.words}`).toBe("function");
        if (found.kind !== "function") continue;
        const shown = shownOf(found, index, name, one.form);
        expect(shown, `${name} ${one.words}`).toEqual({ kind: "one", of: one });
        const doc = docOf(found);
        const [entry] = doc?.entries ?? [];
        expect(doc?.entries).toHaveLength(1);
        expect(entry?.line).toBe(0);
        expect(entry?.name).toBe(name);
        expect(entry?.of).toBe(one.function.called);
        expect(entry?.facts[0]).toBe(one.form.package);
        expect(entry?.does).toBe(one.function.summary);
        // Each function has its own page: no page is given to two.
        expect(taken.has(found.text)).toBe(false);
        taken.add(found.text);
        // The page of one function is not shown as that of another of its name.
        for (const other of forms) {
          if (other === one) continue;
          expect(shownOf(found, index, name, other.form), `${name} ${other.words}`).toEqual({
            kind: "whole",
          });
        }
        // The page's usage is the function's own, as the chooser gives it, and so are its
        // one line and what it is called on in the engine's own chooser.
        expect(found.page.usage, `${name} ${one.words}`).toBe(one.function.usage);
        expect(chooser.groups[0]?.rows[at]).toMatchObject({
          name,
          of: one.words,
          words: one.function.summary,
          usage: one.function.usage,
        });
        expect(bare.page.functions[at], `${name} ${one.words}`).toMatchObject({
          on: one.function.called,
          summary: one.function.summary,
          usage: one.function.usage,
          package: one.form.package,
          ask: askedFor(one),
        });
        // The function the page is of, among those of its name.
        expect(formOf(found.page, forms), `${name} ${one.words}`).toEqual(one);
        // On this page: this function's sections, each once, and no function named over them.
        const outline = doc === null ? [] : outlineOf(doc);
        expect(outline.some((item) => item.entry)).toBe(false);
        expect(new Set(outline.map((item) => item.title)).size).toBe(outline.length);
        // Its first section is the function's own: Usage, or In brief on a page in the fuller
        // form.
        expect(["In brief", "Usage"]).toContain(outline[0]?.title);
        expect(outline.map((item) => item.title)).toContain("Usage");
      }
    }
  });

  it("are told apart by the engine's own hover on a call in a script", () => {
    // The language server of the engine, as the editor asks it: the hover on the name of a
    // call is the page of the function that call would run, and the record of the name's
    // functions whose parts, joined, are that hover says which.
    const uri = "file:///project/scripts/main.zeff";
    const lines = [
      "let d = dataset(wages)",
      "let m = d.reg(wage ~ educ)",
      "d.summary()",
      "m.summary()",
      "d.histogram(wage)",
      "d.plot(x: educ, y: wage).histogram()",
      "d.min(wage)",
      "min(1, 2)",
      "d.plot(x: educ, y: wage)",
      "m.plot()",
    ];
    const ask = (body: object) =>
      (JSON.parse(project.language(JSON.stringify(body))) as string[]).map(
        (one) => JSON.parse(one) as { id?: number; result?: { contents?: { value?: string } } },
      );
    ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: { capabilities: {} } });
    ask({ jsonrpc: "2.0", method: "initialized", params: {} });
    ask({
      jsonrpc: "2.0",
      method: "textDocument/didOpen",
      params: {
        textDocument: { uri, languageId: "zeff", version: 1, text: `${lines.join("\n")}\n` },
      },
    });
    const hoverOn = (line: number, name: string): string => {
      const character = (lines[line] ?? "").lastIndexOf(`${name}(`) + 1;
      const [answer] = ask({
        jsonrpc: "2.0",
        id: 10 + line,
        method: "textDocument/hover",
        params: { textDocument: { uri }, position: { line, character } },
      });
      return answer?.result?.contents?.value ?? "";
    };
    const meant: [number, string, Form][] = [
      [2, "summary", { package: "data", on: "Frame" }],
      [3, "summary", { package: "results", on: "Result" }],
      [4, "histogram", { package: "plot", on: "Frame" }],
      [5, "histogram", { package: "plot", on: "Plot" }],
      [6, "min", { package: "data", on: "Frame" }],
      [7, "min", { package: "core", on: "Float | Date | DateTime" }],
      [8, "plot", { package: "plot", on: "Frame" }],
      [9, "plot", { package: "plot", on: "Result" }],
    ];
    for (const [line, name, form] of meant) {
      const hover = hoverOn(line, name);
      // The hover is a page under the name alone.
      expect(hover.startsWith(`${name}: `), `${lines[line]}: ${hover.slice(0, 60)}`).toBe(true);
      const forms = formsOf(index, name);
      // The records of the word, as the window asks for them: the name, then each function.
      const records = [record(name), ...forms.map((one) => record(askedFor(one)))];
      const found = pageIn(hover, records);
      expect(found?.kind, lines[line]).toBe("function");
      if (found?.kind !== "function") continue;
      expect(formOf(found.page, forms)?.form, lines[line]).toEqual(form);
      // The chooser alone, or the page of another function of the name, is not the hover.
      expect(pageIn(hover, [record(name)]), lines[line]).toBeNull();
      const others = forms.filter((one) => formOf(found.page, forms) !== one);
      expect(
        pageIn(
          hover,
          others.map((one) => record(askedFor(one))),
        ),
        lines[line],
      ).toBeNull();
    }
  });

  it("leave every other name one page, as the engine gives it", () => {
    expect(index.packages.reduce((sum, one) => sum + one.functions.length, 0)).toBe(286);
    for (const name of ["reg", "t_test", "mean", "text", "datasets", "dag"]) {
      expect(formsOf(index, name), name).toHaveLength(1);
      const found = record(name);
      expect(found.kind === "function" && found.page.on, name).toBeNull();
      expect(docOf(found)?.entries[0]?.of, name).toBeNull();
      expect(shownOf(found, index, name, undefined), name).toEqual({ kind: "whole" });
      expect(askedOf(index, name, undefined)).toBe(name);
    }
  });
});
