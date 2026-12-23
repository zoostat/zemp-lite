import { describe, expect, it } from "vitest";
import type { Kept } from "../theme/theme";
import { BadPath, Inside, MemoryFolder, parts } from "./folder";
import {
  ProjectError,
  Projects,
  SCRATCH,
  engineIn,
  folderOf,
  manifest,
  movedTo,
  nameIn,
  when,
} from "./projects";

const bytes = (text: string) => new TextEncoder().encode(text);

function kept(): Kept & { held: Record<string, string> } {
  const held: Record<string, string> = {};
  return {
    held,
    getItem: (key) => held[key] ?? null,
    setItem: (key, value) => {
      held[key] = value;
    },
  };
}

/** The projects of an empty browser, with a clock a test sets. */
function empty(): { projects: Projects; root: MemoryFolder; clock: { now: number } } {
  const root = new MemoryFolder();
  const clock = { now: 1_000 };
  return { projects: new Projects(root, kept(), () => clock.now), root, clock };
}

describe("a folder", () => {
  it("takes a path apart, and refuses one that would leave it", () => {
    expect(parts("")).toEqual([]);
    expect(parts("scripts/main.zeff")).toEqual(["scripts", "main.zeff"]);
    for (const path of ["..", "a/../b", "/a", "a/", "a//b", ".", "a\\b"]) {
      expect(() => parts(path), path).toThrow(BadPath);
    }
  });

  it("keeps files in folders made as they are needed", async () => {
    const folder = new MemoryFolder();
    await folder.write("data/raw/pay.csv", bytes("id\n1\n"));
    await folder.write("zeff.toml", bytes("x"));
    await folder.make("output");
    expect(await folder.list("")).toEqual([
      { name: "data", kind: "folder", size: 0 },
      { name: "output", kind: "folder", size: 0 },
      { name: "zeff.toml", kind: "file", size: 1, changed: expect.any(Number) },
    ]);
    // (A file says when it was written, from release 0.4.1, step 6; a folder has no such time.)
    expect(await folder.list("data/raw")).toEqual([
      { name: "pay.csv", kind: "file", size: 5, changed: expect.any(Number) },
    ]);
    const [written] = await folder.list("data/raw");
    expect(Math.abs((written?.changed ?? 0) - Date.now())).toBeLessThan(5_000);
    expect(await folder.list("nowhere")).toEqual([]);
    expect(await folder.read("data/raw/pay.csv")).toEqual(bytes("id\n1\n"));
    expect(await folder.read("data/raw")).toBeNull();
    expect(await folder.read("data/none.csv")).toBeNull();
    await expect(folder.write("data", bytes("x"))).rejects.toThrow(BadPath);
    await folder.remove("data");
    expect(await folder.list("")).toHaveLength(2);
    await folder.remove("data");
  });

  it("gives a copy of a file's bytes, so that a reader cannot change the file", async () => {
    const folder = new MemoryFolder();
    await folder.write("a.txt", bytes("abc"));
    const read = await folder.read("a.txt");
    read!.fill(0);
    expect(await folder.read("a.txt")).toEqual(bytes("abc"));
  });

  it("holds a folder inside another to its own paths", async () => {
    const outer = new MemoryFolder();
    const inner = new Inside(outer, "projects/demo");
    await inner.write("scripts/main.zeff", bytes("1\n"));
    expect(await outer.read("projects/demo/scripts/main.zeff")).toEqual(bytes("1\n"));
    expect(await inner.list("")).toEqual([{ name: "scripts", kind: "folder", size: 0 }]);
    expect(() => inner.read("../other/zeff.toml")).toThrow(BadPath);
  });
});

