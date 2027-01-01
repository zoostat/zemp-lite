import { describe, expect, it } from "vitest";
import type { Usage } from "./signature";
import { lineOf, signsIn, ticked } from "./strip";

/** A usage from its pieces: the head, the arguments, and what stands after them. */
function usage(head: string, names: string[], tail = ")", between = ", "): Usage {
  let text = head;
  const parts = names.map((name, at): [number, number] => {
    if (at > 0) text += between;
    const from = text.length;
    text += name;
    return [from, text.length];
  });
  return { usage: text + tail, parts, active: null, summary: "", docs: [] };
}
const REG = usage("data.reg(", [
  "formula",
  "fe: Terms",
  "se: classical | robust | hc2 | hc3",
  "cluster: Var",
  "weights: Var",
  "level: Float = 0.95",
]);
const shown = (one: Usage, active: number | null, room: number) => {
  const line = lineOf({ ...one, active }, room);
  return `${line.before}[${line.now}]${line.after}`;
};

describe("the usage in the strip", () => {
  it("is whole where it fits, the argument being written apart", () => {
    const line = lineOf({ ...REG, active: 1 }, 200);
    expect(line.before + line.now + line.after).toBe(REG.usage);
    expect(line.now).toBe("fe: Terms");
    expect(lineOf({ ...REG, active: 1 }, REG.usage.length).after).not.toContain("…");
  });

  it("is cut between arguments, the one being written in view with those round it", () => {
    expect(shown(REG, 0, 40)).toBe("data.reg([formula], fe: Terms, …)");
    expect(shown(REG, 3, 50)).toBe("data.reg(…, [cluster: Var], weights: Var, …)");
    expect(shown(REG, 5, 50)).toBe("data.reg(…, weights: Var, [level: Float = 0.95])");
  });

  it("never leaves the argument out nor runs past the room, at any argument and any width it fits in", () => {
    for (let active = 0; active < REG.parts.length; active += 1) {
      for (let room = 55; room < 160; room += 1) {
        const line = lineOf({ ...REG, active }, room);
        expect(REG.usage).toContain(line.now);
        expect(line.now).not.toBe("");
        expect((line.before + line.now + line.after).length).toBeLessThanOrEqual(room);
      }
    }
  });

  it("keeps its beginning where no argument is being written", () => {
    expect(shown(REG, null, 40)).toBe("data.reg(formula, fe: Terms, …)[]");
    expect(shown(usage("PI(", []), null, 40)).toBe("PI()[]");
  });

  it("keeps the function's name, where the engine counts the value before the dot as an argument", () => {
    const text = "data.glm(formula, link: logit, level: Float)";
    const parts = ["data", "formula", "link: logit", "level: Float"].map(
      (name): [number, number] => [text.indexOf(name), text.indexOf(name) + name.length],
    );
    expect(shown({ usage: text, parts, active: null, summary: "", docs: [] }, 3, 30)).toBe(
      "data.glm(…, [level: Float])",
    );
    // And where it gives `...` last, though it is written before another.
    const print = 'print(x, ..., sep: Str = " ")';
    const given: [number, number][] = [
      [6, 7],
      [14, 28],
      [9, 12],
    ];
    expect(shown({ usage: print, parts: given, active: null, summary: "", docs: [] }, 2, 80)).toBe(
      'print(x, [...], sep: Str = " ")',
    );
  });

  it("is on one line where the engine writes it on several, with what stands between arguments", () => {
    const several = usage("f(\n    ", ["a", "b"], ",\n)", ",\n    ");
    expect(shown(several, 1, 80)).toBe("f(a, [b],)");
    expect(shown(usage("print(", ["x", "sep: Str"], ")", ", ..., "), 1, 80)).toBe(
      "print(x, ..., [sep: Str])",
    );
  });
});

describe("the signs after the arguments a call writes", () => {
  it("stand after each, a tick or a cross, and are cut from the line with their argument", () => {
    const told = ticked(REG, { 0: "written", 2: "wrong" });
    expect(told.usage).toBe(
      "data.reg(formula ✓, fe: Terms, se: classical | robust | hc2 | hc3 ✕, cluster: Var, weights: Var, level: Float = 0.95)",
    );
    expect(told.parts.map(([from, to]) => told.usage.slice(from, to)).slice(0, 3)).toEqual([
      "formula ✓",
      "fe: Terms",
      "se: classical | robust | hc2 | hc3 ✕",
    ]);
    expect(shown(told, 1, 44)).toBe("data.reg(formula ✓, [fe: Terms], …)");
    // None written: the usage as it was.
    expect(ticked(REG, {})).toEqual(REG);
  });

  it("follow the order the usage is written in, where the engine lists `...` last", () => {
    const print = 'print(x, ..., sep: Str = " ")';
    const parts: [number, number][] = [
      [6, 7],
      [14, 28],
      [9, 12],
    ];
    const told = ticked(
      { usage: print, parts, active: null, summary: "", docs: [] },
      {
        0: "written",
        2: "written",
      },
    );
    expect(told.usage).toBe('print(x ✓, ... ✓, sep: Str = " ")');
    expect(told.parts.map(([from, to]) => told.usage.slice(from, to))).toEqual([
      "x ✓",
      'sep: Str = " "',
      "... ✓",
    ]);
  });

  it("are told apart from the words round them, to be coloured", () => {
    expect(signsIn("data.reg(formula ✓, se ✕, ")).toEqual([
      { text: "data.reg(formula ", tick: null },
      { text: "✓", tick: "written" },
      { text: ", se ", tick: null },
      { text: "✕", tick: "wrong" },
      { text: ", ", tick: null },
    ]);
    expect(signsIn("")).toEqual([]);
  });
});
