// What `zeff verify` prints, read to be shown (release 0.5, step 31; open decision #117).
// The engine prints the verdict on a line of its own, then a line for the package, one for
// each script, and one for what was not verified, each under a word of its own in a column
// nine characters wide; under a script that differs, each difference in a sentence:
//
//   differs
//     package  panel.zip, pinned to Zeff 0.11.0
//     differs  scripts/main.zeff: the author's run 2026-12-31T20-30-08, then the new run
//       data/policy.csv changed between the runs: 11.8 kB (…), then 11.8 kB (…).
//
// The window shows these words and no others of its own for the answer, so they are read
// into their parts and nothing is taken from them or added: put together again, the parts
// are the text.

/** A line of the answer under its word, with the sentences set under it. */
export interface VerdictEntry {
  /** `package`, `same`, `differs`, `not run`, `external`, `words`, or none for a line of another form. */
  word: string;
  said: string;
  under: string[];
}

/** The answer: the verdict's words, and its lines. */
export interface VerdictRead {
  verdict: string;
  entries: VerdictEntry[];
}

/** The width of the column of the words, after the two spaces a line begins with. */
const COLUMN = 9;

export function readVerdict(text: string): VerdictRead {
  const lines = text.split("\n");
  if (lines.at(-1) === "") lines.pop();
  const entries: VerdictEntry[] = [];
  for (const line of lines.slice(1)) {
    const last = entries.at(-1);
    if (line.startsWith("    ") && last !== undefined) {
      last.under.push(line.slice(4));
    } else if (line.startsWith("  ") && line.length > 2 + COLUMN && line[1 + COLUMN] === " ") {
      entries.push({
        word: line.slice(2, 2 + COLUMN).trimEnd(),
        said: line.slice(2 + COLUMN),
        under: [],
      });
    } else {
      // A line of a form this build does not know, from a later engine: shown as it is.
      entries.push({ word: "", said: line.trim(), under: [] });
    }
  }
  return { verdict: lines[0] ?? "", entries };
}

/** The text an answer was read from. */
export const writeVerdict = (read: VerdictRead): string =>
  [
    read.verdict,
    ...read.entries.flatMap((entry) => [
      entry.word === "" ? entry.said : `  ${entry.word.padEnd(COLUMN)}${entry.said}`,
      ...entry.under.map((sentence) => `    ${sentence}`),
    ]),
    "",
  ].join("\n");

/** How a verdict stands: as the author's, not as the author's, or neither said. */
export function verdictKind(verdict: string): "same" | "differs" | "partly" {
  if (verdict === "identical") return "same";
  if (verdict === "differs") return "differs";
  return "partly";
}
