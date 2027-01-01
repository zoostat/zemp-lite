// What the list of completions offers, and in what order (release 0.3.2, step 6; open
// decision #262). The names are the engine's: its language server says what may stand at a
// place (the variables of the frame, the values of a fixed list, the names of a call's
// arguments, the script's bindings, the functions), and never a function the engine does not
// have. What is decided here is which of them come first and which are found by what was
// typed:
//
// - at the start of a statement: the script's own bindings, then the functions that begin an
//   analysis (`dataset`, `import`, `frame`), then the rest;
// - after `x.`: what may be written after a value of the type of `x`, the methods the script
//   already calls first;
// - inside a call: the frame's variables in the frame's order, the values of a fixed list,
//   then the call's argument names; with nothing typed, those alone;
// - inside a causal graph's block, where no function may stand: the graph's own nodes, and at
//   the start of a line the block's two words, `latent` and `selected`; these the app reads
//   from the script, the engine offering nothing of the block (release 0.4, step 3);
// - within each: names beginning with what was typed, then names whose words begin so (`ft`
//   finds `fisher_test`), then names used recently, then A to Z.
import type { CompletionItem } from "../app/workspace-state.svelte";
import type { Suggest } from "../theme/editing";
import type { InGraph } from "./zeff";

/** Where the list is asked for: after a dot, inside a call's brackets, or anywhere else. */
export type Place = "dot" | "call" | "start";

/** The one word a row says of its name. */
export type Kind =
  | "variable"
  | "binding"
  | "function"
  | "method"
  | "option"
  | "value"
  | "field"
  | "dataset"
  | "template"
  | "keyword"
  | "node";

/** What has been used: taken from the list in this visit, and called in the script. */
export interface Uses {
  /** Names taken from the list, the latest first. */
  accepted: readonly string[];
  /** Names the script calls: every one, and those written after a dot. */
  called: ReadonlySet<string>;
}

/** One row of the list. */
export interface Row {
  item: CompletionItem;
  /** The name as shown. */
  name: string;
  kind: Kind;
  /** The letters of the name that were typed, as pairs of from and to. */
  match: number[];
}

// The protocol's kinds, as the engine's language server sends them: 2 a method, 3 a function,
// 5 a field of a record or a variable of a frame, 6 a binding, 10 an argument's name, 12 a
// shipped dataset, 15 a template, 20 a value of a fixed list.
const PART = 5;
const BINDING = 6;
const ARGUMENT = 10;
const DATASET = 12;
const TEMPLATE = 15;
const VALUE = 20;
// And two the app gives itself, in a graph's block: 14 a word of the block, 18 a node.
const KEYWORD = 14;
const NODE = 18;

/** What the panel says of the two words of a graph's block (Language Reference, section 7.3). */
const GRAPH_WORDS: Record<string, string> = {
  latent: "Declares the nodes that are not observed. They are never proposed for adjustment.",
  selected:
    "Declares the nodes the data are conditioned on by design (only employed workers observed, only surviving firms). They are treated as conditioned in every criterion, and never proposed for adjustment.",
};

/**
 * What may be written at a place inside a graph's block, as rows of the engine's kind: the
 * graph's nodes, in the order first written, then, at the start of a line, its two words.
 */
export function graphItems(graph: InGraph): CompletionItem[] {
  const nodes = graph.nodes.map((label) => ({ label, kind: NODE }));
  if (!graph.lineStart) return nodes;
  const words = Object.entries(GRAPH_WORDS).map(([label, documentation]) => ({
    label,
    kind: KEYWORD,
    detail: `${label} a, b`,
    documentation,
  }));
  return [...nodes, ...words];
}

/** The functions that begin an analysis, in the order they are offered. */
export const STARTERS: readonly string[] = ["dataset", "import", "frame"];

// The tiers, the first shown first.
const FIRST = 0; // a frame's variables, a record's fields, the shipped datasets
const VALUES = 1;
const OPTIONS = 2;
const BINDINGS = 3;
const BEGIN = 4;
const REST = 5;
const TEMPLATES = 9;

