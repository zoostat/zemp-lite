// A test that runs the engine itself, under Node, so it is named `.node.test.ts`; it needs the
// worker built (`npm run build:worker`).
//
// Past runs (release 0.5, step 25): the list of a project's runs, one run and two runs
// compared, as the worker gives them, say what `zeff runs list`, `zeff runs show` and `zeff
// runs diff` say. The worker's text is held, byte for byte, to what the command line of the
// released engine printed of the same records, which is kept in `tests/records/`; and where
// that command line is on this machine, it is asked again.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { RunShown, RunsCompared, RunsListed } from "../engine/messages";
import { pastRunsOf, printedParts } from "../app/past-runs";
import { wholeEngine } from "../../tools/engine-lib.mjs";

interface Project {
  add_file(path: string, bytes: Uint8Array): boolean;
  file(path: string): Uint8Array | undefined;
  run(
    script: string,
    text: string,
    deviceBytes: number,
    width: number,
    only: Uint32Array | undefined,
    aside: boolean,
    record: boolean,
  ): string;
  runs(): string;
  run_shown(run: string): string;
  runs_compared(first: string, second: string): string;
}

/** 31 December 2026, 14:03:22, as the worker's clock counts, and 65 seconds on. */
const FIRST_AT = 1_798_725_802_000_000;
const SECOND_AT = FIRST_AT + 65_000_000;
const FIRST = "2026-12-31T14-03-22";
const SECOND = "2026-12-31T14-04-27";

let clock = FIRST_AT;
const engine = wholeEngine<{ Project: new (name: string) => Project }>({ now: () => clock });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const at = path.join(root, "tests", "records");
const SCRIPT = "scripts/main.zeff";
const FILES = ["zeff.toml", "data/pay.csv", SCRIPT];
const text = fs.readFileSync(path.join(at, "project", SCRIPT), "utf8");
/** The script of the second run: another seed, and no warning. */
const changed = text
  .replace("seed(1908)", "seed(1909)")
  .replace('warn("the sample is small")\n', "");
const kept = (file: string) => fs.readFileSync(path.join(at, file), "utf8");

interface Done {
  written: string[];
  recorded: string[];
  let_go: string[];
}

/** The small project of `tests/records/project` in an engine, run once, or twice. */
function ran(twice: boolean): { project: Project; done: Done[] } {
  const project = new engine.Project("records");
  for (const file of FILES) {
    project.add_file(file, new Uint8Array(fs.readFileSync(path.join(at, "project", file))));
  }
  clock = FIRST_AT;
  const done = [JSON.parse(project.run(SCRIPT, text, 0, 0, undefined, false, true)) as Done];
  if (twice) {
    clock = SECOND_AT;
    // The interface puts the script's file as it stands before a run.
    project.add_file(SCRIPT, new TextEncoder().encode(changed));
    done.push(JSON.parse(project.run(SCRIPT, changed, 0, 0, undefined, false, true)) as Done);
  }
  return { project, done };
}

const listed = (project: Project) => JSON.parse(project.runs()) as RunsListed;
const shown = (project: Project, run: string) => JSON.parse(project.run_shown(run)) as RunShown;
const compared = (project: Project, first: string, second: string) =>
  JSON.parse(project.runs_compared(first, second)) as RunsCompared;

/**
 * The year of the runs, as the command line writes it. It names the year of a run made in
 * another than this one, by the computer's clock, and what is kept was written by a clock
 * that stands in the runs' own year.
 */
const YEAR = / 2026 at /g;

