// A study fetched, checked and kept (release 0.4.1, step 18b; open decision #433, points 2 and
// 3): not here until it is asked for; kept only when what came has the list's digest; needing
// no network from then on; nothing left of one that came wrong, short or not at all; what is
// kept checked again as it is read; and a project of the reader's own made of it, and another,
// each as the study was published.
import { describe, expect, it } from "vitest";
import { FetchError, type Get, type Progress } from "../paper/fetching";
import { MemoryFolder, type Folder } from "../project/folder";
import { ProjectError, Projects } from "../project/projects";
import { writeZip } from "../project/zip";
import type { Kept } from "../theme/theme";
import type { Study } from "./list";
import { ROOT, Studies, keptAs } from "./studies";

const bytes = (text: string) => new TextEncoder().encode(text);
const text = (of: Uint8Array | null) => (of === null ? null : new TextDecoder().decode(of));
const sha = async (of: Uint8Array) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(of)))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

const TITLE = "The O-rings of the Challenger";
const manifestOf = (name: string) =>
  "[project]\n" +
  `name = ${JSON.stringify(name)}`.padEnd(26) +
  "# the project's name\n" +
  'zeff = "0.10.0"           # the engine this project runs on, exactly\n' +
  'edition = "preview"       # "2027" from Zeff 1.0.0\n';

/**
 * The manifest of a project named by a study's title, which reaches past the column the
 * comments stand at: the comment follows it after one space, and the other lines are as they
 * were (`renamed`, in `project/projects.ts`).
 */
const titled = (title: string) =>
  "[project]\n" +
  `name = ${JSON.stringify(title)} # the project's name\n` +
  'zeff = "0.10.0"           # the engine this project runs on, exactly\n' +
  'edition = "preview"       # "2027" from Zeff 1.0.0\n';

/** A small study: its files, its zip, and its row of the list. */
async function made(
  name = "orings",
  title = TITLE,
  more: Record<string, string> = {},
): Promise<{ study: Study; zip: Uint8Array; files: Record<string, string> }> {
  const files: Record<string, string> = {
    "zeff.toml": manifestOf(name),
    "README.md": `# ${title}\n\nA complete study.\n`,
    "data/flights.csv": "flight,temperature,damaged\n1,66,0\n2,70,1\n3,69,0\n",
    "scripts/1_the_flights.zeff": 'let flights = read("data/flights.csv")\nprint(flights)\n',
    "output/flights.typ": "#table(columns: 3)\n",
    "paper/paper.typ": "= The paper\n\nWhat was found.\n",
    ...more,
  };
  const zip = await writeZip(
    {
      files: Object.entries(files).map(([path, said]) => ({ path, bytes: bytes(said) })),
      folders: [],
    },
    new Date(1980, 0, 1),
  );
  const sha256 = await sha(zip);
  return {
    files,
    zip,
    study: {
      name,
      title,
      question: "Could the damage in the cold have been foreseen?",
      study: "Dalal, Fowlkes and Hoadley, 1989",
      data: "23 flights",
      licence: "CC BY 4.0",
      url: `/assets/study-${name}-${sha256.slice(0, 10)}.zip`,
      bytes: zip.length,
      sha256,
      files: Object.keys(files).length,
      unpacked: Object.values(files).reduce((sum, said) => sum + bytes(said).length, 0),
    },
  };
}

/** What a host does when it is asked for an address. */
type Sends =
  /** The file, in pieces. */
  | { file: Uint8Array }
  /** Its first bytes, and then the end, as if that were all. */
  | { short: Uint8Array; after: number }
  /** Its first bytes, and then the connection breaks. */
  | { breaks: Uint8Array; after: number }
  /** Its first bytes, and then nothing more, for ever. */
  | { stalls: Uint8Array; after: number }
  /** A refusal, with the time to ask again where it gives one. */
  | { status: number; retry?: string }
  /** No answer at all, as with no network. */
  | "nothing";

