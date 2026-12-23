// The buttons of the two bars in this window, for the components (release 0.4.1, step 15;
// open decision #403, points 8 and 9).
import { USUAL_BARS, keepBars, keptBars, type BarName, type Bars, type ButtonOf } from "./bars";
import { browserStorage } from "./theme.svelte";

export const bars = $state<Bars>({
  script: { ...USUAL_BARS.script },
  paper: { ...USUAL_BARS.paper },
});

function take(from: Bars): void {
  Object.assign(bars.script, from.script);
  Object.assign(bars.paper, from.paper);
}

export function startBars(): void {
  take(keptBars(browserStorage()));
}

/** Switch one button on or off, and keep the choice for the next visit. */
export function chooseBar<B extends BarName>(bar: B, button: ButtonOf<B>, shown: boolean): void {
  (bars[bar] as Record<string, boolean>)[button] = shown;
  keepBars(browserStorage(), bars);
}

/** Put back the buttons Zemp Lite starts with. */
export function usualBars(): void {
  take(USUAL_BARS);
  keepBars(browserStorage(), bars);
}
