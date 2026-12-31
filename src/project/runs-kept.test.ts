// The records of runs a project keeps (release 0.5, step 24): which names are runs', their
// order, the bound and which runs are let go for it, and the keeping of a run's record with
// a folder in memory for the project and another for the engine's copy.
import { describe, expect, it } from "vitest";
import { MemoryFolder } from "./folder";
import {
  MOST_BYTES,
  MOST_RUNS,
  clearRuns,
  inOrder,
  isRun,
  keepRecord,
  letRunGo,
  recordOf,
  roomOf,
  runOf,
  runsKept,
  sizesOf,
  toLetGo,
  type KeptRun,
  type RecordFrom,
} from "./runs-kept";

const bytes = (length: number) => new Uint8Array(length);
const run = (name: string, size = 100): KeptRun => ({ name, bytes: size });
const names = (runs: { name: string }[]) => runs.map((one) => one.name);

/** Every file of a folder, by its path, in order. */
async function all(folder: MemoryFolder, path = ""): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await folder.list(path)) {
    const at = path === "" ? entry.name : `${path}/${entry.name}`;
    if (entry.kind === "folder") found.push(...(await all(folder, at)));
    else found.push(at);
  }
  return found;
}

/** The engine's copy of a project: a folder in memory, read and removed from. */
function engineOf(folder: MemoryFolder): RecordFrom & { removed: string[] } {
  const removed: string[] = [];
  return {
    removed,
    read: (path) => folder.read(path),
    remove: async (path) => {
      removed.push(path);
      const was = (await folder.kind(path)) !== null;
      await folder.remove(path);
      return was;
    },
  };
}

describe("a run's name", () => {
  it("is the day and the time it began, numbered within the second, or `undated`", () => {
    for (const name of [
      "2026-12-19T14-03-22",
      "2026-12-19T14-03-22-2",
      "2026-12-19T14-03-22-117",
      "undated",
      "undated-2",
    ]) {
      expect(isRun(name), name).toBe(true);
    }
    for (const name of [
      "",
      "notes",
      "2026-12-19",
      "2026-12-19T14:03:22",
      "2026-12-19T14-03-22-",
      "2026-12-19T14-03-22-a",
      "2026-12-19T14-03-22.txt",
      "undated-",
      "undated2",
      "Undated",
      "a2026-12-19T14-03-22",
    ]) {
      expect(isRun(name), name).toBe(false);
    }
  });

  it("is read from a path of the engine's only where the path is a file of the run's own", () => {
    expect(runOf(".zeff/runs/2026-12-19T14-03-22/run.json")).toBe("2026-12-19T14-03-22");
    expect(runOf(".zeff/runs/undated-2/output.json")).toBe("undated-2");
    for (const path of [
      ".zeff/runs/2026-12-19T14-03-22",
      ".zeff/runs/2026-12-19T14-03-22/notes.txt",
      ".zeff/runs/2026-12-19T14-03-22/more/run.json",
      ".zeff/runs/notes/run.json",
      ".zeff/cache/2026-12-19T14-03-22/run.json",
      ".zeff/run.json",
      "output/run.json",
      "scripts/main.zeff",
      "",
    ]) {
      expect(runOf(path), path).toBeNull();
    }
  });
});

describe("the order of runs", () => {
  it("is the engine's: undated first, then by day and time, then by the number within the second", () => {
    const mixed = [
      "2026-12-19T14-03-22-10",
      "2026-12-20T09-00-00",
      "undated-2",
      "2026-12-19T14-03-22-2",
      "notes",
      "2026-12-19T14-03-22",
      "undated",
      "2025-01-01T23-59-59",
    ].map((name) => ({ name }));
    expect(names(inOrder(mixed))).toEqual([
      "undated",
      "undated-2",
      "2025-01-01T23-59-59",
      "2026-12-19T14-03-22",
      "2026-12-19T14-03-22-2",
      "2026-12-19T14-03-22-10",
      "2026-12-20T09-00-00",
    ]);
  });
});

