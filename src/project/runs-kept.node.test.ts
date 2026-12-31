// A test that runs the engine itself, under Node, so it is named `.node.test.ts`; it needs the
// worker built (`npm run build:worker`).
//
// The record of a run (release 0.5, step 24). A run asked to be recorded leaves in the
// engine's copy of the project what `zeff run` leaves in a project's folder; the interface
// keeps those files in the project and gives them back when the project is opened. Here the
// record the worker makes of a small project is held, byte for byte, to the record kept in
// `tests/records/kept/`, of which the command line of the released engine printed
// `tests/records/listed.txt` and `shown.txt` (`zeff runs list`, `zeff runs show`); given
// back to a project opened afresh it is read as it was written; and where the released
// command line is on this machine, it is run again on the record and held to the same files.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MemoryFolder } from "./folder";
import { OUTPUT, RECORD, RUNS, keepRecord, runsKept, type RecordFrom } from "./runs-kept";
import { wholeEngine } from "../../tools/engine-lib.mjs";

interface Project {
  add_file(path: string, bytes: Uint8Array): boolean;
  file(path: string): Uint8Array | undefined;
  remove(path: string): boolean;
  run(
    script: string,
    text: string,
    deviceBytes: number,
    width: number,
    only: Uint32Array | undefined,
    aside: boolean,
    record: boolean,
  ): string;
}

/** 31 December 2026, 14:03:22, as the worker's clock counts: microseconds since 1970. */
const CLOCK = 1_798_725_802_000_000;
const RUN = "2026-12-31T14-03-22";

const engine = wholeEngine<{ Project: new (name: string) => Project }>({ now: () => CLOCK });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const at = path.join(root, "tests", "records");
const SCRIPT = "scripts/main.zeff";
const FILES = ["zeff.toml", "data/pay.csv", SCRIPT];
const text = fs.readFileSync(path.join(at, "project", SCRIPT), "utf8");
const kept = (file: string) => new Uint8Array(fs.readFileSync(path.join(at, "kept", file)));

/** The small project of `tests/records/project`, in an engine. */
function opened(): Project {
  const project = new engine.Project("records");
  for (const file of FILES) {
    project.add_file(file, new Uint8Array(fs.readFileSync(path.join(at, "project", file))));
  }
  return project;
}

interface Done {
  exit_code: number;
  written: string[];
  recorded: string[];
  let_go: string[];
}
const run = (project: Project, record: boolean): Done =>
  JSON.parse(project.run(SCRIPT, text, 0, 0, undefined, false, record)) as Done;

/** An engine's project as the keeping of a record asks it. */
const from = (project: Project): RecordFrom => ({
  read: (file) => Promise.resolve(project.file(file) ?? null),
  remove: (file) => Promise.resolve(project.remove(file)),
});

/**
 * The year of the runs, as the command line writes it. It names the year of a run made in
 * another than this one, by the computer's clock, and what is kept was written by a clock
 * that stands in the runs' own year.
 */
const YEAR = / 2026 at /g;

