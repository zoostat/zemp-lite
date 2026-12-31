// A test that runs the engine and Typst themselves, under Node, so it is named
// `.node.test.ts`; it needs both built (`npm run build:worker`, `npm run build:paper`).
//
// **Change these lines too** on the sample projects (release 0.5, step 35; open decision
// #394, point 8): their data files, the files their scripts write and the files their papers
// read are renamed and moved, one move after another as a reader would make them, and the
// lines that name them are changed after each. Every script changed still passes the
// engine's check, and runs to the same bytes: what it prints, and each file it writes, at
// its new name. The paper of the Scratch project then sets as it did, reading its files
// from their new places.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { movedTo, namingIn, reads, type Moved } from "./naming";
import { ARTICLE, ARTICLE_TEXT, LIST, LIST_TEXT, MAIN, mainOf } from "../paper/template";
import { wholeEngine } from "../../tools/engine-lib.mjs";

const root = new URL("../../", import.meta.url);
const at = (path: string) => fileURLToPath(new URL(path, root));

interface Project {
  add_file(path: string, bytes: Uint8Array): boolean;
  run(script: string, text: string, deviceBytes: number): string;
  check(script: string, text: string): string;
  file(path: string): Uint8Array | undefined;
}
interface Paper {
  add_font(bytes: Uint8Array): number;
  put_text(path: string, text: string): boolean;
  put_bytes(path: string, bytes: Uint8Array): boolean;
  set(): string;
}

const engine = () => wholeEngine<{ Project: new (name: string) => Project }>();

/** The files of a sample project, each by its path: all but what its runs and the tests keep. */
function filesOf(folder: string): Map<string, Uint8Array> {
  const found = new Map<string, Uint8Array>();
  const walk = (inside: string): void => {
    for (const name of readdirSync(at(`${folder}/${inside}`)).sort()) {
      const path = inside === "" ? name : `${inside}/${name}`;
      if (statSync(at(`${folder}/${path}`)).isDirectory()) {
        if (!["expected", ".zeff", ".zemp"].includes(name)) walk(path);
      } else found.set(path, new Uint8Array(readFileSync(at(`${folder}/${path}`))));
    }
  };
  walk("");
  return found;
}

const text = (bytes: Uint8Array | undefined): string => new TextDecoder().decode(bytes);
const scriptsOf = (files: Map<string, Uint8Array>): string[] =>
  [...files.keys()].filter((path) => /^scripts\/[^/]+\.zeff$/.test(path)).sort();

interface Ran {
  printed: string;
  said: string;
  written: Map<string, Uint8Array>;
}

/** Every script of a project run in turn, on files that are not yet written: what each gave. */
function runAll(name: string, files: Map<string, Uint8Array>): Map<string, Ran> {
  const project = new (engine().Project)(name);
  for (const [path, bytes] of files) {
    if (!path.startsWith("output/")) project.add_file(path, bytes);
  }
  const ran = new Map<string, Ran>();
  for (const script of scriptsOf(files)) {
    const done = JSON.parse(project.run(script, text(files.get(script)), 0)) as {
      exit_code: number;
      stdout: string;
      stderr: string;
      written: string[];
    };
    expect(done.exit_code, `${script}: ${done.stderr}`).toBe(0);
    ran.set(script, {
      printed: done.stdout,
      said: done.stderr,
      written: new Map(done.written.map((path) => [path, project.file(path) as Uint8Array])),
    });
  }
  return ran;
}

/** One move made in a project's files, and the lines that name what moved changed after it. */
function move(files: Map<string, Uint8Array>, moved: Moved): { changed: string[]; left: number } {
  const after = new Map<string, Uint8Array>();
  for (const [path, bytes] of files) after.set(movedTo(path, [moved])?.to ?? path, bytes);
  const changed: string[] = [];
  let left = 0;
  for (const [path, bytes] of after) {
    if (!reads(path)) continue;
    const read = namingIn(path, text(bytes), [moved]);
    left += read.lines.filter((one) => one.now === null).length;
    if (read.text !== text(bytes)) {
      after.set(path, new TextEncoder().encode(read.text));
      changed.push(path);
    }
  }
  files.clear();
  for (const [path, bytes] of after) files.set(path, bytes);
  return { changed, left };
}

