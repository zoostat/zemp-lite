// What a press on the call's card writes, held to the calls there are and to the engine the
// app carries (release 0.5, step 40; open decision #404, point 5). On every call of every
// script kept here, the cursor at every place a press can find it: a press adds one argument
// with its name, or chooses what is written, and leaves every other argument as it was. Then
// the engine's check reads the calls so written, with a value from each fixed list.
import { describe, expect, it } from "vitest";
import { everyRecord } from "../../tools/help-lib.mjs";
import { callsAround, callsOf, type Call } from "../help/call";
import type { FunctionParts } from "../help/record";
import { cardOf, functionOf, listed, paramsOf, type Param } from "./card";
import { everyScript, problemsOf, server } from "./card-held";
import { aboutValue, valuesOf, writeRow, writeValue, type Writing } from "./card-write";
import type { Usage } from "./usage";

const one = server();
const after = (text: string, made: Writing) =>
  text.slice(0, made.from) + made.insert + text.slice(made.to);

/** Every call of every script whose arguments the engine lists, with its usage. */
function* known(): Generator<{ name: string; text: string; call: Call; usage: Usage }> {
  for (const [name, text] of everyScript()) {
    one.tell(text);
    for (const call of callsOf(text)) {
      const usage = one.usage(call.open + 1);
      if (usage === null || functionOf(usage.usage) !== call.name || !listed(usage)) continue;
      yield { name, text, call, usage };
    }
  }
}

/** The places in a call a press is tried at: after its bracket, in and after each argument. */
const placesOf = (call: Call): number[] => [
  ...new Set([
    call.open + 1,
    ...call.args.flatMap((arg) => [arg.from, arg.to, Math.min(arg.slotTo + 1, call.end - 1)]),
    call.end - 1,
  ]),
];

describe("a press on each row of the card of every call", { timeout: 300_000 }, () => {
  it("adds that argument by its name or chooses what it has, and leaves the others as they were", () => {
    let added = 0;
    let went = 0;
    for (const { name, text: script, call: found, usage } of known()) {
      if (!found.whole) continue;
      // The call alone, with the dot before it: what is round it changes nothing of how a
      // call with its closing bracket is read, and a whole script read for each press is slow.
      const begins = Math.max(0, found.from - 1);
      const text = script.slice(begins, found.end);
      const call = callsOf(text).find((one) => one.open === found.open - begins);
      if (call === undefined) throw new Error(`${name}, line ${found.line}: not read alone`);
      expect(call.written, name).toEqual(found.written);
      const params = paramsOf(usage, call.dotted);
      for (const at of placesOf(call)) {
        // (Inside a call within it the card is that one's.)
        if (callsAround(text, at)[0]?.open !== call.open) continue;
        for (const row of cardOf(usage, call, at, [], text).rows) {
          const where = `${name}, line ${found.line}, ${call.name}, at ${at - call.open}: ${row.name}`;
          const made = writeRow(row, params, call, at, text);
          if (made === null) {
            expect(["rest", "defines"], where).toContain(row.param?.kind);
            continue;
          }
          const now = after(text, made);
          if (row.arg !== null) {
            went += 1;
            expect(now, where).toBe(text);
            const held = row.arg.name === null ? row.arg.written : row.arg.value;
            expect(text.slice(made.anchor, made.head).replace(/\s+/g, " "), where).toContain(
              held.slice(0, 4),
            );
            continue;
          }
          added += 1;
          // Read again, with a value written for it: the call is the same but for the one more.
          const valued = `${now.slice(0, made.head)}zz${now.slice(made.head)}`;
          const again = callsAround(valued, made.head)[0] as Call;
          expect(again.open, where).toBe(call.open);
          expect(again.whole, where).toBe(true);
          const given = again.args.filter((arg) => arg.written !== `${row.name}: zz`);
          expect(again.args.length - given.length, where).toBe(1);
          expect(
            given.map((arg) => arg.written),
            where,
          ).toEqual(call.args.map((arg) => arg.written));
          // None with no name after one that has one, which the language refuses.
          const bare = again.args.map((arg) => arg.name === null && !arg.defines && !arg.spread);
          const named = again.args.findIndex((arg) => arg.name !== null);
          expect(bare.slice(named).includes(true), where).toBe(false);
        }
      }
    }
    expect(added).toBeGreaterThan(20_000);
    expect(went).toBeGreaterThan(5_000);
  });

  it("writes calls the engine reads: a value of a fixed list, in calls of every script", () => {
    const tried = new Map<string, number>();
    let checked = 0;
    for (const { name, text, call, usage } of known()) {
      const params = paramsOf(usage, call.dotted);
      const card = cardOf(usage, call, call.end - 1, [], text);
      for (const row of card.rows) {
        const values = row.param === null || row.arg !== null ? [] : valuesOf(row.param);
        const which = `${call.name}.${row.name}`;
        // Each argument of each function in two of its calls.
        if (values.length === 0 || (tried.get(which) ?? 0) >= 2) continue;
        tried.set(which, (tried.get(which) ?? 0) + 1);
        const at = call.args[0]?.to ?? call.open + 1;
        const made = writeValue(row, params, call, at, text, values.at(-1) as string);
        expect(made, which).not.toBeNull();
        const before = new Set(problemsOf(text).map((error) => error.code));
        const found = problemsOf(after(text, made as Writing)).filter(
          (error) => error.kind === "error" && !before.has(error.code),
        );
        checked += 1;
        // What is asked for may not go with the rest of the call (Z0410, Z0411), or with what
        // is exported (`size:` of a table): that is the function's word. How the call is
        // written is never the error, nor the value itself.
        expect(
          found
            .filter((error) => /^Z03|^Z040[1-8]/.test(error.code ?? ""))
            .filter((error) => error.label !== "not used for a table or a result")
            .map((error) => error.code),
          `${name}, line ${call.line}: ${which}: ${values.at(-1)}`,
        ).toEqual([]);
      }
    }
    expect(checked).toBeGreaterThan(60);
  });
});

describe("the values of the engine's functions", { timeout: 120_000 }, () => {
  it("are lists of bare words, the usage's own default among them, and named in its sentences", () => {
    const pages = (everyRecord() as { record?: { kind?: string; page?: FunctionParts } }[])
      .filter((found) => found.record?.kind === "function")
      .map((found) => found.record?.page as FunctionParts);
    const lists: [string, Param][] = [];
    for (const page of pages) {
      const open = page.usage.indexOf("(");
      if (open < 0) continue;
      const text = page.usage.slice(0, open + 1);
      one.tell(text);
      const usage = one.usage(text.length);
      if (usage === null || usage.usage !== page.usage) continue;
      for (const param of paramsOf(usage, false)) {
        if (valuesOf(param).length > 0) lists.push([`${page.name}.${param.name}`, param]);
      }
    }
    expect(lists.length).toBeGreaterThan(80);
    let words = 0;
    let named = 0;
    for (const [which, param] of lists) {
      const values = valuesOf(param);
      if (param.type === "Bool") {
        if (param.standing !== null) expect(values, which).toContain(param.standing);
        continue;
      }
      if (param.standing !== null && /^[a-z]/.test(param.standing)) {
        expect(values, which).toContain(param.standing);
      }
      for (const value of values) {
        words += 1;
        if (aboutValue(param.says, value).includes(`\`${value}\``)) named += 1;
      }
    }
    // Three values in four are named in the engine's sentence, where the card marks the one
    // the reader is on. Of the others (most of them `weight_type` of a test) the sentence says
    // what the argument is, and the card marks nothing.
    expect(named / words).toBeGreaterThan(0.7);
  });
});
