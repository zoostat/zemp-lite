// Frozen columns in the Data grid, chosen by the reader (open decision #390; release 0.4, step
// 27b). The view's alone, never the script's: kept for each frame of a project as its hidden
// columns are (`src/app/views.ts`).
//
// Until the reader chooses, the frame's first column is frozen with the row numbers, as step 7
// built it; a panel frame freezes its unit and its time instead (`worker` and `year` in
// `wages`). Frozen columns gather at the left in the frame's order, parted from the rest by a
// thin line. They take at most half the grid's width with the row numbers: a column past that
// stays among the rest, and the place says why.

/** A column the grid shows: its variable's name and its width in pixels. */
export interface Column {
  name: string;
  width: number;
}

/** The columns frozen until the reader chooses: the first, or a panel's unit and time. */
export function usualFrozen(
  names: string[],
  panel: { unit: string; time: string } | null,
): string[] {
  if (panel !== null) {
    const both = names.filter((name) => name === panel.unit || name === panel.time);
    if (both.length > 0) return both;
  }
  return names.slice(0, 1);
}

/**
 * The columns the reader froze, or the usual ones where none was chosen: in the frame's order,
 * and only those the frame has. An empty list kept is a choice of its own, no column frozen.
 */
export function frozenOf(
  kept: string[] | undefined,
  names: string[],
  panel: { unit: string; time: string } | null,
): string[] {
  const chosen = kept ?? usualFrozen(names, panel);
  return names.filter((name) => chosen.includes(name));
}

/** The grid's columns in the order they are drawn, with what is frozen of them. */
export interface Laid<T extends Column> {
  /** The columns shown, the frozen first: each with the place it stands at when frozen. */
  columns: { column: T; frozen: boolean; left: number }[];
  /** How many of `columns`, from the first, are frozen. */
  count: number;
  /** The columns chosen to be frozen that would pass half the grid's width, so are not. */
  refused: string[];
}

/**
 * Lay the columns shown out: the frozen ones first, in the frame's order, each standing after
 * the row numbers and the frozen ones before it, so long as they take at most half of `width`
 * with the row numbers; the rest after them, in the frame's order. With no width yet known
 * (the grid not yet laid out), the limit is not applied.
 */
export function laidOut<T extends Column>(
  shown: T[],
  frozen: string[],
  numbers: number,
  width: number,
): Laid<T> {
  const most = width > 0 ? width / 2 : Infinity;
  const kept: T[] = [];
  const refused: string[] = [];
  let left = numbers;
  for (const column of shown) {
    if (!frozen.includes(column.name)) continue;
    if (left + column.width <= most) {
      kept.push(column);
      left += column.width;
    } else {
      refused.push(column.name);
    }
  }
  const columns: Laid<T>["columns"] = [];
  let at = numbers;
  for (const column of kept) {
    columns.push({ column, frozen: true, left: at });
    at += column.width;
  }
  for (const column of shown) {
    if (!kept.includes(column)) columns.push({ column, frozen: false, left: 0 });
  }
  return { columns, count: kept.length, refused };
}

/** A column frozen or set free, in what is kept: `null` where the usual ones are back. */
export function frozenWith(now: string[], name: string, freeze: boolean): string[] {
  return freeze ? [...now.filter((one) => one !== name), name] : now.filter((one) => one !== name);
}

/** The note under the grid where a column chosen could not be frozen, in plain words. */
export function refusedSaid(refused: string[]): string {
  if (refused.length === 0) return "";
  const named =
    refused.length === 1
      ? refused[0]
      : `${refused.slice(0, -1).join(", ")} and ${refused[refused.length - 1]}`;
  const are = refused.length === 1 ? "is" : "are";
  return `${named} ${are} not frozen. Frozen columns take at most half the grid's width.`;
}
