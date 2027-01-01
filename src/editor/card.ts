// The call's card (release 0.5, step 39; open decision #404, point 4): while the cursor is
// inside a call, every argument of the call's usage in its order, each marked by what the call
// does with it: written, with what is written; not written, with what it then is; needed;
// being written; or wrong, with what the engine says of it and the word it says was meant.
//
// Three things are read, and nothing here knows a function. The usage is the engine's, with
// its arguments where the engine says they stand in it (`signature.ts`). The call is read
// from the text (`help/call.ts`): what stands between its brackets, parted at its commas.
// The errors are the engine's check of the script (`errors.ts`). An argument written is given
// to an argument of the usage by the language's own rule (Language Reference, section 3.3):
// one written `name: value` by its name, exactly; any other by its place, in the usage's
// order, options included; a definition, `name = value`, to the usage's definitions; and
// every further one to `...` where the usage has it. The test under Node holds this reading
// to the engine's own at every character of every call of the sample and study scripts.
import { argAt, type Arg, type Call } from "../help/call";
import { sentenceOf, pieces, type Fix, type LineError, type Piece } from "./errors";
import type { Usage } from "./usage";

/** What an argument of a usage is: written bare, with its name and a colon, as definitions, or `...`. */
export type Kind = "plain" | "option" | "defines" | "rest";

/** An argument of a usage. */
export interface Param {
  /** Its place among the usage's parts, as the engine numbers them. */
  part: number;
  kind: Kind;
  /** As a call names it: `se`. `...` for what takes every further value. */
  name: string;
  /** What it takes, as the usage writes it: `Terms`, `classical | robust`; "" where it writes none. */
  type: string;
  /** What it is where a call leaves it out, as the usage writes it after `=`; `null` for none. */
  standing: string | null;
  /** What the engine says of it. */
  says: string;
}

const NAMED = /^([\p{L}_][\p{L}\p{N}_]*):\s*([\s\S]*)$/u;
const DEFINED = /^([\p{L}_][\p{L}\p{N}_]*) = ([\s\S]*?)(?:, \.\.\.)?$/u;

/** An argument as a usage writes it: `formula`, `fe: Terms`, `level: Float = 0.95`, `name = Column, ...`, `...`. */
export function paramOf(text: string, part = 0, says = ""): Param {
  const written = text.replace(/\s+/g, " ").trim();
  if (written === "...") {
    return { part, kind: "rest", name: "...", type: "", standing: null, says };
  }
  const named = NAMED.exec(written);
  if (named !== null) {
    const after = named[2] as string;
    const equals = after.indexOf(" = ");
    return {
      part,
      kind: "option",
      name: named[1] as string,
      type: equals < 0 ? after : after.slice(0, equals),
      standing: equals < 0 ? null : after.slice(equals + 3),
      says,
    };
  }
  const defined = DEFINED.exec(written);
  if (defined !== null) {
    return {
      part,
      kind: "defines",
      name: `${defined[1] as string} =`,
      type: defined[2] as string,
      standing: null,
      says,
    };
  }
  return { part, kind: "plain", name: written, type: "", standing: null, says };
}

/**
 * The arguments of a usage that a call writes between its brackets, in the order the usage
 * writes them (the engine gives `...` after every other, wherever it stands). A function may
 * be called with a dot or without one, however its usage is written (`m1.export("a.typ")`
 * and `export(m1, "a.typ")`, `round(x, 1)` and `x.round(1)`): where a dot stands before the
 * call's name, the first argument of the usage is the value before the dot, and is not among
 * those written between the brackets. A dot that is part of the function's own name
 * (`dist.normal(0, 1)`) has no value before it.
 */
export function paramsOf(usage: Pick<Usage, "usage" | "parts" | "docs">, dotted: boolean): Param[] {
  const bracket = usage.usage.indexOf("(");
  const named =
    usage.usage.slice(0, bracket).includes(".") && usage.parts.every((part) => part[0] > bracket);
  return usage.parts
    .map((part, at) => ({ part, at }))
    .sort((a, b) => a.part[0] - b.part[0])
    .slice(dotted && !named ? 1 : 0)
    .map(({ part, at }) => paramOf(usage.usage.slice(part[0], part[1]), at, usage.docs[at] ?? ""));
}

