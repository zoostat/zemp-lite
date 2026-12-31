// A test that runs the engine itself, under Node, so it is named `.node.test.ts`; it needs the
// worker built (`npm run build:worker`).
//
// A replication package opened as a project (release 0.5, step 30; open decision #117). The
// packages of the twelve samples of the engine and of the seven studies of the example
// projects, made by the command line of the released engine (`tests/packages/`,
// `tools/make-packages.mjs`), are each unpacked by the interface's own reader into a project,
// and the project is held to the files the engine's own unpacking gives, which is what `zeff
// verify` unpacks: every name, every byte, and nothing more than the interface's own note.
// Then packages made wrong: each is refused, or its planted file left out, and no project is
// left behind.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { wholeEngine } from "../../tools/engine-lib.mjs";
import { MemoryFolder } from "./folder";
import { adoptZip, limitsFor, projectOf, zipRefusal } from "./from-zip";
import { readFirstPage, wordsOf } from "./first-page";
import { FIRST_PAGE, PACKAGE, readOpened } from "./package";
import { Projects } from "./projects";
import { readZip } from "./zip";

interface Unpacked {
  said(): string;
  count(): number;
  path(at: number): string;
  bytes(at: number): Uint8Array;
}
const engine = wholeEngine() as {
  unpackPackage(archive: Uint8Array, shown: string): Unpacked;
};

const PACKAGES = fileURLToPath(new URL("../../tests/packages/", import.meta.url));
const names = readdirSync(PACKAGES)
  .filter((name) => name.endsWith(".zip"))
  .sort();
const archive = (name: string) => new Uint8Array(readFileSync(join(PACKAGES, name)));

/** What the engine unpacks a package to, as `zeff verify` does: each file by its name. */
function byTheEngine(bytes: Uint8Array, shown: string): Map<string, Uint8Array> | string {
  const unpacked = engine.unpackPackage(bytes, shown);
  if (unpacked.said() !== "") return unpacked.said();
  const files = new Map<string, Uint8Array>();
  for (let at = 0; at < unpacked.count(); at += 1) files.set(unpacked.path(at), unpacked.bytes(at));
  return files;
}

function kept() {
  const all = new Map<string, string>();
  return {
    getItem: (key: string) => all.get(key) ?? null,
    setItem: (key: string, value: string) => void all.set(key, value),
  };
}

/** Every file under a folder of the store, by its path from it. */
async function filesIn(
  root: MemoryFolder,
  at: string,
  under = "",
): Promise<Map<string, Uint8Array>> {
  const found = new Map<string, Uint8Array>();
  for (const entry of await root.list(under === "" ? at : `${at}/${under}`)) {
    const inside = under === "" ? entry.name : `${under}/${entry.name}`;
    if (entry.kind === "folder") {
      for (const [path, bytes] of await filesIn(root, at, inside)) found.set(path, bytes);
    } else {
      found.set(inside, (await root.read(`${at}/${inside}`)) ?? new Uint8Array());
    }
  }
  return found;
}

