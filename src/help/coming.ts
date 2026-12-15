// The page "Coming from R or Stata" under Help's Start here (release 0.4, step 24; open
// decision #247, K1): every function of the engine beside what it is in R and in Stata, one
// table for each package, each row the function's own page gives under _Coming from R or
// Stata_ and each opening that page. It is made when the app is built, from the pages of the
// engine the release carries (`tools/coming.mjs`), read with Help's own reader, so that it
// says what those pages say; and the build fails where a row calls a name that engine does
// not have (#211, item 12).
//
// This file has no import that is not of a type: the build's tool runs it in Node as it is.
import type { HelpIndex, IndexedFunction, LanguageIndex } from "../engine/messages";
import type { Stop } from "./history";
import type { HelpDoc } from "./read";

/** What the page is called, in Start here, its title and the trail. */
export const COMING_TITLE = "Coming from R or Stata";

/** What it is for, in one line: under its name in Start here, and in the search. */
export const COMING_LINE =
  "Every function of Zeff beside what one writes for it in R and in Stata, each opening its page.";

/** The heading of the section of a function's page the rows are taken from. */
const SECTION = "Coming from R or Stata";

/** The columns of that section's table, as the engine heads them. */
const HEAD = ["Zeff", "R", "Stata"];

/** A row: a call in Zeff, and what one writes for it in R and in Stata. */
export type ComingRow = [zeff: string, r: string, stata: string];

/**
 * A function and its rows. Where its name has two functions (#215), `on` tells this one from
 * the other by the type it is called on, as a link to its page needs, and `of` in the
 * engine's words ("of a frame"); both `null` where the name has one function.
 */
export interface ComingFunction {
  name: string;
  on: string | null;
  of: string | null;
  rows: ComingRow[];
}

/** A package's table: its functions, in the order the engine lists them. */
export interface ComingPackage {
  name: string;
  functions: ComingFunction[];
}

/** The page: the version of the engine it was made from, and its tables. */
export interface ComingFrom {
  engine: string;
  packages: ComingPackage[];
}

/** A function's page as the build reads it, or none where the engine has no page for it. */
export type PageOf = (pkg: string, one: IndexedFunction, several: boolean) => HelpDoc | null;

/** The names that have more than one function, in any package. */
function severalIn(index: HelpIndex): Set<string> {
  const seen = new Set<string>();
  const several = new Set<string>();
  for (const pkg of index.packages) {
    for (const one of pkg.functions) {
      if (seen.has(one.name)) several.add(one.name);
      seen.add(one.name);
    }
  }
  return several;
}

/** The rows of a page's _Coming from R or Stata_: of every table there headed Zeff, R, Stata. */
export function rowsOf(doc: HelpDoc): ComingRow[] {
  const rows: ComingRow[] = [];
  for (const entry of doc.entries) {
    for (const section of entry.sections) {
      if (section.title !== SECTION) continue;
      for (const block of section.blocks) {
        if (block.kind !== "table" || block.head.join("|") !== HEAD.join("|")) continue;
        for (const [zeff = "", r = "", stata = ""] of block.rows) rows.push([zeff, r, stata]);
      }
    }
  }
  return rows;
}

/**
 * The page's tables, from the index of the engine's help and each function's page: every
 * package in the index's order, every function with its rows in the order its page gives
 * them. A function whose page has no such table is left out, and so is a package with none.
 */
export function comingFrom(index: HelpIndex, pageOf: PageOf): ComingFrom {
  const several = severalIn(index);
  const packages = index.packages.flatMap((pkg): ComingPackage[] => {
    const functions = pkg.functions.flatMap((one): ComingFunction[] => {
      const twice = several.has(one.name);
      const doc = pageOf(pkg.name, one, twice);
      const rows = doc === null ? [] : rowsOf(doc);
      if (rows.length === 0) return [];
      return [
        {
          name: one.name,
          on: twice ? (one.first?.type ?? "") : null,
          of: twice ? one.called : null,
          rows,
        },
      ];
    });
    return functions.length === 0 ? [] : [{ name: pkg.name, functions }];
  });
  return { engine: index.engine, packages };
}

