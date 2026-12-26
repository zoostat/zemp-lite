// A test that reads files from the disk, so it is named `.node.test.ts`.
//
// What counts as a Scratch project with nothing of its reader's in it (release 0.5, step 6;
// open decision #456, point 3): every file as each earlier release gave it, and what its runs
// wrote. The files of every earlier release are in `tests/scratch-of-old/`, each as the
// repository held it at that release's tag.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ENGINE } from "../app/version";
import type { Kept } from "../theme/theme";
import { MemoryFolder } from "./folder";
import { Projects, manifest, movedTo } from "./projects";
import {
  GIVEN,
  SCRATCH,
  SCRATCH_REMOVED,
  SCRATCH_STAYS,
  WRITTEN_BY_RUNS,
  judgeScratch,
  sha256Of,
  type ScratchFiles,
} from "./scratch-old";
import { wholeOf } from "./scratch-fixture";

const OLD = fileURLToPath(new URL("../../tests/scratch-of-old/", import.meta.url));

/** Every fixture: the release that first gave the file in this form, its path, its bytes. */
function fixtures(): { from: string; path: string; bytes: Uint8Array }[] {
  const found: { from: string; path: string; bytes: Uint8Array }[] = [];
  for (const from of readdirSync(OLD).sort()) {
    const walk = (under: string): void => {
      for (const name of readdirSync(`${OLD}${from}/${under}`).sort()) {
        const path = under === "" ? name : `${under}/${name}`;
        if (statSync(`${OLD}${from}/${path}`).isDirectory()) walk(path);
        else
          found.push({ from, path, bytes: new Uint8Array(readFileSync(`${OLD}${from}/${path}`)) });
      }
    };
    walk("");
  }
  return found;
}

const FIXTURES = fixtures();
const given = (from: string, path: string): Uint8Array => {
  const one = FIXTURES.find((file) => file.from === from && file.path === path);
  if (one === undefined) throw new Error(`no fixture ${from}/${path}`);
  return one.bytes;
};
const bytes = (text: string) => new TextEncoder().encode(text);

/** The engine each earlier release ran on, which its Scratch project's manifest named. */
const ENGINES: Record<string, string> = {
  "0.1.0": "0.7.0",
  "0.2.0": "0.8.0",
  "0.2.1": "0.8.0",
  "0.3.0": "0.9.0",
  "0.3.2": "0.9.0",
  "0.4.0": "0.10.0",
};

/**
 * The Scratch project as each earlier release left it in a browser that met the app at that
 * release: the manifest on that release's engine, and the files it gave. (0.1 gave one
 * script; 0.2 three; 0.3 the sample paper, its script and the two files the script writes;
 * 0.4 the paper's settings and its references besides.)
 */
