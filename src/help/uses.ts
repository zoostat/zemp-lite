// The functions a script uses, for the front of Help (release 0.5, step 12; open decision
// #387, point 5): the names its calls name, in the order the script first uses them, each
// once. Only the shape is read: a name followed, after any spaces, by an opening bracket,
// outside a comment and outside a text. Whether a name is a function is the index's to say,
// so a name of the reader's own, a frame's or a function's, is passed over.
import type { HelpIndex } from "../engine/messages";

/**
 * A script with its comments and its texts blanked, every other letter where it was. A
 * comment runs from `//` to the end of its line. A text stands between double quotes on one
 * line, and a raw one, `r"…"`, has no escapes (the Language Reference, section 3.2).
 */
export function bare(text: string): string {
  let out = "";
  let at = 0;
  const blank = (to: number) => {
    out += text.slice(at, to).replace(/[^\n]/g, " ");
    at = to;
  };
  while (at < text.length) {
    const letter = text[at];
    if (letter === "/" && text[at + 1] === "/") {
      const end = text.indexOf("\n", at);
      blank(end < 0 ? text.length : end);
    } else if (letter === '"') {
      const raw = text[at - 1] === "r" && !/[\p{L}\p{N}_]/u.test(text[at - 2] ?? " ");
      let to = at + 1;
      while (to < text.length && text[to] !== '"' && text[to] !== "\n") {
        to += !raw && text[to] === "\\" && text[to + 1] !== "\n" ? 2 : 1;
      }
      blank(Math.min(text.length, text[to] === '"' ? to + 1 : to));
    } else {
      out += letter;
      at += 1;
    }
  }
  return out;
}

const NAME = String.raw`[\p{L}_][\p{L}\p{N}_]*`;
const CALL = new RegExp(String.raw`(?:(${NAME})\s*\.\s*)?(${NAME})\s*\(`, "gu");

/**
 * The functions of the index a script calls, first used first, each once. A function with a
 * namespace is found by its whole name (`dist.normal`), as the index names it.
 */
export function usedIn(text: string, index: HelpIndex | null): string[] {
  if (index === null) return [];
  const known = new Set(index.packages.flatMap((one) => one.functions.map((f) => f.name)));
  const used: string[] = [];
  for (const [, before, name] of bare(text).matchAll(CALL)) {
    const whole = before === undefined ? null : `${before}.${name}`;
    const one = whole !== null && known.has(whole) ? whole : name;
    if (one !== undefined && known.has(one) && !used.includes(one)) used.push(one);
  }
  return used;
}
