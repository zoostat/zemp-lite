import { describe, expect, it } from "vitest";
import { MemoryFolder } from "./folder";
import {
  APART,
  VERSIONS,
  clear,
  keep,
  moved,
  over,
  read,
  roomOf,
  tidy,
  versioned,
  versionsOf,
} from "./versions";

const bytes = (text: string) => new TextEncoder().encode(text);
const text = (given: Uint8Array | null) =>
  given === null ? null : new TextDecoder().decode(given);
const MINUTE = 60_000;
const DAY = 86_400_000;
const T = Date.UTC(2027, 0, 1, 12);

describe("when a version is kept", () => {
  it("keeps the first, and lists the versions of a file with the latest first", async () => {
    const files = new MemoryFolder();
    expect(await versionsOf(files, "scripts/main.zeff")).toEqual([]);
    expect(await keep(files, "scripts/main.zeff", bytes("one"), T, APART)).toEqual({
      path: "scripts/main.zeff",
      at: T,
      bytes: 3,
    });
    await keep(files, "scripts/main.zeff", bytes("three"), T + 10 * MINUTE, APART);
    expect(await versionsOf(files, "scripts/main.zeff")).toEqual([
      { path: "scripts/main.zeff", at: T + 10 * MINUTE, bytes: 5 },
      { path: "scripts/main.zeff", at: T, bytes: 3 },
    ]);
    expect(text(await read(files, "scripts/main.zeff", T))).toBe("one");
    expect(await read(files, "scripts/main.zeff", T + 1)).toBeNull();
    // Another file's versions are its own.
    expect(await versionsOf(files, "scripts/other.zeff")).toEqual([]);
  });

  it("keeps at most one every five minutes while one types", async () => {
    const files = new MemoryFolder();
    const kept: number[] = [];
    // A key every minute for twenty minutes, each with the text as it then was.
    for (let minute = 0; minute <= 20; minute += 1) {
      const made = await keep(files, "a.zeff", bytes(`text ${minute}`), T + minute * MINUTE, APART);
      if (made !== null) kept.push(minute);
    }
    expect(kept).toEqual([0, 5, 10, 15, 20]);
    expect(text(await read(files, "a.zeff", T + 5 * MINUTE))).toBe("text 5");
    // A second short of five minutes is short of it.
    expect(await keep(files, "a.zeff", bytes("x"), T + 25 * MINUTE - 1, APART)).toBeNull();
    expect(await keep(files, "a.zeff", bytes("x"), T + 25 * MINUTE, APART)).not.toBeNull();
  });

  it("keeps one that must be kept though the last is a moment old", async () => {
    const files = new MemoryFolder();
    await keep(files, "a.zeff", bytes("one"), T, APART);
    expect(await keep(files, "a.zeff", bytes("two"), T + 1_000)).not.toBeNull();
    // And typing then waits its five minutes from that one.
    expect(await keep(files, "a.zeff", bytes("three"), T + 4 * MINUTE, APART)).toBeNull();
    expect(
      await keep(files, "a.zeff", bytes("three"), T + 1_000 + 5 * MINUTE, APART),
    ).not.toBeNull();
  });

  it("keeps none that says what the last one says", async () => {
    const files = new MemoryFolder();
    await keep(files, "a.zeff", bytes("one"), T);
    expect(await keep(files, "a.zeff", bytes("one"), T + 10 * MINUTE)).toBeNull();
    expect(await keep(files, "a.zeff", bytes("one"), T + 10 * MINUTE, APART)).toBeNull();
    // An earlier text come again is kept: it is not what the last one says.
    await keep(files, "a.zeff", bytes("two"), T + 20 * MINUTE);
    expect(await keep(files, "a.zeff", bytes("one"), T + 30 * MINUTE)).not.toBeNull();
    expect((await versionsOf(files, "a.zeff")).length).toBe(3);
  });

  it("keeps two of one moment apart, and none before the last where the clock is set back", async () => {
    const files = new MemoryFolder();
    await keep(files, "a.zeff", bytes("one"), T);
    expect((await keep(files, "a.zeff", bytes("two"), T))?.at).toBe(T + 1);
    expect((await keep(files, "a.zeff", bytes("three"), T - DAY))?.at).toBe(T + 2);
    expect((await versionsOf(files, "a.zeff")).map((one) => one.at)).toEqual([T + 2, T + 1, T]);
    // While one types, a clock set back does not wait its way to the last one again.
    expect((await keep(files, "a.zeff", bytes("four"), T - DAY, APART))?.at).toBe(T + 3);
  });

  it("keeps every byte of a file as it was", async () => {
    const files = new MemoryFolder();
    const every = Uint8Array.from({ length: 256 }, (_, at) => at);
    await keep(files, "data/bytes.bin", every, T);
    expect([...((await read(files, "data/bytes.bin", T)) as Uint8Array)]).toEqual([...every]);
  });
});

describe("the 30 days of a version", () => {
  it("are over at their end, and not a moment before", () => {
    expect(over(T, T + 30 * DAY - 1)).toBe(false);
    expect(over(T, T + 30 * DAY)).toBe(true);
  });

  it("lets go what has had them, and nothing younger", async () => {
    const files = new MemoryFolder();
    await keep(files, "a.zeff", bytes("old"), T);
    await keep(files, "a.zeff", bytes("young"), T + 2 * DAY);
    await keep(files, "paper/p.typ", bytes("old too"), T + 1);
    expect(await tidy(files, T + 30 * DAY - 1)).toBe(0);
    expect(await tidy(files, T + 30 * DAY + 1)).toBe(2);
    expect(await versionsOf(files, "a.zeff")).toEqual([
      { path: "a.zeff", at: T + 2 * DAY, bytes: 5 },
    ]);
    expect(await versionsOf(files, "paper/p.typ")).toEqual([]);
    // A project with no version kept has nothing to let go.
    expect(await tidy(new MemoryFolder(), T)).toBe(0);
  });
});

