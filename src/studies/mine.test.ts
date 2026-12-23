// The reader's own project of a study (release 0.4.1, step 19; open decision #433, point 3):
// Open opens the one project that is theirs, made first where they have none; a fresh copy is
// another project and leaves theirs as it is; theirs is found under whatever name they give
// it, and is not found once it is deleted, even where another project takes its folder.
import { describe, expect, it } from "vitest";
import { MemoryFolder } from "../project/folder";
import { Projects } from "../project/projects";
import { writeZip } from "../project/zip";
import type { Kept } from "../theme/theme";
import type { Study } from "./list";
import { Mine } from "./mine";
import { NotHere, ROOT, Studies, keptAs } from "./studies";

const bytes = (text: string) => new TextEncoder().encode(text);
const TITLE = "The O-rings of the Challenger";

function storage(): Kept & { all: Record<string, string>; written: number } {
  const all: Record<string, string> = {};
  const kept = {
    all,
    /** How many times anything was written or removed. */
    written: 0,
    getItem: (key: string) => all[key] ?? null,
    setItem: (key: string, value: string) => {
      kept.written += 1;
      all[key] = value;
    },
    removeItem: (key: string) => {
      kept.written += 1;
      Reflect.deleteProperty(all, key);
    },
  };
  return kept;
}

/** The name the notes are kept under, and the projects screen's own records beside them. */
const NOTES = "zemp-studies-mine";

/** A browser that keeps one small study, with the reader's projects and the note of which is theirs. */
async function browser(kept: Kept = storage(), now: () => number = Date.now) {
  const files: Record<string, string> = {
    "zeff.toml": '[project]\nname = "orings"\nzeff = "0.10.0"\nedition = "preview"\n',
    "README.md": `# ${TITLE}\n`,
    "scripts/1_the_flights.zeff": 'print("as published")\n',
  };
  const zip = await writeZip(
    {
      files: Object.entries(files).map(([path, said]) => ({ path, bytes: bytes(said) })),
      folders: [],
    },
    new Date(1980, 0, 1),
  );
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(zip));
  const sha256 = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  const study: Study = {
    name: "orings",
    title: TITLE,
    question: "Could the damage in the cold have been foreseen?",
    study: "Dalal, Fowlkes and Hoadley, 1989",
    data: "23 flights",
    licence: "CC BY 4.0",
    url: `/assets/study-orings-${sha256.slice(0, 10)}.zip`,
    bytes: zip.length,
    sha256,
    files: 3,
    unpacked: Object.values(files).reduce((sum, said) => sum + bytes(said).length, 0),
  };
  const folder = new MemoryFolder();
  await folder.write(`${ROOT}/${keptAs(study)}`, zip);
  const studies = new Studies(folder, () => Promise.reject(new TypeError("no network")));
  const projects = new Projects(folder, kept, now);
  return { study, folder, studies, projects, mine: new Mine(studies, projects, kept), kept };
}

const names = async (projects: Projects) => (await projects.list()).map((one) => one.name).sort();