/**
 * Whether the engine lists the arguments of a usage. For some calls it sends the usage alone
 * (`len(x)` inside a function's body), and then nothing can be said of what the call writes.
 */
export function listed(usage: Pick<Usage, "usage" | "parts">): boolean {
  const bracket = usage.usage.indexOf("(");
  return usage.parts.length > 0 || usage.usage.slice(bracket + 1).trim() === ")";
}

/** The function a usage is of: `reg` of `data.reg(formula, …)`. */
export function functionOf(usage: string): string {
  const bracket = usage.indexOf("(");
  const head = (bracket < 0 ? usage : usage.slice(0, bracket)).trim();
  return head.slice(head.lastIndexOf(".") + 1);
}

/** The argument a value written in the place `count` (from 0), with no name, is given to. */
function placed(params: readonly Param[], count: number): number | null {
  const rest = params.findIndex((one) => one.kind === "rest");
  if (rest >= 0 && count >= rest) return rest;
  return count < params.length ? count : null;
}

/**
 * Which argument of the usage each thing a call gives is given to, in the call's order:
 * `null` for a name the usage has not, for one more than the usage takes, and for a spread,
 * whose options are not written here.
 */
export function fills(params: readonly Param[], call: Pick<Call, "args">): (number | null)[] {
  const defines = params.findIndex((one) => one.kind === "defines");
  let count = 0;
  return call.args.map((arg) => {
    if (arg.name !== null) {
      const at = params.findIndex(
        (one) => (one.kind === "plain" || one.kind === "option") && one.name === arg.name,
      );
      return at < 0 ? null : at;
    }
    if (arg.spread) return null;
    if (arg.defines && defines >= 0) return defines;
    count += 1;
    return placed(params, count - 1);
  });
}

/**
 * The argument being written at a place inside a call's brackets: the one the place's own
 * argument is given to. In an empty room between commas it is the one a value written there
 * would be given to, while a value may still be written without its name, which it may not
 * after one with a name, and the call gives that argument nowhere else. `null` otherwise.
 */
export function nowOf(
  params: readonly Param[],
  call: Pick<Call, "args">,
  at: number,
): number | null {
  const filled = fills(params, call);
  const here = argAt(call as Call, at);
  if (here !== null) return filled[call.args.indexOf(here)] ?? null;
  const before = call.args.filter((one) => one.slotTo < at);
  if (before.some((one) => one.name !== null)) return null;
  const defines = params.some((one) => one.kind === "defines");
  const count = before.filter((one) => !one.spread && !(one.defines && defines)).length;
  const next = placed(params, count);
  if (next === null) return null;
  // Further values and further definitions may follow those written.
  const kind = (params[next] as Param).kind;
  return (kind === "plain" || kind === "option") && filled.includes(next) ? null : next;
}

/** How an argument of a call stands. */
export type State = "written" | "left" | "needed" | "now" | "wrong";

/** The sign of each, which the words of `CARD_WORDS.states` say to one who cannot see it. */
export const MARKS: Record<State, string> = {
  written: "✓",
  left: "○",
  needed: "◆",
  now: "▸",
  wrong: "✕",
};

/** The words of the card that are the app's own. */
export const CARD_WORDS = {
  label: "The call's card",
  states: {
    written: "written",
    left: "not written",
    needed: "needed",
    now: "being written",
    wrong: "wrong",
  } satisfies Record<State, string>,
  /** Beside an argument the call leaves out, after what the usage says it then is. */
  standing: ", the default",
  needed: "needed",
  now: "being written",
  /** The foot: how many of the arguments are written, and how many are wrong. */
  count: (written: number, of: number, wrong: number): string =>
    `${written} of ${of} written${wrong === 0 ? "" : `, ${wrong} wrong`}`,
  hides: "Esc hides this",
  /** The same place in the foot, while the keyboard is in the card. */
  back: "Esc goes back to the code",
  /** The last row of a long card, which shows the rest. */
  more: (count: number): string => `+ ${count} more`,
} as const;

