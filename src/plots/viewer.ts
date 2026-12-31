// The plot viewer's own state, as pure functions: the plots of every script's latest run as
// the strip groups them, the order of the strip and the plots pinned side by side. All of it
// is view state (Zemp Specification, section 5). A plot is known by its `id`: its script and
// the text of its statement, which is what stays the same from one run to the next, with a
// count after it where two plots of a run share the text.
//
// From release 0.4 the strip holds the plots of each script's latest run in the window,
// grouped by script in the order of the project's tree (open decision #298, points 1 to 5).
// Until then it held the plots of the last run alone, and a plot's `id` was its name within
// its script (`bare`): a view file of 0.3.2 holds such names, and they are still known.
import type { Run } from "../output/run";
import { idOf, plotsOf, type PlotStatement } from "./figures";

/** The most plots that are compared side by side (section 7, "Compare"). */
export const MOST_PINNED = 4;

/**
 * Where a plot stands in a list of names the view file keeps, or -1: by its `id`, or by its
 * name within its script, which is how a view file of 0.3.2 names it.
 */
export function known(ids: string[], plot: PlotStatement): number {
  const at = ids.indexOf(plot.id);
  return at >= 0 ? at : ids.indexOf(plot.bare);
}

/** The plots of a run in the order the strip keeps: those it knows first, in its order, then the new ones. */
export function ordered(plots: PlotStatement[], order: string[]): PlotStatement[] {
  const place = (plot: PlotStatement) => {
    const at = known(order, plot);
    return at < 0 ? order.length : at;
  };
  return [...plots].sort((a, b) => place(a) - place(b) || a.line - b.line);
}

/** The order of the strip after the plot at `from` is moved to stand at `to`. */
export function moved(ids: string[], from: number, to: number): string[] {
  if (from < 0 || from >= ids.length || to < 0 || to >= ids.length || from === to) {
    return ids;
  }
  const now = [...ids];
  const [one] = now.splice(from, 1) as [string];
  now.splice(to, 0, one);
  return now;
}

/**
 * The names a list of the view file holds, each written as the strip's plots are now known:
 * a name of 0.3.2 becomes the `id` of each plot of the strip that it names. What names no
 * plot of the strip is kept as it is, for the run that may bring its plot back.
 */
export function renamed(ids: string[], strip: PlotStatement[]): string[] {
  const now: string[] = [];
  for (const id of ids) {
    const named = strip.some((plot) => plot.id === id)
      ? [id]
      : strip.filter((plot) => plot.bare === id).map((plot) => plot.id);
    for (const one of named.length === 0 ? [id] : named) {
      if (!now.includes(one)) now.push(one);
    }
  }
  return now;
}

/** The pins after a plot's pin is pressed: taken off where it was on, put on where there is room. */
export function toggled(pinned: string[], id: string): string[] {
  if (pinned.includes(id)) {
    return pinned.filter((one) => one !== id);
  }
  return pinned.length >= MOST_PINNED ? pinned : [...pinned, id];
}

/** The plots to compare: those pinned that the strip has, in its order; fewer than two is no comparison. */
export function compared(strip: PlotStatement[], pinned: string[]): PlotStatement[] {
  const found = strip.filter((plot) => known(pinned, plot) >= 0).slice(0, MOST_PINNED);
  return found.length >= 2 ? found : [];
}

/**
 * The name a script is shown by among others: its file's name, or its whole path where
 * another of them has a file of the same name in another folder.
 */
export function shortName(script: string, among: string[]): string {
  const file = (path: string) => path.split("/").at(-1) ?? path;
  const name = file(script);
  return among.some((other) => other !== script && file(other) === name) ? script : name;
}

/**
 * The group of the plots asked in the console (release 0.5, step 32; open decision #435, point
 * 11): the name it stands under in the place of a script's path, which no path begins with,
 * and with which the name of each run they are drawn from begins; and its words.
 */
export const ASKED = "console:";
export const ASKED_WORDS = "Asked in the console";

/** Whether a plot was asked in the console, and is not of a script's run. */
export const isAsked = (plot: { script: string }) => plot.script.startsWith(ASKED);

/** The plots of one script's latest run, as the strip groups them. */
export interface Group {
  script: string;
  /** The script's name as the strip heads its group. */
  name: string;
  /** The run that drew them: its number in the window, and the time of day it began. */
  number: number;
  clock: string;
  /** In the strip's order. */
  plots: PlotStatement[];
}

/**
 * The runs kept in the order of the project's tree: the scripts as the tree lists them, then
 * any script a run is kept of that the pane does not list (it has not read the project's
 * folder yet), by path.
 */
