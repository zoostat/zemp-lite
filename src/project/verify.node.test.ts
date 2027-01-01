// A test that runs the engine itself, under Node, so it is named `.node.test.ts`; it needs the
// worker built (`npm run build:worker`).
//
// Verify (release 0.5, step 31; open decision #117). Each replication package of
// `tests/packages/` is opened as a project by the interface and verified by the worker, and
// the verdict and its words are those of the released `zeff verify`, kept beside the packages
// (`tests/packages/verified/`, `tools/verify-packages.mjs`): of the packages of the twelve
// samples and the eight studies, and of the packages of `tests/packages/more/`, one with a
// figure changed, one with a file missing, one with its script changed, one with a step made
// outside the engine, one that leaves a data root out, and one pinned to another engine.
// Then what the command line does not have to meet: a reader's own runs in the project.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { RunsListed, Verified, VerifyReport } from "../engine/messages";
import { wholeEngine } from "../../tools/engine-lib.mjs";
import { listOf } from "../../tools/studies-lib.mjs";
import { limitsFor, projectOf } from "./from-zip";
import { PACKAGE, readOpened } from "./package";
import { readZip } from "./zip";

// A test here runs whole scripts, some of them four times over, so it has a minute where a
// test has five seconds by default: the Tennessee study run and then verified took 2 s on the
// machine it was written on and 7 s on the continuous check's.
vi.setConfig({ testTimeout: 60_000 });

interface Project {
  add_file(path: string, bytes: Uint8Array): boolean;
  file(path: string): Uint8Array | undefined;
  run(
    script: string,
    text: string,
    deviceBytes: number,
    width: number,
    only: Uint32Array | undefined,
    aside: boolean,
    record: boolean,
  ): string;
  runs(): string;
  verify(shown: string, authors: string): string;
}

/** 1 January 2027, 09:00:00, as the worker's clock counts: after every package was made. */
let clock = 1_798_794_000_000_000;
const engine = wholeEngine<{ Project: new (name: string) => Project }>({ now: () => clock });

const PACKAGES = fileURLToPath(new URL("../../tests/packages/", import.meta.url));
const zips = (folder: string) =>
  readdirSync(join(PACKAGES, folder))
    .filter((name) => name.endsWith(".zip"))
    .sort()
    .map((name) => ({ name, path: join(PACKAGES, folder, name) }));
const made = zips("");
const more = zips("more");

/** What the released `zeff verify` said of a package (`tools/verify-packages.mjs`). */
interface Released {
  exit_code: number;
  stdout: string;
  stderr: string;
  json: (VerifyReport & { type: string; package: string }) | null;
}
const released = (name: string) =>
  JSON.parse(
    readFileSync(join(PACKAGES, "verified", name.replace(/\.zip$/, ".json")), "utf8"),
  ) as Released;

/** A package opened as the interface opens one: the project in an engine, and its author's runs. */
async function opened(file: { name: string; path: string }) {
  const held = await readZip(new Uint8Array(readFileSync(file.path)), limitsFor(undefined));
  const from = projectOf(held, file.name);
  const project = new engine.Project(from.name ?? "package");
  // The engine is given the whole project, the interface's own note with it, as a session
  // gives it.
  for (const one of from.files) project.add_file(one.path, one.bytes);
  const note = from.files.find((one) => one.path === PACKAGE);
  const authors = readOpened(new TextDecoder().decode(note?.bytes))?.runs ?? [];
  const verify = (runs = authors) =>
    JSON.parse(project.verify(file.name, runs.join("\n"))) as Verified & { type: string };
  return { project, authors, verify, files: from.files };
}

