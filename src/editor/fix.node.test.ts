// The fix the engine gives as data, held to the engine (release 0.5, step 13; open decision
// #377, the fix link): the finding that fills one at Zeff 0.11.0 is Z0109, a name that is
// both a built-in function and a function of the project. Its one replacement is read from
// the engine's own record of the check, written into the script, and the check then finds
// nothing there.
import { describe, expect, it } from "vitest";
import { errorsOf, fixed } from "./errors";
import { wholeEngine } from "../../tools/engine-lib.mjs";

const HELPERS = [
  "/// Twice a number.",
  "/// x: The number.",
  "/// returns: Its double.",
  "/// > helpers::mean(2.0)",
  "/// 4",
  "fn mean(x: Float) -> Float { 2.0 * x }",
  "",
].join("\n");

/** What the engine's check finds in a script of a project that has a function `mean` of its own. */
function checked(text: string): Record<string, unknown>[] {
  const engine = wholeEngine<{
    Project: new (name: string) => {
      add_file(path: string, bytes: Uint8Array): boolean;
      check(script: string, text: string): string;
    };
  }>();
  const project = new engine.Project("demo");
  project.add_file("functions/helpers.zeff", new TextEncoder().encode(HELPERS));
  const answer = JSON.parse(project.check("scripts/main.zeff", text)) as {
    findings: Record<string, unknown>[];
  };
  return answer.findings;
}

describe("the engine's one sure replacement, on the engine", () => {
  const text = "use functions::helpers\nlet a = mean(2.0)\nlet b = 3.0.mean()\nprint(a + b)\n";

  it("is read from the record of Z0109: what to write, and the name it is written over", () => {
    const errors = errorsOf(checked(text), "scripts/main.zeff", text);
    expect(errors.map((one) => [one.code, one.line])).toEqual([
      ["Z0109", 2],
      ["Z0109", 3],
    ]);
    expect(errors[0]?.fix).toEqual({
      replacement: "helpers::mean",
      line: 2,
      from: 8,
      endLine: 2,
      to: 12,
      was: "mean",
    });
    expect(errors[1]?.fix).toMatchObject({ replacement: "helpers::mean", line: 3, from: 12 });
  });

  it("written into the script, leaves the check nothing to find there", () => {
    let now = text;
    for (let round = 0; round < 2; round++) {
      const [first] = errorsOf(checked(now), "scripts/main.zeff", now);
      expect(first?.fix).toBeDefined();
      const after = fixed(now, first!.fix!);
      expect(after).not.toBeNull();
      now = after!.text;
    }
    expect(now).toBe(
      "use functions::helpers\nlet a = helpers::mean(2.0)\nlet b = 3.0.helpers::mean()\nprint(a + b)\n",
    );
    expect(errorsOf(checked(now), "scripts/main.zeff", now)).toEqual([]);
  });

  it("is given by no other finding of a script with errors of several kinds", () => {
    const other = "let w = dataset(wages)\nw.mean()\nw.reg(wage ~ educ, se: robus)\nw.sumary()\n";
    const errors = errorsOf(checked(other), "scripts/main.zeff", other);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.filter((one) => one.fix !== undefined)).toEqual([]);
  });
});
