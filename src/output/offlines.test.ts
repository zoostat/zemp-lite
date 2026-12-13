// Errors on the line (release 0.4, step 12; open decision #377, rule 3): an error the check
// found on a line of the script is shown on that line, and no longer in a block under it.
import { describe, expect, it } from "vitest";
import { offLines, placed } from "./place";
import { begin, end, hear } from "./run";

const SCRIPT = "scripts/main.zeff";
const OUTCOME = { stdout: "", stderr: "", statements: [], frames: [], written: [], stopped: false };

/** What the check found, as `zeff check` prints it. */
const error = (code: string, sentence: string, file: string, line: number) =>
  `error[${code}]: ${sentence}\n  --> ${file}:${line}:3\n   |\n${line}  | the line\n   |   ^^^^ here\n   |\n`;

function checked(found: string) {
  const run = begin(SCRIPT, "let d = dataset(wages)\nd.discribe()\nprint(1)\n", 0, "10:00");
  run.checkOnly = true;
  hear(run, { type: "output", stdout: "", stderr: found }, 0);
  end(run, { ...OUTCOME, exitCode: 2, stderr: found }, 1);
  return run;
}

describe("the check's findings under the lines (#377, rule 3)", () => {
  it("draws no block for an error on a line of the script: the line shows it", () => {
    const run = checked(error("Z0103", "no function is called `discribe`", SCRIPT, 2));
    expect(placed(run)).toHaveLength(1);
    expect(offLines(placed(run), SCRIPT)).toEqual([]);
  });

  it("keeps what is not an error on a line of this script: a warning, an error of another file", () => {
    const run = checked(
      error("Z0103", "no function is called `discribe`", SCRIPT, 2) +
        "warning[W0204]: a division by zero gives NA (line 2)\n" +
        error("Z0103", "no function is called `nosuch`", "scripts/lib.zeff", 3) +
        "error[Z0001]: the project has no script\n",
    );
    const kept = offLines(placed(run), SCRIPT);
    expect(kept.map((one) => [one.block.state, one.block.said.map((said) => said.code)])).toEqual([
      ["failed", ["Z0001"]],
      ["done", ["W0204"]],
      ["failed", ["Z0103"]],
    ]);
    expect(kept.flatMap((one) => one.block.said).map((said) => said.file)).toEqual([
      null,
      null,
      "scripts/lib.zeff",
    ]);
  });

  it("leaves a statement that failed in a run as it was", () => {
    const run = begin(SCRIPT, "print(1)\n", 0, "10:00");
    hear(run, { type: "started", statement: 1, of: 1, line: 1 }, 0);
    hear(
      run,
      {
        type: "output",
        stdout: "",
        stderr: "error[Z0715]: no file `data/none.csv` in the project (line 1)\n",
      },
      1,
    );
    hear(run, { type: "finished", statement: 1, of: 1, line: 1, failed: true }, 2);
    end(run, { ...OUTCOME, exitCode: 1 }, 3);
    const all = placed(run);
    expect(all.map((one) => one.block.state)).toEqual(["failed"]);
    expect(offLines(all, SCRIPT)).toEqual(all);
  });
});