const RELEASES: Record<string, Record<string, Uint8Array>> = {
  "0.1.0": { "scripts/main.zeff": given("0.1.0", "scripts/main.zeff") },
  "0.2.0": {
    "scripts/main.zeff": given("0.2.0", "scripts/main.zeff"),
    "scripts/instruments.zeff": given("0.2.0", "scripts/instruments.zeff"),
    "scripts/plots.zeff": given("0.2.0", "scripts/plots.zeff"),
  },
  "0.2.1": {
    "scripts/main.zeff": given("0.2.1", "scripts/main.zeff"),
    "scripts/instruments.zeff": given("0.2.0", "scripts/instruments.zeff"),
    "scripts/plots.zeff": given("0.2.1", "scripts/plots.zeff"),
  },
  "0.3.0": {
    "scripts/main.zeff": given("0.2.1", "scripts/main.zeff"),
    "scripts/instruments.zeff": given("0.2.0", "scripts/instruments.zeff"),
    "scripts/plots.zeff": given("0.2.1", "scripts/plots.zeff"),
    "scripts/paper.zeff": given("0.3.0", "scripts/paper.zeff"),
    "paper/paper.typ": given("0.3.0", "paper/paper.typ"),
    "output/returns.typ": bytes("#table()\n"),
    "output/schooling.svg": bytes("<svg/>\n"),
  },
  "0.3.2": {
    "scripts/main.zeff": given("0.2.1", "scripts/main.zeff"),
    "scripts/instruments.zeff": given("0.2.0", "scripts/instruments.zeff"),
    "scripts/plots.zeff": given("0.2.1", "scripts/plots.zeff"),
    "scripts/paper.zeff": given("0.3.2", "scripts/paper.zeff"),
    "paper/paper.typ": given("0.3.0", "paper/paper.typ"),
    "output/returns.typ": bytes("#table()\n"),
    "output/schooling.svg": bytes("<svg/>\n"),
  },
  "0.4.0": {
    "scripts/main.zeff": given("0.2.1", "scripts/main.zeff"),
    "scripts/instruments.zeff": given("0.2.0", "scripts/instruments.zeff"),
    "scripts/plots.zeff": given("0.2.1", "scripts/plots.zeff"),
    "scripts/paper.zeff": given("0.3.2", "scripts/paper.zeff"),
    "paper/paper.typ": given("0.4.0", "paper/paper.typ"),
    "paper/paper.yml": given("0.4.0", "paper/paper.yml"),
    "refs.bib": given("0.4.0", "refs.bib"),
    "output/returns.typ": bytes("#table()\n"),
    "output/schooling.svg": bytes("<svg/>\n"),
  },
};

/** The manifest a release wrote for its Scratch project: a new project's, on its engine. */
const manifestOf = (release: string): string => {
  const engine = ENGINES[release];
  if (engine === undefined) throw new Error(`no engine for ${release}`);
  return manifest("Scratch").replace(
    `zeff = "${ENGINE}"`,
    `zeff = "${engine}"`.padEnd(`zeff = "${ENGINE}"`.length),
  );
};

const asGiven = (toml: string) => movedTo(toml, ENGINE) === manifest("Scratch");

function filesOf(held: Record<string, Uint8Array>): ScratchFiles {
  return {
    paths: () => Promise.resolve(Object.keys(held)),
    read: (path) => Promise.resolve(held[path] ?? null),
  };
}

const judged = (held: Record<string, Uint8Array>) => judgeScratch(filesOf(held), asGiven);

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

async function browserWith(
  held: Record<string, Uint8Array>,
  store: Kept = kept(),
): Promise<{ root: MemoryFolder; projects: Projects; store: Kept }> {
  const root = new MemoryFolder();
  for (const [path, file] of Object.entries(held)) {
    await root.write(`projects/${SCRATCH}/${path}`, file);
  }
  await root.make(`projects/${SCRATCH}/data`);
  store.setItem("zemp-opened", JSON.stringify({ [SCRATCH]: 500 }));
  store.setItem("zemp-made", JSON.stringify({ [SCRATCH]: 500 }));
  return { root, projects: new Projects(root, store, () => 1_000), store };
}

describe("the files earlier releases gave the Scratch project", () => {
  it("are each held here by the digest of the file as the repository had it at that release", async () => {
    // Every fixture is a form the list names, under the release it came with; and the list
    // names no form that has no fixture.
    const listed = Object.entries(GIVEN).flatMap(([path, forms]) =>
      forms.map((form) => `${form.from} ${path} ${form.sha256}`),
    );
    const held = await Promise.all(
      FIXTURES.map(async (file) => `${file.from} ${file.path} ${await sha256Of(file.bytes)}`),
    );
    expect(held.sort()).toEqual(listed.sort());
    expect(FIXTURES.length).toBe(12);
  });

  it("had one manifest, a new project's called Scratch, whatever engine the release ran on", () => {
    for (const release of Object.keys(RELEASES)) {
      const toml = manifestOf(release);
      expect(toml, release).toContain(`zeff = "${ENGINES[release]}"`);
      expect(asGiven(toml), release).toBe(true);
    }
    // The manifest of this release's own new project called Scratch is that manifest too.
    expect(asGiven(manifest("Scratch"))).toBe(true);
    // Another name, another edition, a line more: not as given.
    expect(asGiven(manifest("Scratch 2"))).toBe(false);
    expect(asGiven(manifest("Scratch").replace('"preview"', '"2027"'))).toBe(false);
    expect(asGiven(`${manifest("Scratch")}\n[run]\nseed = 7\n`)).toBe(false);
  });
});

