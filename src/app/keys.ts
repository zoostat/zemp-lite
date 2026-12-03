// The keys of **Export project** (release 0.3.2, step 10; open decision #247, K4): ⇧⌘E on a
// Mac, Ctrl ⇧ E elsewhere. Where a browser keeps those keys for a thing of its own, the app
// does not take them and shows none: Firefox off the Mac opens its network tool with them,
// and Edge its search in the sidebar. Which browsers keep them is one of the checks made by
// hand before a release; this list is what those checks found.
import { isMac } from "./mac";

/** Whether the browser, by what it says of itself, keeps Ctrl ⇧ E (⇧⌘E) for itself. */
export function keepsExportKey(agent: string, mac: boolean): boolean {
  if (/\bEdg(e|A|iOS)?\//.test(agent)) return true;
  return /\bFirefox\//.test(agent) && !mac;
}

/** The keys of Export project as this computer writes them, or `null` where they are not given. */
export function exportKeys(
  agent: string = typeof navigator === "undefined" ? "" : navigator.userAgent,
  mac: boolean = isMac(),
): string | null {
  if (keepsExportKey(agent, mac)) return null;
  return mac ? "⇧⌘E" : "Ctrl ⇧ E";
}

/** Whether a key pressed is Export project's: E with Shift and the key for commands, and no other. */
export function isExportKey(event: {
  key: string;
  shiftKey: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
}): boolean {
  return (
    event.key.toLowerCase() === "e" &&
    event.shiftKey &&
    (event.metaKey || event.ctrlKey) &&
    !event.altKey
  );
}
