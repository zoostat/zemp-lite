// Two texts set beside one another, line by line (release 0.5, step 36; open decision #400):
// what **Compare** shows of an earlier version of a file and the file as it is. The lines the
// two share stand level; a line that is in one and not in the other, or that differs, is
// marked.
//
// The lines the two share are the longest run of lines found in both in the same order. What
// lies between two shared lines is set level, first line beside first line, as lines
// changed; what one side has more of stands beside nothing.

/** One level of the two texts: a line of each, or of one alone. */
export interface Row {
  /** The line of the earlier text, and its number from 1; `null` where it has none here. */
  was: { line: number; text: string } | null;
  /** The line of the later text; `null` where it has none here. */
  now: { line: number; text: string } | null;
  /** Whether the two differ here: a line changed, taken away or added. */
  changed: boolean;
}

/** More differences than this between two texts are not sought through: all between is marked. */
const MOST = 1_000;

/** The lines of a text: one where it is empty, and none more for a last line's end. */
export function linesOf(text: string): string[] {
  const lines = text.split("\n");
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  return lines.map((line) => (line.endsWith("\r") ? line.slice(0, -1) : line));
}

/**
 * The pairs of lines two lists share, in their order, by the fewest lines taken away and
 * added that make one list of the other (Myers, 1986, "An O(ND) difference algorithm and its
 * variations", the greedy algorithm of section 3). None where the two differ in more than
 * `MOST` lines.
 */
function shared(was: readonly string[], now: readonly string[]): [number, number][] {
  const [rows, columns] = [was.length, now.length];
  if (rows === 0 || columns === 0) return [];
  const most = Math.min(rows + columns, MOST);
  // On each diagonal (a line of `was` less a line of `now`), how far along `was` one can be.
  const middle = most + 1;
  const far = new Int32Array(2 * most + 3);
  const before: Int32Array[] = [];
  let steps = -1;
  for (let step = 0; step <= most && steps < 0; step += 1) {
    before.push(far.slice(middle - step - 1, middle + step + 2));
    for (let diagonal = -step; diagonal <= step; diagonal += 2) {
      const down =
        diagonal === -step ||
        (diagonal !== step &&
          (far[middle + diagonal - 1] as number) < (far[middle + diagonal + 1] as number));
      let row = down
        ? (far[middle + diagonal + 1] as number)
        : (far[middle + diagonal - 1] as number) + 1;
      let column = row - diagonal;
      while (row < rows && column < columns && was[row] === now[column]) {
        row += 1;
        column += 1;
      }
      far[middle + diagonal] = row;
      if (row >= rows && column >= columns) {
        steps = step;
        break;
      }
    }
  }
  if (steps < 0) return [];
  // Back from the end: each step's run of shared lines, then the line taken away or added.
  const pairs: [number, number][] = [];
  let [row, column] = [rows, columns];
  for (let step = steps; step > 0; step -= 1) {
    const held = before[step] as Int32Array;
    // `held` begins at the diagonal `-step - 1`.
    const at = (diagonal: number) => held[diagonal + step + 1] as number;
    const diagonal = row - column;
    const down = diagonal === -step || (diagonal !== step && at(diagonal - 1) < at(diagonal + 1));
    const from = down ? diagonal + 1 : diagonal - 1;
    const [fromRow, fromColumn] = [at(from), at(from) - from];
    while (row > fromRow && column > fromColumn) {
      row -= 1;
      column -= 1;
      pairs.push([row, column]);
    }
    [row, column] = [fromRow, fromColumn];
  }
  while (row > 0 && column > 0) {
    row -= 1;
    column -= 1;
    pairs.push([row, column]);
  }
  return pairs.reverse();
}

/** Two texts beside one another: every line of both, level where they share it. */
export function compared(earlier: string, later: string): Row[] {
  const [was, now] = [linesOf(earlier), linesOf(later)];
  // What the two share at their beginnings and ends is set level without seeking.
  let head = 0;
  while (head < was.length && head < now.length && was[head] === now[head]) head += 1;
  let tail = 0;
  while (
    tail < was.length - head &&
    tail < now.length - head &&
    was[was.length - 1 - tail] === now[now.length - 1 - tail]
  ) {
    tail += 1;
  }
  const rows: Row[] = [];
  const level = (left: number, right: number) =>
    rows.push({
      was: { line: left + 1, text: was[left] as string },
      now: { line: right + 1, text: now[right] as string },
      changed: false,
    });
  /** The lines between two shared lines, set level as lines changed. */
  const between = (left: number, leftEnd: number, right: number, rightEnd: number) => {
    while (left < leftEnd || right < rightEnd) {
      rows.push({
        was: left < leftEnd ? { line: left + 1, text: was[left] as string } : null,
        now: right < rightEnd ? { line: right + 1, text: now[right] as string } : null,
        changed: true,
      });
      if (left < leftEnd) left += 1;
      if (right < rightEnd) right += 1;
    }
  };
  for (let line = 0; line < head; line += 1) level(line, line);
  let [left, right] = [head, head];
  const middle = shared(was.slice(head, was.length - tail), now.slice(head, now.length - tail));
  for (const [row, column] of middle) {
    between(left, head + row, right, head + column);
    level(head + row, head + column);
    [left, right] = [head + row + 1, head + column + 1];
  }
  between(left, was.length - tail, right, now.length - tail);
  for (let line = tail; line > 0; line -= 1) level(was.length - line, now.length - line);
  return rows;
}

/** How many lines differ between two texts set beside one another. */
export const changedIn = (rows: readonly Row[]): number => rows.filter((row) => row.changed).length;
