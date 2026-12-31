// A test that runs the engine itself, under Node, so it is named `.node.test.ts`; it needs the
// worker built (`npm run build:worker`).
//
// The last output of a script, laid out again when a project is opened (open decision #179;
// release 0.5, step 26): what the worker gives of a recorded run is, statement for statement,
// what the run itself gave when it ran, so that the page laid out from the record is the page
// of the run. And a script edited since its run is laid against the text that ran, which the
// interface keeps, with the stale rules applying.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { LastOutput, Ranged, StatementInfo } from "../engine/messages";
import { notesOf } from "../margin/notes";
import { marks } from "../margin/stale";
import { wholeEngine } from "../../tools/engine-lib.mjs";
import { restoredRun } from "./restored";
import { blocks } from "./run";

interface Project {
  add_file(path: string, bytes: Uint8Array): boolean;
  run(
    script: string,
    text: string,
    deviceBytes: number,
    width: number,
    only: Uint32Array | undefined,
    aside: boolean,
    record: boolean,
  ): string;
  last_output(script: string, kept: string | undefined): string;
}

/** 31 December 2026, 14:03:22, as the worker's clock counts. */
const AT = 1_798_725_802_000_000;
let clock = AT;
const engine = wholeEngine<{
  Project: new (name: string) => Project;
  statements(script: string, text: string): string;
}>({ now: () => clock });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const at = path.join(root, "tests", "records", "project");
const SCRIPT = "scripts/main.zeff";
const sample = fs.readFileSync(path.join(at, SCRIPT), "utf8");

const rangesOf = (text: string): Ranged[] =>
  (JSON.parse(engine.statements(SCRIPT, text)) as { statements: Ranged[] }).statements;

/** A project with the sample's data, its script as `text`, run once and recorded. */
function ran(text: string): { project: Project; statements: StatementInfo[]; exit: number } {
  const project = new engine.Project("restored");
  for (const file of ["zeff.toml", "data/pay.csv"]) {
    project.add_file(file, new Uint8Array(fs.readFileSync(path.join(at, file))));
  }
  project.add_file(SCRIPT, new TextEncoder().encode(text));
  clock = AT;
  const done = JSON.parse(project.run(SCRIPT, text, 0, 0, undefined, false, true)) as {
    exit_code: number;
    statements: StatementInfo[];
  };
  return { project, statements: done.statements, exit: done.exit_code };
}

const lastOf = (project: Project, kept?: string): LastOutput =>
  JSON.parse(project.last_output(SCRIPT, kept)) as LastOutput;

/**
 * The facts of a statement that a record keeps: all but the bytes the engine counted for it,
 * and whether its result came from the cache, which the page of a run laid out again does
 * not say.
 */
function facts(one: StatementInfo): StatementInfo {
  const kept: StatementInfo = { ...one, memory: null };
  delete kept.cached;
  return kept;
}

const SCRIPTS: Record<string, string> = {
  "the sample: a seed, a file read, prints, a draw, a warning and a file written": sample,
  "a fit, a frame kept to some rows and a number": [
    'let pay = import("data/pay.csv")',
    "let fit = pay.reg(pay ~ years)",
    "fit",
    "let high = pay.where(pay > 20)",
    "high",
    "print(2 + 2)",
    "",
  ].join("\n"),
  "a plot printed and a plot bound": [
    'let pay = import("data/pay.csv")',
    "pay.scatter(years, pay)",
    "let kept = pay.scatter(years, pay)",
    "print(1 + 1)",
    "",
  ].join("\n"),
  "a run that stops at an error": [
    'let pay = import("data/pay.csv")',
    "print(pay)",
    'let more = import("data/none.csv")',
    "print(2)",
    "",
  ].join("\n"),
};