/** A host of the test's making: each address with what it sends, and a note of every asking. */
function host(sends: Map<string, Sends | Sends[]>): { get: Get; asked: string[] } {
  const asked: string[] = [];
  const times = new Map<string, number>();
  const get: Get = (url) => {
    asked.push(url);
    const all = sends.get(url);
    const nth = times.get(url) ?? 0;
    times.set(url, nth + 1);
    const send = Array.isArray(all) ? (all[Math.min(nth, all.length - 1)] ?? "nothing") : all;
    if (send === undefined) return Promise.resolve({ ok: false, status: 404, body: null });
    if (send === "nothing") return Promise.reject(new TypeError("Failed to fetch"));
    if ("status" in send) {
      return Promise.resolve({
        ok: false,
        status: send.status,
        headers: { get: (name) => (name === "retry-after" ? (send.retry ?? null) : null) },
        body: null,
      });
    }
    const whole =
      "file" in send
        ? send.file
        : "short" in send
          ? send.short
          : "breaks" in send
            ? send.breaks
            : send.stalls;
    const upTo = "file" in send ? whole.length : send.after;
    let at = 0;
    return Promise.resolve({
      ok: true,
      status: 200,
      body: new ReadableStream<Uint8Array>({
        pull(controller) {
          if (at < upTo) {
            controller.enqueue(whole.slice(at, (at = Math.min(upTo, at + 64))));
            return undefined;
          }
          if ("breaks" in send) controller.error(new TypeError("network error"));
          else if ("stalls" in send) return new Promise<void>(() => {});
          else controller.close();
          return undefined;
        },
      }),
    });
  };
  return { get, asked };
}

function kept(): Kept {
  const held: Record<string, string> = {};
  return {
    getItem: (key) => held[key] ?? null,
    setItem: (key, value) => {
      held[key] = value;
    },
  };
}

/** What the browser keeps of the studies, by the files' names. */
const keptFiles = async (folder: Folder) => (await folder.list(ROOT)).map((entry) => entry.name);

/** Why a fetching failed. */
async function refused(fetching: Promise<void>): Promise<string> {
  try {
    await fetching;
  } catch (error) {
    expect(error).toBeInstanceOf(FetchError);
    return (error as FetchError).why;
  }
  return "kept";
}

