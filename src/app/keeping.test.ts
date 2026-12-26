// The keeping of a run's files as a call the app around can take over (release 0.5, step 7):
// in a browser each file is read out of the engine and written through the project, as it
// always was; a second caller, whose engine program keeps the files itself, is asked once
// and nothing crosses.
import { describe, expect, it } from "vitest";
import { keepWritten, toKeep, type KeptFrom } from "./keeping";

const bytes = (said: string) => new TextEncoder().encode(said);

/** An engine that holds some files, and notes each asking; and a project that notes each writing. */
function sides(held: Record<string, string>, keeps: KeptFrom["keeps"] = null) {
  const read: string[] = [];
  const written: Record<string, string> = {};
  const engine: KeptFrom = {
    read: (path) => {
      read.push(path);
      const text = held[path];
      return Promise.resolve(text === undefined ? null : bytes(text));
    },
    keeps,
  };
  const project = {
    write: (path: string, what: Uint8Array) => {
      written[path] = new TextDecoder().decode(what);
      return Promise.resolve();
    },
  };
  return { engine, project, read, written };
}

describe("which of a run's files are kept", () => {
  it("are those its outcome names, but for the interface's own folder", () => {
    expect(
      toKeep({
        written: ["output/table.tex", ".zemp", ".zemp/written.json", "data/clean.csv", ".zempty"],
        stopped: false,
      }),
    ).toEqual(["output/table.tex", "data/clean.csv", ".zempty"]);
  });

  it("are none of a run that was stopped, and none where it wrote none", () => {
    expect(toKeep({ written: ["output/table.tex"], stopped: true })).toEqual([]);
    expect(toKeep({ written: [], stopped: false })).toEqual([]);
  });
});

describe("the keeping, in a browser", () => {
  it("reads each file out of the engine and writes it through the project, in order", async () => {
    const { engine, project, read, written } = sides({
      "output/table.tex": "a table",
      "output/fig.svg": "<svg/>",
    });
    const kept: string[] = [];
    await keepWritten(["output/table.tex", "output/fig.svg"], engine, project, (path) =>
      kept.push(path),
    );
    expect(read).toEqual(["output/table.tex", "output/fig.svg"]);
    expect(written).toEqual({ "output/table.tex": "a table", "output/fig.svg": "<svg/>" });
    expect(kept).toEqual(["output/table.tex", "output/fig.svg"]);
  });

  it("passes over a file the engine no longer has", async () => {
    const { engine, project, written } = sides({ "output/b.csv": "b" });
    const kept: string[] = [];
    await keepWritten(["output/a.csv", "output/b.csv"], engine, project, (path) => kept.push(path));
    expect(written).toEqual({ "output/b.csv": "b" });
    expect(kept).toEqual(["output/b.csv"]);
  });

  it("leaves a failure to the caller, with what was kept before it kept", async () => {
    const { engine, written } = sides({ "output/a.csv": "a", "output/b.csv": "b" });
    const kept: string[] = [];
    const full = {
      write: (path: string, what: Uint8Array) => {
        if (path === "output/b.csv") return Promise.reject(new Error("no room"));
        written[path] = new TextDecoder().decode(what);
        return Promise.resolve();
      },
    };
    await expect(
      keepWritten(["output/a.csv", "output/b.csv"], engine, full, (path) => kept.push(path)),
    ).rejects.toThrow("no room");
    expect(written).toEqual({ "output/a.csv": "a" });
    expect(kept).toEqual(["output/a.csv"]);
  });
});

describe("the keeping, taken over by a second caller", () => {
  it("asks the app around once for all the files, and neither reads nor writes one", async () => {
    // An engine program that writes to the project's folder itself: it is told the paths.
    const asked: string[][] = [];
    const { engine, project, read, written } = sides({ "output/table.tex": "a table" }, (paths) => {
      asked.push([...paths]);
      return Promise.resolve();
    });
    const kept: string[] = [];
    await keepWritten(["output/table.tex", "output/large.parquet"], engine, project, (path) =>
      kept.push(path),
    );
    expect(asked).toEqual([["output/table.tex", "output/large.parquet"]]);
    expect(read).toEqual([]);
    expect(written).toEqual({});
    // The interface is still told each file, to show it and to check what reads it.
    expect(kept).toEqual(["output/table.tex", "output/large.parquet"]);
  });

  it("leaves its failure to the caller, and says no file was kept", async () => {
    const { engine, project } = sides({}, () => Promise.reject(new Error("the disk is full")));
    const kept: string[] = [];
    await expect(
      keepWritten(["output/table.tex"], engine, project, (path) => kept.push(path)),
    ).rejects.toThrow("the disk is full");
    expect(kept).toEqual([]);
  });
});
