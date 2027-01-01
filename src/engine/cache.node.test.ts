// A test that runs the engine itself, under Node, so it is named `.node.test.ts`; it needs the
// worker built (`npm run build:worker`).
//
// The result cache put to use (release 0.5, step 27; open decision #424). A run in the app
// reads from the cache each binding that printed nothing, where its statement and all it
// rests on are as they were, and runs again each statement that prints or draws. So a second
// run must print, say and write what a first does, to the byte. Here every sample project of
// the engine and every study of the example projects is run twice in an engine that keeps
// every result it can, and the second run is held to the first; for the studies, to what the
// released command line printed and wrote, which the repository keeps.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Standing, StatementInfo } from "./messages";
import { wholeEngine } from "../../tools/engine-lib.mjs";

interface Project {
  add_file(path: string, bytes: Uint8Array): boolean;
  file(path: string): Uint8Array | undefined;
  keepResultsFrom(micros: number): void;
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
  standing(script: string, text: string, deviceBytes: number, width: number): string;
  free(): void;
}

interface Done {
  exit_code: number;
  stdout: string;
  stderr: string;
  statements: StatementInfo[];
  frames: unknown[];
  plots: unknown[];
  written: string[];
}

/** 31 December 2026, 14:03:22, as the worker's clock counts. */
const AT = 1_798_725_802_000_000;
const engine = wholeEngine<{ Project: new (name: string) => Project }>({ now: () => AT });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Every file under a folder, by its path from it, with `/` between the parts, in order. */
function filesOf(folder: string, under = ""): string[] {
  return fs
    .readdirSync(path.join(folder, under), { withFileTypes: true })
    .filter((entry) => entry.name !== ".DS_Store")
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .flatMap((entry) => {
      const at = under === "" ? entry.name : `${under}/${entry.name}`;
      return entry.isDirectory() ? filesOf(folder, at) : [at];
    });
}

/** A project of the files of a folder that pass `takes`, in an engine that keeps every result. */
function opened(name: string, folder: string, takes: (file: string) => boolean): Project {
  const project = new engine.Project(name);
  // With a fixed clock nothing takes any time: from nothing, every result that can be is kept.
  project.keepResultsFrom(0);
  for (const file of filesOf(folder).filter(takes)) {
    project.add_file(file, new Uint8Array(fs.readFileSync(path.join(folder, file))));
  }
  return project;
}

const run = (project: Project, script: string, text: string, fresh = false): Done =>
  JSON.parse(project.run(script, text, 0, 0, undefined, false, false, fresh)) as Done;

/**
 * What a run gave, but where each result came from and the bytes the engine counts for a
 * frame, which are more for one read back than for one computed.
 */
function plain(done: Done): unknown {
  return {
    ...done,
    statements: done.statements.map((one) => ({ ...one, cached: false, memory: null })),
  };
}

const cachedIn = (done: Done) => done.statements.filter((one) => one.cached === true).length;

/** The files a run wrote, each with its bytes as text of their numbers. */
const writtenBy = (project: Project, done: Done) =>
  done.written.map((file) => [file, Buffer.from(project.file(file) ?? []).toString("base64")]);