describe("a study is fetched when it is asked for, checked, and kept", () => {
  it("is not here until then: nothing is asked of the host for the list", async () => {
    const { study, zip } = await made();
    const { get, asked } = host(new Map([[study.url, { file: zip }]]));
    const folder = new MemoryFolder();
    const studies = new Studies(folder, get);
    expect([...(await studies.here([study]))]).toEqual([]);
    expect(await studies.zip(study)).toBeNull();
    expect(await studies.published(study)).toBeNull();
    expect(asked).toEqual([]);
    expect(await keptFiles(folder)).toEqual([]);
  });

  it("fetched, it is kept as the one zip the list gives, and how far it has come is told", async () => {
    const { study, zip } = await made();
    const { get, asked } = host(new Map([[study.url, { file: zip }]]));
    const folder = new MemoryFolder();
    const studies = new Studies(folder, get);
    const told: Progress[] = [];
    await studies.fetch(study, (progress) => told.push({ ...progress }));
    expect(asked).toEqual([study.url]);
    expect(await keptFiles(folder)).toEqual([keptAs(study)]);
    expect(keptAs(study)).toBe(`orings.${study.sha256.slice(0, 16)}.zip`);
    expect([...(await studies.here([study]))]).toEqual(["orings"]);
    expect(await sha((await studies.zip(study))!)).toBe(study.sha256);
    // From nothing to all of it, never backwards, never past its size.
    expect(told[0]).toEqual({ received: 0, of: study.bytes, files: 0, among: 1 });
    expect(told.at(-1)).toEqual({ received: study.bytes, of: study.bytes, files: 1, among: 1 });
    const counts = told.map((one) => one.received);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(counts.length).toBeGreaterThan(3);
  });

  it("from then on it needs no network: the host gone, it is here, read, and opened", async () => {
    const { study, zip, files } = await made();
    const sends = new Map<string, Sends>([[study.url, { file: zip }]]);
    const { get, asked } = host(sends);
    const folder = new MemoryFolder();
    await new Studies(folder, get).fetch(study);
    sends.set(study.url, "nothing");
    // Another visit: the same browser, a new page.
    const later = new Studies(folder, get);
    expect([...(await later.here([study]))]).toEqual(["orings"]);
    const published = await later.published(study);
    expect(published?.files.map((file) => file.path).sort()).toEqual(Object.keys(files).sort());
    for (const file of published!.files) expect(text(file.bytes), file.path).toBe(files[file.path]);
    expect(published?.folders).toEqual([]);
    expect(asked).toEqual([study.url]);
  });

  it("asked for twice at once, it is fetched once", async () => {
    const { study, zip } = await made();
    const { get, asked } = host(new Map([[study.url, { file: zip }]]));
    const folder = new MemoryFolder();
    const studies = new Studies(folder, get);
    const both = [studies.fetch(study), studies.fetch(study)];
    expect(both[0]).toBe(both[1]);
    await Promise.all(both);
    expect(asked).toEqual([study.url]);
    // And asked for again afterwards, it is fetched again: the reader asked.
    await studies.fetch(study);
    expect(asked.length).toBe(2);
    expect(await keptFiles(folder)).toEqual([keptAs(study)]);
  });

  it("a file the host says is not there yet is asked for again, and the study is kept", async () => {
    const { study, zip } = await made();
    const { get, asked } = host(
      new Map([
        [study.url, [{ status: 503, retry: "2" }, { status: 503, retry: "2" }, { file: zip }]],
      ]),
    );
    const folder = new MemoryFolder();
    let now = 0;
    const waited: number[] = [];
    const told: Progress[] = [];
    await new Studies(folder, get).fetch(study, (progress) => told.push({ ...progress }), {
      now: () => now,
      sleep: (ms) => {
        waited.push(ms);
        now += ms;
        return Promise.resolve();
      },
    });
    expect(asked.length).toBe(3);
    expect(waited.reduce((sum, ms) => sum + ms, 0)).toBe(4000);
    expect(told.some((one) => one.again === true)).toBe(true);
    expect(await keptFiles(folder)).toEqual([keptAs(study)]);
  });
});

