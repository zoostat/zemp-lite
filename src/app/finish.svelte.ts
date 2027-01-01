// The settings of Settings put back to the usual ones in this window, and forgotten by the
// browser (release 0.4, step 17; open decision #304, point 2): the box of **Remove** on a
// shared computer.
import { closing } from "../theme/brackets.svelte";
import { codeUsual } from "../theme/codesize.svelte";
import { usualBars } from "../theme/bars.svelte";
import { USUAL_EDITING } from "../theme/editing";
import { chooseEditing } from "../theme/editing.svelte";
import { chooseTextSize } from "../theme/textsize.svelte";
import { browserStorage, chooseTheme } from "../theme/theme.svelte";
import { forgetSettings } from "./finish";

export function usualSettings(): void {
  chooseTheme("computer");
  codeUsual();
  chooseTextSize("standard");
  closing.on = true;
  for (const which of Object.keys(USUAL_EDITING) as (keyof typeof USUAL_EDITING)[]) {
    chooseEditing(which, USUAL_EDITING[which]);
  }
  usualBars();
  // Each choice above was kept as it was made; the browser now forgets them all.
  forgetSettings(browserStorage());
}
