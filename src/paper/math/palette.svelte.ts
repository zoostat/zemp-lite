// The palette of symbols under a paper's text (release 0.4.1, step 16b; open decision #437,
// point 5 of the revamp): whether it is open, and the group it shows. It is the window's, so
// that it is still open when the Paper place is come back to; it is kept nowhere, and a
// window opened anew has it closed.
import type { Group } from "./pieces";

class Palette {
  open = $state(false);
  group = $state<Group>("Statistics");
}

/** The palette of symbols, for the window. */
export const palette = new Palette();
