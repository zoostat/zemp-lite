// The places that need no project (release 0.4.1, step 20b; open decision #433, as amended,
// point 3): Help and Settings. Each has an address of its own, the app's with `#/help` and a
// page after it (`help/address.ts`) or with `#/settings`. Given with no project open, the
// address opens the place in a window that has no project; given while a project is open, it
// opens the place in that project, which stays open.
import { addressOf, stopOf } from "../help/address";
import type { Stop } from "../help/history";

/** A place that needs no project, as an address names it: Help at a page, or Settings. */
export type Apart = { place: "help"; stop: Stop } | { place: "settings" };

const SETTINGS = "#/settings";

/** The place an address names, by what follows its `#`; `null` where it names neither. */
export function apartOf(hash: string): Apart | null {
  if (hash === SETTINGS) return { place: "settings" };
  const stop = stopOf(hash);
  return stop === null ? null : { place: "help", stop };
}

/** What follows the `#` of the address that opens the place. */
export function addressOfApart(apart: Apart): string {
  return apart.place === "settings" ? SETTINGS : addressOf(apart.stop);
}