describe("the record of a run", () => {
  it("is the record kept, byte for byte, and is made only where it is asked for", () => {
    const project = opened();
    expect(run(project, false).recorded).toEqual([]);
    expect(project.file(`${RUNS}/${RUN}/${RECORD}`)).toBeUndefined();
    const done = run(project, true);
    expect(done.exit_code).toBe(0);
    expect(done.recorded).toEqual([`${RUNS}/${RUN}/${OUTPUT}`, `${RUNS}/${RUN}/${RECORD}`]);
    expect(done.let_go).toEqual([]);
    // The file the script wrote is named apart, and no file of the record among those.
    expect(done.written).toEqual(["output/pay.csv"]);
    for (const file of [RECORD, OUTPUT]) {
      const made = project.file(`${RUNS}/${RUN}/${file}`);
      expect(new TextDecoder().decode(made), file).toBe(new TextDecoder().decode(kept(file)));
      expect(made, file).toEqual(kept(file));
    }
  });

  it("is kept in the project and read back as it was written, to the byte", async () => {
    const first = opened();
    const done = run(first, true);
    const stored = new MemoryFolder();
    const sizes = new Map<string, number>();
    expect(await keepRecord(done.recorded, done.let_go, from(first), stored, sizes)).toEqual([]);
    expect(await runsKept(stored)).toEqual([
      { name: RUN, bytes: kept(RECORD).length + kept(OUTPUT).length },
    ]);
    // The project opened again: the engine is given what the project keeps.
    const again = opened();
    for (const file of [RECORD, OUTPUT]) {
      const bytes = await stored.read(`${RUNS}/${RUN}/${file}`);
      expect(bytes, file).toEqual(kept(file));
      expect(again.add_file(`${RUNS}/${RUN}/${file}`, bytes!)).toBe(true);
      expect(again.file(`${RUNS}/${RUN}/${file}`), file).toEqual(kept(file));
    }
    // The engine knows the run as its own: the next run of the script, in the same second, is
    // the second of that name, and lets go what the first printed. The first's record stays.
    const next = run(again, true);
    expect(next.recorded).toEqual([`${RUNS}/${RUN}-2/${OUTPUT}`, `${RUNS}/${RUN}-2/${RECORD}`]);
    expect(next.let_go).toEqual([`${RUNS}/${RUN}/${OUTPUT}`]);
    await keepRecord(next.recorded, next.let_go, from(again), stored, sizes);
    expect(await stored.read(`${RUNS}/${RUN}/${RECORD}`)).toEqual(kept(RECORD));
    expect(await stored.read(`${RUNS}/${RUN}/${OUTPUT}`)).toBeNull();
    expect((await runsKept(stored)).map((one) => one.name)).toEqual([RUN, `${RUN}-2`]);
    // The second run printed what the first printed: its output differs only where it names
    // the run.
    const second = new TextDecoder().decode((await stored.read(`${RUNS}/${RUN}-2/${OUTPUT}`))!);
    expect(second.replace(`"run": "${RUN}-2"`, `"run": "${RUN}"`)).toBe(
      new TextDecoder().decode(kept(OUTPUT)),
    );
  });

  it("goes from the engine's copy too when the bound lets it go", async () => {
    const project = opened();
    const stored = new MemoryFolder();
    const sizes = new Map<string, number>();
    const one = run(project, true);
    await keepRecord(one.recorded, one.let_go, from(project), stored, sizes, 1);
    const two = run(project, true);
    expect(await keepRecord(two.recorded, two.let_go, from(project), stored, sizes, 1)).toEqual([
      RUN,
    ]);
    expect(project.file(`${RUNS}/${RUN}/${RECORD}`)).toBeUndefined();
    expect(project.file(`${RUNS}/${RUN}-2/${RECORD}`)).toBeDefined();
    // The engine has forgotten the run: its name is free, and the next run that begins within
    // the same second takes it, as the engine names a run by the first name not taken.
    expect(run(project, true).recorded[1]).toBe(`${RUNS}/${RUN}/${RECORD}`);
  });
});

describe("the released command line", () => {
  const listed = fs.readFileSync(path.join(at, "listed.txt"), "utf8");
  const shown = fs.readFileSync(path.join(at, "shown.txt"), "utf8");

  it("printed of the kept record what the record holds", () => {
    const record = JSON.parse(new TextDecoder().decode(kept(RECORD))) as {
      id: string;
      script: string;
      script_hash: string;
      seeds: { seed: number }[];
      read: { path: string; hash: string }[];
      wrote: { path: string; hash: string }[];
    };
    expect(record.id).toBe(RUN);
    expect(listed).toContain(`${RUN}  ${record.script}`);
    expect(shown).toContain(`run ${RUN} of ${record.script}`);
    expect(shown).toContain(`its text was ${record.script_hash.slice(0, "blake3:".length + 12)}`);
    expect(record.read.map((file) => file.path)).toEqual(["data/pay.csv"]);
    expect(record.wrote.map((file) => file.path)).toEqual(["output/pay.csv"]);
    for (const file of [...record.read, ...record.wrote]) {
      expect(shown).toContain(file.hash.slice(0, "blake3:".length + 12));
    }
    expect(shown).toContain("1908 from statement 1, set by the script");
  });

  // The command line is built on the machine a release is made on and is not in the
  // repository (`tests/records/README.md`): where it is there, it is asked again.
  const zeff = path.join(root, "worker", "target", "zeff-0.11.0", "bin", "zeff");
  it.runIf(fs.existsSync(zeff))("reads the worker's record as one of its own", () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-records-"));
    try {
      for (const file of FILES) {
        fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
        fs.copyFileSync(path.join(at, "project", file), path.join(folder, file));
      }
      const project = opened();
      const done = run(project, true);
      for (const file of [...done.recorded, ...done.written]) {
        fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
        fs.writeFileSync(path.join(folder, file), project.file(file)!);
      }
      const says = (...asked: string[]) =>
        execFileSync(zeff, asked, { cwd: folder, encoding: "utf8" }).replace(YEAR, " at ");
      expect(says("runs", "list")).toBe(listed);
      expect(says("runs", "show", RUN)).toBe(shown);
    } finally {
      fs.rmSync(folder, { recursive: true, force: true });
    }
  });
});
