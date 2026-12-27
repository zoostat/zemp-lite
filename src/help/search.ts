// What the search of the Help place finds, and in what order (release 0.2.3, step 6; the row
// of 0.2.3; open decision #211, part 4, and the owner's answer to question 1). It runs in the
// browser, on what the engine has given (the index of the help and the codes by family) and
// on the pages of Using Zemp Lite: no request leaves the page.
//
// From the second letter typed, every match, best first, in the order #211 sets:
//
//   1. a name typed exactly (a function's, a package's, a dataset's, a code, a page's title,
//      a method's, a page of the language's, or a word of the language it is found by);
//   2. a name beginning with what is typed;
//   3. a word beginning with it: of a name (`test` in `t_test`), then of a title or a one-line
//      description;
//   4. an R or a Stata name: one typed exactly, then one beginning with it (`lm`, `t.test`);
//   5. a code begun (`W02`);
//   6. from the fourth letter, a name one key's slip away (`regg`), where no name, the
//      engine's or R's or Stata's, was typed exactly.
//
// Until release 0.5 a search gave eight at the most. From its step 14 (open decision #387,
// point 2) it gives them all, since the list says how many there are of each kind. The first
// eight are the ones it gave before: where the words of one lines, which are the commonest
// match and the weakest, would fill them, they give up two places at the most to R and Stata
// names typed exactly, so that `table` still finds `tabulate` (R's `table()`) near the top.
// What gave up its place, and every match after the eighth, follows in the order of the rules.
//
// A match is entered once, by the best rule that finds it. Within a rule the order is fixed,
// so the same letters always give the same list: by the name, as a dictionary has it, and
// for one name by its kind (a function before the package of its name); the functions of one
// name (#215) by their package, in the engine's order of its packages, which is by tier:
// `plot` of a frame and of a result, of the package `plot`, before `plot` of a causal graph,
// of `identify` (release 0.4, step 2). Among the functions
// an R or a Stata name finds, the one that has it earlier among its names comes first: `lm`
// is the first name of `reg`, and the fifth of `anova`, which R writes `anova(lm())`. Where nothing is
// found the answer is a sentence and the nearest names, never an empty list.
import type {
  CodeFamily,
  ForeignName,
  HelpIndex,
  LanguageIndex,
  MethodsIndex,
} from "../engine/messages";
import { formsOf, severalOf } from "./forms";
import { untitled, type Stop } from "./history";

/** What a match is. */
export type Kind = "function" | "package" | "dataset" | "code" | "page" | "method" | "language";

/** The first places of the list, the ones seen without scrolling, which two rules share out. */
export const FIRST = 8;
/** The letters from which a search answers. */
export const LEAST = 2;
/** The letters from which a slip of one key is forgiven. */
export const SLIP_FROM = 4;
/** The most names offered where nothing is found. */
export const NEAREST = 3;
/** The places of the eight kept for R and Stata names typed exactly, where one lines would fill them. */
export const KEPT_FOREIGN = 2;

/** A page of Using Zemp Lite, for the search: its title, its one line, and where it is. */
export interface OwnPage {
  title: string;
  words: string;
  to: Stop;
}

/**
 * Something the search can find: its kind, its name, its one line, where it is; for a
 * function, the packages that have it and the R and Stata names it answers to.
 */
export interface Entry {
  kind: Kind;
  name: string;
  words: string;
  to: Stop;
  packages: string[];
  foreign: ForeignName[];
  /** Which function of its name it is, where the name has two: "of a frame" (#215). */
  of?: string;
  /** For a function: its package's place among the engine's packages, counted from 0. */
  place?: number;
  /** How it is written: a function's usage, a method's call. */
  usage?: string;
  /**
   * For a page of the language: the words of the language it is found by (`NA`, `for`), each
   * found as its name is, typed exactly or begun.
   */
  aliases?: string[];
}

/** The rule by which a match was found, in the order of #211. */
export type Rule = "exact" | "begins" | "part" | "words" | "foreign" | "code" | "slip";

/**
 * A match: what it is, and why it matched. `why` is said to the reader where the match is
 * not by the name itself: the R or Stata name as its source writes it ("R lm()"), or the
 * name the slip was taken for. `word` is the word of the name or of the one line that begins
 * with what was typed, for the list to mark.
 */
export interface Match extends Entry {
  rule: Rule;
  why: string | null;
  word: string | null;
}