describe("a Scratch project with nothing of its reader's in it", () => {
  it("is the project of each earlier release as that release left it", async () => {
    for (const [release, files] of Object.entries(RELEASES)) {
      const held = { "zeff.toml": bytes(manifestOf(release)), ...files };
      expect(await judged(held), release).toEqual({ standing: "unchanged", readers: [] });
    }
  });

  it("is so with any form of one file beside any form of another, each having been written once and never written over", async () => {
    // A browser that met the app at 0.1 kept its first script through every later release.
    const held = {
      ...RELEASES["0.4.0"],
      "zeff.toml": bytes(manifestOf("0.4.0")),
      "scripts/main.zeff": given("0.1.0", "scripts/main.zeff"),
      "scripts/plots.zeff": given("0.2.0", "scripts/plots.zeff"),
      "paper/paper.typ": given("0.3.0", "paper/paper.typ"),
    };
    expect((await judged(held)).standing).toBe("unchanged");
  });

  it("is so with what its runs wrote: the files the given scripts export, the interface's own figures, and the two folders that are the app's and the engine's", async () => {
    const held = {
      ...RELEASES["0.4.0"],
      "zeff.toml": bytes(manifestOf("0.4.0")),
      "output/table_iv.tex": bytes("\\begin{tabular}\n"),
      "output/returns.typ": bytes("as another engine wrote it\n"),
      "output/schooling.svg": bytes("<svg>as another engine drew it</svg>\n"),
      "output/zemp-figure-1.svg": bytes("<svg/>"),
      "output/zemp-figure-12.svg": bytes("<svg/>"),
      "output/zemp-export.png": bytes("PNG"),
      "output/zemp-export.pdf": bytes("%PDF"),
      ".zemp/views.json": bytes('{"tabs":["file:scripts/main.zeff"]}'),
      ".zemp/history.json": bytes("[]"),
      ".zemp/written.json": bytes("{}"),
      ".zeff/cache/anything.bin": bytes("cache"),
    };
    expect(await judged(held)).toEqual({ standing: "unchanged", readers: [] });
    expect(WRITTEN_BY_RUNS).toEqual([
      "output/table_iv.tex",
      "output/returns.typ",
      "output/schooling.svg",
    ]);
  });

  it("is so with files deleted from it, so long as one given file is left to say what it is", async () => {
    const held = {
      "zeff.toml": bytes(manifestOf("0.4.0")),
      "scripts/plots.zeff": given("0.2.1", "scripts/plots.zeff"),
    };
    expect((await judged(held)).standing).toBe("unchanged");
  });
});