describe("the room the versions take", () => {
  it("is their count and their bytes, over every file", async () => {
    const files = new MemoryFolder();
    expect(await roomOf(files)).toEqual({ versions: 0, bytes: 0 });
    await keep(files, "a.zeff", bytes("one"), T);
    await keep(files, "a.zeff", bytes("three"), T + 1);
    await keep(files, "paper/deep/p.typ", bytes("seven77"), T);
    expect(await roomOf(files)).toEqual({ versions: 3, bytes: 15 });
  });

  it("is none once they are cleared, and the files are as they were", async () => {
    const files = new MemoryFolder();
    await files.write("a.zeff", bytes("now"));
    await keep(files, "a.zeff", bytes("one"), T);
    expect(await clear(files)).toBe(1);
    expect(await roomOf(files)).toEqual({ versions: 0, bytes: 0 });
    expect(await versionsOf(files, "a.zeff")).toEqual([]);
    expect(await files.kind(VERSIONS)).toBeNull();
    expect(text(await files.read("a.zeff"))).toBe("now");
    expect(await clear(files)).toBe(0);
  });
});

describe("a file that has another path", () => {
  it("takes its versions with it", async () => {
    const files = new MemoryFolder();
    await keep(files, "scripts/main.zeff", bytes("one"), T);
    await keep(files, "scripts/main.zeff", bytes("two"), T + 1);
    await keep(files, "scripts/other.zeff", bytes("other"), T);
    await moved(files, "scripts/main.zeff", "scripts/analysis.zeff");
    expect(await versionsOf(files, "scripts/main.zeff")).toEqual([]);
    expect((await versionsOf(files, "scripts/analysis.zeff")).map((one) => one.at)).toEqual([
      T + 1,
      T,
    ]);
    expect(text(await read(files, "scripts/analysis.zeff", T))).toBe("one");
    expect((await versionsOf(files, "scripts/other.zeff")).length).toBe(1);
    expect(await roomOf(files)).toEqual({ versions: 3, bytes: 11 });
  });

  it("takes them with its folder, and those of every file in it", async () => {
    const files = new MemoryFolder();
    await keep(files, "paper/p.typ", bytes("one"), T);
    await keep(files, "paper/deep/q.typ", bytes("two"), T);
    await moved(files, "paper", "drafts/first");
    expect((await versionsOf(files, "drafts/first/p.typ")).length).toBe(1);
    expect(text(await read(files, "drafts/first/deep/q.typ", T))).toBe("two");
    expect(await versionsOf(files, "paper/p.typ")).toEqual([]);
  });

  it("keeps the versions of a file that stood at the new path before", async () => {
    const files = new MemoryFolder();
    await keep(files, "a.zeff", bytes("of a"), T);
    await keep(files, "b.zeff", bytes("of b"), T + 5);
    await moved(files, "a.zeff", "b.zeff");
    expect((await versionsOf(files, "b.zeff")).map((one) => one.at)).toEqual([T + 5, T]);
  });

  it("does nothing where no version is kept of it", async () => {
    const files = new MemoryFolder();
    await moved(files, "a.zeff", "b.zeff");
    expect(await roomOf(files)).toEqual({ versions: 0, bytes: 0 });
  });
});

describe("names that could be taken for the store's own", () => {
  it("are kept apart: a file named as the folder of versions, and one named as a moment", async () => {
    const files = new MemoryFolder();
    await keep(files, "data/.v", bytes("dot v"), T);
    await keep(files, "data", bytes("a file named data, before the folder"), T + 1);
    await keep(files, "data/1767268800000", bytes("named as a moment"), T + 2);
    expect(await versionsOf(files, "data/.v")).toEqual([{ path: "data/.v", at: T, bytes: 5 }]);
    expect((await versionsOf(files, "data")).map((one) => one.at)).toEqual([T + 1]);
    expect((await versionsOf(files, "data/1767268800000")).map((one) => one.at)).toEqual([T + 2]);
    expect((await roomOf(files)).versions).toBe(3);
    expect(await tidy(files, T + 31 * DAY)).toBe(3);
  });
});

describe("the files versions are kept of", () => {
  it("are the scripts, the papers and the plain text the editor changes", () => {
    for (const path of [
      "scripts/main.zeff",
      "zeff.toml",
      "paper/paper.typ",
      "paper/paper.yml",
      "paper/refs.bib",
      "notes.txt",
      "README.md",
    ]) {
      expect(versioned(path), path).toBe(true);
    }
  });

  it("are not data, figures, or what is the interface's or the engine's own", () => {
    for (const path of [
      "data/pay.csv",
      "output/figure.svg",
      "data/raw.bin",
      ".zeff/cache/run.json",
      ".zemp/view.json",
      ".zemp/kept/versions/a.zeff/.v/1",
      ".zeff/notes.txt",
    ]) {
      expect(versioned(path), path).toBe(false);
    }
  });
});