const folder = mkdtempSync(join(tmpdir(), "zemp-packages-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

/** A copy of a package changed by the reference's zip writer, which is given its path. */
function changed(name: string, script: string): Uint8Array {
  const path = join(folder, `${Math.random().toString(36).slice(2)}-${name}`);
  writeFileSync(path, archive(name));
  const ran = spawnSync(
    "python3",
    ["-I", "-c", `import sys, zipfile\npath = sys.argv[1]\n${script}`, path],
    { encoding: "utf8" },
  );
  if (ran.status !== 0) throw new Error(`the reference failed: ${ran.stderr}`);
  return new Uint8Array(readFileSync(path));
}

describe("the packages kept", () => {
  it("are those of the twelve samples and the seven studies", () => {
    expect(names.filter((name) => name.startsWith("sample-"))).toHaveLength(12);
    expect(names.filter((name) => name.startsWith("study-"))).toHaveLength(7);
    expect(names).toHaveLength(19);
  });
});

describe("a replication package opened as a project", () => {
  for (const name of names) {
    it(`${name} is unpacked to the files \`zeff verify\` unpacks`, async () => {
      const theirs = byTheEngine(archive(name), name);
      if (typeof theirs === "string") throw new Error(theirs);
      // A package is one: its first page, its project file, and a record at the least.
      expect(theirs.has(FIRST_PAGE)).toBe(true);
      expect(theirs.has("zeff.toml")).toBe(true);
      const root = new MemoryFolder();
      const projects = new Projects(root, kept());
      const made = await adoptZip(projects, archive(name), name, undefined);
      const ours = await filesIn(root, `projects/${made.folder}`);
      // The interface's own note, and nothing else, beside the engine's files.
      const note = readOpened(new TextDecoder().decode(ours.get(PACKAGE)));
      ours.delete(PACKAGE);
      expect([...ours.keys()].sort()).toEqual([...theirs.keys()].sort());
      for (const [path, bytes] of theirs) {
        expect(Buffer.from(ours.get(path) ?? []).equals(Buffer.from(bytes)), path).toBe(true);
      }
      // The note names the zip and the author's runs, each of which has its record.
      expect(note?.file).toBe(name);
      expect(note?.shown).toBe(false);
      expect(note?.runs.length).toBeGreaterThan(0);
      for (const run of note?.runs ?? []) expect(ours.has(`.zeff/runs/${run}/run.json`)).toBe(true);
      expect(note?.runs).toEqual(
        [...theirs.keys()]
          .filter((path) => /^\.zeff\/runs\/[^/]+\/run\.json$/.test(path))
          .map((path) => path.split("/")[2])
          .sort(),
      );
    });
  }

  it("has a first page that is read whole, with the sections the engine writes, in every package", async () => {
    for (const name of names) {
      const held = await readZip(archive(name), limitsFor(undefined));
      const written = held.files.find((file) => file.path === FIRST_PAGE);
      const page = readFirstPage(new TextDecoder().decode(written?.bytes));
      expect(wordsOf(page.title), name).toMatch(/^Replication package of /);
      const headings = page.parts.flatMap((part) =>
        part.kind === "heading" ? [wordsOf(part.pieces)] : [],
      );
      expect(headings, name).toEqual([
        "Engine",
        "How to run",
        "Scripts",
        "Data",
        "External steps",
        "Silenced warnings",
        "Time and memory",
        "Git",
        "What is left out",
      ]);
      // The commands are set as lines of code: `zeff verify`, and a `zeff run` a script.
      const code = page.parts.flatMap((part) => (part.kind === "code" ? part.lines : []));
      expect(code[0], name).toBe("zeff verify <this file>");
      expect(
        code.slice(1).every((line) => line.startsWith("zeff run scripts/")),
        name,
      ).toBe(true);
      expect(code.length, name).toBeGreaterThan(1);
      expect(page.cut).toBe(false);
    }
  });

  it("is a project like any other in the list, under the name its project file gives", async () => {
    const root = new MemoryFolder();
    const projects = new Projects(root, kept());
    const made = await adoptZip(projects, archive("sample-panel.zip"), "sample-panel.zip", 8);
    expect(made).toMatchObject({ folder: "panel", name: "panel" });
    expect((await projects.rows()).map((row) => [row.name, row.scripts])).toEqual([
      ["panel", ["scripts/main.zeff"]],
    ]);
    // A second opening of the same package stands beside the first, and the author's project
    // file is changed in its name alone.
    const second = await adoptZip(projects, archive("sample-panel.zip"), "sample-panel.zip", 8);
    expect(second).toMatchObject({ folder: "panel-2", name: "panel 2" });
  });

  it("is one too where all of it lies in one folder at the zip's top", async () => {
    const inFolder = changed(
      "sample-panel.zip",
      [
        "old = zipfile.ZipFile(path)",
        "held = [(i, old.read(i)) for i in old.infolist()]",
        "old.close()",
        "new = zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED)",
        "for i, b in held:",
        "    new.writestr('panel/' + i.filename, b)",
        "new.close()",
      ].join("\n"),
    );
    const from = projectOf(await readZip(inFolder, limitsFor(undefined)), "panel.zip");
    expect(from.package).toBe(true);
    expect(from.files.map((file) => file.path)).toContain(".zeff/data.json");
    expect(from.files.map((file) => file.path)).toContain(FIRST_PAGE);
  });
});

describe("a package made wrong", () => {
  /** What became of an archive: the project's files, or the sentence that refused it. */
  async function opened(bytes: Uint8Array, deviceGiB?: number) {
    const root = new MemoryFolder();
    const projects = new Projects(root, kept());
    try {
      const made = await adoptZip(projects, bytes, "wrong.zip", deviceGiB);
      return { files: await filesIn(root, `projects/${made.folder}`), refused: "", root };
    } catch (error) {
      return { files: new Map<string, Uint8Array>(), refused: zipRefusal(error), root };
    }
  }
  const nothingLeft = async (root: MemoryFolder) =>
    expect((await root.list("projects").catch(() => [])).length).toBe(0);

  it("with a file that would leave the project is refused, as the engine refuses it, and nothing is left behind", async () => {
    for (const leaves of [
      "../evil.txt",
      "data/../../evil.txt",
      "/etc/evil",
      ".zeff/roots/../../evil",
    ]) {
      const wrong = changed(
        "sample-panel.zip",
        `z = zipfile.ZipFile(path, 'a')\ni = zipfile.ZipInfo('ok.txt')\ni.filename = '${leaves}'\nz.writestr(i, b'x')\nz.close()`,
      );
      const found = await opened(wrong);
      expect(found.refused, leaves).toMatch(
        /would be written outside the project\. It is not opened\.$/,
      );
      await nothingLeft(found.root);
      // The engine says the same of it, in its own words.
      expect(byTheEngine(wrong, "wrong.zip"), leaves).toMatch(
        /would be written outside the folder the package is unpacked into/,
      );
    }
  });

  it("that unpacks to more than the memory budget is refused, and nothing is left behind", async () => {
    // A device of a thousandth of a gibibyte: a budget of 537 kB, and the package of the
    // Tennessee study unpacks to more.
    const found = await opened(archive("study-star.zip"), 0.001);
    expect(found.refused).toMatch(/^That zip unpacks to more than /);
    await nothingLeft(found.root);
    // And a file that says it is small and is not is counted as it unpacks.
    expect((await opened(archive("study-star.zip"), 8)).refused).toBe("");
  });

  it("with one file twice is refused, as the engine refuses it", async () => {
    const wrong = changed(
      "sample-panel.zip",
      "import warnings\nwarnings.simplefilter('ignore')\nz = zipfile.ZipFile(path, 'a')\nz.writestr('zeff.toml', b'again')\nz.close()",
    );
    const found = await opened(wrong);
    expect(found.refused).toBe("That zip holds `zeff.toml` twice.");
    await nothingLeft(found.root);
    expect(byTheEngine(wrong, "wrong.zip")).toMatch(/holds two files named `zeff.toml`/);
  });

  it("brings nothing into the engine's own folder but what a package brings, nor into the interface's", async () => {
    const wrong = changed(
      "sample-panel.zip",
      [
        "z = zipfile.ZipFile(path, 'a')",
        "z.writestr('.zeff/cache/results/planted.bin', b'a result nobody computed')",
        "z.writestr('.zeff/lock', b'x')",
        "z.writestr('.zeff/runs/2026-01-01T00-00-00/output.json', b'{}')",
        "z.writestr('.zeff/runs/not-a-run/run.json', b'{}')",
        "z.writestr('.zeff/runs/2026-01-01T00-00-00/deeper/run.json', b'{}')",
        "z.writestr('.zemp/views.json', b'{}')",
        'z.writestr(\'.zemp/package.json\', b\'{"file":"theirs","runs":[],"shown":true}\')',
        "z.writestr('.zeff/roots/survey/2015/wave.csv', b'id\\n1\\n')",
        "z.close()",
      ].join("\n"),
    );
    const whole = await opened(archive("sample-panel.zip"));
    const found = await opened(wrong);
    expect(found.refused).toBe("");
    // The one file more is that of the data root, which a package does bring.
    expect([...found.files.keys()].sort()).toEqual(
      [...whole.files.keys(), ".zeff/roots/survey/2015/wave.csv"].sort(),
    );
    // The note is the interface's own, not the one the zip held.
    const note = readOpened(new TextDecoder().decode(found.files.get(PACKAGE)));
    expect(note).toMatchObject({ file: "wrong.zip", shown: false });
    expect(note?.runs).toHaveLength(1);
  });

  it("with no record of a run is no package: it opens as a plain project, without the engine's folder", async () => {
    const plain = changed(
      "sample-panel.zip",
      [
        "old = zipfile.ZipFile(path)",
        "held = [(i, old.read(i)) for i in old.infolist() if '/runs/' not in i.filename]",
        "old.close()",
        "new = zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED)",
        "for i, b in held:",
        "    new.writestr(i.filename, b)",
        "new.close()",
      ].join("\n"),
    );
    const found = await opened(plain);
    expect(found.refused).toBe("");
    expect([...found.files.keys()].sort()).toEqual([
      "REPLICATION.md",
      "data/counties.csv",
      "data/policy.csv",
      "data/sales_wide.csv",
      "scripts/main.zeff",
      "zeff.toml",
    ]);
  });

  it("with no project file is refused, and nothing is left behind", async () => {
    const wrong = changed(
      "sample-panel.zip",
      [
        "old = zipfile.ZipFile(path)",
        "held = [(i, old.read(i)) for i in old.infolist() if i.filename != 'zeff.toml']",
        "old.close()",
        "new = zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED)",
        "for i, b in held:",
        "    new.writestr(i.filename, b)",
        "new.close()",
      ].join("\n"),
    );
    const found = await opened(wrong);
    expect(found.refused).toMatch(/^That zip holds no project/);
    await nothingLeft(found.root);
  });
});
