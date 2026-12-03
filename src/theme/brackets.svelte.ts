// Whether brackets and quotes are closed as they are typed, in this window, for the editor
// and the console line (release 0.3.2, step 3; open decision #254).
import { keepClosing, keptClosing } from "./brackets";
import { browserStorage } from "./theme.svelte";

export const closing = $state<{ on: boolean }>({ on: true });

export function startClosing(): void {
  closing.on = keptClosing(browserStorage());
}

/** Switch it, and keep the choice for the next visit. */
export function switchClosing(): void {
  closing.on = !closing.on;
  keepClosing(browserStorage(), closing.on);
}
