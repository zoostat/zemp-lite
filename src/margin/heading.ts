// The heading of a result (release 0.3.2, step 2; open decision #255): the name the
// statement binds; else the function the statement calls last (`mean` for `f.mean(x)`,
// `summary` for `wages.where(year > 2012).summary(lwage)`); else, for a statement that calls
// none (`xs[1]`, `f["x"][3]`), the statement itself, cut short where it is long. Never what
// the statement printed: at 0.3.1 a statement that binds no name was headed by the first line
// of its print, so that `f.mean(x)` showed `4.66667` in its heading and again under it.

/** How long a statement may be as a heading before it is cut. */
export const LONGEST = 40;

/**
 * The function a statement calls last: the last name followed by an opening bracket that
 * stands outside every bracket, text and comment of the statement, or none. In a chain it is
 * the chain's last method; around a call inside another, the outer one, which is called last.
 */
export function lastCall(statement: string): string | null {
  let depth = 0;
  let quote: string | null = null;
  let found: string | null = null;
  let name = "";
  for (let at = 0; at < statement.length; at += 1) {
    const here = statement[at] as string;
    if (quote !== null) {
      if (here === "\\") at += 1;
      else if (here === quote) quote = null;
      continue;
    }
    // A comment runs to the end of its line.
    if (here === "/" && statement[at + 1] === "/") {
      const end = statement.indexOf("\n", at);
      at = end < 0 ? statement.length : end;
      name = "";
      continue;
    }
    if (here === '"' || here === "`") {
      quote = here;
    } else if (/[\p{L}\p{N}_]/u.test(here)) {
      name += here;
      continue;
    } else if (here === "(" || here === "[" || here === "{") {
      if (here === "(" && depth === 0 && /^[\p{L}_]/u.test(name)) found = name;
      depth += 1;
    } else if (here === ")" || here === "]" || here === "}") {
      depth = Math.max(0, depth - 1);
    }
    name = "";
  }
  return found;
}

/** A statement on one line, its comments taken out and its spaces run together. */
function onOneLine(statement: string): string {
  return statement
    .split("\n")
    .map((line) => {
      // A comment outside a text: the first `//` not inside quotes.
      let quote: string | null = null;
      for (let at = 0; at < line.length; at += 1) {
        const here = line[at] as string;
        if (quote !== null) {
          if (here === "\\") at += 1;
          else if (here === quote) quote = null;
        } else if (here === '"' || here === "`") quote = here;
        else if (here === "/" && line[at + 1] === "/") return line.slice(0, at);
      }
      return line;
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The heading of a statement's result. `bound` is the name the engine says the statement
 * binds, or none; `statement` is its text as it ran.
 */
export function headingOf(statement: string, bound: string | null): string {
  if (bound !== null && bound !== "") return bound;
  const called = lastCall(statement);
  if (called !== null) return called;
  const whole = onOneLine(statement);
  return [...whole].length <= LONGEST ? whole : `${[...whole].slice(0, LONGEST - 1).join("")}…`;
}
