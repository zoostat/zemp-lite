// What the column of Help beside the script shows (release 0.5, step 13; open decision #387,
// point 3), on the engine's own pages: the options a call gives, read from whole and
// half-written calls of every sample script, are the ones marked "yours".
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { LineError } from "../editor/errors";
import { calledOn, callWords, markedOf, messageOn, ofFunction, saidOf } from "./beside";
import { callAt, callsOf } from "./call";
import type { FunctionParts, HelpRecord } from "./record";
import { wholeEngine } from "../../tools/engine-lib.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const engine = wholeEngine<{ help_page(name: string): string }>();

/** The engine's page of a function, by its name; `null` where the name has no one function's page. */
function pageOf(name: string): FunctionParts | null {
  const found = JSON.parse(engine.help_page(name)) as HelpRecord | null;
  return found?.kind === "function" ? found.page : null;
}

const scriptsUnder = (folder: string): string[] =>
  readdirSync(`${root}${folder}`, { withFileTypes: true, recursive: true })
    .filter((one) => one.isFile() && one.name.endsWith(".zeff"))
    .map((one) => `${one.parentPath.slice(root.length)}/${one.name}`)
    .sort();
const SAMPLES = [
  ...scriptsUnder("examples/studies"),
  ...scriptsUnder("tests/sandbox/scripts"),
  "docs/spec/zeff_samples.zeff",
];
const from = { path: "scripts/main.zeff", line: 1, character: 0 };
const yours = (page: FunctionParts, text: string, at: string) =>
  Object.fromEntries(
    markedOf(page, callAt(text, text.indexOf(at)))
      .filter((one) => one.yours !== null)
      .map((one) => [one.name, one.yours]),
  );

describe("the options of a function, those the reader's call sets marked", () => {
  const reg = pageOf("reg")!;
  const main = readFileSync(`${root}tests/sandbox/scripts/main.zeff`, "utf8");

  it("lists every argument of the page in its order, an option with its colon and its default", () => {
    const marked = markedOf(reg, null);
    expect(marked.map((one) => one.name)).toEqual([
      "data",
      "formula",
      "fe:",
      "se:",
      "cluster:",
      "weights:",
      "weight_type:",
      "level:",
    ]);
    expect(marked.map((one) => one.standing)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      "sampling",
      "0.95",
    ]);
    expect(marked.find((one) => one.name === "se:")?.type).toBe("classical | robust | hc2 | hc3");
    expect(marked.every((one) => one.yours === null)).toBe(true);
    expect(marked.every((one) => one.text !== "")).toBe(true);
  });

  it("marks the options the call writes, each with what it gives, and leaves a default unmarked", () => {
    expect(yours(reg, main, "reg(lwage ~ educ + exper + exper2, se: robust)")).toEqual({
      "se:": "robust",
    });
    // The third model of the sample, written over two lines.
    const third = main.indexOf("fe: industry + year");
    expect(
      Object.fromEntries(
        markedOf(reg, callAt(main, third))
          .filter((one) => one.yours !== null)
          .map((one) => [one.name, one.yours]),
      ),
    ).toEqual({ "fe:": "industry + year", "cluster:": "worker" });
  });

  it("never marks an argument that is no option, nor an option the page does not have", () => {
    const text = "let m = w.reg(wage ~ educ, formula: other, robust: true, se: hc3)";
    expect(yours(reg, text, "reg")).toEqual({ "se:": "hc3" });
  });

  it("reads a call that is being written: an option half-typed, and one with nothing after its colon", () => {
    expect(yours(reg, "let m = w.reg(wage ~ educ, se: rob", "reg")).toEqual({ "se:": "rob" });
    expect(yours(reg, "let m = w.reg(wage ~ educ, se: robust, cluster:", "reg")).toEqual({
      "se:": "robust",
    });
    expect(
      yours(reg, "let m = w.reg(wage ~ educ,\n    weights: w8,\n    level: 0.9", "reg"),
    ).toEqual({ "weights:": "w8", "level:": "0.9" });
  });

  it("takes the last where an option is written twice", () => {
    expect(yours(reg, "w.reg(y ~ x, se: robust, se: hc3)", "reg")).toEqual({ "se:": "hc3" });
  });

  it("names what the call is called on where the function is called on something", () => {
    const call = callAt(main, main.indexOf("reg(lwage"));
    expect(calledOn(reg, call)).toBe("wages");
    const shown = ofFunction(reg, call, from);
    expect(shown).toMatchObject({
      kind: "function",
      name: "reg",
      does: reg.summary,
      usage: reg.usage,
      call: { line: 14, on: "wages", set: 1 },
    });
    expect(shown.kind === "function" && shown.example).toEqual(reg.examples[0]);
    // A namespace before a name is not what the call is called on.
    const normal = pageOf("dist.normal")!;
    const text = "let z = dist.normal(mean: 0, sd: 2).quantile(0.975)";
    expect(calledOn(normal, callAt(text, text.indexOf("normal")))).toBeNull();
    expect(yours(normal, text, "normal")).toEqual({ "mean:": "0", "sd:": "2" });
  });

  it("says the call in a sentence: its line, what it is on, and what is marked", () => {
    expect(callWords({ line: 4, on: "young", set: 2 })).toEqual({
      before: "Line 4, on",
      on: "young",
      after: "The options it sets are marked.",
    });
    expect(callWords({ line: 4, on: "young", set: 1 }).after).toBe("The option it sets is marked.");
    expect(callWords({ line: 9, on: null, set: 0 })).toEqual({
      before: "Line 9.",
      on: null,
      after: "It sets no option.",
    });
  });
});