describe("the projects of a browser", () => {
  it("names a project's folder by its letters and digits", () => {
    expect(folderOf("Returns to schooling")).toBe("returns-to-schooling");
    expect(folderOf("  Wage panel, 2026!  ")).toBe("wage-panel-2026");
    expect(folderOf("teaching · week 6")).toBe("teaching-week-6");
    expect(folderOf("Löhne")).toMatch(/^lo.?hne$/);
    expect(folderOf("***")).toBe("project");
  });

  it("writes the manifest `zeff new` of the same engine writes, to the character, and reads the name back", () => {
    // What the released command line of Zeff 0.10.0 writes for `zeff new demo`.
    expect(manifest("demo")).toBe(
      "[project]\n" +
        'name = "demo"             # the project\'s name\n' +
        'zeff = "0.10.0"           # the engine this project runs on, exactly\n' +
        'edition = "preview"       # "2027" from Zeff 1.0.0\n',
    );
    expect(nameIn(manifest("demo"))).toBe("demo");
    // A name too long for the 26 columns pushes its comment along; the name is still read back.
    const long = "Returns to schooling, a second look";
    expect(manifest(long)).toContain(`name = "${long}"# the project's name\n`);
    expect(nameIn(manifest(long))).toBe(long);
    expect(nameIn(manifest('A "quoted" name'))).toBe('A "quoted" name');
    expect(nameIn('[project]\n  name = "x"  # the name\n')).toBe("x");
    expect(nameIn('[project]\nzeff = "0.10.0"\n')).toBeNull();
  });

  it("reads the engine a manifest names, and moves a manifest to another by that line alone", () => {
    // Release 0.3, step 3b. The manifest `zeff new demo` of the released 0.8.0 wrote, which is
    // kept as `tests/scripts/pin/zeff.toml` and opened through the app by the browser tests.
    const of080 =
      "[project]\n" +
      'name = "demo"             # the project\'s name\n' +
      'zeff = "0.8.0"            # the engine this project runs on, exactly\n' +
      'edition = "preview"       # "2027" from Zeff 1.0.0\n';
    expect(engineIn(of080)).toBe("0.8.0");
    expect(engineIn(manifest("demo"))).toBe("0.10.0");
    // Moved to a version as long, the version alone is rewritten: the manifest `zeff new demo`
    // of the released 0.9.0 wrote, to the character.
    const of090 = of080.replace('zeff = "0.8.0"            #', 'zeff = "0.9.0"            #');
    expect(movedTo(of080, "0.9.0")).toBe(of090);
    // A longer version takes its room from the gap before the comment, and never all of it,
    // so that the comment stays at its column: moved to this engine, each is the manifest
    // this engine's `zeff new demo` writes, to the character.
    expect(movedTo(of080, "0.10.0")).toBe(
      of080.replace('zeff = "0.8.0"            #', 'zeff = "0.10.0"           #'),
    );
    expect(movedTo(of080, "0.10.0")).toBe(manifest("demo"));
    expect(movedTo(of090, "0.10.0")).toBe(manifest("demo"));
    expect(movedTo('zeff = "0.8.0" # exactly\n', "0.10.0-rc.1")).toBe(
      'zeff = "0.10.0-rc.1" # exactly\n',
    );
    // However the line is written: indented, without spaces, without a comment.
    expect(movedTo('[project]\n  zeff="0.8.0"\nname = "x"\n', "0.9.0")).toBe(
      '[project]\n  zeff="0.9.0"\nname = "x"\n',
    );
    expect(engineIn('[project]\n  zeff="0.8.0"\n')).toBe("0.8.0");
    // Another setting that holds a version is not the engine's line.
    const other = '[project]\nname = "zeff"\nnote = "zeff = 0.8.0"\n';
    expect(engineIn(other)).toBeNull();
    expect(movedTo(other, "0.9.0")).toBe(other);
    // A manifest that names no engine that can be read is left as it is.
    for (const unreadable of [
      "",
      '[project]\nname = "x"\n',
      "zeff = 0.8\n",
      '# zeff = "0.8.0"\n',
    ]) {
      expect(engineIn(unreadable), unreadable).toBeNull();
      expect(movedTo(unreadable, "0.9.0"), unreadable).toBe(unreadable);
    }
  });

  it("moves a Scratch project of an earlier engine to this one, and no project of the reader's", async () => {
    // Release 0.3, step 3b: the Scratch project is the app's own example, moved without the
    // asking, as the engine moves its own; a project the reader made is asked about.
    const { projects } = empty();
    await projects.scratch();
    const mine = await projects.create("Wages");
    // As Zemp Lite 0.3 wrote it on Zeff 0.9.0, whose version is a character shorter.
    const earlier = (toml: string) =>
      toml.replace('zeff = "0.10.0"           #', 'zeff = "0.9.0"            #');
    expect(earlier(manifest("Scratch"))).toContain('zeff = "0.9.0"            # the engine');
    for (const folder of [SCRATCH, mine.folder]) {
      const project = await projects.open(folder);
      const toml = (await project!.readText("zeff.toml"))!;
      await project!.writeText("zeff.toml", earlier(toml));
      await project!.writeText("scripts/main.zeff", 'print("kept")\n');
    }
    // Come back to by its row or its address, which opens it and makes nothing.
    const scratch = await projects.open(SCRATCH);
    expect(await scratch!.readText("zeff.toml")).toBe(manifest("Scratch"));
    // And by the Scratch card, which makes it where there is none.
    await scratch!.writeText("zeff.toml", earlier(manifest("Scratch")));
    await projects.scratch();
    expect(await scratch!.readText("zeff.toml")).toBe(manifest("Scratch"));
    // What the reader left in it is as it was.
    expect(await scratch!.readText("scripts/main.zeff")).toBe('print("kept")\n');
    const wages = await projects.open(mine.folder);
    expect(await wages!.readText("zeff.toml")).toBe(earlier(manifest("Wages")));
    // A Scratch project that already names this engine is not written again.
    await projects.scratch();
    expect(await scratch!.readText("zeff.toml")).toBe(manifest("Scratch"));
  });

  it("creates a project with its manifest, a script and a data folder, and lists it", async () => {
    const { projects, root } = empty();
    expect(await projects.list()).toEqual([]);
    const made = await projects.create("  Returns to schooling ");
    expect(made).toEqual({
      folder: "returns-to-schooling",
      name: "Returns to schooling",
      opened: null,
      exported: null,
      made: 1_000,
    });
    expect(await projects.list()).toEqual([made]);
    const project = await projects.open(made.folder);
    expect(await project!.readText("zeff.toml")).toBe(manifest("Returns to schooling"));
    expect(await project!.readText("scripts/main.zeff")).toBe("// Returns to schooling\n");
    expect((await root.list("projects/returns-to-schooling")).map((entry) => entry.name)).toEqual([
      "data",
      "scripts",
      "zeff.toml",
    ]);
  });

  it("refuses a name already taken, no name, and a name too long", async () => {
    const { projects } = empty();
    await projects.create("Wages");
    // The sentence names the project that is here, as it is written.
    await expect(projects.create("wages")).rejects.toThrow(
      'A project called "Wages" is already here. Choose another name.',
    );
    await expect(projects.create("   ")).rejects.toThrow(ProjectError);
    await expect(projects.create("x".repeat(81))).rejects.toThrow("at most 80 characters");
    await projects.scratch();
    await expect(projects.create("Scratch")).rejects.toThrow("the Scratch project's");
    expect(await projects.list()).toHaveLength(2);
  });

  it("has a Scratch project, made once with the example and kept as the user leaves it", async () => {
    const { projects } = empty();
    const scratch = await projects.scratch();
    expect(scratch).toEqual({
      folder: SCRATCH,
      name: "Scratch",
      opened: null,
      exported: null,
      made: 1_000,
    });
    const project = await projects.open(SCRATCH);
    const script = await project!.readText("scripts/main.zeff");
    expect(script).toContain("let wages = dataset(wages)");
    await project!.writeText("scripts/main.zeff", "print(1)\n");
    await projects.scratch();
    expect(await project!.readText("scripts/main.zeff")).toBe("print(1)\n");
  });

  it("gives a Scratch project made before an example came that example, once", async () => {
    const root = new MemoryFolder();
    const store = kept();
    // A Scratch project of an earlier release: the returns to schooling and the instruments.
    await root.write("projects/scratch/zeff.toml", bytes(manifest("Scratch")));
    await root.write("projects/scratch/scripts/main.zeff", bytes("print(1)\n"));
    await root.write("projects/scratch/scripts/instruments.zeff", bytes("// mine\n"));
    const projects = new Projects(root, store);
    await projects.scratch();
    const project = await projects.open(SCRATCH);
    // The showcase of plots is added; what the user had is as it was.
    expect(await project!.readText("scripts/plots.zeff")).toMatch(/^\/\/ Plots in Zeff/);
    expect(await project!.readText("scripts/main.zeff")).toBe("print(1)\n");
    expect(await project!.readText("scripts/instruments.zeff")).toBe("// mine\n");
    // Deleted, an example given once is not given again.
    await root.remove("projects/scratch/scripts/plots.zeff");
    await projects.scratch();
    expect(await project!.readText("scripts/plots.zeff")).toBeNull();
    // A new browser's Scratch project has all three.
    const fresh = empty();
    await fresh.projects.scratch();
    const scratch = await fresh.projects.open(SCRATCH);
    for (const name of ["main", "instruments", "plots"]) {
      expect(await scratch!.readText(`scripts/${name}.zeff`), name).not.toBeNull();
    }
  });

  it("lists the project opened last first, and those never opened by name", async () => {
    const { projects, clock } = empty();
    await projects.create("beta");
    await projects.create("alpha");
    await projects.create("gamma");
    clock.now = 5_000;
    await projects.open("gamma");
    clock.now = 9_000;
    await projects.open("beta");
    expect((await projects.list()).map((info) => [info.folder, info.opened])).toEqual([
      ["beta", 9_000],
      ["gamma", 5_000],
      ["alpha", null],
    ]);
    expect(await projects.open("nowhere")).toBeNull();
  });

  it("removes a project and forgets when it was opened", async () => {
    const { projects } = empty();
    await projects.create("gone");
    await projects.open("gone");
    await projects.remove("gone");
    expect(await projects.list()).toEqual([]);
    await projects.create("gone");
    expect((await projects.list())[0]!.opened).toBeNull();
  });
});

