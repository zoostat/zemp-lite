// **Open script ▾** of Script's bar (release 0.5, step 9; open decision #476, point 2): the
// scripts of the project in the order of its tree, each by its name with when it last ran.
import { when } from "../project/projects";

/** A script as the menu lists it. */
export interface Listed {
  path: string;
  /** Its name; its whole path where another script has the same name in another folder. */
  name: string;
  /** When it last ran, in words. */
  ran: string;
}

/**
 * When a script last ran, in words: "run at 13:37" where that was today, "run yesterday" and
 * "run 3 November" before; "not run yet" where this project remembers no run of it.
 */
export function ranWords(at: number | undefined, now: number): string {
  return at === undefined ? "not run yet" : `run ${when(at, now).replace(/^today, /, "at ")}`;
}

/** The scripts, each with the words of its line in the menu. */
export function scriptsOf(
  paths: readonly string[],
  ran: Readonly<Record<string, number>>,
  now: number,
): Listed[] {
  const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
  const names = paths.map(nameOf);
  return paths.map((path) => ({
    path,
    name: names.filter((one) => one === nameOf(path)).length > 1 ? path : nameOf(path),
    ran: ranWords(ran[path], now),
  }));
}

/** The line at the head of the menu: how many scripts the project has. */
export function scriptsHead(paths: readonly string[]): string {
  return paths.length === 0
    ? "No script in the project"
    : `${paths.length} script${paths.length === 1 ? "" : "s"} in the project`;
}
