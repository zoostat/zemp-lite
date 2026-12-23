// The bar that rises at the foot of a paper's text while Typst has something to say of it
// (release 0.4.1, step 14; open decision #403, point 7): one problem at a time, with the file
// and the line it is at, what Typst said in plain words, the way to its line, the nearest
// name one press away where a name is not there, and "1 of 3" where there are several. What
// is here chooses the problem and words the bar; the place draws it.

import type { Told } from "./place";

/** A problem as the bar says it. */
export interface Problem {
  severity: "error" | "warning";
  /** The file's name and the line: `paper.typ, line 5`. Empty where Typst names no place. */
  where: string;
  /** What Typst said. */
  text: string;
  /**
   * The nearest name there is, written in the place of the one that is not there: where the
   * problem is at a line of the file shown and a name is near.
   */
  use: { line: number; words: string; title: string } | null;
  /** The way to its line: in the file shown, or in another file of the paper. */
  go: { file: string; line: number; words: string; title: string } | null;
  /** `1 of 3` where there are several; empty where there is one. */
  count: string;
  /** What is said under the message: what the page shows meanwhile, and when the bar goes. */
  after: string;
}

/** A file's name, without its folders. */
const nameOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

/** What Typst said in the order the bar takes it: what it refuses first, then what it warns of. */
export function inTurn(told: readonly Told[]): Told[] {
  return [
    ...told.filter((one) => one.severity === "error"),
    ...told.filter((one) => one.severity !== "error"),
  ];
}

/** The problem after this one, going round: the first again after the last. */
export function turnAfter(index: number, count: number): number {
  return count <= 0 ? 0 : (Math.min(Math.max(index, 0), count - 1) + 1) % count;
}

/**
 * The problem the bar shows: the one at `index` of what Typst said, taken in turn (the first
 * where the index is past the end); `null` where Typst said nothing. `source` is the file the
 * source pane shows, `pages` the count of pages set so far, and `ok` whether Typst set the
 * text as it stands.
 */
export function problemOf(
  told: readonly Told[],
  index: number,
  source: string,
  pages: number,
  ok: boolean,
): Problem | null {
  const all = inTurn(told);
  if (all.length === 0) return null;
  const at = index >= 0 && index < all.length ? index : 0;
  const one = all[at] as Told;
  const own = nameOf(source);
  const where =
    one.line !== null
      ? `${own}, line ${one.line}`
      : one.go !== undefined
        ? `${nameOf(one.go.file)}, line ${one.go.line}`
        : one.where;
  const now = one.mend?.now ?? null;
  const goes = "This bar goes when the problem is put right.";
  return {
    severity: one.severity,
    where,
    text: one.text,
    use:
      one.line !== null && one.mend !== undefined && now !== null
        ? {
            line: one.line,
            words: `Use ${now}`,
            title: `Write ${now} in the place of ${one.mend.was} on line ${one.line}`,
          }
        : null,
    go:
      one.line !== null
        ? {
            file: source,
            line: one.line,
            words: `Go to line ${one.line}`,
            title: `Put the cursor on line ${one.line} of ${own}`,
          }
        : one.go !== undefined
          ? {
              file: one.go.file,
              line: one.go.line,
              words: `Open ${nameOf(one.go.file)} at line ${one.go.line}`,
              title: `Show ${one.go.file} beside the page, its cursor on line ${one.go.line}`,
            }
          : null,
    count: all.length === 1 ? "" : `${at + 1} of ${all.length}`,
    after:
      one.severity === "error" || !ok
        ? pages === 0
          ? `No page is set yet. ${goes}`
          : `The page shows the paper as it last set. ${goes}`
        : `The page is set all the same. ${goes}`,
  };
}
