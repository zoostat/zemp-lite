// A test that runs the engine itself, under Node, so it is named `.node.test.ts`; it needs the
// worker built (`npm run build:worker`).
//
// A run's own rows (release 0.5, step 28; Zemp Desktop's points 14 to 16). A filter in Data
// keeps rows of the frame the run left, and runs nothing of the script again. The last run's
// frames are let go when the next run begins. A project file that cannot be read is said in
// the engine's own words, as the released command line says it.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PKG } from "../../tools/engine-lib.mjs";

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
    fresh: boolean,
  ): string;
  check(script: string, text: string): string;
  filter(name: string, condition: string): string;
  rows(
    name: string,
    offset: number,
    limit: number,
    sort: string,
    desc: boolean,
    filtered: boolean,
    search: string,
  ): string;
  free(): void;
}

interface Done {
  exit_code: number;
  stdout: string;
  stderr: string;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

// The engine, started here and not through the helper the other tests share, so that the
// memory it is given can be measured: the memory of the engine's own start is caught as it
// is made. Nothing of its three files is wanted by these tests.
let cancel = false;
let clock = 1_798_725_802_000_000;
const memories: WebAssembly.Memory[] = [];
const Instance = WebAssembly.Instance;
WebAssembly.Instance = new Proxy(Instance, {
  construct(target, given: ConstructorParameters<typeof WebAssembly.Instance>) {
    const made = new target(...given);
    const memory = made.exports["memory"];
    if (memory instanceof WebAssembly.Memory) memories.push(memory);
    return made;
  },
});
(globalThis as { zeffHost?: unknown }).zeffHost = {
  event() {},
  cancelled: () => cancel,
  now: () => clock,
};
const require = createRequire(import.meta.url);
const built = path.join(PKG, "node", "zemp_worker.js");
Reflect.deleteProperty(require.cache, require.resolve(built));
const engine = require(built) as { Project: new (name: string) => Project };
WebAssembly.Instance = Instance;

/** The memory the engine holds, in bytes: it grows, and is never given back. */
const held = () => Math.max(...memories.map((one) => one.buffer.byteLength));

const run = (project: Project, text: string): Done =>
  JSON.parse(project.run("scripts/main.zeff", text, 0, 0, undefined, false, false, false)) as Done;

/** The first cell of every row of a frame, as the viewer shows it. */
function cells(project: Project, name: string, filtered: boolean): string[] {
  const page = JSON.parse(project.rows(name, 0, 10_000_000, "", false, filtered, "")) as {
    rows: string[][];
  };
  return page.rows.map((row) => row[0] ?? "");
}

const filter = (project: Project, name: string, condition: string) =>
  JSON.parse(project.filter(name, condition)) as {
    ok: boolean;
    rows: number;
    said: string;
    stopped: boolean;
  };

describe("a filter of rows", () => {
  it("keeps rows of a frame drawn at random with no seed, which a second run would not draw", () => {
    const project = new engine.Project("demo");
    const text = "let d = frame(x = dist.normal(0, 1).draw(500))\nprint(d.n_rows())\n";
    const done = run(project, text);
    expect(done.exit_code).toBe(0);
    // No seed was set: the engine chose one, and says so.
    expect(done.stderr).toMatch(/^note: no seed was set/);
    const drawn = cells(project, "d", false);
    expect(drawn).toHaveLength(500);
    const positive = drawn.filter((cell) => Number(cell) > 0);
    for (let time = 0; time < 3; time += 1) {
      const kept = filter(project, "d", "x > 0");
      expect(kept).toEqual({
        type: "filter",
        ok: true,
        rows: positive.length,
        said: "",
        stopped: false,
      });
      expect(cells(project, "d", true)).toEqual(positive);
    }
    // The whole frame is still the run's.
    expect(cells(project, "d", false)).toEqual(drawn);
    // A second run does draw other numbers: the comparison above is not one of equals.
    run(project, text);
    expect(cells(project, "d", false)).not.toEqual(drawn);
    project.free();
  });

  it("reads the clock no second time, and no file that has changed since the run", () => {
    const project = new engine.Project("demo");
    const bytes = (text: string) => new TextEncoder().encode(text);
    project.add_file("data/pay.csv", bytes("id,pay\n1,10\n2,20\n3,30\n"));
    const done = run(project, 'let pay = import("data/pay.csv").add(at = now())\nprint(pay)\n');
    expect(done.exit_code).toBe(0);
    const page = (filtered: boolean) =>
      (JSON.parse(project.rows("pay", 0, 100, "", false, filtered, "")) as { rows: string[][] })
        .rows;
    const ran = page(false);
    expect(ran).toHaveLength(3);
    // The file gains a row and the clock goes on an hour.
    project.add_file("data/pay.csv", bytes("id,pay\n1,10\n2,20\n3,30\n4,40\n"));
    clock += 3_600_000_000;
    expect(filter(project, "pay", "pay >= 20")).toMatchObject({ ok: true, rows: 2 });
    expect(page(true)).toEqual(ran.slice(1));
    // Nothing of the filter's own is left in the reader's project.
    expect(project.file("data/1.arrow")).toBeUndefined();
    expect(project.file("scripts/rows.zeff")).toBeUndefined();
    clock -= 3_600_000_000;
    project.free();
  });

  it("is stopped where the flag is set, and the filter before it stays", () => {
    const project = new engine.Project("demo");
    run(project, "seed(3)\nlet d = frame(x = dist.normal(0, 1).draw(200))\n");
    const before = filter(project, "d", "x > 1");
    expect(before.ok).toBe(true);
    cancel = true;
    try {
      expect(filter(project, "d", "x > 0")).toEqual({
        type: "filter",
        ok: false,
        rows: 0,
        said: "",
        stopped: true,
      });
    } finally {
      cancel = false;
    }
    expect(cells(project, "d", true)).toHaveLength(before.rows);
    project.free();
  });
});

describe("the last run's frames", () => {
  it("are let go when the next run begins, so two runs hold no more than one at their peak", () => {
    // Three variables of two million numbers: 48 MB. Until this step the host kept the last
    // run's frames until the next had ended, and a second run took the engine's memory up by
    // the frame once more. The engine's memory only grows, so what it holds after a run is
    // the most it held at any moment of it.
    const n = 2_000_000;
    const frame = 3 * n * 8;
    const draw = `dist.normal(0, 1).draw(${n})`;
    const text = `seed(7)\nlet d = frame(x = ${draw}, y = ${draw}, z = ${draw})\nprint(d.n_rows())\n`;
    const project = new engine.Project("demo");
    expect(memories.length).toBeGreaterThan(0);
    const start = held();
    expect(run(project, text).exit_code).toBe(0);
    const first = held();
    expect(first - start).toBeGreaterThan(frame * 0.9);
    for (let time = 0; time < 3; time += 1) {
      expect(run(project, text).exit_code).toBe(0);
    }
    expect(held() - first).toBeLessThan(frame * 0.25);
    project.free();
  }, 120_000);
});

describe("a project file that cannot be read", () => {
  const kinds: [string, number, string][] = [
    ["empty", 1, "Z0713"],
    ["not-toml", 1, "Z0712"],
    ["edition", 4, "Z0706"],
    ["memory", 1, "Z0713"],
    ["several", 4, "Z0713"],
  ];
  const kept = (name: string) => fs.readFileSync(path.join(root, "tests", "manifests", name));
  const released = path.join(root, "worker", "target", "zeff-0.11.0", "bin", "zeff");

  for (const [kind, exitCode, code] of kinds) {
    it(`is said in the engine's own words, with its exit code: ${kind}`, () => {
      const said = kept(`${kind}.stderr`).toString("utf8");
      expect(said.startsWith(`error[${code}]: `)).toBe(true);
      const project = new engine.Project("demo");
      expect(run(project, "let w = frame(x = [1.0, 2.0])\n").exit_code).toBe(0);
      project.add_file("zeff.toml", new Uint8Array(kept(`${kind}.toml`)));
      // A filter of the frame the run before left answers with the first line.
      const refused = filter(project, "w", "x > 1");
      expect(refused.ok).toBe(false);
      expect(refused.said).toBe(said.split("\n")[0]);
      const done = run(project, "print(1)\n");
      expect(done.exit_code).toBe(exitCode);
      expect(done.stderr).toBe(said);
      expect(done.stdout).toBe("");
      const checked = JSON.parse(project.check("scripts/main.zeff", "print(1)\n")) as {
        exit_code: number;
        said: string;
      };
      expect(checked.exit_code).toBe(exitCode);
      expect(checked.said).toBe(said);
      project.free();
    });

    it.skipIf(!fs.existsSync(released))(
      `is what the released command line writes of the same file: ${kind}`,
      () => {
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-manifest-"));
        try {
          fs.mkdirSync(path.join(folder, "scripts"));
          fs.writeFileSync(path.join(folder, "scripts", "main.zeff"), "print(1)\n");
          fs.writeFileSync(path.join(folder, "zeff.toml"), kept(`${kind}.toml`));
          const ran = spawnSync(released, ["run", "scripts/main.zeff"], { cwd: folder });
          expect(ran.status).toBe(exitCode);
          expect(ran.stderr.toString("utf8")).toBe(kept(`${kind}.stderr`).toString("utf8"));
        } finally {
          fs.rmSync(folder, { recursive: true, force: true });
        }
      },
    );
  }

  it("is said so where the file is no text, by its name in the project", () => {
    const project = new engine.Project("demo");
    project.add_file("zeff.toml", new Uint8Array([0x5b, 0x70, 0xe9, 0x5d, 0x0a]));
    const done = run(project, "print(1)\n");
    expect(done.exit_code).toBe(1);
    expect(done.stderr).toBe("error: cannot read zeff.toml: the file is not valid UTF-8\n");
    project.free();
  });
});