describe("the bound on a project's records", () => {
  it("is 200 runs and 10 MB", () => {
    expect(MOST_RUNS).toBe(200);
    expect(MOST_BYTES).toBe(10_000_000);
  });

  it("lets nothing go while the project is within both", () => {
    expect(toLetGo([], null)).toEqual([]);
    const within = Array.from({ length: 200 }, (_, at) =>
      run(`2026-12-19T14-03-22-${at + 2}`, 50_000),
    );
    expect(roomOf(within)).toBe(MOST_BYTES);
    expect(toLetGo(within, within[199]!.name)).toEqual([]);
  });

  it("lets the oldest runs go first, as many as bring it back within the number", () => {
    const runs = [
      run("2026-12-21T10-00-00"),
      run("undated"),
      run("2026-12-19T10-00-00"),
      run("2026-12-20T10-00-00-2"),
      run("2026-12-20T10-00-00"),
    ];
    expect(toLetGo(runs, "2026-12-21T10-00-00", 5)).toEqual([]);
    expect(toLetGo(runs, "2026-12-21T10-00-00", 4)).toEqual(["undated"]);
    expect(toLetGo(runs, "2026-12-21T10-00-00", 2)).toEqual([
      "undated",
      "2026-12-19T10-00-00",
      "2026-12-20T10-00-00",
    ]);
  });

  it("lets the oldest runs go first, as many as bring it back within the room", () => {
    const runs = [
      run("2026-12-19T10-00-00", 400),
      run("2026-12-20T10-00-00", 300),
      run("2026-12-21T10-00-00", 200),
      run("2026-12-22T10-00-00", 100),
    ];
    expect(toLetGo(runs, "2026-12-22T10-00-00", 200, 1000)).toEqual([]);
    expect(toLetGo(runs, "2026-12-22T10-00-00", 200, 999)).toEqual(["2026-12-19T10-00-00"]);
    expect(toLetGo(runs, "2026-12-22T10-00-00", 200, 300)).toEqual([
      "2026-12-19T10-00-00",
      "2026-12-20T10-00-00",
    ]);
  });

  it("never lets go the records a replication package brought, which are the oldest of its project", () => {
    // Release 0.5, step 31: Verify compares with them, however many runs a reader makes.
    const runs = [
      run("2026-12-19T10-00-00", 400),
      run("2026-12-19T10-00-00-2", 300),
      run("2027-01-02T10-00-00", 200),
      run("2027-01-03T10-00-00", 100),
      run("2027-01-04T10-00-00", 100),
    ];
    const stay = ["2026-12-19T10-00-00", "2026-12-19T10-00-00-2"];
    expect(toLetGo(runs, "2027-01-04T10-00-00", 3, MOST_BYTES, stay)).toEqual([
      "2027-01-02T10-00-00",
      "2027-01-03T10-00-00",
    ]);
    // They take their room of the bound: for the room, the reader's own oldest go.
    expect(toLetGo(runs, "2027-01-04T10-00-00", 200, 900, stay)).toEqual(["2027-01-02T10-00-00"]);
    // Where they alone are over the bound, every other run but the latest goes, and they stay.
    expect(toLetGo(runs, "2027-01-04T10-00-00", 1, MOST_BYTES, stay)).toEqual([
      "2027-01-02T10-00-00",
      "2027-01-03T10-00-00",
    ]);
    expect(toLetGo(runs, "2027-01-04T10-00-00", 3)).toEqual([
      "2026-12-19T10-00-00",
      "2026-12-19T10-00-00-2",
    ]);
  });

  it("never lets go the run just recorded, though it is larger than the bound or stands first", () => {
    // Larger than the bound by itself: every other run goes, and it stays.
    const large = [run("2026-12-19T10-00-00", 10), run("2026-12-20T10-00-00", 5_000)];
    expect(toLetGo(large, "2026-12-20T10-00-00", 200, 1_000)).toEqual(["2026-12-19T10-00-00"]);
    // The device's clock was set back: the run just made stands before the others.
    const back = [
      run("2026-12-18T10-00-00"),
      run("2026-12-19T10-00-00"),
      run("2026-12-20T10-00-00"),
    ];
    expect(toLetGo(back, "2026-12-18T10-00-00", 2)).toEqual(["2026-12-19T10-00-00"]);
    // A name that is no run's is not counted and never goes.
    expect(toLetGo([run("notes", 9_999), run("undated")], "undated", 1, 100)).toEqual([]);
  });
});