describe("the projects as the projects screen lists them", () => {
  it("gives each its scripts by their paths, the bytes it holds, and no run where none is remembered", async () => {
    const { projects, root } = empty();
    await projects.create("Wages");
    await root.write("projects/wages/scripts/robustness.zeff", bytes("let a = 1\n"));
    await root.write("projects/wages/data/wages.csv", bytes("wage\n1\n2\n"));
    // The interface's own folder and the engine's count for the size and hold no script.
    await root.write("projects/wages/.zemp/console.zeff", bytes("1 + 1\n"));
    await root.write("projects/wages/.zeff/cache/x.bin", bytes("0123456789"));
    const [row] = await projects.rows();
    expect(row?.scripts).toEqual(["scripts/main.zeff", "scripts/robustness.zeff"]);
    let size = 0;
    const within = async (path: string): Promise<void> => {
      for (const entry of await root.list(path)) {
        if (entry.kind === "folder") await within(`${path}/${entry.name}`);
        else size += entry.size;
      }
    };
    await within("projects/wages");
    expect(row?.size).toBe(size);
    expect(size).toBeGreaterThan(10 + 6 + 11 + 10);
    expect(row?.ran).toBeNull();
    // What `list` gives is there as it gives it, and in its order.
    await projects.create("Alpha");
    await projects.open("wages");
    const rows = await projects.rows();
    expect(rows.map((one) => one.folder)).toEqual(["wages", "alpha"]);
    const listed = await projects.list();
    expect(rows.map((row) => listed.find((one) => one.folder === row.folder))).toEqual(listed);
    for (const [at, row] of rows.entries()) expect(row).toMatchObject(listed[at]!);
  });

  it("remembers how a project's last run went, the newest in place of the one before", async () => {
    const { projects, clock } = empty();
    await projects.create("Wages");
    await projects.create("Other");
    clock.now = 5_000;
    projects.noteRan("wages", { errors: 0, warnings: 2 });
    const ran = async () =>
      Object.fromEntries((await projects.rows()).map((row) => [row.folder, row.ran]));
    expect(await ran()).toEqual({ wages: { at: 5_000, errors: 0, warnings: 2 }, other: null });
    clock.now = 6_000;
    projects.noteRan("wages", { errors: 1, warnings: 0 });
    expect((await ran())["wages"]).toEqual({ at: 6_000, errors: 1, warnings: 0 });
    // An open project notes its own.
    clock.now = 7_000;
    (await projects.open("other"))!.noteRan({ errors: 0, warnings: 0 });
    expect((await ran())["other"]).toEqual({ at: 7_000, errors: 0, warnings: 0 });
    // A project removed is forgotten: one made later in a folder of its name has not run.
    await projects.remove("wages");
    await projects.create("Wages");
    expect((await ran())["wages"]).toBeNull();
    expect((await ran())["other"]).not.toBeNull();
  });

  it("passes over what is not a record of a run, and a browser that keeps nothing", async () => {
    const root = new MemoryFolder();
    const store = kept();
    const projects = new Projects(root, store, () => 9);
    await projects.create("Wages");
    await projects.create("Other");
    store.held["zemp-ran"] = JSON.stringify({
      wages: { at: 1, errors: "none", warnings: 0 },
      other: { at: 2, errors: 0, warnings: 1 },
      gone: null,
    });
    const rows = await projects.rows();
    expect(rows.find((row) => row.folder === "wages")?.ran).toBeNull();
    expect(rows.find((row) => row.folder === "other")?.ran).toEqual({
      at: 2,
      errors: 0,
      warnings: 1,
    });
    store.held["zemp-ran"] = "not a record";
    expect((await projects.rows()).every((row) => row.ran === null)).toBe(true);
    // A store that refuses to keep: the run is not remembered, and nothing fails.
    const refusing = new Projects(
      root,
      {
        getItem: () => null,
        setItem: () => {
          throw new Error("full");
        },
      },
      () => 9,
    );
    refusing.noteRan("wages", { errors: 0, warnings: 0 });
    expect((await refusing.rows()).every((row) => row.ran === null)).toBe(true);
  });
});