/** The page of a function a row opens: of the one it is, where its name has two. */
export function stopOf(pkg: string, one: ComingFunction): Stop {
  return one.on === null
    ? { kind: "name", name: one.name }
    : { kind: "name", name: one.name, form: { package: pkg, on: one.on } };
}

/** The text of a Zeff cell with what stands between double quotes taken out. */
const unquoted = (cell: string): string => cell.replace(/"(?:[^"\\]|\\.)*"/g, '""');

/**
 * The names a Zeff cell calls: each name written before an opening bracket, with the names
 * before it joined by dots (`d.mean(`, `dist.normal(`, `fit.influence(`), what stands between
 * quotes left out. A name with dots is given whole; which part of it is the function is for
 * `unknownIn` to say, which knows the engine's names.
 */
export function calledIn(cell: string): string[] {
  const called = [...unquoted(cell).matchAll(/([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s*\(/g)];
  return [...new Set(called.map((one) => one[1] ?? ""))].filter((name) => name !== "");
}

/**
 * The names the engine has, which a call may name: its functions, and the words of its
 * language (`fn`, `if`), as its index of the language lists them.
 */
export function namesOf(index: HelpIndex, language: LanguageIndex | null): Set<string> {
  const names = new Set<string>();
  for (const pkg of index.packages) for (const one of pkg.functions) names.add(one.name);
  for (const page of language?.pages ?? []) for (const word of page.words) names.add(word);
  return names;
}

/** A call the engine does not have: the name, the cell it is in, and whose row it is. */
export interface Unknown {
  name: string;
  cell: string;
  pkg: string;
  function: string;
}

/**
 * Whether a name called is the engine's: the name itself (`dist.normal`), or a method called
 * on a value, the part after its last dot (`mean` of `d.mean`).
 */
function known(name: string, names: Set<string>): boolean {
  return names.has(name) || names.has(name.slice(name.lastIndexOf(".") + 1));
}

/** Every call of the page's Zeff cells to a name the engine does not have, in the page's order. */
export function unknownIn(coming: ComingFrom, names: Set<string>): Unknown[] {
  const unknown: Unknown[] = [];
  for (const pkg of coming.packages) {
    for (const one of pkg.functions) {
      for (const [zeff] of one.rows) {
        for (const name of calledIn(zeff)) {
          if (!known(name, names))
            unknown.push({ name, cell: zeff, pkg: pkg.name, function: one.name });
        }
      }
    }
  }
  return unknown;
}

/** The sentence the build stops with where a row calls a name the engine does not have. */
export function unknownWords(unknown: Unknown[], engine: string): string {
  const each = unknown.map(
    (one) => `\`${one.name}\` in \`${one.cell}\`, on the page of \`${one.function}\` (${one.pkg})`,
  );
  return `the page ${COMING_TITLE} calls ${unknown.length === 1 ? "a name" : `${unknown.length} names`} that Zeff ${engine} does not have: ${each.join("; ")}`;
}

/** What a row's link opens, in words: the function, and which it is where its name has two. */
export const calledOf = (one: ComingFunction): string =>
  one.of === null ? one.name : `${one.name} · ${one.of}`;

/** How many rows, functions and packages the page has: its facts under the title. */
export function factsOf(coming: ComingFrom): string[] {
  const functions = coming.packages.flatMap((pkg) => pkg.functions);
  const rows = functions.reduce((sum, one) => sum + one.rows.length, 0);
  const counted = (count: number, one: string, many: string) =>
    `${count.toLocaleString("en-GB")} ${count === 1 ? one : many}`;
  return [
    `Zeff ${coming.engine}`,
    counted(rows, "row", "rows"),
    counted(functions.length, "function", "functions"),
    counted(coming.packages.length, "package", "packages"),
  ];
}