/** A row of the card. */
export interface Row {
  /** Its part of the usage; `null` for something written that the usage has no argument for. */
  part: number | null;
  state: State;
  name: string;
  /** Beside the name: what is written for it, or what the usage says of it, and the card's own words. */
  beside: Piece[];
  /** Under the row, in the engine's words: of the one being written what it is, of a wrong one what is wrong. */
  says: string[];
  /** The one word the engine says was meant, to write in its place; `null` where it names none. */
  fix: Fix | null;
  /** The argument of the usage it is of, `null` as `part` is; and what is written for it, the
   *  last where there are several, `null` for nothing. What a press on the row writes is made
   *  from the two (`card-write.ts`). */
  param: Param | null;
  arg: Arg | null;
}

/** How many rows a card shows before the reader asks for the rest (#404, point 5). */
export const SHOWN = 7;

/**
 * The rows of a long card that are shown at first, in the usage's order: every one that is
 * written, being written, needed or wrong, and of those not written the first, seven in all
 * (and more only where more than seven are written or wrong). A name the usage has not is no
 * row of the usage: it is always shown, and does not count.
 */
export function firstRows(rows: readonly Row[]): Row[] {
  const usage = rows.filter((row) => row.param !== null);
  if (usage.length <= SHOWN) return [...rows];
  let room = SHOWN - usage.filter((row) => row.state !== "left").length;
  return rows.filter((row) => row.state !== "left" || (room -= 1) >= 0);
}

export interface Card {
  /** The function's name, and its one line. */
  name: string;
  does: string;
  rows: Row[];
  written: number;
  wrong: number;
}

/** Where each line of a text begins. */
function startsOf(text: string): number[] {
  const starts = [0];
  for (let at = text.indexOf("\n"); at >= 0; at = text.indexOf("\n", at + 1)) starts.push(at + 1);
  return starts;
}