describe("a project renamed, duplicated and deleted", () => {
  it("renames by the line of the name in its manifest, and keeps its folder", async () => {
    const { projects, root } = empty();
    await projects.create("Wages");
    const toml = new TextDecoder().decode((await root.read("projects/wages/zeff.toml"))!);
    const renamed = await projects.rename("wages", "Returns to schooling");
    expect(renamed).toMatchObject({ folder: "wages", name: "Returns to schooling" });
    const now = new TextDecoder().decode((await root.read("projects/wages/zeff.toml"))!);
    // Only the name's line differs, its comment still in its column.
    expect(now.split("\n").slice(2)).toEqual(toml.split("\n").slice(2));
    expect(now.split("\n")[1]).toBe('name = "Returns to schooling" # the project\'s name');
    expect((await projects.list()).map((one) => one.name)).toEqual(["Returns to schooling"]);
    expect((await projects.open("wages"))?.info.name).toBe("Returns to schooling");
    // The old name is free again, and takes a folder of its own.
    expect(await projects.create("Wages")).toMatchObject({ folder: "wages-2", name: "Wages" });
  });

  it("refuses a name another project has, whatever the capitals, no name, and the Scratch project's", async () => {
    const { projects } = empty();
    await projects.create("Wages");
    await projects.create("Pay");
    await expect(projects.rename("pay", "WAGES")).rejects.toThrow(
      'A project called "Wages" is already here. Choose another name.',
    );
    await expect(projects.rename("pay", "  ")).rejects.toThrow("A project needs a name.");
    await expect(projects.rename("pay", "scratch")).rejects.toThrow("the Scratch project's");
    await expect(projects.rename("none", "x")).rejects.toThrow("That project is no longer here.");
    // Its own name in other capitals is a rename.
    expect((await projects.rename("pay", "PAY")).name).toBe("PAY");
    await projects.scratch();
    await expect(projects.rename(SCRATCH, "Mine")).rejects.toThrow(
      "The Scratch project keeps its name",
    );
  });

  it("duplicates a project with all it holds, under another name and in a folder of its own", async () => {
    const { projects, root, clock } = empty();
    await projects.create("Wages");
    await root.write("projects/wages/data/pay.csv", bytes("id\n1\n"));
    await root.write("projects/wages/.zemp/views.json", bytes("{}"));
    await root.make("projects/wages/output");
    clock.now = 7_000;
    const copy = await projects.duplicate("wages", "Wages, second look");
    expect(copy).toEqual({
      folder: "wages-second-look",
      name: "Wages, second look",
      opened: null,
      exported: null,
      made: 7_000,
    });
    const text = async (path: string) => new TextDecoder().decode((await root.read(path))!);
    expect(await text("projects/wages-second-look/data/pay.csv")).toBe("id\n1\n");
    expect(await text("projects/wages-second-look/scripts/main.zeff")).toBe("// Wages\n");
    expect(await text("projects/wages-second-look/.zemp/views.json")).toBe("{}");
    expect(await root.kind("projects/wages-second-look/output")).toBe("folder");
    expect(await text("projects/wages-second-look/zeff.toml")).toContain(
      'name = "Wages, second look"',
    );
    // The original is as it was.
    expect(await text("projects/wages/zeff.toml")).toContain('name = "Wages"');
    await expect(projects.duplicate("wages", "wages")).rejects.toThrow("is already here");
    await expect(projects.duplicate("none", "x")).rejects.toThrow("no longer here");
    // The Scratch project becomes a named project by the same step.
    await projects.scratch();
    expect(await projects.duplicate(SCRATCH, "My returns")).toMatchObject({ folder: "my-returns" });
    expect(await text("projects/my-returns/scripts/instruments.zeff")).toContain(
      "Instrumental variables",
    );
  });

  it("copies the whole project or none of it", async () => {
    class Failing extends MemoryFolder {
      override write(path: string, data: Uint8Array): Promise<void> {
        return path === "projects/copy/scripts/main.zeff"
          ? Promise.reject(new Error("the storage is full"))
          : super.write(path, data);
      }
    }
    const root = new Failing();
    const projects = new Projects(root, kept(), () => 1_000);
    await projects.create("Wages");
    await expect(projects.duplicate("wages", "Copy")).rejects.toThrow("the storage is full");
    expect(await root.kind("projects/copy")).toBeNull();
    expect((await projects.list()).map((one) => one.name)).toEqual(["Wages"]);
  });

  it("counts a project's files, and puts the Scratch project back as a first visit has it", async () => {
    const { projects, root } = empty();
    await projects.scratch();
    expect(await projects.count(SCRATCH)).toBe(4);
    await root.write("projects/scratch/scripts/main.zeff", bytes("// mine\n"));
    await root.write("projects/scratch/data/pay.csv", bytes("id\n1\n"));
    await root.remove("projects/scratch/scripts/plots.zeff");
    await root.write("projects/scratch/.zemp/views.json", bytes("{}"));
    expect(await projects.count(SCRATCH)).toBe(4);
    const fresh = await projects.resetScratch();
    expect(fresh).toMatchObject({ folder: SCRATCH, name: "Scratch", opened: null, exported: null });
    expect(await projects.count(SCRATCH)).toBe(4);
    expect(await root.kind("projects/scratch/data/pay.csv")).toBeNull();
    expect(await root.kind("projects/scratch/.zemp")).toBeNull();
    const main = new TextDecoder().decode((await root.read("projects/scratch/scripts/main.zeff"))!);
    expect(main).toContain("Returns to schooling");
    expect(await root.kind("projects/scratch/scripts/plots.zeff")).toBe("file");
  });
});

