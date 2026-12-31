// A test that asks the engine itself, under Node, so it is named `.node.test.ts` and
// type-checked with the tools; it needs the worker built (`npm run build:worker`).
//
// A slip in a statement of the console is said in the engine's words, and the word that puts
// it right is the one the engine names (open decision #435, point 4): the statement with that
// word in it has no slip left.
import { describe, expect, it } from "vitest";
import { wholeEngine } from "../../tools/engine-lib.mjs";
import { errorsOf } from "../editor/errors";
import type { Needs } from "../engine/messages";
import { bringing, composed, heldBack, mended, slipsOf, startsOf } from "./console";

const SCRIPT = "scripts/main.zeff";
const WAGES = "let wages = frame(wage = [1.0, 2.0, 3.0], educ = [8, 12, 16])\n";

const { Project } = wholeEngine() as unknown as {
  Project: new (name: string) => {
    check(script: string, text: string): string;
    dependencies(script: string, text: string): string;
    run(
      script: string,
      text: string,
      deviceBytes: number,
      width: number,
      only: Uint32Array | undefined,
      aside: boolean,
      record: boolean,
      fresh: boolean,
    ): string;
  };
};
const project = new Project("wages");

function slips(statement: string) {
  const { text, from } = composed(WAGES, [], statement);
  const { findings } = JSON.parse(project.check(SCRIPT, text)) as {
    findings: Record<string, unknown>[];
  };
  return slipsOf(errorsOf(findings, SCRIPT, text), from, statement);
}

describe("the word that puts a slip right", () => {
  it("is the engine's, and leaves no slip", () => {
    for (const [wrong, right] of [
      ["wages.mean(wagge)", "wages.mean(wage)"],
      ["wages.reg(\n    wage ~ eduk,\n)", "wages.reg(\n    wage ~ educ,\n)"],
      ["prnt(3)", "print(3)"],
      ["wages.reg(wage ~ educ, se: robus)", "wages.reg(wage ~ educ, se: robust)"],
    ] as const) {
      const [slip] = slips(wrong);
      expect(slip, wrong).toBeDefined();
      if (slip === undefined) continue;
      expect(slip.sentence, wrong).toMatch(/Did you mean `\w+`\?$/);
      expect(mended(wrong, slip)).toBe(right);
      expect(slips(right), right).toEqual([]);
    }
  });
});

const graphOf = (text: string) =>
  (JSON.parse(project.dependencies(SCRIPT, text)) as { statements: Needs[] }).statements;

describe("what the engine says a statement does", () => {
  it("holds back one that writes a file, itself or through what it needs", () => {
    const held = (statement: string, kept: string[] = []) => {
      const { text, from } = composed(WAGES, kept, statement);
      return heldBack(graphOf(text), from);
    };
    const words = "It writes a file once it is asked";
    expect(held("wages.mean(wage)")).toBeNull();
    expect(held('wages.save("data/out.csv")')).toBe(words);
    expect(held('export(wages.summary([wage]), "output/one.tex")')).toBe(words);
    // No function can hide one: the engine lets a script write, and not a function.
    for (const write of ['x.save("data/out.csv")', 'export(x, "output/one.tex")']) {
      const text = `fn keep(x: Frame) -> Frame {\n    ${write}\n    return x\n}\n`;
      expect(project.check(SCRIPT, text)).toContain("is allowed only in a script");
    }
  });
});

describe("a statement run alone", () => {
  // Without the draws before it, it would draw the numbers of the first (release 0.5, step 33).
  const script = [
    "seed(1)",
    "let d = frame(x = [1, 2, 3, 4, 5, 6, 7, 8, 9])",
    "let a = d.sample(4)",
    "let c = 5",
    "let b = d.sample(4)",
    "print(b)",
    "",
  ].join("\n");
  const run = (only?: number[]) => {
    const lines = only === undefined ? undefined : new Uint32Array(only);
    const done = JSON.parse(project.run(SCRIPT, script, 0, 0, lines, true, false, false));
    return (done as { statements: { line: number; stdout: string }[] }).statements.find(
      (one) => one.line === 6,
    )?.stdout;
  };

  it("runs with every draw before it, and so draws the numbers of the whole script's run", () => {
    const own = graphOf(script).find((one) => one.line === 6);
    expect(own?.needs).toEqual([1, 2, 5, 6]);
    expect(own?.runs).toEqual([1, 2, 3, 5, 6]);
    expect(run()).toContain("4 rows");
    expect(run(own?.runs)).toBe(run());
    expect(run(own?.needs)).not.toBe(run());
  });
});

describe("into the script, by the engine's own reading", () => {
  const put = (kept: string[], statement: string, script = WAGES, cursor = 1) => {
    const all = [...kept, statement];
    const starts = startsOf(WAGES, all);
    const graph = graphOf(composed(WAGES, all, "").text);
    const lines = script.split("\n");
    const now = graphOf(script);
    return bringing({
      chosen: [all.length],
      own: all.map((text, at) => ({ id: at + 1, text, line: starts[at] ?? 0 })),
      graph,
      script: now.map((one, at) => ({
        line: one.line,
        end: (now[at + 1]?.line ?? lines.length) - 1,
        makes: one.makes,
      })),
      lines,
      cursor,
      put: {},
    });
  };

  it("brings what a statement rests on, and leaves a script the engine finds no fault in", () => {
    const script = `${WAGES}let older = 3\n`;
    const found = put(
      ["let older = wages.where(educ > 8)", "let spare = 1", "let top = older.max(wage)"],
      "print(top, older.mean(wage))",
      script,
    );
    expect(found.writes.map((one) => one.text)).toEqual([
      "let older_2 = wages.where(educ > 8)",
      "let top = older_2.max(wage)",
      "print(top, older_2.mean(wage))",
    ]);
    const lines = script.split("\n");
    lines.splice(found.line, 0, ...found.writes.map((one) => one.text));
    const { findings } = JSON.parse(project.check(SCRIPT, lines.join("\n"))) as {
      findings: { severity?: string; kind?: string }[];
    };
    expect(findings.filter((one) => JSON.stringify(one).includes('"error"'))).toEqual([]);
  });
});
