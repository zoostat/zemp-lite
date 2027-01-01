// The calls of a script and what each gives (release 0.5, step 13; open decision #387, point
// 3): the column of Help beside the script marks the options the reader's own call sets
// "yours", with their values. Only the shape of the text is read, as `editor/at.ts` reads a
// name: a name followed by an opening bracket is a call, what stands between its brackets is
// parted at the commas of its own depth, and a part that begins `name:` is an option given.
// What the options are, and what they mean, is the engine's page; nothing here knows a function.
//
// A script being written has calls that are not closed yet, and those are read too. Inside
// brackets a line break means nothing to Zeff (Language Reference, section 3.1), so a call
// whose closing bracket is written is read to that bracket, over as many lines as it has. A
// call with none is read as a statement at the top level is: on through every line that ends
// with a comma, an operator or an opening bracket, and to the end of the first line that
// does not.

/** An option a call gives: `se: robust` is `se` with `robust`. */
export interface Given {
  name: string;
  /** What is written for it, on one line; "" where nothing is written after the colon yet. */
  value: string;
}

/**
 * One thing a call gives, as it stands in the text (release 0.5, step 39; open decision #404,
 * point 4): the card of a call marks each argument of the usage by what is written for it.
 */
export interface Arg {
  /** Where it stands, the blanks round it left out, the end not included. */
  from: number;
  to: number;
  /** The room between the commas it stands in: a place in this room is in the argument. */
  slotFrom: number;
  slotTo: number;
  /** Its name where it is written `name: value`; `null` for any other. */
  name: string | null;
  /** Where the colon after its name stands; -1 where it has no name. */
  colon: number;
  /** Whether it is a definition, `name = value`, or a spread, `..options`. */
  defines: boolean;
  spread: boolean;
  /** All of it on one line, and what stands after the colon ("" where nothing does yet). */
  written: string;
  value: string;
}

/** A call of a script. */
export interface Call {
  /** The function's name as written: `glm` of `young.glm(`, `normal` of `dist.normal(`. */
  name: string;
  /** Where the name stands in the text, in the editor's units, the end not included. */
  from: number;
  to: number;
  /** The line the name is on, counted from 1. */
  line: number;
  /**
   * What stands before the name's dot where that is a name or a path of names: `young` of
   * `young.glm(`, `dist` of `dist.normal(`; `null` where the call has no dot before it, or
   * what stands there is more than a name (`w.filter(age > 30).glm(`).
   */
  on: string | null;
  /** Everything it gives, each as written on one line, in the order written. */
  written: string[];
  /** Of those, the arguments written with no name. */
  plain: string[];
  /** And the options: those written `name: value`. */
  given: Given[];
  /** Each of them where it stands, in the order written. */
  args: Arg[];
  /**
   * Whether a dot stands before the name, whatever is before the dot (`[m1, m2].report(`,
   * `3.2.round(`): the value before it is then the first argument of the function's usage.
   */
  dotted: boolean;
  /** Whether its closing bracket is written. */
  whole: boolean;
  /** Where its opening bracket stands, and where the call ends, the end not included. */
  open: number;
  end: number;
}

/** The words that are followed by a bracket without calling anything (section 3.1). */
const WORDS = new Set([
  "let",
  "fn",
  "if",
  "else",
  "case",
  "for",
  "in",
  "break",
  "continue",
  "return",
  "use",
  "model",
  "dag",
  "as",
  "true",
  "false",
  "NA",
  "Inf",
  "type",
  "while",
  "match",
  "mut",
  "pub",
  "loop",
  "trait",
  "impl",
  "each",
  "diagram",
]);