describe("the runs of a project, as the worker reads them", () => {
  it("lists one run and shows it as the released command line does", () => {
    expect(changed).not.toBe(text);
    const { project } = ran(false);
    expect(listed(project).text).toBe(kept("listed.txt"));
    const run = shown(project, FIRST);
    expect(run.ok && run.text).toBe(kept("shown.txt"));
  });

  it("lists two runs, shows the second and compares them as the released command line does", () => {
    const { project } = ran(true);
    expect(listed(project).text).toBe(kept("listed-two.txt"));
    const run = shown(project, SECOND);
    expect(run.ok && run.text).toBe(kept("shown-second.txt"));
    const both = compared(project, FIRST, SECOND);
    expect(both.ok && both.text).toBe(kept("compared.txt"));
    expect(both.ok && both.diff.agree).toBe(false);
    // The comparison says what was changed between the two: the seed and the warning.
    expect(kept("compared.txt")).toContain(
      "The seeds were 1908 (set at statement 1), then 1909 (set at statement 1).",
    );
    expect(kept("compared.txt")).toContain(
      "The first run alone said warning at line 8: the sample is small",
    );
  });

  it("gives the rows of Past runs their words, and what a run printed under its statements", () => {
    const { project } = ran(true);
    expect(pastRunsOf(listed(project))).toEqual([
      {
        name: SECOND,
        script: SCRIPT,
        began: "31 December at 14:04:27",
        went: "6 statements",
        took: "0 ms",
        engine: "Zeff 0.11.0",
        output: true,
        before: FIRST,
      },
      {
        name: FIRST,
        script: SCRIPT,
        began: "31 December at 14:03:22",
        went: "7 statements, 1 warning",
        took: "0 ms",
        engine: "Zeff 0.11.0",
        // The engine keeps what the last run of a script printed: the first run's went.
        output: false,
        before: null,
      },
    ]);
    // The second run with its statements, each with its own lines of the script.
    const second = shown(project, SECOND);
    const parts = printedParts(second);
    expect(parts.map((part) => part.source)).toEqual([
      "seed(1909)",
      'let pay = import("data/pay.csv")',
      "print(pay)",
      "let noise = dist.normal(0, 1).draw(4)",
      "print(noise)",
      'pay.save("output/pay.csv")',
    ]);
    expect(parts[2]?.printed).toMatch(/^pay: 4 rows × 3 variables\n/);
    expect(parts[1]?.said).toMatch(/^note: data\/pay\.csv read as CSV/);
    expect(parts.every((part) => part.ran)).toBe(true);
    // The first run: its record is there, what it printed is not, nor the script as it was.
    const first = shown(project, FIRST);
    expect(first.ok && first.output).toBeNull();
    expect(first.ok && first.script_text).toBeNull();
    expect(printedParts(first)).toEqual([]);
    // The script changed again: the second run's statements are named by their lines, and
    // only those that printed or said something are given.
    project.add_file(SCRIPT, new TextEncoder().encode(`${changed}print(1)\n`));
    const later = printedParts(shown(project, SECOND));
    expect(later.map((part) => [part.at, part.source])).toEqual([
      ["line 4", null],
      ["line 5", null],
      ["line 7", null],
      ["line 8", null],
    ]);
  });

  it("says in the engine's words that there is no run, and that a run is not found", () => {
    const project = new engine.Project("none");
    expect(listed(project).text).toBe(
      "this project has no recorded run: `zeff run` records each run\n",
    );
    expect(pastRunsOf(listed(project))).toEqual([]);
    const { project: one } = ran(false);
    const missing = shown(one, "2025");
    expect(missing.ok).toBe(false);
    expect(!missing.ok && missing.message).toContain("2025");
    const alone = compared(one, FIRST, FIRST);
    expect(!alone.ok && alone.message).toContain("name the same run");
  });
});

describe("the released command line", () => {
  // The command line is built on the machine a release is made on and is not in the
  // repository (`tests/records/README.md`): where it is there, it is asked again.
  const zeff = path.join(root, "worker", "target", "zeff-0.11.0", "bin", "zeff");
  it.runIf(fs.existsSync(zeff))(
    "lists, shows and compares the worker's two records as kept",
    () => {
      const folder = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-runs-"));
      try {
        for (const file of FILES) {
          fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
          fs.copyFileSync(path.join(at, "project", file), path.join(folder, file));
        }
        const { project, done } = ran(true);
        for (const one of done) {
          for (const file of [...one.recorded, ...one.written]) {
            fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
            fs.writeFileSync(path.join(folder, file), project.file(file) ?? new Uint8Array());
          }
          for (const file of one.let_go) fs.rmSync(path.join(folder, file));
        }
        const says = (...asked: string[]) =>
          execFileSync(zeff, asked, { cwd: folder, encoding: "utf8" }).replace(YEAR, " at ");
        expect(says("runs", "list")).toBe(kept("listed-two.txt"));
        expect(says("runs", "show", SECOND)).toBe(kept("shown-second.txt"));
        expect(says("runs", "diff", FIRST, SECOND)).toBe(kept("compared.txt"));
        // As data too: the worker's list and comparison are the command line's.
        expect(listed(project).list).toEqual(JSON.parse(says("runs", "list", "--format", "json")));
        const both = compared(project, FIRST, SECOND);
        expect(both.ok && both.diff).toEqual(
          JSON.parse(says("runs", "diff", FIRST, SECOND, "--format", "json")),
        );
      } finally {
        fs.rmSync(folder, { recursive: true, force: true });
      }
    },
  );
});