/** Whether the engine's answer is of a place inside a call: it names variables, values or arguments. */
export function inCall(items: readonly CompletionItem[]): boolean {
  return items.some(
    (item) =>
      item.kind === PART || item.kind === ARGUMENT || item.kind === DATASET || item.kind === VALUE,
  );
}

/** The word a row says of an item, at a place. */
export function kindOf(item: CompletionItem, place: Place): Kind {
  switch (item.kind) {
    case PART:
      return place === "dot" ? "field" : "variable";
    case BINDING:
      return "binding";
    case ARGUMENT:
      return "option";
    case DATASET:
      return "dataset";
    case TEMPLATE:
      return "template";
    case VALUE:
      return "value";
    case KEYWORD:
      return "keyword";
    case NODE:
      return "node";
    default:
      return place === "dot" ? "method" : "function";
  }
}

function tierOf(item: CompletionItem, place: Place): number {
  switch (item.kind) {
    case TEMPLATE:
      return TEMPLATES;
    case PART:
    case DATASET:
    case NODE:
      return FIRST;
    case VALUE:
    case KEYWORD:
      return VALUES;
    case ARGUMENT:
      return OPTIONS;
    case BINDING:
      return BINDINGS;
    default:
      return place !== "dot" && STARTERS.includes(item.label) ? BEGIN : REST;
  }
}

/** The words of a name, each with where it begins: `fisher_test` is `fisher` and `test`. */
function wordsOf(name: string): { text: string; at: number }[] {
  const words: { text: string; at: number }[] = [];
  let at = 0;
  for (const text of name.split(/[_.]/)) {
    if (text !== "") words.push({ text, at });
    at += text.length + 1;
  }
  return words;
}

/**
 * How a name is found by what was typed, capitals and small letters told apart as the engine
 * tells them: 0 where it begins with it, 1 where its words begin with its pieces in turn
 * (`ft` and `fit` find `fisher_test`); with the letters found, as pairs of from and to. `null`
 * where it is not found.
 */
export function found(name: string, typed: string): { how: 0 | 1; at: number[] } | null {
  if (typed === "") return { how: 0, at: [] };
  if (name.startsWith(typed)) return { how: 0, at: [0, typed.length] };
  const words = wordsOf(name);
  if (words.length < 2) return null;
  const fit = (word: number, from: number): number[] | null => {
    if (from === typed.length) return [];
    const here = words[word];
    if (here === undefined) return null;
    // The longest piece first, so that the letters marked are the most a word takes.
    for (let size = Math.min(here.text.length, typed.length - from); size >= 1; size -= 1) {
      if (!here.text.startsWith(typed.slice(from, from + size))) continue;
      const rest = fit(word + 1, from + size);
      if (rest !== null) return [here.at, here.at + size, ...rest];
    }
    return null;
  };
  const at = fit(0, 0);
  return at === null ? null : { how: 1, at };
}

