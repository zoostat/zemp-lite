// The options a call gives, read from whole and half-written calls of every sample script
// (release 0.5, step 13; open decision #387, point 3): the scripts of the studies the app
// offers, the script of the tests' own project, and the specification's sample.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { argAt, callAt, callsAround, callsOf } from "./call";

const root = fileURLToPath(new URL("../../", import.meta.url));

/** Every script under a folder of the repository, by its path from the repository. */
function scriptsUnder(folder: string): string[] {
  return readdirSync(`${root}${folder}`, { withFileTypes: true, recursive: true })
    .filter((one) => one.isFile() && one.name.endsWith(".zeff"))
    .map((one) => `${one.parentPath.slice(root.length)}/${one.name}`)
    .sort();
}

const SAMPLES = [
  ...scriptsUnder("examples/studies"),
  ...scriptsUnder("tests/sandbox/scripts"),
  "docs/spec/zeff_samples.zeff",
];
const read = (path: string) => readFileSync(`${root}${path}`, "utf8");

/** Whether the brackets of a piece of code are each closed in it, texts apart. */
function balanced(code: string): boolean {
  const open: string[] = [];
  const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  let text = false;
  for (let at = 0; at < code.length; at++) {
    const one = code[at] as string;
    if (text) {
      if (one === "\\") at += 1;
      else if (one === '"') text = false;
    } else if (one === '"') text = true;
    else if ("([{".includes(one)) open.push(one);
    else if (one in pairs && open.pop() !== pairs[one]) return false;
  }
  return open.length === 0 && !text;
}

/** What a call gives, each thing as it is written, in the order written. */
const parts = (call: { written: string[] }) => call.written;

describe("the calls of a script", () => {
  it("reads a call's name, what it is called on, its line, and what it gives", () => {
    const text = [
      "let wages = dataset(wages)",
      "let m = wages.reg(lwage ~ educ + exper, se: robust, cluster: worker)",
    ].join("\n");
    const [first, second] = callsOf(text);
    expect(first).toMatchObject({ name: "dataset", on: null, line: 1, plain: ["wages"] });
    expect(first?.given).toEqual([]);
    expect(second).toMatchObject({
      name: "reg",
      on: "wages",
      line: 2,
      whole: true,
      plain: ["lwage ~ educ + exper"],
      given: [
        { name: "se", value: "robust" },
        { name: "cluster", value: "worker" },
      ],
    });
    expect(text.slice(second?.from, second?.to)).toBe("reg");
    expect(text.slice(second?.open, second?.end)).toBe(
      "(lwage ~ educ + exper, se: robust, cluster: worker)",
    );
  });

  it("parts a call at the commas of its own depth alone, and reads the calls inside it too", () => {
    const text = 'let t = d.tab(vars(a, b), by: [x, y], labels: {a: "A, (the first)", b: "B"})';
    const calls = callsOf(text);
    expect(calls.map((one) => one.name)).toEqual(["tab", "vars"]);
    expect(calls[0]?.plain).toEqual(["vars(a, b)"]);
    expect(calls[0]?.given).toEqual([
      { name: "by", value: "[x, y]" },
      { name: "labels", value: '{a: "A, (the first)", b: "B"}' },
    ]);
    expect(calls[1]).toMatchObject({ name: "vars", on: null, plain: ["a", "b"], given: [] });
  });

  it("reads a call over several lines on one, leaves its comments out, and passes a comma at its end", () => {
    const text = [
      "let m2 = by_joint.glm(",
      "    hurt ~ temperature +",
      "        pressure,          // the two",
      "    family: binomial,",
      "    weights: number, // one row for each kind of joint (a, b)",
      ")",
      "m2",
    ].join("\n");
    const [call] = callsOf(text);
    expect(call).toMatchObject({
      name: "glm",
      on: "by_joint",
      line: 1,
      whole: true,
      plain: ["hurt ~ temperature + pressure"],
      given: [
        { name: "family", value: "binomial" },
        { name: "weights", value: "number" },
      ],
    });
  });

  it("reads nothing inside a text or a comment as code, a raw text and a name in backticks too", () => {
    const text = [
      '// let old = d.reg(y ~ x, se: "robust")',
      'let found = names.matches(r"\\d+(a|b)\\", flags: "i), x: (")',
      "let mean = d.mean(`case`, by: `model`)",
      'let said = format("mean(x): {}", 3) // format(a, b: c)',
    ].join("\n");
    const calls = callsOf(text);
    expect(calls.map((one) => one.name)).toEqual(["matches", "mean", "format"]);
    expect(calls[0]?.plain).toEqual(['r"\\d+(a|b)\\"']);
    expect(calls[0]?.given).toEqual([{ name: "flags", value: '"i), x: ("' }]);
    expect(calls[1]?.plain).toEqual(["`case`"]);
    expect(calls[1]?.given).toEqual([{ name: "by", value: "`model`" }]);
    expect(calls[2]?.plain).toEqual(['"mean(x): {}"', "3"]);
  });

  it("takes neither a word of the language nor a function's own definition for a call", () => {
    const text = [
      "fn twice(x, by: Int = 2) {",
      "    if (x > 0) { return x * by }",
      "    for (i in 1..3) { print(i) }",
      "    x",
      "}",
      "let y = twice(4, by: 3)",
    ].join("\n");
    expect(callsOf(text).map((one) => `${one.name} ${one.line}`)).toEqual(["print 3", "twice 6"]);
  });

  it("names what a call is called on only where that is a name or a path of names", () => {
    const text = [
      "let a = w.where(age > 30).mean(wage)",
      "let b = dist.normal(mean: 0).quantile(0.975)",
      "let c = functions::trim(w)",
      "let d = stats::t_test(w, wage)",
      "let e = w",
      "    .where(age > 30)",
    ].join("\n");
    expect(callsOf(text).map((one) => [one.name, one.on])).toEqual([
      ["where", "w"],
      ["mean", null],
      ["normal", "dist"],
      ["quantile", null],
      ["trim", null],
      ["t_test", null],
      ["where", null],
    ]);
  });

  it("does not take a formula's parts or a path's colons for an option", () => {
    const [call] = callsOf("d.reg(y ~ a + a:b, weights: w)");
    expect(call?.plain).toEqual(["y ~ a + a:b"]);
    expect(call?.given).toEqual([{ name: "weights", value: "w" }]);
    const [other] = callsOf("d.add(z = stats::scale(x))");
    expect(other?.plain).toEqual(["z = stats::scale(x)"]);
  });
});