/** The moves a project's files are put through: its data, what its scripts write, its references. */
function movesOf(files: Map<string, Uint8Array>, written: readonly string[]): Moved[] {
  const data = [...files.keys()].filter((path) => path.startsWith("data/")).sort();
  const moves: Moved[] = [];
  // The first data file renamed where it is, and the second into a folder of its own.
  if (data[0] !== undefined) {
    moves.push({ from: data[0], to: data[0].replace(/([^/]+)$/, "renamed $1"), folder: false });
  }
  if (data[1] !== undefined) {
    moves.push({ from: data[1], to: data[1].replace(/^data\//, "data/more/"), folder: false });
  }
  // Every file a script writes renamed in `output/`, where a script may write it.
  for (const path of written) {
    moves.push({ from: path, to: path.replace(/([^/]+)$/, "moved_$1"), folder: false });
  }
  if (files.has("refs.bib")) moves.push({ from: "refs.bib", to: "paper/works.bib", folder: false });
  return moves;
}

const STUDIES = readdirSync(at("examples/studies"))
  .filter((name) => existsSync(at(`examples/studies/${name}/zeff.toml`)))
  .map((name) => `examples/studies/${name}`);
const SAMPLES = ["tests/sandbox", ...STUDIES];

// Each sample runs every script of a study twice: a minute is given, as to the tests of Verify.
describe(
  "the sample projects, their files moved about and their lines changed",
  { timeout: 60_000 },
  () => {
    for (const folder of SAMPLES) {
      it(`${folder}: every script changed passes the check and runs to the same bytes`, () => {
        const files = filesOf(folder);
        const before = runAll("before", files);
        const written = [
          ...new Set([...before.values()].flatMap((one) => [...one.written.keys()])),
        ];
        const moves = movesOf(files, written);
        expect(moves.length).toBeGreaterThan(0);
        const changed = new Set<string>();
        for (const one of moves) {
          for (const path of move(files, one).changed) changed.add(path);
        }
        // Nothing of the samples' own text is left naming a path that moved in its code.
        const project = new (engine().Project)("checked");
        for (const [path, bytes] of files) project.add_file(path, bytes);
        for (const script of scriptsOf(files)) {
          const checked = JSON.parse(project.check(script, text(files.get(script)))) as {
            exit_code: number;
            said: string;
          };
          expect(checked.exit_code, `${script}: ${checked.said}`).toBe(0);
        }
        expect([...changed].filter((path) => path.endsWith(".zeff")).length).toBeGreaterThan(0);
        const after = runAll("after", files);
        const now = (path: string) => moves.find((one) => one.from === path)?.to ?? path;
        // What a run says names the files it read and wrote: the same words, at the new names.
        const renamed = (words: string) =>
          moves.reduce((told, one) => told.split(one.from).join(one.to as string), words);
        for (const [script, was] of before) {
          const is = after.get(script) as Ran;
          expect(is.printed, script).toBe(renamed(was.printed));
          expect(is.said, script).toBe(renamed(was.said));
          expect([...is.written.keys()], script).toEqual([...was.written.keys()].map(now));
          for (const [path, bytes] of was.written) {
            const made = is.written.get(now(path)) as Uint8Array;
            // A file of named values says its own name in its first line, and nothing else of
            // any file differs.
            const own = (name: string) => name.slice(name.lastIndexOf("/") + 1);
            const same =
              Buffer.from(made).equals(Buffer.from(bytes)) ||
              (path.endsWith(".typ") &&
                text(made) ===
                  text(bytes)
                    .split(`"${own(path)}"`)
                    .join(`"${own(now(path))}"`));
            expect(same, path).toBe(true);
          }
        }
      });
    }

    it("the paper of the Scratch project sets as it did, reading its files from their new places", () => {
      const typst = (): { Paper: new (main: string) => Paper } => {
        const built = at("paper/pkg/node/zemp_paper.js");
        expect(existsSync(built), "the Paper module is not built: run `npm run build:paper`").toBe(
          true,
        );
        return createRequire(import.meta.url)(built) as { Paper: new (main: string) => Paper };
      };
      const set = (files: Map<string, Uint8Array>) => {
        const paper = new (typst().Paper)(MAIN);
        for (const name of readdirSync(at("paper/fonts")).sort()) {
          if (/\.(otf|ttf)$/.test(name))
            paper.add_font(new Uint8Array(readFileSync(at(`paper/fonts/${name}`))));
        }
        paper.put_text(MAIN, mainOf("paper/paper.typ", "paper/paper.yml"));
        paper.put_text(ARTICLE, ARTICLE_TEXT);
        paper.put_text(LIST, LIST_TEXT);
        for (const [path, bytes] of files) {
          if (/\.(typ|yml|bib)$/.test(path)) paper.put_text(path, text(bytes));
          else if (/\.(svg|png|pdf)$/.test(path)) paper.put_bytes(path, bytes);
        }
        return JSON.parse(paper.set()) as {
          ok: boolean;
          pages: [number, number][];
          said: unknown[];
          missing: string[];
          read: string[];
        };
      };
      const files = filesOf("tests/sandbox");
      const before = set(files);
      expect(before.ok).toBe(true);
      const moves: Moved[] = [
        { from: "output/returns.typ", to: "output/tables/returns.typ", folder: false },
        { from: "output/schooling.svg", to: "paper/figures/schooling by wage.svg", folder: false },
        { from: "refs.bib", to: "paper/works.bib", folder: false },
      ];
      const made = moves.map((one) => move(files, one));
      // The figure went where no script may write: the line that exports it is listed, and left.
      expect(made.map((one) => [one.changed.sort(), one.left])).toEqual([
        [["paper/paper.typ", "scripts/paper.zeff"], 0],
        [["paper/paper.typ"], 1],
        // The paper's first comment names the references: a comment is listed, and left.
        [["paper/paper.yml"], 1],
      ]);
      expect(text(files.get("scripts/paper.zeff"))).toContain('.export("output/schooling.svg")');
      expect(text(files.get("scripts/paper.zeff"))).toContain(
        '.export("output/tables/returns.typ")',
      );
      expect(text(files.get("paper/paper.typ"))).toContain(
        'image("figures/schooling by wage.svg", width: 62%)',
      );
      expect(text(files.get("paper/paper.typ"))).toContain(
        'include "../output/tables/returns.typ"',
      );
      expect(text(files.get("paper/paper.yml"))).toContain("\nbibliography: works.bib\n");
      const after = set(files);
      expect(after.ok, JSON.stringify(after.said)).toBe(true);
      expect(after.said).toEqual([]);
      expect(after.missing).toEqual([]);
      expect(after.pages).toEqual(before.pages);
      const now = (path: string) => moves.find((one) => one.from === path)?.to ?? path;
      expect(after.read).toEqual(before.read.map(now).sort());
    });
  },
);