/** The names a script calls, comments left out: all of them, and those written after a dot. */
export function calledIn(text: string): { all: Set<string>; methods: Set<string> } {
  const all = new Set<string>();
  const methods = new Set<string>();
  const code = text.replace(/\/\/[^\n]*/g, "");
  for (const one of code.matchAll(/(\.\s*)?([\p{L}_][\p{L}\p{N}_]*)\s*\(/gu)) {
    const name = one[2] as string;
    all.add(name);
    if (one[1] !== undefined) methods.add(name);
  }
  return { all, methods };
}

/**
 * The rows of the list for what the engine offers at a place, with what was typed of the
 * word: those found by it, in the order the list shows them.
 */
export function ordered(
  items: readonly CompletionItem[],
  typed: string,
  place: Place,
  uses: Uses,
): Row[] {
  interface Ranked {
    row: Row;
    tier: number;
    how: number;
    used: number;
    order: number;
  }
  const ranked: Ranked[] = [];
  items.forEach((item, order) => {
    const tier = tierOf(item, place);
    // A template is found by its word, and shown by its name.
    const name = item.label;
    const by = item.kind === TEMPLATE ? (item.filterText ?? item.label) : name;
    const match = found(by, typed);
    if (match === null) return;
    // Names used recently come first among the functions and the methods: those taken from
    // the list in this visit, the latest first, then those the script already calls.
    let used = 0;
    if (tier === REST) {
      const taken = uses.accepted.indexOf(name);
      used = taken >= 0 ? taken : uses.called.has(name) ? 1_000 : 1_000_000;
    }
    ranked.push({
      row: {
        item,
        name,
        kind: kindOf(item, place),
        match: item.kind === TEMPLATE ? [] : match.at,
      },
      tier,
      how: match.how,
      used,
      order: tier === BEGIN ? STARTERS.indexOf(name) : order,
    });
  });
  // With nothing typed inside a call, what the call asks for is the whole list: the
  // variables, the values and the argument names; and the script's own names where the
  // place takes no variable.
  let kept = ranked;
  if (typed === "" && place === "call") {
    const variables = ranked.some((one) => one.tier === FIRST);
    const asked = ranked.filter(
      (one) => one.tier <= OPTIONS || (one.tier === BINDINGS && !variables),
    );
    if (asked.some((one) => one.tier <= OPTIONS)) kept = asked;
  }
  // By the letters, as the engine orders names: its own order for a frame's variables, a
  // list's values and a call's arguments, which are in the order they are written.
  const byName = (tier: number) => tier === BINDINGS || tier === REST;
  // A name written whole is the first, where taking it writes nothing more: ↵ is then a new
  // line (`written`), and never another name that begins as it does (release 0.5, step 38).
  const whole = (one: Ranked) =>
    typed !== "" && one.row.name === typed && (one.tier <= VALUES || one.tier === BINDINGS) ? 0 : 1;
  kept.sort(
    (a, b) =>
      whole(a) - whole(b) ||
      a.tier - b.tier ||
      a.how - b.how ||
      a.used - b.used ||
      (byName(a.tier)
        ? a.row.name < b.row.name
          ? -1
          : a.row.name > b.row.name
            ? 1
            : a.order - b.order
        : a.order - b.order),
  );
  // A name is offered once in each kind.
  const seen = new Set<string>();
  return kept
    .filter((one) => {
      const key = `${one.row.kind} ${one.row.name}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((one) => one.row);
}

/**
 * Whether the list opens by itself at a place (it always opens on ⌃Space): after one letter of
 * a name (the pause before it is the list's own, `completion.ts`); and with none, only after a
 * dot, or after the name of an argument that has a fixed list of values (`values`: `se:`).
 * Never after an opening bracket, a comma or a space alone, so that ↵ there is a new line (open
 * decision #404, point 2). The reader may choose otherwise in Settings (`suggest`): only on
 * ⌃Space, where it opens by itself only after a dot (open decision #300, point 3); or after
 * three letters of a name, and with none as it does otherwise (#404, point 7).
 */
export function opens(
  typed: string,
  place: Place,
  values: boolean,
  suggest: Suggest = "typing",
): boolean {
  if (place === "dot") return true;
  if (suggest === "key") return false;
  return values || [...typed].length >= (suggest === "three" ? 3 : 1);
}

/** What is written before a name that is being made, and so is none of those there are. */
const MAKING = /(?:^|[^\p{L}\p{N}_])(?:let|for|fn)[ \t]+$/u;

/** Whether the word after `before`, the line as far as the word, is the name of something new. */
export const isNewName = (before: string): boolean => MAKING.test(before);

/** Whether the place is after the name of an argument whose values are a fixed list. */
export const atValues = (before: string, items: readonly CompletionItem[]): boolean =>
  /[\p{L}\p{N}_]\s*:\s*$/u.test(before) && items.some((item) => item.kind === VALUE);

// What follows is the list's look and what taking a name writes (release 0.3.2, step 7; open
// decision #262, as amended on 1 December 2026 from the mockup).

/** The word a row shows at its right end: its kind, and for a variable its type with it. */
export function wordOf(row: Row): string {
  const type = row.item.detail ?? "";
  return (row.kind === "variable" || row.kind === "field") && type !== ""
    ? `${row.kind}, ${type}`
    : row.kind;
}

const counted = (n: number, one: string): string => `${n} ${n === 1 ? one : `${one}s`}`;

/** What a kind is called where the rows are counted: a binding is one of the script's names. */
const COUNTED: Record<Kind, string> = {
  variable: "variable",
  binding: "name",
  function: "function",
  method: "method",
  option: "option",
  value: "value",
  field: "field",
  dataset: "dataset",
  template: "template",
  keyword: "keyword",
  node: "node",
};

/**
 * The line at the list's foot: how many names are found. After a dot, how many methods; and
 * where letters have narrowed them, how many match the letters and how many there are in all
 * (`3 match "va", 70 methods in all`), so that the first count is not read as how many of the
 * list are shown. Inside a call with nothing typed, each kind in turn (`13 variables, then 7
 * options`); anywhere else, `9 names`. `all` is how many rows the place has with nothing typed:
 * after a dot, how many methods, a record's fields left out.
 */
export function footOf(rows: readonly Row[], typed: string, place: Place, all: number): string {
  if (place === "dot") {
    const fields = rows.filter((row) => row.kind === "field").length;
    const methods = rows.length - fields;
    const some =
      typed === "" || all === methods
        ? counted(methods, "method")
        : `${methods} ${methods === 1 ? "matches" : "match"} "${typed}", ${counted(all, "method")} in all`;
    if (fields === 0) return some;
    return methods === 0 ? counted(fields, "field") : `${counted(fields, "field")}, then ${some}`;
  }
  if (place === "call" && typed === "") {
    const groups: { kind: Kind; n: number }[] = [];
    for (const row of rows) {
      const last = groups[groups.length - 1];
      if (last !== undefined && last.kind === row.kind) last.n += 1;
      else groups.push({ kind: row.kind, n: 1 });
    }
    return groups.map((group) => counted(group.n, COUNTED[group.kind])).join(", then ");
  }
  return counted(rows.length, "name");
}

/**
 * What taking a row writes in place of the word, and where the cursor then stands, counted
 * from the word's start. A function or a method comes with its brackets and the cursor inside
 * them (`pair`: the brackets are to be written as a pair typed by hand is, so that the closing
 * one is stepped over); one that takes nothing comes with both and the cursor after them; one
 * written before a bracket already there comes alone, the cursor inside that bracket. Anything
 * else is written as the engine gives it: a variable or a value alone, an argument as `name: `.
 */
export function writtenBy(
  row: Row,
  after: string,
): { insert: string; cursor: number; pair: boolean } {
  const given = row.item.textEdit?.newText ?? row.name;
  if (row.kind !== "function" && row.kind !== "method") {
    return { insert: given, cursor: given.length, pair: false };
  }
  if (after.startsWith("(")) return { insert: given, cursor: given.length + 1, pair: false };
  // Its usage ends `()` where it takes nothing: `data.n_rows()`, `PI()`.
  if ((row.item.detail ?? "").endsWith("()")) {
    return { insert: `${given}()`, cursor: given.length + 2, pair: false };
  }
  return { insert: given, cursor: given.length, pair: true };
}

/** Whether a row taken over the word `typed` would leave the line as it is. */
export function written(row: Row, typed: string): boolean {
  if (row.kind === "function" || row.kind === "method") return false;
  return writtenBy(row, "").insert === typed;
}

/** What the panel beside the list says of the row that is marked. */
export interface Told {
  /** Its first line, in the code's face: a usage, a name, `se: robust`. */
  head: string;
  /** One or two sentences, in which a stretch between backticks is code. */
  says: string;
  /** What is known of it, each with its name: `Type`, `Size`, `Missing`. */
  facts: [string, string][];
  /** Statements shown as they would be written: a template's. */
  code: string;
}

/** What the script and its last run know of the names a panel speaks of. */
export interface About {
  /** The frame the call at the place is on, where it is a name of the script: `wages`. */
  frame: string | null;
  /** The line a name is bound on, counted from 1, above the place. */
  boundOn: (name: string) => number | null;
  /** What the note beside the statement that binds a name says after a run: `Frame 18,412 × 11`. */
  note: (name: string) => string | null;
}

/** The rows and the variables a note names, `Frame 18,412 × 11`. */
function sizeIn(note: string | null): { rows: string; variables: string } | null {
  const found = /([\d,]+) × ([\d,]+)/.exec(note ?? "");
  return found === null ? null : { rows: found[1] as string, variables: found[2] as string };
}

const whole = (written: string): number => Number(written.replace(/,/g, ""));
const withCommas = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** What the panel says of a row. */
export function toldOf(row: Row, about: About): Told {
  const detail = row.item.detail ?? "";
  const said = row.item.documentation ?? "";
  const told: Told = { head: row.name, says: said, facts: [], code: "" };
  switch (row.kind) {
    case "function":
    case "method":
      return { ...told, head: detail === "" ? row.name : detail };
    case "binding": {
      const line = about.boundOn(row.name);
      const size = sizeIn(about.note(row.name));
      return {
        ...told,
        says:
          line === null
            ? "A name of this script."
            : `A binding of this script, made on line ${line}.`,
        facts: [
          ...(detail === "" ? [] : [["Type", detail] as [string, string]]),
          ...(size === null || detail !== "Frame"
            ? []
            : [["Size", `${size.rows} rows × ${size.variables} variables`] as [string, string]]),
        ],
      };
    }
    case "variable": {
      // The engine says of a variable, in one line: its label, its count of missing values,
      // and whether they are the last run's.
      const lastRun = /(^|, )from last run$/.test(said);
      const rest = said.replace(/(^|, )from last run$/, "");
      const missing = /(^|, )([\d,]+) missing$/.exec(rest);
      const label = rest.replace(/(^|, )[\d,]+ missing$/, "");
      const size = about.frame === null ? null : sizeIn(about.note(about.frame));
      const facts: [string, string][] = [];
      if (label !== "") facts.push(["Label", label]);
      if (detail !== "") facts.push(["Type", detail]);
      if (missing !== null) {
        const gone = missing[2] as string;
        // Present where the frame's rows are known from the same run as the count.
        if (size !== null && lastRun && whole(size.rows) >= whole(gone)) {
          facts.push(["Present", withCommas(whole(size.rows) - whole(gone))]);
        }
        facts.push(["Missing", gone]);
      }
      const of = about.frame === null ? "the frame" : `\`${about.frame}\``;
      return {
        ...told,
        says: `A variable of ${of}${lastRun ? ", as the last run left it" : ""}.`,
        facts,
      };
    }
    case "field":
      return {
        ...told,
        says: "A field of the record.",
        facts: detail === "" ? [] : [["Type", detail]],
      };
    case "value": {
      // The engine names the argument and its list: `se: classical | robust = classical`.
      const argument = /^([\p{L}_][\p{L}\p{N}_]*):/u.exec(detail)?.[1];
      const usual = / = (\S+)$/.exec(detail)?.[1];
      return {
        ...told,
        head: argument === undefined ? row.name : `${argument}: ${row.name}`,
        facts: usual === undefined ? [] : [["Default", usual]],
      };
    }
    case "option":
      return { ...told, head: detail === "" ? row.name : `${row.name}: ${detail}` };
    case "dataset":
      return { ...told, facts: detail === "" ? [] : [["Size", detail]] };
    case "template":
      return { ...told, says: detail, code: row.item.textEdit?.newText ?? "" };
    case "keyword":
      return { ...told, head: detail === "" ? row.name : detail };
    case "node":
      return { ...told, says: "A node of this graph, named on a line of its block." };
  }
}

/**
 * What the foot of a list of one row says in place of a count (open decision #404, point 3):
 * such a list has no panel beside it, and its one line is the name's label. `""` where there
 * is nothing to say of it.
 */
export function labelOf(told: Told): string {
  const fact = (name: string) => told.facts.find(([one]) => one === name)?.[1];
  const label = fact("Label") ?? (told.code !== "" ? told.says : undefined);
  const size = fact("Size");
  const words =
    label ?? (size === undefined || told.says === "" ? told.says : `${size}. ${told.says}`);
  return words.replace(/`/g, "");
}
