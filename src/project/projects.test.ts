import { describe, expect, it } from "vitest";
import type { Kept } from "../theme/theme";
import { BadPath, Inside, MemoryFolder, parts } from "./folder";
import { SCRATCH, SCRATCH_FILES, keepScratch, scratchNotes, wholeOf } from "./scratch-fixture";
import {
  ProjectError,
  Projects,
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
    removeItem: (key) => {
      Reflect.deleteProperty(held, key);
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
    // What the released command line of Zeff 0.11.0 writes for `zeff new demo`.
    expect(manifest("demo")).toBe(
      "[project]\n" +
        'name = "demo"             # the project\'s name\n' +
        'zeff = "0.11.0"           # the engine this project runs on, exactly\n' +
        'edition = "preview"       # "2027" from Zeff 1.0.0\n',
    );
    expect(nameIn(manifest("demo"))).toBe("demo");
    // A name too long for the 26 columns pushes its comment along; the name is still read back.
    const long = "Returns to schooling, a second look";
    expect(manifest(long)).toContain(`name = "${long}"# the project's name\n`);
    expect(nameIn(manifest(long))).toBe(long);
    expect(nameIn(manifest('A "quoted" name'))).toBe('A "quoted" name');
    expect(nameIn('[project]\n  name = "x"  # the name\n')).toBe("x");
    expect(nameIn('[project]\nzeff = "0.11.0"\n')).toBeNull();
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
    expect(engineIn(manifest("demo"))).toBe("0.11.0");
    // Moved to a version as long, the version alone is rewritten: the manifest `zeff new demo`
    // of the released 0.9.0 wrote, to the character.
    const of090 = of080.replace('zeff = "0.8.0"            #', 'zeff = "0.9.0"            #');
    expect(movedTo(of080, "0.9.0")).toBe(of090);
    // A longer version takes its room from the gap before the comment, and never all of it,
    // so that the comment stays at its column: moved to this engine, each is the manifest
    // this engine's `zeff new demo` writes, to the character.
    expect(movedTo(of080, "0.11.0")).toBe(
      of080.replace('zeff = "0.8.0"            #', 'zeff = "0.11.0"           #'),
    );
    expect(movedTo(of080, "0.11.0")).toBe(manifest("demo"));
    expect(movedTo(of090, "0.11.0")).toBe(manifest("demo"));
    // A project of Zemp Lite 0.4, on Zeff 0.10.0, whose version is as long as this engine's
    // (release 0.5, step 3): the version alone is rewritten.
    const of0100 = manifest("demo").replace('zeff = "0.11.0"', 'zeff = "0.10.0"');
    expect(engineIn(of0100)).toBe("0.10.0");
    expect(of0100).toContain(
      'zeff = "0.10.0"           # the engine this project runs on, exactly\n',
    );
    expect(movedTo(of0100, "0.11.0")).toBe(manifest("demo"));
    expect(movedTo('zeff = "0.8.0" # exactly\n', "0.11.0-rc.1")).toBe(
      'zeff = "0.11.0-rc.1" # exactly\n',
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

  it("moves no project to this engine unasked, a Scratch project of an earlier release no more than another", async () => {
    // Until release 0.4.1, step 20c, the Scratch project was the app's own and was moved to
    // the app's engine as it was opened. It is its reader's now: opening it writes nothing,
    // and the line under the top bar asks, as for any project.
    const root = new MemoryFolder();
    const projects = new Projects(root, kept(), () => 1_000);
    // As Zemp Lite 0.3 wrote it on Zeff 0.9.0, whose version is a character shorter.
    const earlier = (toml: string) =>
      toml.replace('zeff = "0.11.0"           #', 'zeff = "0.9.0"            #');
    expect(earlier(manifest("Scratch"))).toContain('zeff = "0.9.0"            # the engine');
    await keepScratch(root, kept(), { "zeff.toml": earlier(manifest("Scratch")) });
    const mine = await projects.create("Wages");
    await root.write("projects/wages/zeff.toml", bytes(earlier(manifest("Wages"))));
    for (const folder of [SCRATCH, mine.folder]) {
      const before = await wholeOf(root, `projects/${folder}`);
      const project = await projects.open(folder);
      expect(engineIn((await project!.readText("zeff.toml"))!), folder).toBe("0.9.0");
      expect(await wholeOf(root, `projects/${folder}`), folder).toEqual(before);
    }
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
    expect(await projects.list()).toHaveLength(1);
  });

  it("keeps no name for itself: a project may be called Scratch, unless one of that name is here", async () => {
    // Until release 0.4.1, step 20c, the name was the Scratch project's whether or not that
    // project had been made.
    const { projects } = empty();
    expect(await projects.create("Scratch")).toMatchObject({ folder: "scratch", name: "Scratch" });
    await expect(projects.create("scratch")).rejects.toThrow(
      'A project called "Scratch" is already here. Choose another name.',
    );
    // And where a browser holds the Scratch project of an earlier release, the name is taken
    // by it, as by any project.
    const root = new MemoryFolder();
    const held = new Projects(root, kept(), () => 1_000);
    await keepScratch(root, kept());
    await expect(held.create("SCRATCH")).rejects.toThrow(
      'A project called "Scratch" is already here. Choose another name.',
    );
    // A folder of that name being taken, another project takes the next.
    await held.rename(SCRATCH, "Old examples");
    expect(await held.create("Scratch")).toMatchObject({ folder: "scratch-2", name: "Scratch" });
  });

  it("lists a Scratch project a browser holds from an earlier release as any other, and writes nothing into it", async () => {
    // Open decision #433, as amended, point 4. What the reader left in it: a script changed, a
    // script of their own, a data file, a paper, the interface's own notes of the view.
    const root = new MemoryFolder();
    const store = kept();
    const mine = {
      "scripts/main.zeff": 'print("my own first lines")\n',
      "scripts/second look.zeff": "let d = dataset(wages)\n",
      "data/pay.csv": "id,pay\n1,10\n",
      "paper/notes.typ": "= Notes\n",
      ".zemp/views.json": '{"tabs":["file:scripts/main.zeff"]}',
    };
    await keepScratch(root, store, mine, 500);
    const before = await wholeOf(root, "projects/scratch");
    expect(Object.keys(before).sort()).toEqual([
      "projects/scratch/.zemp/views.json",
      "projects/scratch/data/pay.csv",
      "projects/scratch/paper/notes.typ",
      "projects/scratch/scripts/instruments.zeff",
      "projects/scratch/scripts/main.zeff",
      "projects/scratch/scripts/plots.zeff",
      "projects/scratch/scripts/second look.zeff",
      "projects/scratch/zeff.toml",
    ]);
    const projects = new Projects(root, store, () => 9_000);
    projects.forgetOldNotes();
    // Listed under its name, with the times the browser kept of it.
    expect(await projects.list()).toEqual([
      { folder: SCRATCH, name: "Scratch", opened: 500, exported: null, made: 500 },
    ]);
    const rows = await projects.rows();
    expect(rows[0]).toMatchObject({
      folder: SCRATCH,
      name: "Scratch",
      scripts: [
        "scripts/instruments.zeff",
        "scripts/main.zeff",
        "scripts/plots.zeff",
        "scripts/second look.zeff",
      ],
    });
    // Looked at and opened, every file is as it was, to the byte, and no file is added.
    await projects.peek(SCRATCH);
    const project = await projects.open(SCRATCH);
    expect(project!.info.name).toBe("Scratch");
    expect(await project!.readText("scripts/main.zeff")).toBe(mine["scripts/main.zeff"]);
    expect(await wholeOf(root, "projects/scratch")).toEqual(before);
    // No other project appeared beside it.
    expect((await root.list("projects")).map((entry) => entry.name)).toEqual([SCRATCH]);
  });

  it("gives a Scratch project made before an example came no example now", async () => {
    // Zemp Lite gave an example a later release brought to a Scratch project made before it.
    // It gives none now: the project is its reader's, with what they have in it.
    const root = new MemoryFolder();
    const store = kept();
    await root.write("projects/scratch/zeff.toml", bytes(manifest("Scratch")));
    await root.write("projects/scratch/scripts/main.zeff", bytes("print(1)\n"));
    await root.write("projects/scratch/scripts/instruments.zeff", bytes("// mine\n"));
    store.setItem("zemp-scratch-examples", JSON.stringify(["instruments.zeff"]));
    const before = await wholeOf(root, "projects/scratch");
    const projects = new Projects(root, store);
    await projects.list();
    await projects.rows();
    const project = await projects.open(SCRATCH);
    expect(await project!.readText("scripts/plots.zeff")).toBeNull();
    expect(await wholeOf(root, "projects/scratch")).toEqual(before);
  });

  it("forgets the notes kept for the Scratch project of earlier releases, and no other note", () => {
    const store = kept();
    for (const [key, value] of Object.entries(scratchNotes(500))) store.setItem(key, value);
    store.setItem("zemp-theme", "dark");
    new Projects(new MemoryFolder(), store).forgetOldNotes();
    expect(Object.keys(store.held).sort()).toEqual(["zemp-made", "zemp-opened", "zemp-theme"]);
    // A browser that keeps nothing, or cannot take a note away, is left as it is.
    const none: Kept = { getItem: () => null, setItem: () => undefined };
    expect(() => new Projects(new MemoryFolder(), none).forgetOldNotes()).not.toThrow();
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

  it("refuses a name another project has, whatever the capitals, and no name", async () => {
    const { projects } = empty();
    await projects.create("Wages");
    await projects.create("Pay");
    await expect(projects.rename("pay", "WAGES")).rejects.toThrow(
      'A project called "Wages" is already here. Choose another name.',
    );
    await expect(projects.rename("pay", "  ")).rejects.toThrow("A project needs a name.");
    await expect(projects.rename("none", "x")).rejects.toThrow("That project is no longer here.");
    // Its own name in other capitals is a rename.
    expect((await projects.rename("pay", "PAY")).name).toBe("PAY");
  });

  it("renames, duplicates and deletes a Scratch project of an earlier release like any other", async () => {
    // Open decision #433, as amended, point 4. Until release 0.4.1, step 20c, it kept its
    // name, and was reset to its examples in place of a deletion.
    const root = new MemoryFolder();
    const store = kept();
    const mine = { "scripts/main.zeff": "// mine\n", "data/pay.csv": "id\n1\n" };
    await keepScratch(root, store, mine);
    const projects = new Projects(root, store, () => 9_000);
    const before = await wholeOf(root, "projects/scratch");
    // Renamed: the line of the name in its manifest, and no other byte of the project.
    expect(await projects.rename(SCRATCH, "Returns, my notes")).toMatchObject({
      folder: SCRATCH,
      name: "Returns, my notes",
    });
    const after = await wholeOf(root, "projects/scratch");
    const toml = "projects/scratch/zeff.toml";
    expect(after[toml]!.split("\n")[1]).toBe('name = "Returns, my notes" # the project\'s name');
    expect(after[toml]!.split("\n").slice(2)).toEqual(before[toml]!.split("\n").slice(2));
    expect({ ...after, [toml]: "" }).toEqual({ ...before, [toml]: "" });
    // Duplicated: every file of it under the copy's name, the original as it was.
    const copy = await projects.duplicate(SCRATCH, "A second look");
    expect(copy).toMatchObject({ folder: "a-second-look", name: "A second look" });
    const copied = await wholeOf(root, "projects/a-second-look");
    expect(copied["projects/a-second-look/scripts/main.zeff"]).toBe("// mine\n");
    expect(copied["projects/a-second-look/scripts/instruments.zeff"]).toBe(
      SCRATCH_FILES["scripts/instruments.zeff"],
    );
    expect(copied["projects/a-second-look/data/pay.csv"]).toBe("id\n1\n");
    expect(await wholeOf(root, "projects/scratch")).toEqual(after);
    // Its files are given whole to an export.
    const project = await projects.open(SCRATCH);
    expect((await project!.files()).map((file) => file.path).sort()).toEqual([
      "data/pay.csv",
      "scripts/instruments.zeff",
      "scripts/main.zeff",
      "scripts/plots.zeff",
      "zeff.toml",
    ]);
    // Deleted: it is gone, with what the browser kept of it, and is not made again.
    expect(await projects.count(SCRATCH)).toBe(5);
    await projects.remove(SCRATCH);
    expect(await root.kind("projects/scratch")).toBeNull();
    expect((await projects.list()).map((one) => one.name)).toEqual(["A second look"]);
    expect(JSON.parse(store.held["zemp-opened"]!)).toEqual({});
    expect(JSON.parse(store.held["zemp-made"]!)).toEqual({ "a-second-look": 9_000 });
    expect(await projects.open(SCRATCH)).toBeNull();
    expect(await root.kind("projects/scratch")).toBeNull();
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

  it("counts a project's files, the interface's own not among them", async () => {
    const { projects, root } = empty();
    await projects.create("Wages");
    expect(await projects.count("wages")).toBe(2);
    await root.write("projects/wages/data/pay.csv", bytes("id\n1\n"));
    await root.write("projects/wages/.zemp/views.json", bytes("{}"));
    expect(await projects.count("wages")).toBe(3);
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

describe("the records of runs the projects keep", () => {
  it("are counted over every project, and cleared from every project with no other file", async () => {
    const { projects, root } = empty();
    const one = await projects.create("One");
    const two = await projects.create("Two");
    await projects.create("Three");
    expect(await projects.pastRuns()).toEqual({ runs: 0, projects: 0, bytes: 0 });
    const bytes = (length: number) => new Uint8Array(length);
    const at = (info: { folder: string }, path: string) => `projects/${info.folder}/${path}`;
    await root.write(at(one, ".zeff/runs/2026-12-30T09-00-00/run.json"), bytes(300));
    await root.write(at(one, ".zeff/runs/2026-12-31T09-00-00/run.json"), bytes(200));
    await root.write(at(one, ".zeff/runs/2026-12-31T09-00-00/output.json"), bytes(100));
    await root.write(at(two, ".zeff/runs/undated/run.json"), bytes(50));
    await root.write(at(two, ".zeff/cache/results.bin"), bytes(999));
    await root.write(at(two, "output/table.tex"), bytes(9));
    expect(await projects.pastRuns()).toEqual({ runs: 3, projects: 2, bytes: 650 });
    // The project opened sees its own records through the same folder.
    const opened = await projects.open(one.folder);
    expect((await opened!.records.list(".zeff/runs")).map((entry) => entry.name)).toEqual([
      "2026-12-30T09-00-00",
      "2026-12-31T09-00-00",
    ]);
    expect(await projects.clearPastRuns()).toEqual({ runs: 3, bytes: 650 });
    expect(await projects.pastRuns()).toEqual({ runs: 0, projects: 0, bytes: 0 });
    expect(await root.read(at(two, ".zeff/cache/results.bin"))).toHaveLength(999);
    expect(await root.read(at(two, "output/table.tex"))).toHaveLength(9);
    expect(await root.read(at(one, "scripts/main.zeff"))).not.toBeNull();
    // The records a replication package brought are its author's, no past runs of the
    // reader's (release 0.5, step 31): they are not counted, and not cleared.
    const note = { version: 1, file: "one.zip", runs: ["2026-12-30T09-00-00"], shown: true };
    await root.write(at(one, ".zemp/package.json"), new TextEncoder().encode(JSON.stringify(note)));
    await root.write(at(one, ".zeff/runs/2026-12-30T09-00-00/run.json"), bytes(300));
    expect(await projects.pastRuns()).toEqual({ runs: 0, projects: 0, bytes: 0 });
    await root.write(at(one, ".zeff/runs/2027-01-02T09-00-00/run.json"), bytes(40));
    expect(await projects.pastRuns()).toEqual({ runs: 1, projects: 1, bytes: 40 });
    expect(await projects.clearPastRuns()).toEqual({ runs: 1, bytes: 40 });
    expect(await root.read(at(one, ".zeff/runs/2026-12-30T09-00-00/run.json"))).toHaveLength(300);
    expect(await root.read(at(one, ".zeff/runs/2027-01-02T09-00-00/run.json"))).toBeNull();
    expect(await root.kind(at(one, ".zeff/runs/2026-12-31T09-00-00"))).toBeNull();
  });
});

describe("what the projects keep in Recently deleted", () => {
  it("is counted over every project, emptied from every project with no other file, and not copied with a project", async () => {
    // Release 0.5, step 34 (open decision #394, point 7).
    const { projects, root } = empty();
    const one = await projects.create("One");
    const two = await projects.create("Two");
    await projects.create("Three");
    const at = (info: { folder: string }, path: string) => `projects/${info.folder}/${path}`;
    await root.write(at(one, "data/pay.csv"), new Uint8Array(300));
    await root.write(at(one, "drafts/a.txt"), new Uint8Array(40));
    await root.write(at(one, "drafts/b.txt"), new Uint8Array(60));
    await root.write(at(two, "notes.md"), new Uint8Array(7));
    expect(await projects.recentlyDeleted()).toEqual({ items: 0, projects: 0, bytes: 0 });
    const first = await projects.open(one.folder);
    const second = await projects.open(two.folder);
    await first!.keepDeleted("data/pay.csv", 1_000);
    await first!.keepDeleted("drafts", 2_000);
    await second!.keepDeleted("notes.md", 3_000);
    expect(await projects.recentlyDeleted()).toEqual({ items: 3, projects: 2, bytes: 407 });
    // The project's own list, the last deleted first; its tree and its engine's files hold none.
    expect((await first!.deleted(4_000)).map((each) => each.path)).toEqual([
      "drafts",
      "data/pay.csv",
    ]);
    expect((await first!.files()).map((file) => file.path).sort()).toEqual([
      "scripts/main.zeff",
      "zeff.toml",
    ]);
    expect(await projects.count(one.folder)).toBe(2);
    // A copy of the project takes nothing deleted with it: nothing was deleted from the copy.
    const copy = await projects.duplicate(one.folder, "One again");
    expect(await root.kind(at(copy, ".zemp/kept"))).toBeNull();
    expect(await (await projects.open(copy.folder))!.deleted(4_000)).toEqual([]);
    expect(await projects.recentlyDeleted()).toEqual({ items: 3, projects: 2, bytes: 407 });
    // Put back in one project, emptied in all.
    expect(await first!.putBack((await first!.deleted(4_000))[1]!.id)).toMatchObject({
      path: "data/pay.csv",
      beside: false,
    });
    expect(await projects.emptyDeleted()).toEqual({ items: 2, bytes: 107 });
    expect(await projects.recentlyDeleted()).toEqual({ items: 0, projects: 0, bytes: 0 });
    expect(await root.read(at(one, "data/pay.csv"))).toHaveLength(300);
    expect(await root.kind(at(one, "drafts"))).toBeNull();
    expect(await root.read(at(one, "scripts/main.zeff"))).not.toBeNull();
    expect(await root.read(at(two, "zeff.toml"))).not.toBeNull();
  });
});