describe("a package verified in the worker says what the released `zeff verify` says", () => {
  it("of twenty-six packages, with all four verdicts among them", () => {
    expect(made).toHaveLength(20);
    expect(more.map((one) => one.name)).toEqual([
      "panel-external.zip",
      "panel-figure.zip",
      "panel-missing.zip",
      "panel-pinned.zip",
      "panel-script.zip",
      "pay.zip",
    ]);
    const verdicts = [...made, ...more].map((one) => released(one.name).json?.verdict ?? "none");
    expect([...new Set(verdicts)].sort()).toEqual([
      "differs",
      "identical",
      "identical, external steps not verified",
      "none",
      "partly verified, data not available",
    ]);
  });

  for (const file of [...made, ...more.filter((one) => one.name !== "panel-pinned.zip")]) {
    it(`${file.name}: ${released(file.name).stdout.split("\n")[0] ?? ""}`, async () => {
      const theirs = released(file.name);
      const ours = (await opened(file)).verify();
      expect(ours.type).toBe("verified");
      if (!ours.ok) throw new Error(ours.message);
      // What it prints, to the letter, and the verdict on its first line.
      expect(ours.text).toBe(theirs.stdout);
      expect(ours.text.split("\n")[0]).toBe(ours.verdict);
      expect(ours.verdict).toBe(theirs.json?.verdict);
      expect(ours.exit_code).toBe(theirs.exit_code);
      // And as data, every difference with its part, both values and its sentence.
      expect({ type: "verify", package: file.name, ...ours.report }).toEqual(theirs.json);
    });
  }

  it("the packages of the samples and the studies are all identical", () => {
    for (const file of made) expect(released(file.name).stdout, file.name).toMatch(/^identical\n/);
  });

  it("panel-pinned.zip is not run: the answer names the engine it pins and the engine here", async () => {
    const theirs = released("panel-pinned.zip");
    expect(theirs.stderr).toMatch(
      /^error: `panel-pinned\.zip` is pinned to Zeff 0\.10\.0, and this is Zeff 0\.11\.0\. /,
    );
    const pinned = more.find((one) => one.name === "panel-pinned.zip");
    if (pinned === undefined) throw new Error("no such package");
    const { project, verify } = await opened(pinned);
    const before = project.runs();
    const ours = verify();
    expect(ours).toEqual({
      type: "verified",
      ok: false,
      message: "`panel-pinned.zip` is pinned to Zeff 0.10.0, and this is Zeff 0.11.0.",
      pinned: "0.10.0",
      engine: "0.11.0",
    });
    // The first sentence is the command line's own.
    expect(theirs.stderr.startsWith(`error: ${ours.ok ? "" : ours.message}`)).toBe(true);
    expect(project.runs()).toBe(before);
  });
});

describe("a study of the example projects, as it travels, is verified as its author's package is", () => {
  // Release 0.5, step 41 (open decision #433, point 6 of what a study holds): a study
  // travels with the record of its author's runs, so the project a reader makes of it can be
  // verified as a package can. The zip is the build's own (`tools/studies-lib.mjs`).
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const studies = made.filter((one) => one.name.startsWith("study-"));

  /** A study opened as the page opens one it has downloaded (`src/studies/studies.ts`). */
  async function downloaded(name: string) {
    const { list, zips } = await listOf(root);
    const listed = list.find((one) => one.name === name);
    const zip = zips.get(listed?.url ?? "");
    if (listed === undefined || zip === undefined) throw new Error(`no study ${name}`);
    const held = await readZip(zip, { whole: listed.unpacked, entries: listed.files });
    const from = projectOf(held, `${name}.zip`, true);
    const project = new engine.Project(name);
    for (const one of from.files) project.add_file(one.path, one.bytes);
    const note = readOpened(
      new TextDecoder().decode(from.files.find((one) => one.path === PACKAGE)?.bytes),
    );
    // Asked under the name of its author's package, so that the answers can be laid side by side.
    const verify = () =>
      JSON.parse(project.verify(`study-${name}.zip`, (note?.runs ?? []).join("\n"))) as Verified;
    return { project, note, verify, files: from.files };
  }

  it("there are eight", () => {
    expect(studies).toHaveLength(8);
  });

  for (const file of studies) {
    const name = file.name.slice("study-".length, -".zip".length);
    it(`${name}: identical, in the words the released \`zeff verify\` printed of its package`, async () => {
      const { note, verify, files } = await downloaded(name);
      // It is a package with more in it: the figures, the tables and the paper came too.
      expect(note).toEqual({
        file: `${name}.zip`,
        runs: (await opened(file)).authors,
        shown: true,
        study: true,
      });
      expect(files.some((one) => one.path.startsWith("output/"))).toBe(true);
      expect(files.some((one) => one.path === "paper/paper.typ")).toBe(true);
      const ours = verify();
      if (!ours.ok) throw new Error(ours.message);
      expect(ours.verdict).toBe("identical");
      expect(ours.text).toBe(released(file.name).stdout);
    });
  }

  it("working from home is identical still after its reader has run its first script", async () => {
    const { project, verify } = await downloaded("working-from-home");
    const script = "scripts/1_the_lot.zeff";
    clock += 5_000_000;
    const ran = JSON.parse(
      project.run(
        script,
        new TextDecoder().decode(project.file(script)),
        0,
        0,
        undefined,
        false,
        true,
      ),
    ) as { exit_code: number };
    expect(ran.exit_code).toBe(0);
    expect(JSON.parse(project.runs()).list.runs).toHaveLength(5);
    const ours = verify();
    expect(ours.ok && ours.text).toBe(released("study-working-from-home.zip").stdout);
  });
});