describe("the reader's own project of a study", () => {
  it("is none until one is made: Open makes it, named by the study's title, and it is then theirs", async () => {
    const { study, projects, mine } = await browser();
    expect(await mine.of(study)).toBeNull();
    const made = await mine.open(study);
    expect(made.name).toBe(TITLE);
    expect((await mine.of(study))?.folder).toBe(made.folder);
    expect(await names(projects)).toEqual([TITLE]);
  });

  it("Open a second time opens the same project, and makes no other", async () => {
    const { study, projects, mine } = await browser();
    const first = await mine.open(study);
    const second = await mine.open(study);
    expect(second.folder).toBe(first.folder);
    expect(await names(projects)).toEqual([TITLE]);
  });

  it("a fresh copy is another project under the next free name, and theirs stays theirs, as they left it", async () => {
    const { study, projects, mine } = await browser();
    const first = await mine.open(study);
    const own = (await projects.open(first.folder))!;
    await own.writeText("scripts/1_the_flights.zeff", 'print("changed by its reader")\n');
    const fresh = await mine.fresh(study);
    expect(fresh.name).toBe(`${TITLE} 2`);
    expect(fresh.folder).not.toBe(first.folder);
    expect((await mine.of(study))?.folder).toBe(first.folder);
    expect(await (await projects.open(fresh.folder))!.readText("scripts/1_the_flights.zeff")).toBe(
      'print("as published")\n',
    );
    expect(await (await projects.open(first.folder))!.readText("scripts/1_the_flights.zeff")).toBe(
      'print("changed by its reader")\n',
    );
    // And another: a third, the first two untouched.
    expect((await mine.fresh(study)).name).toBe(`${TITLE} 3`);
    expect(await names(projects)).toEqual([TITLE, `${TITLE} 2`, `${TITLE} 3`]);
  });

  it("is found under whatever name its reader gives it", async () => {
    const { study, projects, mine } = await browser();
    const first = await mine.open(study);
    await projects.rename(first.folder, "My O-rings");
    const found = await mine.of(study);
    expect(found?.folder).toBe(first.folder);
    expect(found?.name).toBe("My O-rings");
    expect((await mine.open(study)).name).toBe("My O-rings");
    // The title is free again, and a fresh copy takes it.
    expect((await mine.fresh(study)).name).toBe(TITLE);
    expect((await mine.of(study))?.name).toBe("My O-rings");
  });

  it("once deleted it is theirs no longer: Open makes another, as published", async () => {
    const { study, projects, mine } = await browser();
    const first = await mine.open(study);
    await projects.remove(first.folder);
    expect(await mine.of(study)).toBeNull();
    const again = await mine.open(study);
    expect(again.name).toBe(TITLE);
    expect((await mine.of(study))?.folder).toBe(again.folder);
    expect(await names(projects)).toEqual([TITLE]);
  });

  it("a project made later in the folder of one deleted is not taken for theirs", async () => {
    let now = 1_000;
    const { study, projects, mine } = await browser(storage(), () => now);
    const first = await mine.open(study);
    await projects.remove(first.folder);
    now = 2_000;
    // The reader makes a project of their own with the study's title: it takes the folder.
    const other = await projects.create(TITLE);
    expect(other.folder).toBe(first.folder);
    expect(await mine.of(study)).toBeNull();
    // Open makes the reader's copy beside it, and leaves the other alone.
    const mineNow = await mine.open(study);
    expect(mineNow.name).toBe(`${TITLE} 2`);
    expect(await names(projects)).toEqual([TITLE, `${TITLE} 2`]);
  });

  it("where they have none, a fresh copy is theirs", async () => {
    const { study, mine } = await browser();
    const fresh = await mine.fresh(study);
    expect(fresh.name).toBe(TITLE);
    expect((await mine.of(study))?.folder).toBe(fresh.folder);
    expect((await mine.open(study)).folder).toBe(fresh.folder);
  });

  it("is noted in the browser, so another visit finds it", async () => {
    const kept = storage();
    const first = await browser(kept);
    const made = await first.mine.open(first.study);
    // Another page of the same browser: the same folder and the same notes.
    const projects = new Projects(first.folder, kept);
    const mine = new Mine(first.studies, projects, kept);
    expect((await mine.of(first.study))?.folder).toBe(made.folder);
  });

  it("a note that cannot be read is no note: Open makes a copy, and nothing is lost", async () => {
    for (const spoilt of ["not json", "[]", '{"orings": 3}', '{"orings": {"made": 1}}', "null"]) {
      const kept = storage();
      const { study, projects, mine } = await browser(kept);
      const first = await mine.open(study);
      kept.all["zemp-studies-mine"] = spoilt;
      expect(await mine.of(study), spoilt).toBeNull();
      const second = await mine.open(study);
      expect(second.name, spoilt).toBe(`${TITLE} 2`);
      expect(
        (await projects.list()).map((one) => one.folder),
        spoilt,
      ).toContain(first.folder);
    }
  });

  it("a browser that keeps no note makes a copy at each Open, and loses none", async () => {
    const none: Kept = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException("no storage", "SecurityError");
      },
    };
    const { study, projects, mine } = await browser(none);
    await mine.open(study);
    await mine.open(study);
    expect((await projects.list()).length).toBe(2);
  });

  it("a study that is not in this browser is not opened, and says so", async () => {
    const { study, folder, projects, mine } = await browser();
    await folder.remove(`${ROOT}/${keptAs(study)}`);
    await expect(mine.open(study)).rejects.toThrow(
      `"${TITLE}" is not in this browser. Download it first.`,
    );
    await expect(mine.fresh(study)).rejects.toThrow("is not in this browser");
    await expect(mine.open(study)).rejects.toBeInstanceOf(NotHere);
    expect(await projects.list()).toEqual([]);
  });

  it("Open pressed twice at once makes one project, and both presses open it", async () => {
    const { study, projects, mine } = await browser();
    const [first, second] = await Promise.all([mine.open(study), mine.open(study)]);
    expect(second).toEqual(first);
    expect(await names(projects)).toEqual([TITLE]);
  });

  it("Open and Fresh copy pressed at once make the reader's own and one other, each under its own name", async () => {
    const { study, projects, mine } = await browser();
    const [opened, fresh] = await Promise.all([mine.open(study), mine.fresh(study)]);
    expect(opened.name).toBe(TITLE);
    expect(fresh.name).toBe(`${TITLE} 2`);
    expect((await mine.of(study))?.folder).toBe(opened.folder);
    expect(await names(projects)).toEqual([TITLE, `${TITLE} 2`]);
  });

  it("the note of a project that is gone is forgotten when the projects are next listed, and no other", async () => {
    const kept = storage();
    const { study, projects, mine } = await browser(kept);
    const other: Study = { ...study, name: "cholera", title: "Cholera and the water companies" };
    const theirs = await mine.open(study);
    // (The other study is kept under another name, so its project is made by hand.)
    const second = await projects.create("Cholera and the water companies");
    kept.all[NOTES] = JSON.stringify({
      ...(JSON.parse(kept.all[NOTES]!) as object),
      [other.name]: { folder: second.folder, made: second.made },
    });
    expect(Object.keys(JSON.parse(kept.all[NOTES]) as object).sort()).toEqual([
      "cholera",
      "orings",
    ]);
    // Nothing gone: nothing is written.
    const written = kept.written;
    await mine.tidy();
    expect(kept.written).toBe(written);
    // One removed, as when finishing on a shared computer: its note goes, the other's stays.
    await projects.remove(theirs.folder);
    await mine.tidy();
    expect(JSON.parse(kept.all[NOTES])).toEqual({
      cholera: { folder: second.folder, made: second.made },
    });
    expect((await mine.of(other))?.folder).toBe(second.folder);
    // The last removed: no note is left in the browser at all.
    await projects.remove(second.folder);
    await mine.tidy();
    expect(NOTES in kept.all).toBe(false);
    expect(await mine.of(study)).toBeNull();
  });

  it("the note of a project deleted is forgotten even where another has taken its folder", async () => {
    let clock = 1_000;
    const kept = storage();
    const { study, projects, mine } = await browser(kept, () => (clock += 1_000));
    const theirs = await mine.open(study);
    await projects.remove(theirs.folder);
    const later = await projects.create(TITLE);
    expect(later.folder).toBe(theirs.folder);
    await mine.tidy();
    expect(NOTES in kept.all).toBe(false);
    expect(await names(projects)).toEqual([TITLE]);
  });

  it("a project being made while the notes are tidied keeps its note", async () => {
    const kept = storage();
    const { study, projects, mine } = await browser(kept);
    const [made] = await Promise.all([mine.open(study), mine.tidy(), mine.tidy()]);
    expect((await mine.of(study))?.folder).toBe(made.folder);
    await Promise.all([mine.tidy(), mine.fresh(study), mine.tidy()]);
    expect((await mine.of(study))?.folder).toBe(made.folder);
    expect(await names(projects)).toEqual([TITLE, `${TITLE} 2`]);
  });

  it("where the projects cannot be read, no note is forgotten", async () => {
    const kept = storage();
    const { study, projects, mine } = await browser(kept);
    await mine.open(study);
    const before = kept.all[NOTES];
    const list = projects.list.bind(projects);
    projects.list = () => Promise.reject(new Error("the browser's storage did not answer"));
    await mine.tidy();
    expect(kept.all[NOTES]).toBe(before);
    projects.list = list;
    expect(await mine.of(study)).not.toBeNull();
  });

  it("a project that could not be made does not keep the next from being made", async () => {
    const { study, folder, projects, mine } = await browser();
    const kept = await folder.read(`${ROOT}/${keptAs(study)}`);
    await folder.remove(`${ROOT}/${keptAs(study)}`);
    const failed = mine.open(study);
    await expect(failed).rejects.toBeInstanceOf(NotHere);
    // The study is downloaded again, and the next press makes the project.
    await folder.write(`${ROOT}/${keptAs(study)}`, kept!);
    expect((await mine.open(study)).name).toBe(TITLE);
    expect(await names(projects)).toEqual([TITLE]);
  });
});