describe("the runs a folder keeps", () => {
  it("are the folders of `.zeff/runs/` named as runs that hold a file of the engine's", async () => {
    const folder = new MemoryFolder();
    await folder.write(".zeff/runs/2026-12-20T10-00-00/run.json", bytes(300));
    await folder.write(".zeff/runs/2026-12-20T10-00-00/output.json", bytes(200));
    await folder.write(".zeff/runs/2026-12-19T10-00-00/run.json", bytes(100));
    // Not runs: a file beside the folders, a folder of another name, a run's folder with no
    // file of the engine's, and a folder elsewhere.
    await folder.write(".zeff/runs/notes.txt", bytes(7));
    await folder.write(".zeff/runs/notes/run.json", bytes(7));
    await folder.write(".zeff/runs/2026-12-18T10-00-00/mine.txt", bytes(7));
    await folder.write(".zeff/cache/2026-12-17T10-00-00/run.json", bytes(7));
    expect(await runsKept(folder)).toEqual([
      { name: "2026-12-19T10-00-00", bytes: 100 },
      { name: "2026-12-20T10-00-00", bytes: 500 },
    ]);
    expect(await runsKept(new MemoryFolder())).toEqual([]);
  });

  it("are let go one at a time, a file that is not the engine's staying with its folder", async () => {
    const folder = new MemoryFolder();
    await folder.write(".zeff/runs/2026-12-19T10-00-00/run.json", bytes(100));
    await folder.write(".zeff/runs/2026-12-19T10-00-00/output.json", bytes(100));
    await folder.write(".zeff/runs/2026-12-20T10-00-00/run.json", bytes(100));
    await folder.write(".zeff/runs/2026-12-20T10-00-00/mine.txt", bytes(7));
    await folder.write(".zeff/runs/notes/run.json", bytes(7));
    await folder.write("scripts/main.zeff", bytes(9));
    await letRunGo(folder, "2026-12-19T10-00-00");
    expect(await folder.kind(".zeff/runs/2026-12-19T10-00-00")).toBeNull();
    await letRunGo(folder, "2026-12-20T10-00-00");
    // A name that is no run's is not touched, and neither is a path made to leave the folder.
    await letRunGo(folder, "notes");
    await letRunGo(folder, "../../scripts");
    expect(await all(folder)).toEqual([
      ".zeff/runs/2026-12-20T10-00-00/mine.txt",
      ".zeff/runs/notes/run.json",
      "scripts/main.zeff",
    ]);
  });

  it("are cleared together, with how many went and the room they took, and nothing else goes", async () => {
    const folder = new MemoryFolder();
    await folder.write(".zeff/runs/2026-12-19T10-00-00/run.json", bytes(100));
    await folder.write(".zeff/runs/2026-12-20T10-00-00/run.json", bytes(300));
    await folder.write(".zeff/runs/2026-12-20T10-00-00/output.json", bytes(200));
    await folder.write(".zeff/cache/results.bin", bytes(50));
    await folder.write(".zemp/views.json", bytes(5));
    await folder.write("output/table.tex", bytes(5));
    await folder.write("scripts/main.zeff", bytes(9));
    expect(await clearRuns(folder)).toEqual({ runs: 2, bytes: 600 });
    expect(await all(folder)).toEqual([
      ".zeff/cache/results.bin",
      ".zemp/views.json",
      "output/table.tex",
      "scripts/main.zeff",
    ]);
    expect(await clearRuns(folder)).toEqual({ runs: 0, bytes: 0 });
  });

  it("are cleared but for the records a replication package brought", async () => {
    const folder = new MemoryFolder();
    await folder.write(".zeff/runs/2026-12-19T10-00-00/run.json", bytes(100));
    await folder.write(".zeff/runs/2026-12-20T10-00-00/run.json", bytes(300));
    await folder.write(".zeff/runs/2026-12-20T10-00-00/output.json", bytes(200));
    expect(await clearRuns(folder, ["2026-12-19T10-00-00"])).toEqual({ runs: 1, bytes: 500 });
    expect(await all(folder)).toEqual([".zeff/runs/2026-12-19T10-00-00/run.json"]);
    expect(await clearRuns(folder, ["2026-12-19T10-00-00"])).toEqual({ runs: 0, bytes: 0 });
  });
});