// Where cargo keeps the engine's source, and its sample projects with it.
const metadata = spawnSync("cargo", ["metadata", "--format-version", "1", "--locked"], {
  cwd: path.join(root, "worker"),
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
const crate = (
  JSON.parse(metadata.stdout) as { packages: { name: string; manifest_path: string }[] }
).packages.find((one) => one.name === "zeff-web");
const samples = path.resolve(crate?.manifest_path ?? "", "..", "..", "..", "samples");
const sampleNames = fs
  .readdirSync(samples)
  .sort()
  .filter((name) => fs.existsSync(path.join(samples, name, "scripts", "main.zeff")));

describe("a second run of each sample project of the engine", () => {
  it("finds the samples the routine checks", () => {
    expect(sampleNames.length).toBeGreaterThanOrEqual(10);
  });

  let read = 0;
  for (const name of sampleNames) {
    it(`prints, says and writes what the first did, to the byte: ${name}`, () => {
      const folder = path.join(samples, name);
      const project = opened(
        name,
        folder,
        (file) => !file.startsWith("expected/") && !/\.(py|R)$/.test(file),
      );
      const text = fs.readFileSync(path.join(folder, "scripts", "main.zeff"), "utf8");
      const first = run(project, "scripts/main.zeff", text);
      const wrote = writtenBy(project, first);
      expect(cachedIn(first)).toBe(0);
      const second = run(project, "scripts/main.zeff", text);
      expect(plain(second)).toEqual(plain(first));
      expect(writtenBy(project, second)).toEqual(wrote);
      // A statement that prints or draws was run again: none of them came from the cache.
      for (const one of second.statements) {
        if (one.cached === true) expect([one.line, one.stdout]).toEqual([one.line, ""]);
      }
      read += cachedIn(second);
      // And a fresh run reads nothing kept, and gives the same again.
      const fresh = run(project, "scripts/main.zeff", text, true);
      expect(cachedIn(fresh)).toBe(0);
      expect(plain(fresh)).toEqual(plain(first));
      project.free();
    }, 120_000);
  }

  it("read results from the cache while doing so", () => {
    expect(read).toBeGreaterThan(20);
  });
});

const studiesAt = path.join(root, "examples", "studies");
const studyNames = fs
  .readdirSync(studiesAt, { withFileTypes: true })
  .filter(
    (entry) => entry.isDirectory() && fs.existsSync(path.join(studiesAt, entry.name, "zeff.toml")),
  )
  .map((entry) => entry.name)
  .sort();

describe("a second run of each study of the example projects", () => {
  it("finds the eight studies", () => {
    expect(studyNames).toHaveLength(8);
  });

  for (const name of studyNames) {
    it(`prints and writes what the released engine did, to the byte: ${name}`, () => {
      const folder = path.join(studiesAt, name);
      const kept = (file: string) => fs.readFileSync(path.join(folder, file));
      const project = opened(
        name,
        folder,
        (file) =>
          !file.startsWith("expected/") && !file.startsWith("output/") && file !== "about.json",
      );
      const scripts = filesOf(folder).filter((file) => /^scripts\/[^/]+\.zeff$/.test(file));
      // Each script in its order, as a reader runs them; then all of them again.
      const firsts = scripts.map((script) => run(project, script, kept(script).toString("utf8")));
      let read = 0;
      scripts.forEach((script, at) => {
        const second = run(project, script, kept(script).toString("utf8"));
        const first = firsts[at] as Done;
        expect(second.exit_code).toBe(0);
        expect(plain(second)).toEqual(plain(first));
        const stem = path.basename(script, ".zeff");
        expect(second.stdout).toBe(kept(`expected/${stem}.stdout`).toString("utf8"));
        expect(second.stderr).toBe(kept(`expected/${stem}.stderr`).toString("utf8"));
        for (const file of second.written) {
          const now = project.file(file);
          expect(now === undefined ? null : Buffer.from(now).equals(kept(file)), file).toBe(true);
        }
        read += cachedIn(second);
      });
      expect(read).toBeGreaterThan(0);
      project.free();
    }, 120_000);
  }
});

describe("the engine's word on what still stands, through the worker", () => {
  it("is given for the script as it stands against its last recorded run", () => {
    const folder = path.join(root, "tests", "records", "project");
    const project = opened("standing", folder, () => true);
    const script = "scripts/main.zeff";
    const text = fs.readFileSync(path.join(folder, script), "utf8");
    const done = JSON.parse(
      project.run(script, text, 0, 96, undefined, false, true, false),
    ) as Done;
    expect(done.exit_code).toBe(0);
    const asked = (now: string) => JSON.parse(project.standing(script, now, 0, 96)) as Standing;
    const same = asked(text);
    expect(same.checked).toBe(true);
    expect(same.run).toBe("2026-12-31T14-03-22");
    expect(same.statements.length).toBe(done.statements.length);
    expect(same.statements.every((one) => one.stands)).toBe(true);
    expect(same.statements.map((one) => one.was?.index)).toEqual(
      same.statements.map((_, at) => at + 1),
    );
    // A line of comment put in at the top changes no statement.
    const moved = asked(`// a note\n${text}`);
    expect(moved.statements.every((one) => one.stands)).toBe(true);
    expect(moved.statements.map((one) => one.line)).toEqual(
      same.statements.map((one) => one.line + 1),
    );
    // The data file changed: what read it no longer stands, and says the file.
    const data = "data/pay.csv";
    const bytes = fs.readFileSync(path.join(folder, data), "utf8");
    project.add_file(data, new TextEncoder().encode(`${bytes.trimEnd()}\n99,99,9\n`));
    const after = asked(text);
    const reasons = after.statements.flatMap((one) => one.reasons);
    expect(reasons.some((one) => one.what === "file" && one.path === data)).toBe(true);
    expect(after.statements.some((one) => !one.stands)).toBe(true);
    project.free();
  });
});