describe("a call that is being written", () => {
  it("is read to the end of its line where nothing follows it", () => {
    const [call] = callsOf("let m = wages.reg(lwage ~ educ, se: rob");
    expect(call).toMatchObject({
      name: "reg",
      whole: false,
      plain: ["lwage ~ educ"],
      given: [{ name: "se", value: "rob" }],
    });
  });

  it("stops at the end of its line where the script goes on under it", () => {
    const text = [
      "let m = wages.reg(lwage ~ educ, se: rob",
      "",
      "wages.summary()",
      "print(m)",
    ].join("\n");
    const calls = callsOf(text);
    expect(calls.map((one) => [one.name, one.whole])).toEqual([
      ["reg", false],
      ["summary", true],
      ["print", true],
    ]);
    expect(parts(calls[0]!)).toEqual(["lwage ~ educ", "se: rob"]);
    expect(calls[2]?.plain).toEqual(["m"]);
    // The lines under it are not in it: the cursor there is in their own calls, or in none.
    expect(callAt(text, text.indexOf("print") + 6)?.name).toBe("print");
    expect(callAt(text, text.indexOf("wages.summary") + 2)).toBeNull();
  });

  it("goes on over the lines that end with a comma, an operator or an opening bracket", () => {
    const text = [
      "let m = by_joint.glm(",
      "    hurt ~ temperature +",
      "        pressure,",
      "    family: binomial,",
      "    weights: num",
      "let none = by_joint.glm(hurt ~ 1, family: binomial)",
    ].join("\n");
    const [first, second] = callsOf(text);
    expect(first?.whole).toBe(false);
    expect(parts(first!)).toEqual([
      "hurt ~ temperature + pressure",
      "family: binomial",
      "weights: num",
    ]);
    expect(second).toMatchObject({ whole: true, line: 6, plain: ["hurt ~ 1"] });
  });

  it("gives an option with nothing after its colon yet, and a text not yet closed", () => {
    const [call] = callsOf("let m = wages.reg(lwage ~ educ, se:");
    expect(call?.given).toEqual([{ name: "se", value: "" }]);
    const [other] = callsOf('let p = w.plot(x: wage).histogram(title: "Wages, by');
    expect(other?.given).toEqual([{ name: "x", value: "wage" }]);
    const [, last] = callsOf('let p = w.plot(x: wage).histogram(title: "Wages, by');
    expect(last?.given).toEqual([{ name: "title", value: '"Wages, by' }]);
  });

  it("inside a block is closed by the block's brace, and the calls after it are read as they are", () => {
    const text = ["if ok {", "    let m = d.reg(y ~ x, se: hc3", "}", "d.mean(x, by: g)"].join(
      "\n",
    );
    const calls = callsOf(text);
    expect(calls.map((one) => [one.name, one.whole])).toEqual([
      ["reg", false],
      ["mean", true],
    ]);
    expect(parts(calls[0]!)).toEqual(["y ~ x", "se: hc3"]);
    expect(parts(calls[1]!)).toEqual(["x", "by: g"]);
  });
});