/** What a search gives: its matches, or, where there are none, a sentence and the nearest names. */
export interface Found {
  /** What was searched for, as `asTyped` reads what was typed. */
  typed: string;
  matches: Match[];
  nothing: { sentence: string; nearest: Entry[] } | null;
}

/**
 * The kinds the list is narrowed by, as #387 words them, each with the kinds of match it
 * holds. A package and a dataset stand under Functions, as they do in Help itself, where the
 * datasets are a package's page under **Functions**. The app's own pages are no part of the
 * engine's reference, and have a word of their own, shown where one of them is found.
 */
export const GROUPS = [
  { key: "functions", words: "Functions", holds: ["function", "package", "dataset"] },
  { key: "methods", words: "Methods", holds: ["method"] },
  { key: "messages", words: "Messages", holds: ["code"] },
  { key: "language", words: "Language", holds: ["language"] },
  { key: "using", words: "Using Zemp Lite", holds: ["page"] },
] as const satisfies readonly { key: string; words: string; holds: readonly Kind[] }[];
export type GroupKey = "all" | (typeof GROUPS)[number]["key"];

/** A kind as the list offers it: its word, and how many of the matches are of it. */
export interface Counted {
  key: GroupKey;
  words: string;
  count: number;
}

/** The matches of one kind, in the order they stand; `all` is every match. */
export function ofGroup<One extends { kind: Kind }>(matches: One[], key: GroupKey): One[] {
  const group = GROUPS.find((one) => one.key === key);
  if (group === undefined) return matches;
  const holds: readonly Kind[] = group.holds;
  return matches.filter((one) => holds.includes(one.kind));
}

/** All, and each kind, with its count. The counts of the kinds add up to that of All. */
export function countsOf(matches: { kind: Kind }[]): Counted[] {
  return [
    { key: "all" as const, words: "All", count: matches.length },
    ...GROUPS.map((one) => ({
      key: one.key,
      words: one.words,
      count: ofGroup(matches, one.key).length,
    })).filter((one) => one.key !== "using" || one.count > 0),
  ];
}

const KINDS: Kind[] = ["function", "package", "dataset", "code", "page", "method", "language"];
/** The kinds whose names are titles, in words: no slip of a key is forgiven in them. */
const TITLED: Kind[] = ["page", "method", "language"];
const lower = (text: string) => text.toLowerCase();

/**
 * The order within a rule: by the name as a dictionary has it, then by kind; two functions
 * of one name (#215) by their package, in the engine's order of its packages (by its name
 * where an entry does not say its place), then by what each is called on.
 */
function byName(a: Entry, b: Entry): number {
  const [x, y] = [lower(a.name), lower(b.name)];
  if (x !== y) return x < y ? -1 : 1;
  if (a.name !== b.name) return a.name < b.name ? -1 : 1;
  if (a.kind !== b.kind) return KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind);
  if (a.place !== undefined && b.place !== undefined && a.place !== b.place) {
    return a.place - b.place;
  }
  const [p, q] = [a.packages.join(" "), b.packages.join(" ")];
  if (p !== q) return p < q ? -1 : 1;
  const [f, g] = [a.of ?? "", b.of ?? ""];
  return f === g ? 0 : f < g ? -1 : 1;
}

/**
 * Everything the search looks through, from the index, the codes and the app's own pages.
 * Every function is an entry: a name with two functions (#215) is two, each with its own
 * line, its own R and Stata names, the words that say which it is, and its own page.
 */