/** The first sentence of what the engine says of an argument. */
export function firstSentence(says: string): string {
  const end = /\.(?=\s+[\p{Lu}`]|\s*$)/u.exec(says);
  return end === null ? says : says.slice(0, end.index + 1);
}

const MEANT = /^did you mean `([^`]+)`\?/;

/**
 * The word to write in the place of a wrong one: the engine's own fix where its record has
 * one (`errors.ts`), and otherwise the word its help says was meant ("did you mean
 * `robust`?"), written over the place the error stands on. The engine writes an argument's
 * name with its colon (`cluster:`) where the place is the name alone. `null` where it names
 * no word, or the place is more than one line.
 */
export function meantOf(error: LineError, text: string): Fix | null {
  if (error.fix !== undefined) return error.fix;
  const found = error.help.map((line) => MEANT.exec(line)).find((one) => one !== null);
  if (found === undefined || found === null || error.endLine !== error.line) return null;
  const line = text.split("\n")[error.line - 1];
  if (line === undefined || error.to <= error.from) return null;
  const was = line.slice(error.from, error.to);
  // A name is what is meant otherwise: a place that is no name is left as it is.
  if (!/^[\p{L}_][\p{L}\p{N}_]*$/u.test(was)) return null;
  const meant = found[1] as string;
  const replacement = meant.endsWith(":") && !was.endsWith(":") ? meant.slice(0, -1) : meant;
  if (replacement === "" || replacement === was) return null;
  return {
    replacement,
    line: error.line,
    from: error.from,
    endLine: error.line,
    to: error.to,
    was,
  };
}

/**
 * The card of a call: `usage` is the engine's for the call, `call` the call as it stands in
 * `text`, `at` the cursor, and `problems` what the engine's check says of the script's lines.
 * An argument with the cursor in it is being written, and is not called wrong meanwhile.
 */
export function cardOf(
  usage: Usage,
  call: Call,
  at: number,
  problems: readonly LineError[],
  text: string,
): Card {
  const params = paramsOf(usage, call.dotted);
  const filled = fills(params, call);
  const now = nowOf(params, call, at);
  const here = argAt(call, at);
  const starts = startsOf(text);
  const placeOf = (one: LineError) => (starts[one.line - 1] ?? text.length) + one.from;
  const errors = problems.filter((one) => one.kind === "error");
  const wrongIn = (arg: Arg): LineError | null =>
    errors.find((one) => {
      const place = placeOf(one);
      return place >= arg.from && place < Math.max(arg.to, arg.from + 1);
    }) ?? null;
  // What the engine says the call needs: its finding stands on the call's name, and names it.
  const needed = errors
    .filter((one) => one.code === "Z0406" && placeOf(one) === call.from)
    .flatMap((one) => pieces(one.label).filter((piece) => piece.code))
    .map((piece) => params.findIndex((one) => one.kind !== "rest" && one.name === piece.text))
    .filter((found) => found >= 0);
  const said = (error: LineError | null): Pick<Row, "says" | "fix"> => {
    if (error === null) return { says: [], fix: null };
    const fix = meantOf(error, text);
    // The engine's sentence and its advice. Its line of the usage is the card itself, and
    // the word it says was meant is the one the row offers to write.
    const advice = error.help
      .filter((line) => !line.startsWith("usage:"))
      .map((line) => (fix === null ? line : line.replace(MEANT, "").trim()))
      .filter((line) => line !== "");
    return { says: [sentenceOf(error), ...advice], fix };
  };

  const rows: Row[] = params.map((param, index) => {
    const given = call.args.filter((_, arg) => filled[arg] === index);
    const written = given.map((arg) => (arg.name === null ? arg.written : arg.value));
    // Given twice by its name, the last stands; further values and definitions stand together.
    const value =
      param.kind === "rest" || param.kind === "defines"
        ? written.join(", ")
        : (written.at(-1) ?? "");
    const code = (text: string): Piece[] => (text === "" ? [] : [{ code: true, text }]);
    const row = { part: param.part, name: param.name, param, arg: given.at(-1) ?? null };
    if (now === index) {
      return {
        ...row,
        state: "now",
        beside: value === "" ? [{ code: false, text: CARD_WORDS.now }] : code(value),
        says: param.says === "" ? [] : [firstSentence(param.says)],
        fix: null,
      };
    }
    const error = given.map(wrongIn).find((one) => one !== null) ?? null;
    if (error !== null) return { ...row, state: "wrong", beside: code(value), ...said(error) };
    if (given.length > 0)
      return { ...row, state: "written", beside: code(value), says: [], fix: null };
    if (needed.includes(index)) {
      return {
        ...row,
        state: "needed",
        beside: [{ code: false, text: CARD_WORDS.needed }],
        says: [],
        fix: null,
      };
    }
    return {
      ...row,
      state: "left",
      beside:
        param.standing !== null
          ? [...code(param.standing), { code: false, text: CARD_WORDS.standing }]
          : code(param.type),
      says: [],
      fix: null,
    };
  });
  // What is written that the usage has no argument for, but the one being written and a spread.
  call.args.forEach((arg, index) => {
    if (filled[index] !== null || arg.spread || arg === here) return;
    rows.push({
      part: null,
      state: "wrong",
      name: arg.name ?? "",
      beside: [{ code: true, text: arg.name === null ? arg.written : arg.value }].filter(
        (piece) => piece.text !== "",
      ),
      ...said(wrongIn(arg)),
      param: null,
      arg,
    });
  });
  return {
    name: functionOf(usage.usage),
    does: usage.summary,
    rows,
    written: rows.filter(
      (row) => row.part !== null && row.beside.some((piece) => piece.code) && row.state !== "left",
    ).length,
    wrong: rows.filter((row) => row.state === "wrong").length,
  };
}

/** Which parts of the usage the strip at the foot ticks as written, and which it marks wrong. */
export function ticksOf(card: Card): Record<number, "written" | "wrong"> {
  const ticks: Record<number, "written" | "wrong"> = {};
  for (const row of card.rows) {
    if (row.part !== null && (row.state === "written" || row.state === "wrong")) {
      ticks[row.part] = row.state;
    }
  }
  return ticks;
}