describe("the call a place is on or in", () => {
  const text = "let m = wages.reg(lwage ~ log(educ), se: robust)\n\nlet n = 3\n";

  it("is the call whose name holds the place, at either end of the name too", () => {
    const at = text.indexOf("reg");
    for (const place of [at, at + 1, at + 3]) expect(callAt(text, place)?.name).toBe("reg");
    expect(callAt(text, text.indexOf("log") + 1)?.name).toBe("log");
  });

  it("is otherwise the innermost call whose brackets hold it", () => {
    expect(callAt(text, text.indexOf("lwage"))?.name).toBe("reg");
    expect(callAt(text, text.indexOf("educ"))?.name).toBe("log");
    expect(callAt(text, text.indexOf("robust") + 6)?.name).toBe("reg");
  });

  it("is none outside every call: before a call, after its bracket, on another line", () => {
    expect(callAt(text, 0)).toBeNull();
    expect(callAt(text, text.indexOf("wages"))).toBeNull();
    expect(callAt(text, text.indexOf(")\n\n") + 1)).toBeNull();
    expect(callAt(text, text.indexOf("let n"))).toBeNull();
  });

  it("is a half-written call up to the end of its line", () => {
    const half = "let m = wages.reg(lwage ~ educ, se: rob\nlet n = 3";
    expect(callAt(half, half.indexOf("rob") + 3)?.name).toBe("reg");
    expect(callAt(half, half.indexOf("let n"))).toBeNull();
  });
});

describe("what a call gives, each where it stands", () => {
  // For the card of a call (release 0.5, step 39; open decision #404, point 4).
  const text =
    'let m = w.reg(wage ~ educ,  se : robust, // a note, with a comma\n    x = 1, ..more, "a, b" )\n';
  const reg = callsOf(text)[0]!;

  it("has each argument's place, its name, and whether it is a definition or a spread", () => {
    expect(
      reg.args.map((arg) => [
        text.slice(arg.from, arg.to),
        arg.name,
        arg.value,
        arg.defines,
        arg.spread,
      ]),
    ).toEqual([
      ["wage ~ educ", null, "wage ~ educ", false, false],
      ["se : robust", "se", "robust", false, false],
      ["x = 1", null, "x = 1", true, false],
      ["..more", null, "..more", false, true],
      ['"a, b"', null, '"a, b"', false, false],
    ]);
    expect(text[reg.args[1]!.colon]).toBe(":");
    expect(reg.args[0]!.colon).toBe(-1);
    // A comparison is no definition, nor is a name given with its colon.
    const others = callsOf("f(a == b, c: d = e)")[0]!;
    expect(others.args.map((arg) => arg.defines)).toEqual([false, false]);
  });

  it("finds the argument a place is in, from its first character to the comma after it", () => {
    const inArg = (at: number) => argAt(reg, at)?.written ?? null;
    expect(inArg(text.indexOf("wage"))).toBe("wage ~ educ");
    // In the blanks before an argument the place is in none; at its first character it is in it.
    expect(inArg(text.indexOf(",  se") + 2)).toBeNull();
    expect(inArg(text.indexOf("se :"))).toBe("se : robust");
    expect(inArg(text.indexOf(", //"))).toBe("se : robust");
    expect(inArg(text.indexOf("robust") + 6)).toBe("se : robust");
    expect(inArg(text.indexOf('"a, b"') + 3)).toBe('"a, b"');
    // An empty room has none.
    const empty = callsOf("f(a, , b)")[0]!;
    expect(argAt(empty, 5)).toBeNull();
    expect(argAt(empty, 3)?.written).toBe("a");
  });

  it("knows a dot before the name, whatever stands before the dot", () => {
    const dotted = (one: string) => callsOf(one).map((call) => [call.name, call.dotted]);
    expect(dotted("w.reg(y ~ x)")).toEqual([["reg", true]]);
    expect(dotted("[m1, m2].report()")).toEqual([["report", true]]);
    expect(dotted("f(x).g(1)")).toEqual([
      ["f", false],
      ["g", true],
    ]);
    expect(dotted("w\n    .where(a > 1)")).toEqual([["where", true]]);
    // A range is two dots, and no dot before a name.
    expect(dotted("filter(1..len(l), f)")).toEqual([
      ["filter", false],
      ["len", false],
    ]);
  });

  it("lists the calls round a place, the innermost first, and none on a call's name", () => {
    const nested = "w.reg(log(wage) ~ educ, level: round(0.95, 2))";
    const round = (at: number) => callsAround(nested, at).map((call) => call.name);
    expect(round(nested.indexOf("0.95"))).toEqual(["round", "reg"]);
    expect(round(nested.indexOf("wage"))).toEqual(["log", "reg"]);
    expect(round(nested.indexOf("educ"))).toEqual(["reg"]);
    expect(round(nested.indexOf("reg"))).toEqual([]);
    expect(round(nested.indexOf("round") + 2)).toEqual(["reg"]);
    // After the closing bracket the call is left; a call not yet closed holds its line's end.
    expect(round(nested.length)).toEqual([]);
    expect(callsAround("w.reg(wage ~ educ, ", 19).map((call) => call.name)).toEqual(["reg"]);
  });
});