describe("nothing is left of a study that did not come whole, or is not the list's", () => {
  it("a wrong digest is refused: what came is not kept", async () => {
    const { study, zip } = await made();
    const other = new Uint8Array(zip);
    other[other.length - 9] = (other[other.length - 9] ?? 0) ^ 1;
    const { get } = host(new Map([[study.url, { file: other }]]));
    const folder = new MemoryFolder();
    const studies = new Studies(folder, get);
    expect(await refused(studies.fetch(study))).toBe("wrong");
    expect(await keptFiles(folder)).toEqual([]);
    expect([...(await studies.here([study]))]).toEqual([]);
    // Nor a file longer than the study, whatever it begins with.
    const longer = new Uint8Array(zip.length + 5);
    longer.set(zip);
    const more = host(new Map([[study.url, { file: longer }]]));
    expect(await refused(new Studies(folder, more.get).fetch(study))).toBe("wrong");
    expect(await keptFiles(folder)).toEqual([]);
  });

  it("the app's page sent in a study's place is refused", async () => {
    const { study } = await made();
    const page = bytes("<!doctype html><title>Zemp Lite</title>".padEnd(study.bytes, " "));
    const { get } = host(new Map([[study.url, { file: page }]]));
    const folder = new MemoryFolder();
    expect(await refused(new Studies(folder, get).fetch(study))).toBe("wrong");
    expect(await keptFiles(folder)).toEqual([]);
  });

  it("a study that ends part of the way has stopped: nothing is kept, and it says how far it came", async () => {
    const { study, zip } = await made();
    const { get } = host(new Map([[study.url, { short: zip, after: 200 }]]));
    const folder = new MemoryFolder();
    const fetching = new Studies(folder, get).fetch(study);
    await expect(fetching).rejects.toThrow(
      `${TITLE}: stopped arriving after 200 of ${study.bytes} bytes`,
    );
    expect(await refused(fetching)).toBe("stopped");
    expect(await keptFiles(folder)).toEqual([]);
  });

  it("a connection that breaks part of the way: stopped, and nothing kept", async () => {
    const { study, zip } = await made();
    const { get } = host(new Map([[study.url, { breaks: zip, after: 128 }]]));
    const folder = new MemoryFolder();
    const fetching = new Studies(folder, get).fetch(study);
    await expect(fetching).rejects.toThrow(`${TITLE}: stopped arriving (network error)`);
    expect(await refused(fetching)).toBe("stopped");
    expect(await keptFiles(folder)).toEqual([]);
  });

  it("a study that begins to come and sends no more is asked for afresh, then given up: nothing kept", async () => {
    const { study, zip } = await made();
    const { get, asked } = host(new Map([[study.url, { stalls: zip, after: 128 }]]));
    const folder = new MemoryFolder();
    expect(
      await refused(new Studies(folder, get).fetch(study, () => {}, { stoppedAfter: 15 })),
    ).toBe("stopped");
    expect(asked.length).toBe(3);
    expect(await keptFiles(folder)).toEqual([]);
  });

  it("no network, and a host that refuses: each said for what it is, and nothing kept", async () => {
    const { study } = await made();
    const folder = new MemoryFolder();
    const none = host(new Map<string, Sends>([[study.url, "nothing"]]));
    expect(await refused(new Studies(folder, none.get).fetch(study))).toBe("no-answer");
    const gone = host(new Map<string, Sends>([[study.url, { status: 404 }]]));
    expect(await refused(new Studies(folder, gone.get).fetch(study))).toBe("refused");
    // Not there yet, for longer than it is asked for again.
    let now = 0;
    const early = host(new Map<string, Sends>([[study.url, { status: 503, retry: "5" }]]));
    expect(
      await refused(
        new Studies(folder, early.get).fetch(study, () => {}, {
          now: () => now,
          sleep: (ms) => {
            now += ms;
            return Promise.resolve();
          },
        }),
      ),
    ).toBe("not-yet");
    expect(early.asked.length).toBeGreaterThan(2);
    expect(await keptFiles(folder)).toEqual([]);
  });

  it("a study that stopped is fetched again when asked for, and is then kept", async () => {
    const { study, zip } = await made();
    const { get, asked } = host(
      new Map([[study.url, [{ short: zip, after: 100 }, { file: zip }]]]),
    );
    const folder = new MemoryFolder();
    const studies = new Studies(folder, get);
    expect(await refused(studies.fetch(study))).toBe("stopped");
    expect([...(await studies.here([study]))]).toEqual([]);
    expect(await refused(studies.fetch(study))).toBe("kept");
    expect(asked.length).toBe(2);
    expect([...(await studies.here([study]))]).toEqual(["orings"]);
  });

  it("a browser that cannot write it leaves nothing: the half that was written is removed", async () => {
    const { study, zip } = await made();
    const { get } = host(new Map([[study.url, { file: zip }]]));
    /** A browser with no room: it writes the first half of a file and then refuses. */
    class Full extends MemoryFolder {
      override async write(path: string, of: Uint8Array): Promise<void> {
        await super.write(path, of.slice(0, of.length >> 1));
        throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
      }
    }
    const folder = new Full();
    await expect(new Studies(folder, get).fetch(study)).rejects.toThrow(
      "The quota has been exceeded.",
    );
    expect(await keptFiles(folder)).toEqual([]);
    /** A browser that says it wrote the file and kept the first half. */
    class Short extends MemoryFolder {
      override write(path: string, of: Uint8Array): Promise<void> {
        return super.write(path, of.slice(0, of.length >> 1));
      }
    }
    const short = new Short();
    await expect(new Studies(short, get).fetch(study)).rejects.toThrow(
      `${TITLE} was fetched and is not kept`,
    );
    expect(await keptFiles(short)).toEqual([]);
  });
});