export function entriesOf(
  index: HelpIndex | null,
  families: CodeFamily[] | null,
  pages: OwnPage[] = [],
  methods: MethodsIndex | null = null,
  language: LanguageIndex | null = null,
): Entry[] {
  const entries: Entry[] = [];
  const several = severalOf(index);
  for (const [place, one] of (index?.packages ?? []).entries()) {
    for (const f of one.functions) {
      const form = several.has(f.name)
        ? formsOf(index, f.name).find(
            (each) => each.form.package === one.name && each.function === f,
          )
        : undefined;
      entries.push({
        kind: "function",
        name: f.name,
        words: f.summary,
        to:
          form === undefined
            ? { kind: "name", name: f.name }
            : { kind: "name", name: f.name, form: form.form },
        packages: [one.name],
        foreign: [...f.names],
        ...(form === undefined ? {} : { of: form.words }),
        place,
        usage: f.usage,
      });
    }
    const count = one.functions.length;
    entries.push({
      kind: "package",
      name: one.name,
      words: `${count} ${count === 1 ? "function" : "functions"}`,
      to: { kind: "package", name: one.name },
      packages: [],
      foreign: [],
    });
  }
  for (const d of index?.datasets ?? []) {
    entries.push({
      kind: "dataset",
      name: d.name,
      words: d.summary,
      to: { kind: "name", name: d.name },
      packages: [],
      foreign: [],
    });
  }
  for (const family of families ?? []) {
    for (const one of family.codes) {
      entries.push({
        kind: "code",
        name: one.code,
        words: one.title,
        to: { kind: "code", code: one.code },
        packages: [],
        foreign: [],
      });
    }
  }
  for (const page of pages) {
    entries.push({
      kind: "page",
      name: page.title,
      words: page.words,
      to: page.to,
      packages: [],
      foreign: [],
    });
  }
  // The methods and the pages of the language (release 0.4, step 4): by their titles, their
  // one lines, and for the language the words it is found by; the backticks of a title or a
  // line, which set code apart, are no part of what is searched or shown.
  for (const topic of methods?.topics ?? []) {
    for (const one of topic.methods) {
      entries.push({
        kind: "method",
        name: untitled(one.name),
        words: untitled(one.summary),
        to: { kind: "method", name: one.name },
        packages: [],
        foreign: [],
        usage: one.call,
      });
    }
  }
  for (const one of language?.pages ?? []) {
    entries.push({
      kind: "language",
      name: untitled(one.name),
      words: untitled(one.summary),
      to: { kind: "language", name: one.name },
      packages: [],
      foreign: [],
      aliases: one.words,
    });
  }
  return entries;
}

/** What was typed, as it is searched for: without the space around it, a call's brackets, or capitals. */
export function asTyped(typed: string): string {
  return lower(typed.trim().replace(/\(\)?$/, ""));
}

/** The words of a text: runs of letters and digits, in order. */
const wordsOf = (text: string) => text.match(/[\p{L}\p{N}]+/gu) ?? [];

/** The first word of a text that begins with what was typed, or none. */
function wordBeginning(text: string, typed: string): string | null {
  return wordsOf(text).find((word) => lower(word).startsWith(typed)) ?? null;
}

/**
 * The parts of a name after its first: `test` of `t_test`, `normal` of `dist.normal`. A page's
 * title has its words after the first; a code has none.
 */
function partBeginning(entry: Entry, typed: string): string | null {
  if (entry.kind === "code") return null;
  const [, ...rest] = wordsOf(entry.name.replaceAll("_", " "));
  return rest.find((part) => lower(part).startsWith(typed)) ?? null;
}

/** How an R or a Stata name is typed: its name, or as its source writes it, without brackets. */
const spellings = (name: ForeignName) => [lower(name.name), lower(name.shown.replace(/\(\)$/, ""))];

/**
 * The R or Stata name of an entry that is what was typed, or that begins with it; which it
 * is, and where it stands among the entry's names.
 */
function foreignMatch(
  entry: Entry,
  typed: string,
): { name: ForeignName; exact: boolean; at: number } | null {
  let begun: { name: ForeignName; exact: boolean; at: number } | null = null;
  for (const [at, name] of entry.foreign.entries()) {
    const all = spellings(name);
    if (all.includes(typed)) return { name, exact: true, at };
    if (begun === null && all.some((one) => one.startsWith(typed))) {
      begun = { name, exact: false, at };
    }
  }
  return begun;
}

/**
 * How many slips of one key lie between two texts, up to `most`: a letter wrong, missing or
 * added, or two neighbours changed over (Damerau's and Levenshtein's measure). More than
 * `most` is given as `most + 1`.
 */
export function slips(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, at) => at);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    let least = i;
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let cost = Math.min(
        (row[j] ?? 0) + 1,
        (next[j - 1] ?? 0) + 1,
        (row[j - 1] ?? 0) + (same ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cost = Math.min(cost, (before[j - 2] ?? 0) + 1);
      }
      next.push(cost);
      least = Math.min(least, cost);
    }
    if (least > most) return most + 1;
    before = row;
    row = next;
  }
  return Math.min(row[b.length] ?? most + 1, most + 1);
}