const NAME = /[\p{L}_][\p{L}\p{N}_]*/uy;
const OPTION = /^([\p{L}_][\p{L}\p{N}_]*)\s*:(?!:)\s*([\s\S]*)$/u;
/** A definition, `name = value`: one equals sign, which `==` is not. */
const DEFINES = /^[\p{L}_`][\p{L}\p{N}_`]*\s*=(?!=)/u;
/** What a line of an unfinished statement ends with when the next line continues it. */
const GOES_ON = /(?:[,([{~+\-*/=|&<>:^%]|\bas|\.\.)$/u;

interface Frame {
  bracket: "(" | "[" | "{";
  /** The call this bracket opens; `null` for any other bracket. */
  call: (Call & { commas: number[] }) | null;
}

/**
 * The text twice over, each as long as the text itself so that places stay where they are:
 * `code`, with every comment and every string blanked, a space for each character, so that
 * nothing inside either is read as a bracket, a comma or a name; and `said`, with the
 * comments alone blanked, which is what a call gives, a string as it is written.
 */
function bare(text: string): { code: string; said: string } {
  const code = text.split("");
  const said = text.split("");
  const blank = (which: string[], from: number, to: number) => {
    for (let i = from; i < to; i++) if (which[i] !== "\n") which[i] = " ";
  };
  let at = 0;
  while (at < text.length) {
    const one = text[at];
    if (one === "/" && text[at + 1] === "/") {
      const end = text.indexOf("\n", at);
      const to = end < 0 ? text.length : end;
      blank(code, at, to);
      blank(said, at, to);
      at = to;
    } else if (one === '"' || one === "`") {
      // A string ends at its quote and never runs past its line; a raw one (`r"\d+"`) and a
      // name between backticks have no escapes (section 3.2).
      const raw =
        one === "`" || (text[at - 1] === "r" && !/[\p{L}\p{N}_]/u.test(text[at - 2] ?? ""));
      let to = at + 1;
      while (to < text.length && text[to] !== "\n" && text[to] !== one) {
        to += !raw && text[to] === "\\" && text[to + 1] !== "\n" ? 2 : 1;
      }
      to = Math.min(text.length, text[to] === one ? to + 1 : to);
      blank(code, at, to);
      at = to;
    } else {
      at += 1;
    }
  }
  return { code: code.join(""), said: said.join("") };
}

/** A script with its comments blanked, a space for each character, and as long as it was. */
export const withoutComments = (text: string): string => bare(text).said;

/** Where a call with no closing bracket ends: the end of the first line that nothing continues. */
function endOf(code: string, open: number): number {
  let from = open;
  for (;;) {
    const found = code.indexOf("\n", from);
    const end = found < 0 ? code.length : found;
    const line = code.slice(code.lastIndexOf("\n", end - 1) + 1, end).trimEnd();
    if (found < 0 || !GOES_ON.test(line)) return end;
    from = end + 1;
  }
}

/**
 * Every call of a script, in the order their names stand. A comment is no part of what a
 * call gives, and nothing inside a string is read as a bracket, a comma or a name.
 */
export function callsOf(text: string): Call[] {
  const { code, said } = bare(text);
  const found: (Call & { commas: number[] })[] = [];
  const open: Frame[] = [];
  let line = 1;
  let at = 0;
  /** What a call gives, read once its end is known: `end` is its closing bracket, or where it stops. */
  const finish = (call: Call & { commas: number[] }, end: number, whole: boolean) => {
    call.end = whole ? end + 1 : end;
    call.whole = whole;
    const cuts = [call.open, ...call.commas.filter((comma) => comma < end), end];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const slotFrom = (cuts[i] as number) + 1;
      const slotTo = cuts[i + 1] as number;
      const raw = said.slice(slotFrom, slotTo);
      // On one line, every run of blanks one space: a comment is no part of it.
      const value = raw.replace(/\s+/gu, " ").trim();
      if (value === "") continue;
      call.written.push(value);
      const option = OPTION.exec(value);
      if (option === null) call.plain.push(value);
      else call.given.push({ name: option[1] as string, value: (option[2] as string).trim() });
      const from = slotFrom + (raw.length - raw.trimStart().length);
      call.args.push({
        from,
        to: slotFrom + raw.trimEnd().length,
        slotFrom,
        slotTo,
        name: option === null ? null : (option[1] as string),
        colon: option === null ? -1 : said.indexOf(":", from),
        defines: option === null && DEFINES.test(value),
        spread: option === null && value.startsWith(".."),
        written: value,
        value: option === null ? value : (option[2] as string).trim(),
      });
    }
  };
  while (at < code.length) {
    const one = code[at] as string;
    if (one === "\n") {
      line += 1;
      at += 1;
      continue;
    }
    NAME.lastIndex = at;
    const name = NAME.exec(code);
    if (name !== null) {
      const to = at + name[0].length;
      let next = to;
      while (code[next] === " " || code[next] === "\t") next += 1;
      // A name defined (`fn name(`) is no call of it.
      const defined = /\bfn\s+$/u.test(code.slice(Math.max(0, at - 16), at));
      if (code[next] === "(" && !WORDS.has(name[0]) && !defined) {
        const before = /([\p{L}_][\p{L}\p{N}_]*(?:(?:\.|::)[\p{L}_][\p{L}\p{N}_]*)*)\.$/u.exec(
          code.slice(Math.max(0, at - 200), at),
        );
        const call = {
          name: name[0],
          from: at,
          to,
          line,
          on: before === null ? null : (before[1] as string),
          written: [],
          plain: [],
          given: [],
          args: [],
          dotted: code[at - 1] === "." && code[at - 2] !== ".",
          whole: false,
          open: next,
          end: code.length,
          commas: [],
        };
        found.push(call);
        open.push({ bracket: "(", call });
        at = next + 1;
        continue;
      }
      at = to;
      continue;
    }
    if (one === "(" || one === "[" || one === "{") {
      open.push({ bracket: one, call: null });
    } else if (one === ")" || one === "]" || one === "}") {
      const wanted = one === ")" ? "(" : one === "]" ? "[" : "{";
      // The nearest bracket of its kind is the one it closes: what was opened inside that
      // and not closed is unfinished, and is read below as far as its lines go.
      let depth = open.length - 1;
      while (depth >= 0 && open[depth]?.bracket !== wanted) depth -= 1;
      if (depth >= 0) {
        const closed = open[depth] as Frame;
        open.length = depth;
        if (closed.call !== null) finish(closed.call, at, true);
      }
    } else if (one === ",") {
      const top = open.at(-1);
      if (top !== undefined && top.call !== null) top.call.commas.push(at);
    }
    at += 1;
  }
  // A call never closed is read as far as its lines go on.
  for (const call of found) if (!call.whole) finish(call, endOf(code, call.open), false);
  return found.map((one) => ({
    name: one.name,
    from: one.from,
    to: one.to,
    line: one.line,
    on: one.on,
    written: one.written,
    plain: one.plain,
    given: one.given,
    args: one.args,
    dotted: one.dotted,
    whole: one.whole,
    open: one.open,
    end: one.end,
  }));
}

/**
 * The call a place of a script is on or in: the one whose name holds the place; otherwise the
 * innermost whose brackets hold it; otherwise none.
 */
export function callAt(text: string, at: number): Call | null {
  const calls = callsOf(text);
  const named = calls.find((call) => at >= call.from && at <= call.to);
  if (named !== undefined) return named;
  return inside(calls, at)[0] ?? null;
}

/** Of the calls of a script, those whose brackets hold a place, the innermost first. */
export const inside = (calls: readonly Call[], at: number): Call[] =>
  calls
    .filter((call) => at > call.open && at < call.end + (call.whole ? 0 : 1))
    .sort((a, b) => b.open - a.open);

/**
 * The calls a place of a script is inside the brackets of, the innermost first: a place on a
 * call's name is not inside it. What the card of a call is drawn for (release 0.5, step 39).
 */
export const callsAround = (text: string, at: number): Call[] => inside(callsOf(text), at);

/**
 * The argument of a call that a place is in: from its first character to the comma after it,
 * the blanks after it among them. In the blanks before an argument, as in a room with none,
 * the place is in no argument: what is written there is a new one.
 */
export const argAt = (call: Call, at: number): Arg | null =>
  call.args.find((arg) => at >= arg.from && at <= arg.slotTo) ?? null;