describe("an open project", () => {
  async function demo() {
    const { projects } = empty();
    await projects.create("demo");
    return (await projects.open("demo"))!;
  }

  it("shows its files as a tree, folders first, without the interface's own folder", async () => {
    const project = await demo();
    await project.writeText(".zemp/views.json", "{}");
    await project.writeText("scripts/extra.zeff", "2\n");
    expect(await project.tree()).toEqual([
      { name: "data", kind: "folder", size: 0, path: "data", children: [] },
      {
        name: "scripts",
        kind: "folder",
        size: 0,
        path: "scripts",
        children: [
          {
            name: "extra.zeff",
            kind: "file",
            size: 2,
            path: "scripts/extra.zeff",
            children: [],
            changed: expect.any(Number),
          },
          {
            name: "main.zeff",
            kind: "file",
            size: 8,
            path: "scripts/main.zeff",
            children: [],
            changed: expect.any(Number),
          },
        ],
      },
      {
        name: "zeff.toml",
        kind: "file",
        size: 177,
        path: "zeff.toml",
        children: [],
        changed: expect.any(Number),
      },
    ]);
    expect((await project.files()).map((file) => file.path)).toEqual([
      "scripts/extra.zeff",
      "scripts/main.zeff",
      "zeff.toml",
    ]);
  });

  it("renames a file, and refuses a path already taken", async () => {
    const project = await demo();
    await project.writeText("scripts/extra.zeff", "2\n");
    await project.move("scripts/extra.zeff", "scripts/second.zeff");
    expect(await project.readText("scripts/extra.zeff")).toBeNull();
    expect(await project.readText("scripts/second.zeff")).toBe("2\n");
    await expect(project.move("scripts/second.zeff", "scripts/main.zeff")).rejects.toThrow(
      "`scripts/main.zeff` is already in this project",
    );
    await expect(project.move("scripts/second.zeff", "data")).rejects.toThrow(ProjectError);
    await expect(project.move("scripts/none.zeff", "scripts/x.zeff")).rejects.toThrow(
      "There is no `scripts/none.zeff` in this project.",
    );
    await project.move("scripts/second.zeff", "scripts/second.zeff");
    expect(await project.readText("scripts/second.zeff")).toBe("2\n");
  });

  it("adds a data file under data/ and writes nothing into a script", async () => {
    const project = await demo();
    const script = await project.readText("scripts/main.zeff");
    expect(await project.addData("pay.csv", bytes("id\n1\n"))).toBe("data/pay.csv");
    expect(await project.readText("data/pay.csv")).toBe("id\n1\n");
    expect(await project.readText("scripts/main.zeff")).toBe(script);
    await expect(project.addData("pay.csv", bytes("x"))).rejects.toThrow("already in this project");
    expect(await project.addData("a/b.csv", bytes("x"))).toBe("data/a-b.csv");
    await expect(project.addData("..", bytes("x"))).rejects.toThrow(ProjectError);
  });
});

describe("when a project was opened", () => {
  const now = new Date(2026, 10, 15, 15, 30).getTime();
  it("is said as the welcome screen says it", () => {
    expect(when(null, now)).toBe("not opened yet");
    expect(when(new Date(2026, 10, 15, 10, 42).getTime(), now)).toBe("today, 10:42");
    expect(when(new Date(2026, 10, 15, 9, 5).getTime(), now)).toBe("today, 9:05");
    expect(when(new Date(2026, 10, 14, 23, 59).getTime(), now)).toBe("yesterday");
    expect(when(new Date(2026, 10, 3, 12, 0).getTime(), now)).toBe("3 November");
    expect(when(new Date(2025, 11, 24, 12, 0).getTime(), now)).toBe("24 December 2025");
  });
});