/** What is said of an R or a Stata name that matched: "R lm()", "Stata regress". */
const said = (name: ForeignName) => `${name.of} ${name.shown}`;

/**
 * Search the entries for what was typed. Fewer than two letters find nothing and say
 * nothing: the list is not yet open.
 */
export function search(entries: Entry[], asked: string): Found {
  const typed = asTyped(asked);
  if ([...typed].length < LEAST) return { typed, matches: [], nothing: null };

  // Each rule's matches, in the fixed order; an entry is taken by the first rule that finds it.
  const rules: Rule[] = ["exact", "begins", "part", "words", "foreign", "foreign", "code", "slip"];
  const found: Match[][] = rules.map(() => []);
  const forgiving = [...typed].length >= SLIP_FROM;
  /** Where the R or Stata name that matched stands among each match's names. */
  const standing = new Map<Match, number>();
  for (const entry of [...entries].sort(byName)) {
    const name = lower(entry.name);
    const match = (at: number, why: string | null, word: string | null): Match => {
      const made: Match = { ...entry, rule: rules[at] ?? "exact", why, word };
      found[at]?.push(made);
      return made;
    };
    const aliases = (entry.aliases ?? []).map(lower);
    if (name === typed || aliases.includes(typed)) {
      match(0, null, null);
      continue;
    }
    if (name.startsWith(typed) || aliases.some((one) => one.startsWith(typed))) {
      // A code begun is found by its own rule, after the R and Stata names.
      match(entry.kind === "code" ? 6 : 1, null, null);
      continue;
    }
    const part = partBeginning(entry, typed);
    if (part !== null) {
      match(2, null, part);
      continue;
    }
    const word = wordBeginning(entry.words, typed);
    if (word !== null) {
      match(3, null, word);
      continue;
    }
    const foreign = foreignMatch(entry, typed);
    if (foreign !== null) {
      standing.set(match(foreign.exact ? 4 : 5, said(foreign.name), null), foreign.at);
      continue;
    }
    if (forgiving && !TITLED.includes(entry.kind) && slips(name, typed, 1) === 1) {
      match(7, null, null);
    }
  }
  // The functions an R or a Stata name finds: first the one that has it earlier among its names.
  for (const at of [4, 5]) {
    found[at]?.sort((a, b) => (standing.get(a) ?? 0) - (standing.get(b) ?? 0) || byName(a, b));
  }
  // A name typed exactly, the engine's or R's or Stata's, is no slip of the keyboard: nothing
  // one key away is offered beside it (`ttest` is Stata's, not `test` mistyped).
  if ((found[0]?.length ?? 0) > 0 || (found[4]?.length ?? 0) > 0) found[7] = [];
  // The words of one lines give up places to R and Stata names typed exactly (see above).
  const [exact = [], begins = [], part = [], words = [], known = [], ...rest] = found;
  const names = [...exact, ...begins, ...part];
  const kept = Math.min(known.length, KEPT_FOREIGN);
  const room = Math.max(0, FIRST - names.length - kept);
  // Where the one lines do not fill the first eight, nothing gives up a place, and the order
  // is the order of the rules throughout.
  const matches =
    words.length <= room
      ? [...names, ...words, ...known, ...rest.flat()]
      : [
          ...names,
          ...words.slice(0, room),
          ...known.slice(0, kept),
          ...words.slice(room),
          ...known.slice(kept),
          ...rest.flat(),
        ];
  if (matches.length > 0) return { typed, matches, nothing: null };

  // Nothing: the nearest names, by how few slips away they are, nearer first. A short word
  // is near too many names: one slip for up to four letters, two from the fifth.
  const most = [...typed].length >= 5 ? 2 : 1;
  const nearest = entries
    .filter((entry) => !TITLED.includes(entry.kind) && entry.kind !== "code")
    .map((entry) => ({ entry, away: slips(lower(entry.name), typed, most) }))
    .filter((one) => one.away <= most)
    .sort((a, b) => a.away - b.away || byName(a.entry, b.entry))
    .slice(0, NEAREST)
    .map((one) => one.entry);
  return {
    typed,
    matches: [],
    nothing: {
      sentence:
        nearest.length > 0
          ? `Nothing here is called or described by “${asked.trim()}”. The nearest names:`
          : `Nothing here is called or described by “${asked.trim()}”. Try a function's name, a word of what it does, an R or a Stata name, or a code.`,
      nearest,
    },
  };
}