describe("every call of every sample script, on the page of its function", () => {
  let calls = 0;
  let marks = 0;
  for (const path of SAMPLES) {
    it(`${path}: each option the call gives is marked with what it gives, whole and cut short`, () => {
      const text = readFileSync(`${root}${path}`, "utf8");
      for (const call of callsOf(text)) {
        const page = pageOf(call.name);
        if (page === null) continue;
        calls += 1;
        const options = new Set(page.arguments.filter((one) => one.option).map((one) => one.name));
        const what = `${call.name} on line ${call.line}`;
        // What is expected, from the call as written: the options of the page it names.
        const expected: Record<string, string> = {};
        for (const one of call.given)
          if (options.has(one.name)) expected[`${one.name}:`] = one.value;
        const marked = markedOf(page, callAt(text, call.from));
        const found = Object.fromEntries(
          marked.filter((one) => one.yours !== null).map((one) => [one.name, one.yours]),
        );
        expect(found, what).toEqual(expected);
        marks += Object.keys(found).length;
        // No argument that is no option is marked, and the page's arguments all stand.
        expect(
          marked.map((one) => one.name.replace(/:$/, "")),
          what,
        ).toEqual(page.arguments.map((one) => one.name));
        // Cut short after each option it gives, the script going on under it: that option
        // and those before it are marked, and none after.
        const givenAt = call.written
          .map((part, at) => ({ part, at }))
          .filter(({ part }) => /^[\p{L}_][\p{L}\p{N}_]*\s*:(?!:)/u.test(part));
        for (const { part, at } of givenAt) {
          const end = text.indexOf(part.split(/\s/)[0]!, call.open);
          const until = callsOf(`${text.slice(0, end)}${part}`).find(
            (one) => one.from === call.from,
          );
          expect(until?.whole, what).toBe(false);
          const short = markedOf(page, until ?? null);
          const so: Record<string, string> = {};
          for (const one of call.written.slice(0, at + 1)) {
            const named = /^([\p{L}_][\p{L}\p{N}_]*)\s*:(?!:)\s*([\s\S]*)$/u.exec(one);
            if (named !== null && options.has(named[1]!)) so[`${named[1]}:`] = named[2]!.trim();
          }
          expect(
            Object.fromEntries(
              short.filter((one) => one.yours !== null).map((one) => [one.name, one.yours]),
            ),
            `${what}, cut after ${part}`,
          ).toEqual(so);
        }
      }
    });
  }

  it("found calls with pages, and options marked, in number", () => {
    expect(calls).toBeGreaterThan(300);
    expect(marks).toBeGreaterThan(100);
  });
});

describe("the message of a line", () => {
  const one = (kind: LineError["kind"], line: number, code: string, from = 0): LineError => ({
    kind,
    line,
    from,
    endLine: line,
    to: from + 3,
    code,
    message: `the message of ${code}`,
    label: "",
    help: [],
  });

  it("is the error of the line before its warning, and the first of several", () => {
    const all = [
      one("warning", 3, "W0201"),
      one("error", 3, "Z0406", 9),
      one("error", 3, "Z0101", 14),
    ];
    expect(messageOn(all, 3)?.code).toBe("Z0406");
    expect(messageOn([one("warning", 3, "W0201"), one("warning", 3, "W0401", 5)], 3)?.code).toBe(
      "W0201",
    );
  });

  it("is none on a line with no message", () => {
    expect(messageOn([one("error", 3, "Z0406")], 4)).toBeNull();
    expect(messageOn([], 1)).toBeNull();
  });

  it("is said as the engine writes the head of a finding, its label and its help", () => {
    expect(
      saidOf({
        ...one("error", 5, "Z0406"),
        message: "`mean` needs `var`",
        help: ["usage: `data.mean(var)`"],
      }),
    ).toEqual(["error[Z0406]: `mean` needs `var`", "  = help: usage: `data.mean(var)`"]);
    expect(saidOf({ ...one("warning", 2, "W0201"), code: null, label: "here" })).toEqual([
      "warning: the message of W0201: here",
    ]);
  });
});
