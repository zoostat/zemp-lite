// The interface's text size (release 0.4, step 16; open decision #300, point 2, which sets the
// sizes of #33's larger type): Standard, 13.5 pixels, as the design guide has it; Large, 15;
// and Larger, 16.5; never under the standard. Menus, rows, labels and Help follow it, every
// size of the interface's text up to 17 pixels being drawn at its size times the scale
// (`--ui-scale`); the code keeps its own size (`--code-size`), and a screen's display
// headings, of 18 pixels and over, keep theirs. Kept in this browser under `zemp-text-size`.
import type { Kept } from "./theme";

export type TextSize = "standard" | "large" | "larger";

/** Each size, by its name, in pixels of the body's text. */
export const TEXT_SIZES: Record<TextSize, number> = { standard: 13.5, large: 15, larger: 16.5 };
export const STANDARD_TEXT = TEXT_SIZES.standard;
const KEY = "zemp-text-size";

/** What every interface size is multiplied by at a size. */
export function scaleOf(size: TextSize): number {
  return TEXT_SIZES[size] / STANDARD_TEXT;
}

/** The size kept, or the standard one where none is kept or what is kept is no size. */
export function keptTextSize(kept: Kept): TextSize {
  try {
    const word = kept.getItem(KEY);
    return word === "large" || word === "larger" ? word : "standard";
  } catch {
    return "standard";
  }
}

export function keepTextSize(kept: Kept, size: TextSize): void {
  try {
    kept.setItem(KEY, size);
  } catch {
    // The size holds for this visit.
  }
}