describe("a Scratch project with something of its reader's in it", () => {
  const whole = () => ({ ...RELEASES["0.4.0"], "zeff.toml": bytes(manifestOf("0.4.0")) });

  it("is one with a given file changed, by one character, by a line's ending, or by its last line's end", async () => {
    const main = new TextDecoder().decode(given("0.2.1", "scripts/main.zeff"));
    for (const changed of [
      main.replace("a", "b"),
      `${main}\n`,
      main.replace(/\n$/, ""),
      main.replaceAll("\n", "\r\n"),
      `\uFEFF${main}`,
      "",
    ]) {
      expect(changed).not.toBe(main);
      const held = { ...whole(), "scripts/main.zeff": bytes(changed) };
      expect(await judged(held), JSON.stringify(changed.slice(0, 20))).toEqual({
        standing: "changed",
        readers: ["scripts/main.zeff"],
      });
    }
  });

  it("is one with any file an earlier release did not give: a script, a data file, a paper, a note, a figure exported under a name", async () => {
    for (const path of [
      "scripts/second look.zeff",
      "scripts/Main.zeff",
      "data/pay.csv",
      "paper/notes.typ",
      "paper/paper.pdf",
      "notes.txt",
      "output/figure.svg",
      "output/zemp-figure-1.png",
      "output/zemp-export.png.txt",
      "output/more/table_iv.tex",
      "output/zemp-figure-.svg",
      ".zempty/own.txt",
      "zemp/own.txt",
    ]) {
      const held = { ...whole(), [path]: bytes("mine\n") };
      expect(await judged(held), path).toEqual({ standing: "changed", readers: [path] });
    }
  });

  it("is one whose manifest is no longer as given: renamed, given a seed, moved to an edition, or gone", async () => {
    for (const toml of [
      manifest("My first project"),
      `${manifest("Scratch")}\n[run]\nseed = 7\n`,
      manifest("Scratch").replace('"preview"', '"2027"'),
      "",
    ]) {
      const held = { ...whole(), "zeff.toml": bytes(toml) };
      expect(await judged(held), toml).toEqual({ standing: "changed", readers: ["zeff.toml"] });
    }
    // A manifest that is no text.
    const held = { ...whole(), "zeff.toml": new Uint8Array([0xff, 0xfe, 0x00]) };
    expect((await judged(held)).readers).toEqual(["zeff.toml"]);
    // No manifest at all.
    const none: Record<string, Uint8Array> = whole();
    Reflect.deleteProperty(none, "zeff.toml");
    expect(await judged(none)).toEqual({ standing: "changed", readers: ["zeff.toml"] });
  });

  it("names every file that is the reader's, in the order of the paths", async () => {
    const held = {
      ...whole(),
      "scripts/main.zeff": bytes('print("my own")\n'),
      "data/pay.csv": bytes("id,pay\n1,10\n"),
      "zeff.toml": bytes(manifest("Mine")),
    };
    expect(await judged(held)).toEqual({
      standing: "changed",
      readers: ["data/pay.csv", "scripts/main.zeff", "zeff.toml"],
    });
  });
});

describe("a project in the folder `scratch` that is no Scratch project of an earlier release", () => {
  it("is one with no file left as a release gave it: a reader's own project of that name, or nothing", async () => {
    expect(await judged({})).toEqual({ standing: "none", readers: [] });
    expect(
      await judged({
        "zeff.toml": bytes(manifest("Scratch")),
        "scripts/main.zeff": bytes('print("a new project\'s first script")\n'),
      }),
    ).toEqual({ standing: "none", readers: [] });
    // The runs' files alone say nothing of where a project came from.
    expect(
      (await judged({ "zeff.toml": bytes(manifest("Scratch")), "output/table_iv.tex": bytes("x") }))
        .standing,
    ).toBe("none");
  });

  it("is the project this release makes under the name Scratch", async () => {
    const { projects } = await browserWith({});
    const root = new MemoryFolder();
    const fresh = new Projects(root, kept(), () => 1_000);
    expect(await fresh.create("Scratch")).toMatchObject({ folder: SCRATCH });
    expect(await fresh.judgeScratch()).toEqual({ standing: "none", readers: [] });
    expect(await fresh.removeUnchangedScratch("0.5.0")).toBe(false);
    expect((await fresh.rows()).map((row) => [row.folder, row.earlier])).toEqual([
      [SCRATCH, false],
    ]);
    // A folder of that name with nothing in it but `data`.
    expect(await projects.judgeScratch()).toEqual({ standing: "none", readers: [] });
  });
});

