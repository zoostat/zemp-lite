// The editing choices of this window, for the components (release 0.4, step 15; open decision
// #300, point 3).
import { USUAL_EDITING, keepEditing, keptEditing, type Editing } from "./editing";
import { browserStorage } from "./theme.svelte";

export const editing = $state<Editing>({ ...USUAL_EDITING });

export function startEditing(): void {
  Object.assign(editing, keptEditing(browserStorage()));
}

/** Choose one, and keep it for the next visit. */
export function chooseEditing<Which extends keyof Editing>(
  which: Which,
  value: Editing[Which],
): void {
  editing[which] = value;
  keepEditing(browserStorage(), which, value);
}
