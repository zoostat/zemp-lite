// The brackets a place of a script stands inside (release 0.5, step 38; open decision #404).
// Only which brackets are open is read here, with texts, comments and names passed over as the
// editor's colours pass over them; whether a bracket is a call's, and of which function, is the
// engine's to say.
import { start, tokens } from "./zeff";

/** The offsets of the `(` still open at `at`, the outermost first. */
export function openAt(text: string, at: number): number[] {
  const open: { char: string; at: number }[] = [];
  const state = start();
  let from = 0;
  for (const line of text.slice(0, at).split("\n")) {
    const found = tokens(line, state);
    let next = 0;
    for (let column = 0; column < line.length; column += 1) {
      const token = found[next];
      if (token !== undefined && token.from === column) {
        column = token.to - 1;
        next += 1;
        continue;
      }
      const char = line[column] as string;
      if (char === "(" || char === "[" || char === "{") open.push({ char, at: from + column });
      else if (char === ")" || char === "]" || char === "}") {
        const opener = char === ")" ? "(" : char === "]" ? "[" : "{";
        // A closing bracket that closes none of those open is passed over.
        const last = open.map((one) => one.char).lastIndexOf(opener);
        if (last >= 0) open.length = last;
      }
    }
    from += line.length + 1;
  }
  return open.filter((one) => one.char === "(").map((one) => one.at);
}
