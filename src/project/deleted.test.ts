// Recently deleted (release 0.5, step 34; open decision #394, point 7), on a folder kept in
// memory, on one that fails at a write the test chooses, and on one that loses a file as it
// is copied. No test here can lose a file by a delete and a put back: after each, every file
// is where it was, byte for byte, or whole in the store.
import { describe, expect, it } from "vitest";
import {
  DAYS,
  DELETED,
  NotKept,
  besideName,
  daysLeft,
  deletedIn,
  empty,
  forGood,
  keep,
  over,
  putBack,
  roomOf,
  tidy,
} from "./deleted";
import { ProjectError } from "./error";
import { MemoryFolder } from "./folder";

const text = (said: string) => new TextEncoder().encode(said);
const DAY = 86_400_000;
/** Noon of 1 January 2027, in milliseconds since 1970. */
const NOON = Date.UTC(2027, 0, 1, 12);

async function project(folder: MemoryFolder = new MemoryFolder()): Promise<MemoryFolder> {
  await folder.write("zeff.toml", text('[project]\nname = "Wages"\n'));
  await folder.write("scripts/main.zeff", text("print(1)\n"));
  await folder.write("scripts/clean.zeff", text("print(2)\n"));
  await folder.write("data/pay.csv", text("id,wage\n1,23.5\n"));
  await folder.write("data/raw/2019.csv", text("a\n1\n"));
  await folder.write("data/raw/2020.csv", text("a\n2\n2\n"));
  await folder.make("data/raw/notes");
  await folder.write("output/one.svg", new Uint8Array([0, 255, 10, 13, 0, 128]));
  await folder.write(".zemp/views.json", text("{}"));
  return folder;
}

/** Every file under a path with its bytes, and every folder that holds nothing. */
async function held(files: MemoryFolder, path = ""): Promise<Record<string, string>> {
  const found: Record<string, string> = {};
  const entries = await files.list(path);
  if (entries.length === 0 && path !== "") found[`${path}/`] = "";
  for (const entry of entries) {
    const at = path === "" ? entry.name : `${path}/${entry.name}`;
    if (entry.kind === "file") found[at] = [...((await files.read(at)) as Uint8Array)].join(",");
    else Object.assign(found, await held(files, at));
  }
  return found;
}

/** What a project holds that is the reader's: without the interface's own folder. */
const reader = async (files: MemoryFolder) =>
  Object.fromEntries(
    Object.entries(await held(files)).filter(([path]) => !path.startsWith(".zemp/")),
  );

const readerOf = (all: Record<string, string>) =>
  Object.fromEntries(Object.entries(all).filter(([path]) => !path.startsWith(".zemp/")));

/** A folder whose writing of a path the test names fails, as a storage that is full does. */
class Failing extends MemoryFolder {
  failAt: string | null = null;
  override write(path: string, bytes: Uint8Array): Promise<void> {
    return this.failAt !== null && path.endsWith(this.failAt)
      ? Promise.reject(new Error("the storage is full"))
      : super.write(path, bytes);
  }
}

/** A folder that loses, as the test names, a file written before: as another tab's clearing would. */
class Losing extends MemoryFolder {
  loseAfter: string | null = null;
  lose: string | null = null;
  override async write(path: string, bytes: Uint8Array): Promise<void> {
    await super.write(path, bytes);
    if (this.loseAfter !== null && this.lose !== null && path.endsWith(this.loseAfter)) {
      const going = this.lose;
      this.lose = null;
      const store = (await this.list(DELETED))[0]?.name ?? "";
      await super.remove(`${DELETED}/${store}/${going}`);
    }
  }
}

