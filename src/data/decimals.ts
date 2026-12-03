// The decimals of a column of numbers in the Data place's grid (release 0.3.2, step 12; open
// decision #232, P3). The engine prints each value as shortly as it can (`1`, `4.3`, `44`,
// `61.9`), so the points of a column do not stand in line. Here a column is drawn with one
// count of decimals, the most any of its values shown has, each shorter value filled with
// zeros: `1.0`, `4.3`, `44.0`, `61.9`. Only what is drawn changes: the cells themselves, which
// are copied and searched, stay the engine's own figures.
//
// A plain number is filled; what is not one is left as it is: a missing value (`NA`), a
// number written with an exponent (`1.5e+12`, `2e-9`), `inf`, and any text.

/** A number written plainly: a sign, digits with the engine's commas, and decimals if any. */
const PLAIN = /^-?\d[\d,]*(?:\.(\d+))?$/;

/** How many decimals a cell has, where it is a plain number; `null` where it is not. */
export function decimalsIn(cell: string): number | null {
  const found = PLAIN.exec(cell);
  if (found === null) return null;
  return found[1]?.length ?? 0;
}

/** The most decimals any plain number among the cells has; 0 where none has any. */
export function mostDecimals(cells: Iterable<string>): number {
  let most = 0;
  for (const cell of cells) most = Math.max(most, decimalsIn(cell) ?? 0);
  return most;
}

/** A cell as the grid draws it in a column of `count` decimals: a plain number filled with zeros. */
export function withDecimals(cell: string, count: number): string {
  const has = decimalsIn(cell);
  if (has === null || has >= count) return cell;
  return `${cell}${has === 0 ? "." : ""}${"0".repeat(count - has)}`;
}