describe("a script's last output as the worker gives it from the record", () => {
  for (const [name, text] of Object.entries(SCRIPTS)) {
    it(`is what the run gave when it ran: ${name}`, () => {
      const { project, statements, exit } = ran(text);
      const output = lastOf(project);
      expect(output.script_text).toBe(text);
      expect(output.began).toEqual({ "2026-12-31T14-03-22": "31 December at 14:03:22" });
      const run = restoredRun(SCRIPT, output, rangesOf(text));
      expect(run).not.toBeNull();
      // Every statement's facts, what it printed and what it said, as the run's outcome had them.
      expect(run!.info.map(facts)).toEqual(statements.map(facts));
      expect(run!.state).toBe(exit === 0 ? "done" : "failed");
      // The statements that ran are the ones laid out, each said to be of that run.
      expect(run!.statements.map((one) => one.line)).toEqual(
        statements.filter((one) => one.ran).map((one) => one.line),
      );
      expect(new Set(run!.statements.map((one) => one.ranAt))).toEqual(
        new Set(["ran 31 December at 14:03:22"]),
      );
    });
  }

  it("lays out a plot's heading and says its figure is not there, printed or bound", () => {
    const text = SCRIPTS["a plot printed and a plot bound"] as string;
    const { project } = ran(text);
    const run = restoredRun(SCRIPT, lastOf(project), rangesOf(text))!;
    const made = blocks(run);
    // The first statement has the engine's note of the file it read.
    expect(made.map((one) => [one.line, one.noFigure ?? false])).toEqual([
      [1, false],
      [2, true],
      [3, true],
      [4, false],
    ]);
    expect(made[1]?.printed.startsWith("plot: ")).toBe(true);
    expect(made[2]?.printed).toBe("");
    // Nothing leads to Plots: the engine has no plot of that run.
    expect(notesOf(run).map((one) => one.place)).toEqual([null, null, null, null]);
  });

  it("lays out a run that stopped: the error under its statement, and nothing after it", () => {
    const text = SCRIPTS["a run that stops at an error"] as string;
    const { project } = ran(text);
    const run = restoredRun(SCRIPT, lastOf(project), rangesOf(text))!;
    expect(notesOf(run).map((one) => one.state)).toEqual(["fresh", "fresh", "failed", "not run"]);
    const failed = blocks(run).find((one) => one.state === "failed");
    expect(failed?.line).toBe(3);
    expect(failed?.said.some((one) => one.kind === "error")).toBe(true);
    expect(typeof failed?.error?.["code"]).toBe("string");
  });
});

describe("a script edited since its run", () => {
  const edited = sample.replace("draw(4)", "draw(5)");

  it("is laid against the text that ran, which the interface kept, and marked by the stale rules", () => {
    const { project } = ran(sample);
    // The script was edited and saved before the project was closed.
    project.add_file(SCRIPT, new TextEncoder().encode(edited));
    expect(lastOf(project).script_text).toBeNull();
    const output = lastOf(project, sample);
    expect(output.script_text).toBe(sample);
    const run = restoredRun(SCRIPT, output, rangesOf(sample))!;
    const marked = marks(run, edited, rangesOf(edited));
    expect(notesOf(run, marked).map((one) => [one.line, one.state])).toEqual([
      [3, "fresh"],
      [4, "fresh"],
      [5, "fresh"],
      [6, "edited"],
      [7, "stale"],
      [8, "stale"],
      [9, "stale"],
    ]);
  });

  it("is not laid out where the text that ran is not to be had", () => {
    const { project } = ran(sample);
    project.add_file(SCRIPT, new TextEncoder().encode(edited));
    for (const kept of [undefined, edited, "print(1)\n"]) {
      const output = lastOf(project, kept);
      expect(output.last).not.toBeNull();
      expect(restoredRun(SCRIPT, output, rangesOf(sample))).toBeNull();
    }
  });
});

describe("a script never run", () => {
  it("has no last output, and nothing is laid out", () => {
    const project = new engine.Project("never");
    project.add_file(SCRIPT, new TextEncoder().encode(sample));
    const output = lastOf(project);
    expect(output).toEqual({ type: "lastOutput", last: null, began: {}, script_text: null });
    expect(restoredRun(SCRIPT, output, rangesOf(sample))).toBeNull();
  });

  it("has none either where the check refused the script: none of its statements ran", () => {
    const text = "let a = 1\nprint(b)\n";
    const { project, exit } = ran(text);
    expect(exit).not.toBe(0);
    const output = lastOf(project);
    // The refused run is recorded, with an output in which no statement ran.
    expect(output.last?.statements.map((one) => one.ran)).toEqual([false, false]);
    expect(restoredRun(SCRIPT, output, rangesOf(text))).toBeNull();
  });

  it("has none after a run the check refused, though the run before it printed: the engine lets the earlier output go", () => {
    const good = "let a = 1\nprint(a)\n";
    const { project } = ran(good);
    expect(restoredRun(SCRIPT, lastOf(project), rangesOf(good))).not.toBeNull();
    const refused = "let a = 1\nprint(b)\n";
    project.add_file(SCRIPT, new TextEncoder().encode(refused));
    clock = AT + 5_000_000;
    project.run(SCRIPT, refused, 0, 0, undefined, false, true);
    const output = lastOf(project, good);
    expect(output.last?.run).toBe("2026-12-31T14-03-27");
    expect(output.last?.statements.some((one) => one.ran)).toBe(false);
    expect(restoredRun(SCRIPT, output, rangesOf(refused))).toBeNull();
  });
});
