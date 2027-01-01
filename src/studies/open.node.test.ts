// A test that reads the studies of the repository through the build's own tool, under Node,
// so it is named `.node.test.ts`.
//
// Each of the eight studies, as the build zips it, becomes a project of the reader's own
// (release 0.4.1, step 19; open decision #433, point 3): fetched, checked and kept, it is
// opened under its title with every file the study gives its reader, to the byte, but for the
// one line of `zeff.toml` that names the project; and the script it opens on is its first.
// With them comes the record of its author's runs (release 0.5, step 41; #433, point 6 of
// what a study holds), and the interface's note of whose the records are, with the first page
// counted as shown: a study opens on its script, and **Verify** is on its first page.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { filesOf, listOf, recordOf, travels } from "../../tools/studies-lib.mjs";
import { firstScript } from "../app/views";
import type { Get } from "../paper/fetching";
import { MemoryFolder } from "../project/folder";
import { PACKAGE, readOpened } from "../project/package";
import { Projects } from "../project/projects";
import type { Kept } from "../theme/theme";
import { STUDIES } from "./list";
import { Mine } from "./mine";
import { Studies } from "./studies";

const root = fileURLToPath(new URL("../../", import.meta.url));

function storage(): Kept {
  const all: Record<string, string> = {};
  return {
    getItem: (key) => all[key] ?? null,
    setItem: (key, value) => {
      all[key] = value;
    },
  };
}

/** A browser that is sent the build's own zips, and nothing else. */
async function browser() {
  const { zips } = await listOf(root);
  const asked: string[] = [];
  const get: Get = (url) => {
    asked.push(url);
    const zip = zips.get(url);
    return Promise.resolve(
      zip === undefined
        ? { ok: false, status: 404, body: null }
        : { ok: true, status: 200, body: new Blob([new Uint8Array(zip)]).stream() },
    );
  };
  const folder = new MemoryFolder();
  const kept = storage();
  const studies = new Studies(folder, get);
  const projects = new Projects(folder, kept);
  return { asked, studies, projects, mine: new Mine(studies, projects, kept) };
}

describe("each of the eight studies becomes a project of the reader's own", () => {
  for (const study of STUDIES) {
    it(`${study.name}: downloaded, it opens under its title with every file as published, on its first script`, async () => {
      const { asked, studies, projects, mine } = await browser();
      expect([...(await studies.here(STUDIES))]).toEqual([]);
      await studies.fetch(study);
      expect(asked).toEqual([study.url]);
      expect([...(await studies.here(STUDIES))]).toEqual([study.name]);
      const made = await mine.open(study);
      expect(made.name).toBe(study.title);
      const project = (await projects.open(made.folder))!;
      const here = new Map((await project.files()).map((file) => [file.path, file.bytes]));
      // Every file the study gives its reader, and no other.
      const from = `${root}examples/studies/${study.name}`;
      const given = filesOf(from).filter(travels);
      const record = await recordOf(root, study.name);
      expect(record.said).toEqual([]);
      expect([...here.keys()].sort()).toEqual(
        [...given, ...record.files.map((file) => file.path)].sort(),
      );
      expect(given.length + record.files.length).toBe(study.files);
      // The author's record, to the byte, and the note of whose the runs are.
      for (const file of record.files) {
        expect(Buffer.from(here.get(file.path)!).equals(Buffer.from(file.bytes)), file.path).toBe(
          true,
        );
      }
      expect(readOpened(await project.readText(PACKAGE))).toEqual({
        file: `${study.name}.zip`,
        runs: record.runs,
        shown: true,
        study: true,
      });
      for (const file of given) {
        if (file === "zeff.toml") continue;
        expect(Buffer.from(here.get(file)!).equals(readFileSync(`${from}/${file}`)), file).toBe(
          true,
        );
      }
      // The manifest: the project's name is the study's title, and no other line is changed.
      const published = readFileSync(`${from}/zeff.toml`, "utf8").split("\n");
      const now = new TextDecoder().decode(here.get("zeff.toml")).split("\n");
      expect(now.length).toBe(published.length);
      const changed = now.flatMap((line, at) => (line === published[at] ? [] : [line]));
      expect(changed.length).toBe(1);
      expect(changed[0]).toMatch(/^name = /);
      expect(changed[0]).toContain(JSON.stringify(study.title));
      expect(now.join("\n")).toContain('zeff = "0.11.0"');
      // It opens on its first script, which is numbered 1.
      const first = firstScript([...here.keys()]);
      expect(first).toMatch(/^scripts\/1_[a-z_]+\.zeff$/);
      // A fresh copy is another project, as published, and needs nothing of the host.
      const fresh = await mine.fresh(study);
      expect(fresh.name).toBe(`${study.title} 2`);
      expect((await mine.of(study))?.folder).toBe(made.folder);
      expect(asked).toEqual([study.url]);
    });
  }

  it("all eight are downloaded side by side, each a project under its own title", async () => {
    const { studies, projects, mine } = await browser();
    for (const study of STUDIES) {
      await studies.fetch(study);
      await mine.open(study);
    }
    expect([...(await studies.here(STUDIES))].sort()).toEqual(
      STUDIES.map((study) => study.name).sort(),
    );
    expect((await projects.list()).map((one) => one.name).sort()).toEqual(
      STUDIES.map((study) => study.title).sort(),
    );
    // No two take one folder.
    const folders = (await projects.list()).map((one) => one.folder);
    expect(new Set(folders).size).toBe(STUDIES.length);
  });
});