function inOrder(scripts: string[], runs: Record<string, Run>): string[] {
  const listed = scripts.filter((script) => runs[script] !== undefined);
  const others = Object.keys(runs)
    .filter((script) => !scripts.includes(script))
    .sort();
  return [...listed, ...others];
}

/**
 * The strip (open decision #298, point 1): the plots of each script's latest run, grouped by
 * script in the order of the project's tree. A script that drew no plot, or has not run, has no
 * group; nor has one whose run is still going, which has drawn nothing yet.
 */
export function grouped(scripts: string[], runs: Record<string, Run>, order: string[]): Group[] {
  const all = inOrder(scripts, runs);
  const among = [...scripts, ...all.filter((script) => !scripts.includes(script))];
  return all.flatMap((script) => {
    const run = runs[script] as Run;
    const plots = run.state === "running" ? [] : ordered(plotsOf(run), order);
    return plots.length === 0
      ? []
      : [
          {
            script,
            name: shortName(script, among),
            number: run.number,
            clock: run.clock,
            plots,
          },
        ];
  });
}

/** The groups the strip shows: every script's, or one script's alone (point 3). */
export function narrowed(groups: Group[], script: string | null): Group[] {
  return script === null ? groups : groups.filter((group) => group.script === script);
}

/** A script as a line of the menu **Every script ▾** has it (point 3). */
export interface Listed {
  script: string;
  /** The script's name as the menu writes it. */
  name: string;
  /** How many plots its latest run drew; `null` where it has not run in this window. */
  plots: number | null;
  /** The time of day its latest run began; empty where it has not run. */
  clock: string;
}

/**
 * The lines of the menu: every script of the project in the order of the project's tree, each
 * with the count of plots of its latest run and the time of that run, or as not run.
 */
export function listed(scripts: string[], runs: Record<string, Run>): Listed[] {
  const all = [
    ...scripts,
    ...Object.keys(runs)
      .filter((script) => !scripts.includes(script))
      .sort(),
  ];
  return all.map((script) => {
    const run = runs[script];
    const name = shortName(script, all);
    return run === undefined || run.state === "running"
      ? { script, name, plots: null, clock: "" }
      : { script, name, plots: plotsOf(run).length, clock: run.clock };
  });
}

/** A line of the menu in words: "main.zeff, 2 plots, run at 10:12", ", no plot, run at 10:16", ", not run". */
export function lineOf(one: Listed): string {
  if (one.plots === null) return `${one.name}, not run`;
  // Those asked in the console are of no one run.
  const when = one.clock === "" ? "" : `, run at ${one.clock}`;
  return `${one.name}, ${countOf(one.plots)}${when}`;
}

/** A count of plots in words: "no plot", "1 plot", "21 plots". */
export function countOf(plots: number): string {
  return plots === 0 ? "no plot" : plots === 1 ? "1 plot" : `${plots} plots`;
}

/**
 * What is kept by script after a file or a folder of the project is renamed or moved (`to`
 * the path it now has) or deleted (`to` is `null`): each entry of a script that was it, or
 * lay in it, under the script's new path, or gone (point 4: "a script deleted takes its plots
 * with it, and a script renamed keeps them").
 */
export function keptAfter<T>(
  kept: Record<string, T>,
  from: string,
  to: string | null,
): Record<string, T> {
  const now: Record<string, T> = {};
  for (const [script, value] of Object.entries(kept)) {
    const at = pathAfter(script, from, to);
    if (at !== null) now[at] = value;
  }
  return now;
}

/** A path after `from` became `to`, or `null` where it is gone; itself where it is neither `from` nor in it. */
export function pathAfter(path: string, from: string, to: string | null): string | null {
  if (path === from) return to;
  if (path.startsWith(`${from}/`)) return to === null ? null : `${to}${path.slice(from.length)}`;
  return path;
}

/**
 * A name the window keeps by script (a plot's `id`, a figure's, a theme's: the script, a line
 * break, the rest) after a rename, a move or a deletion: under the script's new path, or
 * `null` where its script is gone. A name of 0.3.2, which holds no script, is as it was.
 */
export function keyAfter(key: string, from: string, to: string | null): string | null {
  const cut = key.indexOf("\n");
  if (cut < 0) return key;
  const script = key.slice(0, cut);
  // A statement of several lines is a name of 0.3.2 with a line break in it, and no script's.
  if (!script.endsWith(".zeff")) return key;
  const at = pathAfter(script, from, to);
  return at === null ? null : idOf(at, key.slice(cut + 1));
}