describe("keeping the record of a run", () => {
  const first = ".zeff/runs/2026-12-19T10-00-00";
  const second = ".zeff/runs/2026-12-20T10-00-00";
  const third = ".zeff/runs/2026-12-21T10-00-00";

  it("writes its files into the project, to the byte, and removes what the engine let go", async () => {
    const inEngine = new MemoryFolder();
    const project = new MemoryFolder();
    const kept = new Map<string, number>();
    const record = new TextEncoder().encode('{\n  "zeff_run": 1\n}\n');
    await inEngine.write(`${first}/run.json`, record);
    await inEngine.write(`${first}/output.json`, bytes(40));
    const engine = engineOf(inEngine);
    expect(
      await keepRecord([`${first}/output.json`, `${first}/run.json`], [], engine, project, kept),
    ).toEqual([]);
    expect(await project.read(`${first}/run.json`)).toEqual(record);
    expect([...kept]).toEqual([["2026-12-19T10-00-00", record.length + 40]]);

    // The next run of the script: the engine has let the first's output go.
    await inEngine.remove(`${first}/output.json`);
    await inEngine.write(`${second}/run.json`, bytes(30));
    await inEngine.write(`${second}/output.json`, bytes(50));
    await keepRecord(
      [`${second}/output.json`, `${second}/run.json`],
      [`${first}/output.json`],
      engine,
      project,
      kept,
    );
    expect(await all(project)).toEqual([
      `${first}/run.json`,
      `${second}/output.json`,
      `${second}/run.json`,
    ]);
    expect([...kept]).toEqual([
      ["2026-12-19T10-00-00", record.length],
      ["2026-12-20T10-00-00", 80],
    ]);
    expect(engine.removed).toEqual([]);
  });

  it("lets the oldest runs go from the project and from the engine alike, for the bound", async () => {
    const inEngine = new MemoryFolder();
    const project = new MemoryFolder();
    const engine = engineOf(inEngine);
    const kept = new Map<string, number>();
    for (const folder of [first, second, third]) {
      await inEngine.write(`${folder}/run.json`, bytes(100));
      const went = await keepRecord([`${folder}/run.json`], [], engine, project, kept, 2);
      expect(went).toEqual(folder === third ? ["2026-12-19T10-00-00"] : []);
    }
    expect(await all(project)).toEqual([`${second}/run.json`, `${third}/run.json`]);
    expect(await all(inEngine)).toEqual([`${second}/run.json`, `${third}/run.json`]);
    expect(engine.removed).toEqual([first]);
    expect([...kept.keys()]).toEqual(["2026-12-20T10-00-00", "2026-12-21T10-00-00"]);
    // And for the room: a fourth run larger than the room left sends the two before it.
    const fourth = ".zeff/runs/2026-12-22T10-00-00";
    await inEngine.write(`${fourth}/run.json`, bytes(250));
    expect(await keepRecord([`${fourth}/run.json`], [], engine, project, kept, 200, 300)).toEqual([
      "2026-12-20T10-00-00",
      "2026-12-21T10-00-00",
    ]);
    expect(await all(project)).toEqual([`${fourth}/run.json`]);
  });

  it("lets the reader's oldest runs go for the bound, and never a record a package brought", async () => {
    const inEngine = new MemoryFolder();
    const project = new MemoryFolder();
    const engine = engineOf(inEngine);
    // The author's record came with the package: it is in the project and in the engine.
    for (const folder of [project, inEngine]) await folder.write(`${first}/run.json`, bytes(100));
    const kept = sizesOf(await runsKept(project));
    const stay = ["2026-12-19T10-00-00"];
    const went: string[][] = [];
    for (const folder of [second, third]) {
      await inEngine.write(`${folder}/run.json`, bytes(100));
      went.push(
        await keepRecord([`${folder}/run.json`], [], engine, project, kept, 2, undefined, stay),
      );
    }
    expect(went).toEqual([[], ["2026-12-20T10-00-00"]]);
    expect(await all(project)).toEqual([`${first}/run.json`, `${third}/run.json`]);
    expect(await all(inEngine)).toEqual([`${first}/run.json`, `${third}/run.json`]);
  });

  it("passes over a path that is no file of a run's own, and never writes or removes it", async () => {
    const inEngine = new MemoryFolder();
    const project = new MemoryFolder();
    await project.write("scripts/main.zeff", bytes(9));
    await project.write("output/table.tex", bytes(9));
    await inEngine.write("scripts/other.zeff", bytes(9));
    await inEngine.write(".zeff/cache/results.bin", bytes(9));
    const kept = new Map<string, number>();
    await keepRecord(
      ["scripts/other.zeff", ".zeff/cache/results.bin", `${first}/gone.json`],
      ["scripts/main.zeff", "output/table.tex", "output", ".zeff/runs/notes/run.json"],
      engineOf(inEngine),
      project,
      kept,
    );
    expect(await all(project)).toEqual(["output/table.tex", "scripts/main.zeff"]);
    expect(kept.size).toBe(0);
  });
});

describe("the run an outcome was recorded as", () => {
  it("is named by the files of its record, and is none for a run not recorded", () => {
    const folder = ".zeff/runs/2026-12-31T14-03-22";
    expect(recordOf({ recorded: [`${folder}/output.json`, `${folder}/run.json`] })).toBe(
      "2026-12-31T14-03-22",
    );
    expect(recordOf({ recorded: [] })).toBeNull();
    expect(recordOf({})).toBeNull();
    expect(recordOf({ recorded: ["output/table.csv"] })).toBeNull();
  });
});
