// The interface's text size in this window (release 0.4, step 16), written into the page as
// `--ui-scale`, which every interface size of text reads.
import { keepTextSize, keptTextSize, scaleOf, type TextSize } from "./textsize";
import { browserStorage } from "./theme.svelte";

export const textSize = $state<{ size: TextSize }>({ size: "standard" });

function show(size: TextSize): void {
  textSize.size = size;
  document.documentElement.style.setProperty("--ui-scale", String(scaleOf(size)));
  document.documentElement.dataset["textSize"] = size;
}

export function startTextSize(): void {
  show(keptTextSize(browserStorage()));
}

/** Choose a size, and keep it for the next visit. */
export function chooseTextSize(size: TextSize): void {
  show(size);
  keepTextSize(browserStorage(), size);
}