describe("every sample script", () => {
  it("is one of the scripts the tests know of", () => {
    expect(SAMPLES.length).toBeGreaterThanOrEqual(28);
    expect(SAMPLES).toContain("tests/sandbox/scripts/main.zeff");
    expect(SAMPLES).toContain("examples/studies/orings/scripts/2_the_model.zeff");
  });

  for (const path of SAMPLES) {
    const text = read(path);
    const calls = callsOf(text);

    it(`${path}: every call is whole, and what it gives is what stands between its brackets`, () => {
      expect(calls.length).toBeGreaterThan(0);
      for (const call of calls) {
        const what = `${call.name} on line ${call.line}`;
        expect(call.whole, what).toBe(true);
        expect(text.slice(call.from, call.to), what).toBe(call.name);
        expect(text.slice(0, call.from).split("\n").length, what).toBe(call.line);
        expect(text[call.open], what).toBe("(");
        expect(text[call.end - 1], what).toBe(")");
        // Each part is whole in itself: no comma inside a bracket or a text parted it.
        for (const part of parts(call)) expect(balanced(part), `${what}: ${part}`).toBe(true);
        for (const one of call.given) expect(one.value, `${what}: ${one.name}`).not.toBe("");
        // What is written is the arguments with no name and the options, and nothing else.
        expect([...call.written].sort(), what).toEqual(
          [...call.plain, ...call.given.map((one) => `${one.name}: ${one.value}`)].sort(),
        );
        // Put together again they are the call, its comments, its line breaks and a last
        // comma apart.
        const inside = callsOf(`f(${parts(call).join(", ")})`)[0]!;
        expect(parts(inside), what).toEqual(parts(call));
      }
    });

    it(`${path}: every call cut after each thing it gives is read as far as it is written`, () => {
      for (const call of calls) {
        const whole = parts(call);
        // Where each part ends in the text: the commas of the call's own depth, and its end.
        const inside = text.slice(call.open + 1, call.end - 1);
        const ends: number[] = [];
        for (let at = 0, deep = 0, quoted = false; at <= inside.length; at++) {
          const one = inside[at];
          if (quoted) {
            if (one === "\\") at += 1;
            else if (one === '"' || one === "\n") quoted = false;
            continue;
          }
          if (one === "/" && inside[at + 1] === "/") {
            at = inside.indexOf("\n", at) < 0 ? inside.length : inside.indexOf("\n", at);
            continue;
          }
          if (one === '"') quoted = true;
          else if (one !== undefined && "([{".includes(one)) deep += 1;
          else if (one !== undefined && ")]}".includes(one)) deep -= 1;
          else if ((one === "," && deep === 0) || one === undefined) ends.push(at);
        }
        const what = `${call.name} on line ${call.line}`;
        ends.forEach((end, given) => {
          if (given >= whole.length) return;
          // Cut where the part ends, the script ending there, and then going on under it.
          const cut = text.slice(0, call.open + 1) + inside.slice(0, end).trimEnd();
          for (const after of ["", "\n\nlet later = other.mean(x, by: g)\n"]) {
            const found = callAt(cut + after, call.from);
            expect(found, what).not.toBeNull();
            expect(found?.name, what).toBe(call.name);
            expect(found?.whole, what).toBe(false);
            expect(parts(found!), `${what}, cut after ${given + 1}`).toEqual(
              whole.slice(0, given + 1),
            );
          }
        });
      }
    });
  }
});
