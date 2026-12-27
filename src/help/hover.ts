// What the card under the pointer shows for a name in a script (release 0.2.4, step 9; open
// decision #220, item 6; redrawn at release 0.3.1, step 7, by open decision #245): for a
// function, its name and what it does, its usage, and what it matches in R and Stata, not its
// whole page; ⇧F1 opens the whole page. The language server's answer for a function's name is
// that function's page as the engine prints it, the one the call would run where a name has
// two (#215).
//
// From release 0.5, step 11, nothing cuts that text apart. The engine is asked for the pages
// of the word as records (open decision #388), and the hover is the page of the record whose
// parts, joined as the engine lays a page out (`written.ts`), are the hover to the letter:
// the card is set from that record's parts. Whatever else the server says of a word (a
// variable and its type, a project's own note) is shown as it is.
import type { ForeignName, HelpIndex } from "../engine/messages";
import type { FunctionParts, HelpRecord, OwnFunction } from "./record";
import { written } from "./written";

/**
 * The card of a function (release 0.3.1, step 7; open decision #245, which revises #220, item
 * 6, where the card was the usage alone): its name and what it does; its usage; and what it
 * matches in R and Stata, as its page's **From R and Stata** begins. Every word is the
 * page's own.
 */
export interface Card {
  name: string;
  does: string;
  usage: string;
  /** `Equivalents: R lm(); Stata regress.`, or `null` where neither the page nor the index names any. */
  equivalents: string | null;
}

/** What a card shows: a function's card, or whatever else the server said of a word, as it said it. */
export type Shown = { kind: "function"; card: Card } | { kind: "words"; text: string };

/** The page a hover is: a function of the engine's, or one of the project's own. */
export type Hovered =
  { kind: "function"; page: FunctionParts } | { kind: "own"; page: OwnFunction };

const same = (a: string, b: string): boolean => a.trimEnd() === b.trimEnd();

/**
 * The page a hover is, among the records the engine gave for the word under the pointer. The
 * server's hover on a function is its page under its name alone and without the notes beside
 * it; on a function of the project's own, that function's page. None where the hover is
 * the page of none of them.
 */
export function pageIn(hover: string, records: readonly (HelpRecord | null)[]): Hovered | null {
  for (const record of records) {
    if (record === null) continue;
    if (record.kind === "function") {
      const alone = written({ ...record, page: { ...record.page, on: null }, notes: [] });
      if (same(hover, alone)) return { kind: "function", page: record.page };
    } else if (record.kind === "project") {
      for (const one of record.page.functions) {
        const alone = written({ ...record, page: { functions: [one] }, notes: [] });
        if (same(hover, alone)) return { kind: "own", page: one };
      }
    }
  }
  return null;
}

/**
 * What its page says a function matches in R and Stata: the sentence that page's **From R
 * and Stata** begins with, where it names any; else `null`.
 */
export function equivalentsIn(page: FunctionParts): string | null {
  const names = page.coming_from?.equivalent ?? null;
  return names === null ? null : `Equivalents: ${names}.`;
}

/**
 * What the engine's index says a function matches, written as a page writes it, for a function
 * whose page has no such sentence (`reg`, until Zeff 0.10.0, from which every page has it): the
 * names the catalogue gives it, R's and then Stata's, each as the index shows it. The names a
 * page merely mentions in its examples are left out. `null` where the catalogue names none.
 */
export function equivalentsOf(names: readonly ForeignName[]): string | null {
  const of = (which: ForeignName["of"]) => [
    ...new Set(
      names.filter((one) => one.from === "catalogue" && one.of === which).map((one) => one.shown),
    ),
  ];
  const parts = [
    ...(of("R").length > 0 ? [`R ${of("R").join(", ")}`] : []),
    ...(of("Stata").length > 0 ? [`Stata ${of("Stata").join(", ")}`] : []),
  ];
  return parts.length === 0 ? null : `Equivalents: ${parts.join("; ")}.`;
}

/**
 * The card of the function a hover is the page of. `names` are the R and Stata names the
 * engine's index gives the function, where the window has them.
 */
export function cardOf(found: Hovered, names: readonly ForeignName[] = []): Card {
  if (found.kind === "own") {
    const { name, summary, usage } = found.page;
    return { name, does: summary, usage, equivalents: null };
  }
  const { name, summary, usage } = found.page;
  return {
    name,
    does: summary,
    usage,
    equivalents: equivalentsIn(found.page) ?? equivalentsOf(names),
  };
}

/** What the card shows: a function's card, and anything else as the server said it. */
export function shownFor(
  hover: string,
  records: readonly (HelpRecord | null)[],
  index: HelpIndex | null = null,
): Shown {
  const found = pageIn(hover, records);
  if (found === null) return { kind: "words", text: hover };
  const names = found.kind === "function" ? namesFor(index, found.page) : [];
  return { kind: "function", card: cardOf(found, names) };
}

/**
 * The R and Stata names the engine's index gives a function: the one of its name in its
 * package, and where the name has two functions there, the one called on what the page is.
 */
export function namesFor(index: HelpIndex | null, page: FunctionParts): ForeignName[] {
  if (index === null) return [];
  const named = index.packages
    .filter((each) => each.name === page.package)
    .flatMap((each) => each.functions)
    .filter((one) => one.name === page.name);
  const one =
    named.length === 1
      ? named[0]
      : named.find((each) => page.on === null || each.called === page.on);
  return one?.names ?? [];
}

/**
 * The word a range of a script holds, on one line: what the server's hover says it is of,
 * `reg`, or with its namespace `dist.normal`. Empty where the range is not within a line.
 */
export function wordIn(
  text: string,
  range: { start: { line: number; character: number }; end: { line: number; character: number } },
): string {
  if (range.start.line !== range.end.line) return "";
  const line = text.split("\n")[range.start.line] ?? "";
  return line.slice(range.start.character, range.end.character);
}