describe("what is kept is checked again as it is read", () => {
  it("a kept file cut short is not the study: it is not here, and reading it removes it", async () => {
    const { study, zip } = await made();
    const { get } = host(new Map([[study.url, { file: zip }]]));
    const folder = new MemoryFolder();
    const studies = new Studies(folder, get);
    await studies.fetch(study);
    await folder.write(`${ROOT}/${keptAs(study)}`, zip.slice(0, 300));
    expect([...(await studies.here([study]))]).toEqual([]);
    expect(await studies.zip(study)).toBeNull();
    expect(await keptFiles(folder)).toEqual([]);
  });

  it("a kept file of the right size with one byte changed is told when it is read, and removed", async () => {
    const { study, zip } = await made();
    const { get } = host(new Map([[study.url, { file: zip }]]));
    const folder = new MemoryFolder();
    const studies = new Studies(folder, get);
    await studies.fetch(study);
    const spoilt = new Uint8Array(zip);
    spoilt[40] = (spoilt[40] ?? 0) ^ 255;
    await folder.write(`${ROOT}/${keptAs(study)}`, spoilt);
    // By its name and its size it is here: no file is read for the list.
    expect([...(await studies.here([study]))]).toEqual(["orings"]);
    const projects = new Projects(new MemoryFolder(), kept());
    await expect(studies.copy(study, projects)).rejects.toThrow(
      new ProjectError(`"${TITLE}" is not in this browser. Download it first.`),
    );
    expect(await projects.list()).toEqual([]);
    expect([...(await studies.here([study]))]).toEqual([]);
    expect(await keptFiles(folder)).toEqual([]);
    // Fetched again, it is here again.
    await studies.fetch(study);
    expect(await sha((await studies.zip(study))!)).toBe(study.sha256);
  });

  it("a study that a later release changed is not here until it is fetched again, and the older zip then goes", async () => {
    const first = await made();
    const second = await made("orings", TITLE, { "README.md": `# ${TITLE}\n\nMended.\n` });
    const other = await made("star", "Small classes in Tennessee");
    expect(second.study.sha256).not.toBe(first.study.sha256);
    const sends = new Map<string, Sends>([
      [first.study.url, { file: first.zip }],
      [second.study.url, { file: second.zip }],
      [other.study.url, { file: other.zip }],
    ]);
    const folder = new MemoryFolder();
    const studies = new Studies(folder, host(sends).get);
    await studies.fetch(first.study);
    await studies.fetch(other.study);
    // The newer release's list: the same study, another zip.
    const list = [second.study, other.study];
    expect([...(await studies.here(list))]).toEqual(["star"]);
    expect(await studies.zip(second.study)).toBeNull();
    // The older zip is not touched until the newer one is kept.
    expect((await keptFiles(folder)).sort()).toEqual(
      [keptAs(first.study), keptAs(other.study)].sort(),
    );
    await studies.fetch(second.study);
    expect((await keptFiles(folder)).sort()).toEqual(
      [keptAs(second.study), keptAs(other.study)].sort(),
    );
    expect([...(await studies.here(list))].sort()).toEqual(["orings", "star"]);
    expect(await sha((await studies.zip(other.study))!)).toBe(other.study.sha256);
  });

  it("a file among the studies that is no study's is left alone", async () => {
    const { study, zip } = await made();
    const { get } = host(new Map([[study.url, { file: zip }]]));
    const folder = new MemoryFolder();
    await folder.write(`${ROOT}/orings.zip`, bytes("not ours"));
    await folder.write(`${ROOT}/orings-more.0123456789abcdef.zip`, bytes("another study's"));
    const studies = new Studies(folder, get);
    await studies.fetch(study);
    expect((await keptFiles(folder)).sort()).toEqual(
      ["orings-more.0123456789abcdef.zip", "orings.zip", keptAs(study)].sort(),
    );
  });
});

