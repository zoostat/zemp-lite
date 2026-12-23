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

/**
 * The keys of the window of all a project's files (release 0.4.1, step 6; open decision #403,
 * point 3): ⌘O on a Mac, Ctrl O elsewhere. A browser opens a file of the computer with the same
 * keys, and gives them to a page that takes them: Chromium, Firefox and Safari each keep only
 * the keys of their own windows and tabs from a page (a new one, a closed one, leaving), and
 * this is none of those. So the keys are given in every browser. Checked by hand before a
 * release, with the other keys: a browser found to keep them is listed here, as for ⇧⌘E above,
 * and the window still opens by the project's name and from Files.
 */
export function openKeys(mac: boolean = isMac()): string {
  return mac ? "⌘O" : "Ctrl O";
}

/**
 * Whether a key pressed is that window's: O with this computer's key for commands, and no
 * other. On a Mac that key is ⌘ alone: ⌃O there is the editor's own key, which opens a line.
 */
export function isOpenKey(
  event: {
    key: string;
    shiftKey: boolean;
    metaKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
  },
  mac: boolean = isMac(),
): boolean {
  const command = mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  return event.key.toLowerCase() === "o" && command && !event.shiftKey && !event.altKey;
}

/**
 * The keys of Find in project (release 0.4.1, step 9; open decision #399): ⇧⌘F on a Mac,
 * Ctrl ⇧ F elsewhere. No browser's list of the keys it keeps from a page has them (⌃⌘F, not
 * these, is a Mac browser's full screen). Checked by hand before a release, with the other
 * keys; where a browser is found to keep them, the list of commands still opens the window.
 */
export function findKeys(mac: boolean = isMac()): string {
  return mac ? "⇧⌘F" : "Ctrl ⇧ F";
}

/**
 * Whether a key pressed is Find in project's: F with Shift and this computer's key for
 * commands, and no other.
 */
export function isFindKey(
  event: {
    key: string;
    shiftKey: boolean;
    metaKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
  },
  mac: boolean = isMac(),
): boolean {
  const command = mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  return event.key.toLowerCase() === "f" && command && event.shiftKey && !event.altKey;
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