describe("a delete into Recently deleted", () => {
  it("takes a file out of the project and keeps it whole, with what it was", async () => {
    const files = await project();
    const before = await reader(files);
    const kept = await keep(files, "output/one.svg", NOON);
    expect(kept).toEqual({
      id: String(NOON),
      path: "output/one.svg",
      kind: "file",
      at: NOON,
      files: 1,
      bytes: 6,
    });
    expect(await files.kind("output/one.svg")).toBeNull();
    expect(await deletedIn(files)).toEqual([kept]);
    // Its bytes are in the store as they were.
    expect([...((await files.read(`${DELETED}/${kept.id}/it`)) as Uint8Array)]).toEqual([
      0, 255, 10, 13, 0, 128,
    ]);
    // Put back, the project is what it was, byte for byte, and the store is empty.
    expect(await putBack(files, kept.id)).toEqual({
      path: "output/one.svg",
      beside: false,
      was: "output/one.svg",
      kind: "file",
    });
    expect(await reader(files)).toEqual(before);
    expect(await deletedIn(files)).toEqual([]);
    expect(await files.list(DELETED)).toEqual([]);
  });

  it("takes a folder with its files and its empty folders, and puts all of it back", async () => {
    const files = await project();
    const before = await reader(files);
    const kept = await keep(files, "data/raw", NOON);
    expect(kept).toMatchObject({ kind: "folder", files: 2, bytes: 4 + 6 });
    expect(await files.kind("data/raw")).toBeNull();
    expect(Object.keys(await reader(files)).sort()).toEqual(
      [
        "data/pay.csv",
        "output/one.svg",
        "scripts/clean.zeff",
        "scripts/main.zeff",
        "zeff.toml",
      ].sort(),
    );
    await putBack(files, kept.id);
    expect(await reader(files)).toEqual(before);
  });

  it("keeps a folder that holds nothing", async () => {
    const files = await project();
    const before = await reader(files);
    const kept = await keep(files, "data/raw/notes", NOON);
    expect(kept).toMatchObject({ kind: "folder", files: 0, bytes: 0 });
    expect(await files.kind("data/raw/notes")).toBeNull();
    await putBack(files, kept.id);
    expect(await reader(files)).toEqual(before);
  });

  it("does not delete what the engine and Zemp open by name, nor what is theirs", async () => {
    const files = await project();
    const before = await held(files);
    for (const path of [
      "zeff.toml",
      "scripts",
      "data",
      "scripts/main.zeff",
      ".zemp",
      ".zemp/views.json",
    ]) {
      await expect(keep(files, path, NOON)).rejects.toThrow(ProjectError);
    }
    await expect(keep(files, "zeff.toml", NOON)).rejects.toThrow(
      "`zeff.toml` is not deleted: without it this is no project.",
    );
    await expect(keep(files, "nothing.csv", NOON)).rejects.toThrow(
      "There is no `nothing.csv` in this project.",
    );
    expect(await held(files)).toEqual(before);
  });

  it("gives two things deleted in one moment a folder each", async () => {
    const files = await project();
    const one = await keep(files, "data/pay.csv", NOON);
    const two = await keep(files, "scripts/clean.zeff", NOON);
    const three = await keep(files, "output/one.svg", NOON);
    expect([one.id, two.id, three.id]).toEqual([`${NOON}`, `${NOON}-2`, `${NOON}-3`]);
    // The last deleted is first.
    expect((await deletedIn(files)).map((each) => each.path)).toEqual([
      "output/one.svg",
      "scripts/clean.zeff",
      "data/pay.csv",
    ]);
  });

  it("deletes nothing, and leaves no half of a copy, where the store cannot be written", async () => {
    for (const failAt of ["/about.json", "/it", "/it/2020.csv"]) {
      const files = (await project(new Failing())) as Failing;
      const before = await held(files);
      files.failAt = failAt;
      const path = failAt === "/it" ? "data/pay.csv" : "data/raw";
      const refused = await keep(files, path, NOON).catch((error: unknown) => error);
      expect(refused).toBeInstanceOf(NotKept);
      expect((refused as NotKept).path).toBe(path);
      expect((refused as NotKept).message).toBe(
        `\`${path}\` could not be kept in Recently deleted, and is where it was: the storage is full.`,
      );
      // Every file is where it was, and the store holds nothing: its own folder may be there.
      expect(await reader(files)).toEqual(await readerOf(before));
      expect(await files.list(DELETED)).toEqual([]);
    }
  });

  it("deletes nothing where a file of the copy is gone before the copy is whole", async () => {
    const files = (await project(new Losing())) as Losing;
    const before = await reader(files);
    // The first file copied is lost while the second is written: the count shows it.
    files.loseAfter = "/it/2020.csv";
    files.lose = "it/2019.csv";
    await expect(keep(files, "data/raw", NOON)).rejects.toThrow(
      "`data/raw` could not be kept in Recently deleted, and is where it was: its copy is not whole.",
    );
    expect(await reader(files)).toEqual(before);
    expect(await deletedIn(files)).toEqual([]);
  });
});

