// The card's reading of a whole call, and of a usage, held to the engine the app carries
// (release 0.5, step 39; open decision #404, point 4). The cuts of half-written calls are in
// `card-cuts-*.node.test.ts`. The engine is the worker as it is built for the browser.
import { describe, expect, it } from "vitest";
import { everyRecord } from "../../tools/help-lib.mjs";
import { callsAround, callsOf, type Call } from "../help/call";
import type { FunctionParts } from "../help/record";
import { cardOf, fills, functionOf, listed, paramsOf, type Row } from "./card";
import { everyScript, PARTS, problemsOf, server } from "./card-held";
import { fixed } from "./errors";
import type { Usage } from "./usage";

const all = everyScript();
const one = server();

describe("a whole call, on every call of every script", { timeout: 120_000 }, () => {
  it("gives each thing it writes to one argument of the engine's usage, and none twice", () => {
    let calls = 0;
    let known = 0;
    const bare = new Set<string>();
    for (const [name, text] of all) {
      one.tell(text);
      for (const call of callsOf(text)) {
        calls += 1;
        const usage = one.usage(call.open + 1);
        if (usage === null) continue;
        const where = `${name}, line ${call.line}: ${call.name}(${call.written.join(", ")})`;
        // Asked inside the call's bracket, the engine answers for this call or for one that
        // begins there (`f(g(x))`, on the name of `g`): never for another.
        if (functionOf(usage.usage) !== call.name) continue;
        if (!listed(usage)) {
          bare.add(usage.usage);
          continue;
        }
        known += 1;
        const params = paramsOf(usage, call.dotted);
        const filled = fills(params, call);
        call.args.forEach((arg, at) => {
          if (!arg.spread) expect(filled[at], `${where}: ${arg.written}`).not.toBeNull();
        });
        params.forEach((param, at) => {
          if (param.kind === "rest" || param.kind === "defines") return;
          expect(filled.filter((to) => to === at).length, `${where}: ${param.name}`).toBeLessThan(
            2,
          );
        });
      }
    }
    // For two functions the engine sends the usage without its arguments: no card is drawn.
    expect([...bare].sort()).toEqual(["len(x)", "seed(n)"]);
    expect(calls).toBeGreaterThan(2_000);
    expect(known / calls).toBeGreaterThan(0.9);
  });
});

describe("the usage of every function of the engine", { timeout: 120_000 }, () => {
  it("is read into the arguments its help page lists, in their order, each with its default", () => {
    const pages = (everyRecord() as { record?: { kind?: string; page?: FunctionParts } }[])
      .filter((found) => found.record?.kind === "function")
      .map((found) => found.record?.page as FunctionParts);
    expect(pages.length).toBeGreaterThan(280);
    let read = 0;
    for (const page of pages) {
      // A constant (`PI`) has no brackets, and no arguments to read.
      if (!page.usage.includes("(")) continue;
      const text = `${page.name}(`;
      one.tell(text);
      const usage = one.usage(text.length);
      if (usage === null) continue;
      // A name with two pages (`append` of a list, and of a frame): the engine gives one.
      if (usage.usage !== page.usage) continue;
      read += 1;
      // The page lists them as the engine numbers them, `...` last, and calls definitions `...`.
      const params = paramsOf(usage, false).sort((a, b) => a.part - b.part);
      expect(
        params.map((param) => (param.kind === "defines" ? "..." : param.name)),
        page.usage,
      ).toEqual(page.arguments.map((argument) => argument.name));
      params.forEach((param, at) => {
        const argument = page.arguments[at] as FunctionParts["arguments"][number];
        expect(param.kind === "option", `${page.usage}: ${param.name}`).toBe(argument.option);
        // A value without a name may have a default the usage does not write (`b` of
        // `chi2_test`): the card says of it only what the usage says.
        if (argument.option || param.standing !== null) {
          expect(param.standing, `${page.usage}: ${param.name}`).toBe(argument.default);
        }
      });
    }
    expect(read).toBeGreaterThan(250);
  });
});

describe("the scripts cut at every character", () => {
  it("are every script kept here, each in one of the six parts", () => {
    const names = [...everyScript().keys()];
    expect(names.length).toBeGreaterThan(80);
    for (const name of names) {
      const parts = PARTS.filter((folders) => folders.some((folder) => name.startsWith(folder)));
      expect(parts.length, name).toBe(1);
    }
  });
});

describe("what the engine's check says of a call", () => {
  /** The card of the innermost call round the mark `¦`, with the check's findings. */
  function card(marked: string) {
    const at = marked.indexOf("¦");
    const text = marked.replace("¦", "");
    const call = callsAround(text, at)[0] as Call;
    one.tell(text);
    const usage = one.usage(call.open + 1) as Usage;
    return { text, card: cardOf(usage, call, at, problemsOf(text), text) };
  }
  const row = (rows: Row[], name: string) => rows.find((one) => one.name === name) as Row;
  const FRAME = "let w = dataset(wages)\n";

  it("names the argument a call needs, which the card marks as needed", () => {
    const { card: found } = card(`${FRAME}w.reg(se: robust¦)\n`);
    expect(row(found.rows, "formula").state).toBe("needed");
    expect(row(found.rows, "fe").state).toBe("left");
    // Once it is written, it is needed no more.
    const { card: written } = card(`${FRAME}w.reg(wage ~ educ, se: robust¦)\n`);
    expect(row(written.rows, "formula").state).toBe("written");
    expect(written.wrong).toBe(0);
  });

  it("names the word that was meant, which written in its place leaves nothing wrong", () => {
    const { text, card: found } = card(
      `${FRAME}w.reg(wage ~ eduk, se: robus, clustr: worker, level: 0.9¦)\n`,
    );
    const wrong = found.rows.filter((one) => one.state === "wrong");
    expect(wrong.map((one) => [one.name, one.fix?.was, one.fix?.replacement])).toEqual([
      ["formula", "eduk", "educ"],
      ["se", "robus", "robust"],
      ["clustr", "clustr", "cluster"],
    ]);
    // The engine's sentence stands in each row, and its question is not said twice.
    expect(row(found.rows, "se").says).toEqual([
      "`robus` is not one of the allowed words: expected one of classical, robust, hc2, hc3",
    ]);
    expect(row(found.rows, "clustr").says).toEqual([
      "`reg` has no argument called `clustr`: unknown argument",
    ]);
    expect(row(found.rows, "formula").says[0]).toBe(
      "no variable `eduk` in `w`: not a variable of w",
    );
    // Each written where it stands, the last first so that the places before it hold.
    let mended = text;
    for (const one of wrong.reverse()) mended = fixed(mended, one.fix!)?.text ?? "";
    expect(mended).toBe(`${FRAME}w.reg(wage ~ educ, se: robust, cluster: worker, level: 0.9)\n`);
    expect(problemsOf(mended)).toEqual([]);
  });

  it("says what is wrong where it names no word, and the card offers nothing to press", () => {
    const { card: found } = card(
      `${FRAME}w.reg(wage ~ educ, level: "high", se: hc2, se: hc3, ¦)\n`,
    );
    expect(row(found.rows, "level")).toMatchObject({
      state: "wrong",
      fix: null,
      says: ["`level` of `reg` must be a Float, but this is a Str: a Str"],
    });
    expect(row(found.rows, "se")).toMatchObject({
      state: "wrong",
      fix: null,
      says: ["`se` is given twice: the second time", "remove one of them"],
    });
  });
});
