// The pages of Help read lately, for the front of Help (release 0.5, step 12; open decision
// #387, point 5): the last few pages a reader opened, the newest first, each once. They are
// kept with the project, in its view state, as the addresses of the pages (`address.ts`), so
// that what a later version adds, or a damaged file holds, is passed over when it is read.
import { addressOf, stopOf } from "./address";
import { same, type Stop } from "./history";

/** How many pages are kept. */
export const LATELY = 8;

/**
 * Whether a page is one a reader reads: a function's, a dataset's, a code's, a method's, a
 * page of the language or of the app's own. Home and the lists that lead to pages are not.
 */
export function isRead(stop: Stop): boolean {
  switch (stop.kind) {
    case "name":
    case "code":
    case "coming":
      return true;
    case "using":
      return stop.page !== null;
    case "method":
    case "language":
      return stop.name !== null;
    case "home":
    case "packages":
    case "package":
    case "codes":
    case "topic":
      return false;
  }
}

/**
 * The pages read lately once one more is opened: it stands first, and where it was in the
 * list before it is there once. Past `LATELY` pages the one read longest ago is forgotten.
 */
export function readNow(lately: Stop[], stop: Stop): Stop[] {
  if (!isRead(stop)) return lately;
  if (lately[0] !== undefined && same(lately[0], stop)) return lately;
  return [stop, ...lately.filter((one) => !same(one, stop))].slice(0, LATELY);
}

/** The pages as the view state keeps them: each by what follows the `#` of its address. */
export function keptLately(lately: Stop[]): string[] {
  return lately.map(addressOf);
}

/** The pages a view state names; whatever is not the address of a page read is passed over. */
export function latelyOf(from: unknown): Stop[] {
  if (!Array.isArray(from)) return [];
  let found: Stop[] = [];
  for (const one of [...from].reverse()) {
    const stop = typeof one === "string" ? stopOf(one) : null;
    if (stop !== null) found = readNow(found, stop);
  }
  return found;
}
