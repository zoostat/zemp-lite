// A test that asks the engine itself, under Node, so it is named `.node.test.ts` and
// type-checked with the tools; it needs the worker built (`npm run build:worker`).
//
// A slip in a statement of the console is said in the engine's words, and the word that puts
// it right is the one the engine names (open decision #435, point 4): the statement with that
// word in it has no slip left.
import { describe, expect, it } from "vitest";
import { wholeEngine } from "../../tools/engine-lib.mjs";
import { errorsOf } from "../editor/errors";
import { composed, mended, slipsOf } from "./console";

const SCRIPT = "scripts/main.zeff";
const WAGES = "let wages = frame(wage = [1.0, 2.0, 3.0], educ = [8, 12, 16])\n";

const { Project } = wholeEngine() as unknown as {
  Project: new (name: string) => { check(script: string, text: string): string };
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
