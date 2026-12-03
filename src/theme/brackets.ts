// Whether brackets and quotes are closed as they are typed (release 0.3.2, step 3; open
// decision #254): on unless the reader has switched it off, and remembered between visits
// under `zemp-close-brackets`, as the code's size is.
import type { Kept } from "./theme";

const KEY = "zemp-close-brackets";

/** Whether they are closed: as kept, and on where nothing is kept or what is kept is no answer. */
export function keptClosing(kept: Kept): boolean {
  try {
    return kept.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function keepClosing(kept: Kept, on: boolean): void {
  try {
    kept.setItem(KEY, on ? "on" : "off");
  } catch {
    // The choice holds for this visit.
  }
}