describe("a package verified in a project a reader has worked in", () => {
  const panel = made.find((one) => one.name === "sample-panel.zip");
  const star = made.find((one) => one.name === "study-star.zip");
  if (panel === undefined || star === undefined) throw new Error("no such package");
  const SCRIPT = "scripts/main.zeff";
  const text = (project: Project, path: string) => new TextDecoder().decode(project.file(path));

  it("changes nothing of the project: no file, no record, no run listed", async () => {
    const { project, verify, files } = await opened(star);
    const before = project.runs();
    expect(verify().ok).toBe(true);
    expect(project.runs()).toBe(before);
    for (const one of files) {
      expect(
        Buffer.from(project.file(one.path) ?? []).equals(Buffer.from(one.bytes)),
        one.path,
      ).toBe(true);
    }
    // What the scripts write is written where the engine verifies, not in the project.
    expect(project.file("output/class_sizes.csv") ?? null).toBeNull();
    expect(JSON.parse(before).list.runs).toHaveLength(4);
  });

  it("is compared with its author's runs, not with the reader's own later run", async () => {
    const { project, authors, verify } = await opened(panel);
    expect(authors).toEqual(["2026-12-31T20-30-08"]);
    // The reader changes the script and runs it: the project has a later record of it.
    const changed = text(project, SCRIPT).replace("wages.describe()", "wages.describe()\nprint(2)");
    project.add_file(SCRIPT, new TextEncoder().encode(changed));
    const ran = JSON.parse(project.run(SCRIPT, changed, 0, 0, undefined, false, true)) as {
      exit_code: number;
      recorded: string[];
    };
    expect(ran.exit_code).toBe(0);
    expect(JSON.parse(project.runs()).list.runs).toHaveLength(2);
    // Verified, the script as it stands differs from the author's run, which is named.
    const differs = verify();
    expect(differs.ok && differs.verdict).toBe("differs");
    expect(differs.ok && differs.text).toMatch(
      /^differs\n {2}package {2}sample-panel\.zip, pinned to Zeff 0\.11\.0\n {2}differs {2}scripts\/main\.zeff: the author's run 2026-12-31T20-30-08, then the new run\n {4}The script's text changed: /,
    );
    // The engine left to itself would take the reader's run for the author's, and find the
    // changed script identical to it: so the author's runs are named.
    const every = (JSON.parse(project.runs()) as RunsListed).list.runs.map((one) => one.run);
    const mistaken = verify(every);
    expect(mistaken.ok && mistaken.verdict).toBe("identical");
    // The script put back, the package is identical again, the reader's record still there.
    project.add_file(SCRIPT, new TextEncoder().encode(changed.replace("\nprint(2)", "")));
    const again = verify();
    expect(again.ok && again.text).toBe(released("sample-panel.zip").stdout);
    expect(JSON.parse(project.runs()).list.runs).toHaveLength(2);
  });

  it("is identical after the reader has run its scripts as they are, with what they wrote left in the project", async () => {
    const { project, verify } = await opened(star);
    for (const script of [
      "scripts/1_the_experiment.zeff",
      "scripts/2_the_scores.zeff",
      "scripts/3_class_size.zeff",
      "scripts/4_afterwards.zeff",
    ]) {
      clock += 5_000_000;
      const ran = JSON.parse(
        project.run(script, text(project, script), 0, 0, undefined, false, true),
      ) as { exit_code: number };
      expect(ran.exit_code, script).toBe(0);
    }
    expect(JSON.parse(project.runs()).list.runs).toHaveLength(8);
    const ours = verify();
    expect(ours.ok && ours.text).toBe(released("study-star.zip").stdout);
  });

  it("with no run of its author's named has no verdict, in the engine's words", async () => {
    const { verify } = await opened(panel);
    expect(verify([])).toEqual({
      type: "verified",
      ok: false,
      message:
        "`sample-panel.zip` is not a replication package: it holds no record of a whole run of a script",
    });
  });
});