describe("the first start of a release from 0.5", () => {
  it("removes a Scratch project with nothing of its reader's in it, with the notes of it, and says so once", async () => {
    for (const [release, files] of Object.entries(RELEASES)) {
      const { root, projects, store } = await browserWith({
        "zeff.toml": bytes(manifestOf(release)),
        ...files,
        ".zemp/views.json": bytes("{}"),
      });
      // Another project beside it, which is not looked at.
      const other = await projects.create("Wages");
      const before = await wholeOf(root, `projects/${other.folder}`);
      expect(await projects.removeUnchangedScratch("0.5.0"), release).toBe(true);
      expect(await root.kind(`projects/${SCRATCH}`), release).toBeNull();
      expect((await projects.list()).map((one) => one.folder)).toEqual([other.folder]);
      expect(await wholeOf(root, `projects/${other.folder}`)).toEqual(before);
      expect(store.getItem("zemp-opened")).not.toContain(SCRATCH);
      expect(store.getItem("zemp-made")).not.toContain(`"${SCRATCH}"`);
      // It is looked for once: a second start removes nothing and says nothing.
      expect(await projects.removeUnchangedScratch("0.5.0")).toBe(false);
      expect(store.getItem("zemp-scratch-looked")).toBe("0.5.0");
    }
    expect(SCRATCH_REMOVED).toBe(
      "The Scratch project of an earlier version of Zemp Lite had nothing of yours in it, and has been removed.",
    );
  });

  it("keeps one with anything of its reader's in it, to the byte, and its row says where it comes from", async () => {
    const { root, projects } = await browserWith({
      "zeff.toml": bytes(manifestOf("0.4.0")),
      ...RELEASES["0.4.0"],
      "data/pay.csv": bytes("id,pay\n1,10\n"),
      ".zemp/views.json": bytes("{}"),
    });
    const before = await wholeOf(root, `projects/${SCRATCH}`);
    expect(await projects.removeUnchangedScratch("0.5.0")).toBe(false);
    expect(await wholeOf(root, `projects/${SCRATCH}`)).toEqual(before);
    const rows = await projects.rows();
    expect(rows.map((row) => [row.folder, row.name, row.earlier])).toEqual([
      [SCRATCH, "Scratch", true],
    ]);
    expect(await wholeOf(root, `projects/${SCRATCH}`)).toEqual(before);
    expect(SCRATCH_STAYS).toBe("From an earlier version of Zemp Lite. It may be deleted.");
  });

  it("removes nothing after the first: an export of a Scratch project opened later is its reader's, and its row says where it comes from", async () => {
    const store = kept();
    const first = new Projects(new MemoryFolder(), store, () => 1_000);
    expect(await first.removeUnchangedScratch("0.5.0")).toBe(false);
    const { root, projects } = await browserWith(
      { "zeff.toml": bytes(manifestOf("0.4.0")), ...RELEASES["0.4.0"] },
      store,
    );
    const before = await wholeOf(root, `projects/${SCRATCH}`);
    expect(await projects.removeUnchangedScratch("0.5.1")).toBe(false);
    expect(await wholeOf(root, `projects/${SCRATCH}`)).toEqual(before);
    expect((await projects.rows()).map((row) => row.earlier)).toEqual([true]);
    expect(store.getItem("zemp-scratch-looked")).toBe("0.5.0");
  });

  it("removes nothing in a browser that keeps no note, which would look again at every start", async () => {
    const deaf: Kept = {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => undefined,
    };
    const refusing: Kept = {
      getItem: () => null,
      setItem: () => {
        throw new Error("no room");
      },
      removeItem: () => undefined,
    };
    for (const store of [deaf, refusing]) {
      const root = new MemoryFolder();
      for (const [path, file] of Object.entries({
        "zeff.toml": bytes(manifestOf("0.4.0")),
        ...RELEASES["0.4.0"],
      })) {
        await root.write(`projects/${SCRATCH}/${path}`, file);
      }
      const projects = new Projects(root, store, () => 1_000);
      const before = await wholeOf(root, `projects/${SCRATCH}`);
      expect(await projects.removeUnchangedScratch("0.5.0")).toBe(false);
      expect(await wholeOf(root, `projects/${SCRATCH}`)).toEqual(before);
    }
  });
});
