// Writing a call from its card (release 0.5, step 40; open decision #404, point 5): what a
// press on a row of the card, or on one of its values, writes into the script, and where the
// cursor then stands. Nothing here knows a function: the arguments are those of the engine's
// usage (`card.ts`), and the call is read from the text (`help/call.ts`).
//
// Every argument may be written by its name, and once one is named the rest must be
// (Language Reference, section 3.3). So a name is written at the cursor, and where the cursor
// stands before an argument with no name, after the last of those: a name written before it
// would make the call wrong.
import { argAt, withoutComments, type Arg, type Call } from "../help/call";
import { fills, type Param, type Row } from "./card";

/** What is written in the place of a stretch of the script, and what is chosen after it. */
export interface Writing {
  from: number;
  to: number;
  insert: string;
  anchor: number;
  head: number;
}

/** A type's alternatives, parted at the bars that stand in no brackets: `List<a | b> | c`. */
function alternatives(type: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < type.length; at += 1) {
    const one = type[at];
    if (one === "<" || one === "(" || one === "{") depth += 1;
    else if (one === ">" || one === ")" || one === "}") depth -= 1;
    else if (one === "|" && depth === 0) {
      parts.push(type.slice(from, at));
      from = at + 1;
    }
  }
  return [...parts, type.slice(from)].map((part) => part.trim());
}

/**
 * The values an argument takes from a fixed list, in the usage's order: the bare words of
 * `classical | robust | hc2 | hc3`, and of `Int | sturges | scott | fd` the three that are
 * words, the name of a type being no value. Of a `Bool`, `true` and `false`. Empty where the
 * argument has no such list: a list of words in brackets (`List<n | mean>`) is not one, since
 * a word alone is no value of it.
 */
export function valuesOf(param: Pick<Param, "type">): string[] {
  if (param.type === "Bool") return ["true", "false"];
  return alternatives(param.type).filter((one) => /^[a-z][a-z0-9_]*$/.test(one));
}

/** The sentences of what the engine says of an argument, each to its full stop. */
function sentences(says: string): string[] {
  const found: string[] = [];
  let rest = says.trim();
  while (rest !== "") {
    const end = /\.(?=\s+[\p{Lu}`]|\s*$)/u.exec(rest);
    const to = end === null ? rest.length : end.index + 1;
    found.push(rest.slice(0, to));
    rest = rest.slice(to).trim();
  }
  return found;
}

/**
 * What is said under the values, of the one that is marked. The engine has no line of its own
 * for each value: what each means stands in the argument's sentence ("`robust` (HC1)"). It is
 * the first sentence, or the one that names the value where the first does not.
 */
export function aboutValue(says: string, value: string | null): string {
  const all = sentences(says);
  const named = value === null ? undefined : all.find((one) => one.includes(`\`${value}\``));
  return named ?? all[0] ?? "";
}

/** Where the comment a place stands in begins, or `null` where it stands in none. */
function commentAt(text: string, said: string, at: number): number | null {
  const start = at === 0 ? 0 : text.lastIndexOf("\n", at - 1) + 1;
  for (let found = text.indexOf("//", start); found >= 0 && found < at;) {
    // (Two strokes inside a string are no comment, and are not blanked.)
    if (said[found] === " ") return found;
    found = text.indexOf("//", found + 1);
  }
  return null;
}

/** Whether only blanks of one line stand between two places. */
const blank = (text: string, from: number, to: number): boolean =>
  to >= from && /^[ \t]*$/.test(text.slice(from, to));

/** What is written for an argument, chosen: a press on a row that is written goes to it. */
function chosen(text: string, arg: Arg): Writing {
  if (arg.name === null) {
    return { from: arg.from, to: arg.from, insert: "", anchor: arg.from, head: arg.to };
  }
  const after = arg.colon + 1;
  if (arg.value === "") {
    // Nothing is written after the colon yet: the cursor goes there, one blank after it.
    const blank = /[ \t]/.test(text[after] ?? "");
    const from = blank ? after + 1 : after;
    return { from, to: from, insert: blank ? "" : " ", anchor: after + 1, head: after + 1 };
  }
  const said = withoutComments(text);
  const from = after + (said.slice(after).length - said.slice(after).trimStart().length);
  return { from, to: from, insert: "", anchor: from, head: arg.to };
}

/**
 * What a press on a row of the card writes, `null` for a row that writes nothing: what takes
 * further values (`...`) or definitions (`name = …`) has no name to write.
 *
 * A row that is written chooses what is written for it. Any other writes its `name: ` at the
 * cursor: in an empty place there, after the argument the cursor is in, or in the place of an
 * argument named just before with nothing written for it yet, or of a word that is the
 * beginning of the name. `value` is written after it, where one is given.
 */
export function writeRow(
  row: Pick<Row, "param" | "arg">,
  params: readonly Param[],
  call: Call,
  at: number,
  text: string,
  value = "",
): Writing | null {
  if (row.arg !== null) return chosen(text, row.arg);
  const { param } = row;
  if (param === null || param.kind === "rest" || param.kind === "defines") return null;
  const name = `${param.name}: ${value}`;
  const put = (from: number, to: number, before: string, after: string): Writing => {
    const cursor = from + before.length + name.length;
    return { from, to, insert: before + name + after, anchor: cursor, head: cursor };
  };
  const here = argAt(call, at);
  // The last argument with no name, which a name may not be written before.
  const last = call.args.filter((arg) => arg.name === null && !arg.defines && !arg.spread).at(-1);
  if (last !== undefined && last !== here && last.from >= at)
    return put(last.to, last.to, ", ", "");
  if (here !== null) {
    const given = fills(params, call)[call.args.indexOf(here)];
    const kind = given === null || given === undefined ? null : (params[given] as Param).kind;
    const begun =
      here.name === null &&
      kind !== "plain" &&
      kind !== "rest" &&
      /^[\p{L}_][\p{L}\p{N}_]*$/u.test(here.written) &&
      param.name.startsWith(here.written);
    if (begun || (here.name !== null && here.value === "")) {
      return put(here.from, blank(text, here.to, at) ? at : here.to, "", "");
    }
    return put(here.to, here.to, ", ", "");
  }
  // An empty place: at the cursor, or before the comment the cursor is in.
  const said = withoutComments(text);
  const comment = commentAt(text, said, at);
  const place = comment ?? at;
  const next = call.args.find((arg) => arg.slotFrom <= place && place < arg.from);
  const after =
    (next === undefined ? "" : ",") +
    (comment !== null || (next !== undefined && !/\s/.test(text[place] ?? "")) ? " " : "");
  return put(place, place, said[place - 1] === "," ? " " : "", after);
}

/** What a press on one of a row's values writes: the value in its place, as typing it does. */
export function writeValue(
  row: Pick<Row, "param" | "arg">,
  params: readonly Param[],
  call: Call,
  at: number,
  text: string,
  value: string,
): Writing | null {
  if (row.arg === null) return writeRow(row, params, call, at, text, value);
  const now = chosen(text, row.arg);
  // Over what is written for it, or after the colon with the one blank that stands there.
  const over = row.arg.name !== null && row.arg.value === "";
  const from = over ? now.from : now.anchor;
  const insert = now.insert + value;
  const cursor = from + insert.length;
  return { from, to: over ? now.to : now.head, insert, anchor: cursor, head: cursor };
}