describe("thirty days", () => {
  it("counts the days left from the day of the delete, never less than one", () => {
    expect(DAYS).toBe(30);
    expect(daysLeft(NOON, NOON)).toBe(30);
    expect(daysLeft(NOON, NOON + DAY - 1)).toBe(30);
    expect(daysLeft(NOON, NOON + DAY)).toBe(29);
    expect(daysLeft(NOON, NOON + 29 * DAY)).toBe(1);
    expect(daysLeft(NOON, NOON + 30 * DAY - 1)).toBe(1);
    // A clock set back gives no more than the thirty.
    expect(daysLeft(NOON, NOON - 5 * DAY)).toBe(30);
    expect(over(NOON, NOON + 30 * DAY - 1)).toBe(false);
    expect(over(NOON, NOON + 30 * DAY)).toBe(true);
    expect(over(NOON, NOON - DAY)).toBe(false);
  });

  it("lets go what has had its thirty days, and nothing younger", async () => {
    const files = await project();
    const old = await keep(files, "data/pay.csv", NOON);
    const young = await keep(files, "output/one.svg", NOON + DAY);
    expect(await tidy(files, NOON + 30 * DAY - 1)).toBe(0);
    expect((await deletedIn(files)).map((one) => one.id)).toEqual([young.id, old.id]);
    expect(await tidy(files, NOON + 30 * DAY)).toBe(1);
    expect(await deletedIn(files)).toEqual([young]);
    expect(await files.kind(`${DELETED}/${old.id}`)).toBeNull();
    expect(await tidy(files, NOON + 31 * DAY)).toBe(1);
    expect(await files.list(DELETED)).toEqual([]);
  });

  it("leaves a copy on its way, and lets go one never finished an hour later", async () => {
    const files = await project();
    // What a tab closed half-way leaves: the note that says the copy is not whole, and a part.
    await files.write(
      `${DELETED}/${NOON}/about.json`,
      text(
        JSON.stringify({
          path: "data/raw",
          kind: "folder",
          at: NOON,
          files: 2,
          bytes: 10,
          whole: false,
        }),
      ),
    );
    await files.write(`${DELETED}/${NOON}/it/2019.csv`, text("a\n1\n"));
    // And a folder whose note was never written, or cannot be read.
    await files.make(`${DELETED}/${NOON + 5}`);
    await files.write(`${DELETED}/${NOON + 6}/about.json`, text("{"));
    // Something that is no deleted thing's is never touched.
    await files.write(`${DELETED}/readme.txt`, text("mine"));
    expect(await deletedIn(files)).toEqual([]);
    expect(await tidy(files, NOON + 3_599_999)).toBe(0);
    expect((await files.list(DELETED)).length).toBe(4);
    expect(await tidy(files, NOON + 3_600_006)).toBe(3);
    expect((await files.list(DELETED)).map((entry) => entry.name)).toEqual(["readme.txt"]);
    // It was never listed, so it is not put back or counted.
    await expect(putBack(files, String(NOON))).rejects.toThrow(
      "That is no longer in Recently deleted.",
    );
  });
});

