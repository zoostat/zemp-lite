// The page "Coming from R or Stata" (release 0.4, step 24) on the engine the release carries,
// asked of the worker as it is built for the browser (`npm run build:worker`): the build's
// tool makes it from every function's page, every function and package is on it, and no row
// calls a name the engine does not have.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { HelpIndex, LanguageIndex } from "../engine/messages";
import { comingFrom, namesOf, rowsOf, unknownIn, type ComingFrom } from "./coming";
import { readPage } from "./read";

const at = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

interface Built {
  Project: new (name: string) => { help(name: string): string };
  helpIndex(): string;
  languageIndex(): string;
}

/** The engine, as the worker is built for Node beside the browser's. */
function engine(): Built {
  const built = at("worker/pkg/node/zemp_worker.js");
  if (!existsSync(built)) throw new Error("the worker is not built: run `npm run build:worker`");
  (globalThis as Record<string, unknown>)["zeffHost"] = { event() {}, cancelled: () => false };
  return createRequire(import.meta.url)(built) as Built;
}

const built = engine();
const index = JSON.parse(built.helpIndex()) as HelpIndex;
const language = JSON.parse(built.languageIndex()) as LanguageIndex;
const project = new built.Project("coming");
const pageOf = (asked: string) => readPage(JSON.parse(project.help(asked)).page as string);
const coming = comingFrom(index, (_pkg, one, several) =>
  pageOf(several ? `${one.name} ${one.called}` : one.name),
);

/** The rows of Zeff 0.10.0, whose every page has the section (its decisions, step 40 to 42). */
const ROWS = 694;

describe("the page Coming from R or Stata, from the engine the release carries", () => {
  it("is the build's: the tool prints these tables, and says nothing else", () => {
    const ran = spawnSync(process.execPath, [at("tools/coming.mjs")], { encoding: "utf8" });
    expect(ran.stderr).toBe("");
    expect(ran.status).toBe(0);
    expect(JSON.parse(ran.stdout) as ComingFrom).toEqual(coming);
  });

  it("has every package and every function of the index, in its order, each with its rows", () => {
    expect(coming.engine).toBe(index.engine);
    expect(coming.packages.map((pkg) => pkg.name)).toEqual(index.packages.map((pkg) => pkg.name));
    for (const [at, pkg] of coming.packages.entries()) {
      expect(pkg.functions.map((one) => one.name)).toEqual(
        index.packages[at]?.functions.map((one) => one.name),
      );
      for (const one of pkg.functions) expect(one.rows.length, one.name).toBeGreaterThan(0);
    }
    const rows = coming.packages.flatMap((pkg) => pkg.functions.flatMap((one) => one.rows));
    expect(rows).toHaveLength(ROWS);
  });

  it("gives each function the rows its own page shows, the two of a name each their own", () => {
    const of = (pkg: string, name: string) =>
      coming.packages.find((one) => one.name === pkg)?.functions.find((one) => one.name === name);
    expect(of("regress", "reg")?.rows).toEqual(rowsOf(pageOf("reg")));
    expect(of("regress", "reg")?.rows[0]).toEqual([
      "d.reg(y ~ x)",
      "lm(y ~ x, data = d)",
      "regress y x",
    ]);
    const frame = of("data", "summary");
    const result = of("results", "summary");
    expect([frame?.on, frame?.of, result?.on, result?.of]).toEqual([
      "Frame",
      "of a frame",
      "Result",
      "of a result",
    ]);
    expect(frame?.rows).toEqual(rowsOf(pageOf("summary of a frame")));
    expect(result?.rows).toEqual(rowsOf(pageOf("summary of a result")));
    expect(frame?.rows).not.toEqual(result?.rows);
  });

  it("calls no name the engine does not have", () => {
    expect(unknownIn(coming, namesOf(index, language))).toEqual([]);
  });

  it("would stop the build where a row called a name the engine had not: without the words of the language, `fn` is one", () => {
    const unknown = unknownIn(coming, namesOf(index, null));
    expect([...new Set(unknown.map((one) => one.name))]).toEqual(["fn"]);
  });
});