describe("a project of the reader's own is made of a study, as it was published", () => {
  it("named by the study's title, with every file the study's to the byte but the line of its name", async () => {
    const { study, zip, files } = await made();
    const { get } = host(new Map([[study.url, { file: zip }]]));
    const folder = new MemoryFolder();
    const studies = new Studies(folder, get);
    await studies.fetch(study);
    const projects = new Projects(new MemoryFolder(), kept());
    const info = await studies.copy(study, projects);
    expect(info.name).toBe(TITLE);
    expect((await projects.list()).map((one) => one.name)).toEqual([TITLE]);
    const project = (await projects.open(info.folder))!;
    const here = await project.files();
    expect(here.map((file) => file.path).sort()).toEqual(Object.keys(files).sort());
    for (const file of here) {
      if (file.path !== "zeff.toml") expect(text(file.bytes), file.path).toBe(files[file.path]);
    }
    // The manifest: its name is the title, and every other character is as it was published.
    expect(await project.readText("zeff.toml")).toBe(titled(TITLE));
    expect(titled(TITLE).split("\n").slice(2)).toEqual(manifestOf("orings").split("\n").slice(2));
  });

  it("a fresh copy is another project under a free name, and the copy the reader changed is untouched", async () => {
    const { study, zip, files } = await made();
    const sends = new Map<string, Sends>([[study.url, { file: zip }]]);
    const { get, asked } = host(sends);
    const folder = new MemoryFolder();
    const studies = new Studies(folder, get);
    await studies.fetch(study);
    // No network from here on.
    sends.set(study.url, "nothing");
    const projects = new Projects(new MemoryFolder(), kept());
    const first = await studies.copy(study, projects);
    const mine = (await projects.open(first.folder))!;
    await mine.writeText("scripts/1_the_flights.zeff", "// changed by its reader\n");
    await mine.writeText("notes.md", "My own notes.\n");
    const second = await studies.copy(study, projects);
    expect(second.name).toBe(`${TITLE} 2`);
    expect(second.folder).not.toBe(first.folder);
    const fresh = (await projects.open(second.folder))!;
    expect(await fresh.readText("scripts/1_the_flights.zeff")).toBe(
      files["scripts/1_the_flights.zeff"],
    );
    expect(await fresh.kind("notes.md")).toBeNull();
    expect(await fresh.readText("zeff.toml")).toBe(titled(`${TITLE} 2`));
    // The reader's own copy is as they left it.
    const still = (await projects.open(first.folder))!;
    expect(await still.readText("scripts/1_the_flights.zeff")).toBe("// changed by its reader\n");
    expect(await still.readText("notes.md")).toBe("My own notes.\n");
    expect((await projects.list()).map((one) => one.name).sort()).toEqual([TITLE, `${TITLE} 2`]);
    expect(asked).toEqual([study.url]);
    // A third, after the first is renamed: the free name is the title again.
    await projects.rename(first.folder, "My O-rings");
    expect((await studies.copy(study, projects)).name).toBe(TITLE);
  });

  it("a study that is not here is not opened: it says so, and no project is made", async () => {
    const { study, zip } = await made();
    const { get } = host(new Map([[study.url, { file: zip }]]));
    const projects = new Projects(new MemoryFolder(), kept());
    await expect(new Studies(new MemoryFolder(), get).copy(study, projects)).rejects.toThrow(
      `"${TITLE}" is not in this browser. Download it first.`,
    );
    expect(await projects.list()).toEqual([]);
  });

  it("the studies are kept beside the projects, in a folder of their own, and are no project", async () => {
    const { study, zip } = await made();
    const { get } = host(new Map([[study.url, { file: zip }]]));
    const folder = new MemoryFolder();
    const studies = new Studies(folder, get);
    const projects = new Projects(folder, kept());
    await studies.fetch(study);
    expect(await projects.list()).toEqual([]);
    const info = await studies.copy(study, projects);
    expect((await folder.list("")).map((entry) => entry.name).sort()).toEqual([
      "projects",
      "studies",
    ]);
    // A project removed takes nothing of the study with it.
    await projects.remove(info.folder);
    expect([...(await studies.here([study]))]).toEqual(["orings"]);
    expect((await studies.copy(study, projects)).name).toBe(TITLE);
  });
});