describe("a name taken since", () => {
  it("names what is put back beside what has taken its name", () => {
    expect(besideName("pay.csv", "file", ["pay.csv"])).toBe("pay restored.csv");
    expect(besideName("pay.csv", "file", ["pay.csv", "Pay Restored.csv"])).toBe(
      "pay restored 2.csv",
    );
    expect(besideName("raw.2019", "folder", ["raw.2019"])).toBe("raw.2019 restored");
    expect(besideName(".hidden", "file", [".hidden"])).toBe(".hidden restored");
    expect(besideName("README", "file", [])).toBe("README restored");
  });

  it("puts a file back beside the file that has its name now, and changes neither", async () => {
    const files = await project();
    const kept = await keep(files, "data/pay.csv", NOON);
    await files.write("data/pay.csv", text("another\n"));
    expect(await putBack(files, kept.id)).toEqual({
      path: "data/pay restored.csv",
      beside: true,
      was: "data/pay.csv",
      kind: "file",
    });
    expect(new TextDecoder().decode((await files.read("data/pay.csv")) as Uint8Array)).toBe(
      "another\n",
    );
    expect(
      new TextDecoder().decode((await files.read("data/pay restored.csv")) as Uint8Array),
    ).toBe("id,wage\n1,23.5\n");
  });

  it("takes a name that differs only in capitals as taken, for a file and for a folder above it", async () => {
    const files = await project();
    const file = await keep(files, "data/raw/2019.csv", NOON);
    const folder = await keep(files, "data/raw", NOON + 1);
    // The folder is made anew with other capitals, and a file of the old name in capitals.
    await files.write("data/Raw/2019.CSV", text("new\n"));
    expect((await putBack(files, file.id)).path).toBe("data/Raw/2019 restored.csv");
    expect((await putBack(files, folder.id)).path).toBe("data/raw restored");
    expect(Object.keys(await held(files, "data")).sort()).toEqual([
      "data/Raw/2019 restored.csv",
      "data/Raw/2019.CSV",
      "data/pay.csv",
      "data/raw restored/2020.csv",
      "data/raw restored/notes/",
    ]);
  });

  it("makes again the folders a file lay in, where they are gone", async () => {
    const files = await project();
    const before = await reader(files);
    const file = await keep(files, "data/raw/2020.csv", NOON);
    const folder = await keep(files, "data/raw", NOON + 1);
    expect((await putBack(files, file.id)).path).toBe("data/raw/2020.csv");
    // The folder's name is now taken by the one made for the file.
    expect((await putBack(files, folder.id)).path).toBe("data/raw restored");
    expect((await reader(files))["data/raw/2020.csv"]).toBe(before["data/raw/2020.csv"]);
    expect((await reader(files))["data/raw restored/2019.csv"]).toBe(before["data/raw/2019.csv"]);
  });

  it("says so where a folder above is now a file, and keeps it in Recently deleted", async () => {
    const files = await project();
    const file = await keep(files, "data/raw/2020.csv", NOON);
    await keep(files, "data/raw", NOON + 1);
    await files.write("data/raw", text("a file now"));
    await expect(putBack(files, file.id)).rejects.toThrow(
      "`data/raw` is now a file, so `data/raw/2020.csv` cannot be put back in it. Rename that file first.",
    );
    expect((await deletedIn(files)).map((one) => one.path)).toEqual([
      "data/raw",
      "data/raw/2020.csv",
    ]);
  });

  it("keeps it in Recently deleted, and leaves no half behind, where it cannot be written back", async () => {
    const files = (await project(new Failing())) as Failing;
    const kept = await keep(files, "data/raw", NOON);
    const before = await held(files);
    files.failAt = "data/raw/2020.csv";
    await expect(putBack(files, kept.id)).rejects.toThrow(
      "`data/raw` could not be put back, and is still in Recently deleted: the storage is full.",
    );
    expect(await held(files)).toEqual(before);
    files.failAt = null;
    await putBack(files, kept.id);
    expect(await files.kind("data/raw/2020.csv")).toBe("file");
  });
});

describe("the room, deleting for good, and emptying", () => {
  it("counts what is listed and its bytes", async () => {
    const files = await project();
    expect(roomOf(await deletedIn(files))).toEqual({ items: 0, bytes: 0 });
    await keep(files, "data/raw", NOON);
    await keep(files, "output/one.svg", NOON + 1);
    expect(roomOf(await deletedIn(files))).toEqual({ items: 2, bytes: 16 });
  });

  it("deletes one for good and leaves the others", async () => {
    const files = await project();
    const one = await keep(files, "data/raw", NOON);
    const two = await keep(files, "output/one.svg", NOON + 1);
    expect(await forGood(files, one.id)).toEqual(one);
    expect(await deletedIn(files)).toEqual([two]);
    expect(await forGood(files, one.id)).toBeNull();
    // A name that is no deleted thing's reaches nothing.
    expect(await forGood(files, "../../scripts")).toBeNull();
    expect(await files.kind("scripts/main.zeff")).toBe("file");
    await expect(putBack(files, "../../scripts")).rejects.toThrow(ProjectError);
  });

  it("empties the store, and touches no file of the project", async () => {
    const files = await project();
    await keep(files, "data/raw", NOON);
    await keep(files, "output/one.svg", NOON + 1);
    const left = await reader(files);
    expect(await empty(files)).toEqual({ items: 2, bytes: 16 });
    expect(await deletedIn(files)).toEqual([]);
    expect(await reader(files)).toEqual(left);
    expect(await empty(files)).toEqual({ items: 0, bytes: 0 });
  });
});
