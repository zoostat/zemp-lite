// Finishing on a shared computer (release 0.4, step 17; open decision #304, point 2). Zemp
// Lite has no accounts, so a browser cannot tell whose project is whose: the student ticks
// their own in the table, saves them, each as a zip as Export project writes it, and only
// then removes them from this browser, with a box to put the settings of #300 back to the
// usual ones. Nothing is removed that was not saved in the same pass, and a project not
// ticked is never touched. These are the rules of the pass; the band draws them.
import type { Kept } from "../theme/theme";

/** What has been done in this pass: the zips saved, by project, and whether it is over. */
export interface Pass {
  /** The projects ticked, by folder. */
  ticked: ReadonlySet<string>;
  /** The projects saved in this pass, by folder, with the zip's name. */
  saved: ReadonlyMap<string, string>;
}

/** The projects ticked and not yet saved in this pass, in the order of the table. */
export function unsaved(pass: Pass, order: readonly string[]): string[] {
  return order.filter((folder) => pass.ticked.has(folder) && !pass.saved.has(folder));
}

/**
 * Whether **Remove** is offered: something is ticked, and every project ticked has been saved
 * in this pass. A project ticked after the others were saved withholds it until it is saved.
 */
export function mayRemove(pass: Pass): boolean {
  return pass.ticked.size > 0 && [...pass.ticked].every((folder) => pass.saved.has(folder));
}

/**
 * The projects **Remove** takes off this browser: the ticked ones saved in this pass, and no
 * other; none at all while one ticked is unsaved.
 */
export function toRemove(pass: Pass, order: readonly string[]): string[] {
  return mayRemove(pass) ? order.filter((folder) => pass.ticked.has(folder)) : [];
}

/** "Week 3 and Homework 2", "A, B and C": the names of the projects, for a sentence. */
export function namesOf(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1) ?? ""}`;
}

/** "1 project", "2 projects". */
export const projectsWord = (count: number) => (count === 1 ? "1 project" : `${count} projects`);

/**
 * The names the settings of open decision #300 are kept under in this browser: the theme, the
 * code's size, the interface's text size, the brackets, the choices of Editing, and from
 * release 0.4.1, step 15, the buttons of the two bars (#403, point 9). The
 * projects screen's own records (when each project was opened, run and exported) go with the
 * projects themselves; the history of statements run lives in each project.
 */
export const SETTING_KEYS = [
  "zeff-theme",
  "zemp-code-size",
  "zemp-text-size",
  "zemp-close-brackets",
  "zemp-after-run",
  "zemp-completion",
  "zemp-call-usage",
  "zemp-run-key",
  "zemp-paper-wrap",
  "zemp-paper-spelling",
  "zemp-bars",
] as const;

/** Forget every setting kept, so that the next visit has the usual ones. */
export function forgetSettings(kept: Kept): void {
  for (const key of SETTING_KEYS) {
    try {
      kept.removeItem?.(key);
    } catch {
      // A browser that refuses keeps the setting; the page still shows the usual ones.
    }
  }
}
