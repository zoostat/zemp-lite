// View state: what is shown, never what is computed (Zemp Specification, section 5, "Analysis
// state and view state"). The layout of a window is kept with its project, in
// `.zemp/views.json`, which a replication package omits: which panes are open and how wide,
// what is unfolded, the place shown, the views of the data and of the plots. Whatever the
// file holds that is not understood is passed over, and the default is used in its place, so
// a file written by a later version, or damaged, never keeps a project from opening.
//
// From Zemp Lite 0.2.1 every place has a left pane, the place itself and a right pane, each
// pane opened and closed by its own link (open decision #203), and the file says which panes
// of each place are open and how wide the two sides are. From 0.2.3 the left pane of Help is
// **Topics** (open decision #211; it was **Outline**), and the file says which of its sections
// the reader folded or unfolded; its right pane is **On this page** (#211, item 13; it was
// **Related functions**). From 0.3 there is a fifth place, **Paper**: the file says which of
// its panes are open, the paper it has open, and the page's share of its width. From 0.3.1
// (version 6; open decision #245) the frames of a run are a menu of the Data place's row, not
// a pane, so the file no longer says whether that pane is open; and **Variables** is what the
// Data place shows in place of the grid, said by the same word as the pane it was; and the
// plots of a run are a strip of the Plots place's row, no longer a pane; the plot's panel at
// the right is still shown and hidden, under the word it had. From 0.4 (version 7; open
// decision #298) the Plots and Data places hold the plots and frames of every script's latest
// run, so a plot and a frame are named by their script and their name, the two on two lines,
// and the file says the script whose plots are shown alone. A name of version 6, a frame's or
// a plot's with no script, is still read and matched (`src/data/frames.ts`, `src/plots/viewer.ts`),
// so that a project of 0.3.2 opens with nothing lost. From 0.4.1 (version 8; open decision
// #403) the files of a project are a window of the top bar and no pane of Script or of Paper:
// the file no longer says whether that pane is open, and says how the window lists the files.
// A file of 0.4 that names the pane is read as before, the pane passed over, so that a project
// of 0.4 opens with nothing lost. From 0.5 (version 9; open decision #387) Help has no pane:
// the index at its left is gone, and its front is a search field and plain lists. The file
// no longer says whether Topics is open nor which of its sections are folded; it says the
// pages of Help read lately. What a file of 0.4.1 says of Topics is passed over. Beside the
// script stands a column of Help (release 0.5, step 13; open decision #387, point 3): whether
// it is open is a pane of Script, `help`, and its width is `beside.width`. A file that says
// neither opens with the column closed, at its usual width. And `console` (step 32; open
// decision #435, point 1) says how the console stands: whether its pane is open, whether it is
// beside the place or under it, whether its names are shown, and its height and its width. A
// file that does not say opens with the console closed, as one line at the foot.

import type { View } from "../engine/messages";
import { keptLately, latelyOf } from "../help/lately";
import type { FilesView } from "./all-files";

/** The version of the view state this build writes; a file without one is of version 1. */
export const VIEWS_VERSION = 9;

/**
 * The panes of each place, and whether each is open in a project opened for the first time
 * (#203): beside the script, Outline closed and Notes open (the files of the project were a
 * pane, Project, of Script and of Paper until 0.4.1: open decision #403); in the Data place,
 * the grid shown and not the variables (#245; the list of frames was a pane until 0.3.1);
 * in the Plots place the plot's panel open (#245: the plots of the run are a strip of the
 * row, always there; they were a pane until 0.3.1); beside a page of Help nothing (Topics
 * was its pane until 0.5: open decision #387; the sections of the page open are a part of
 * the page from 0.2.4: #220, item 7); beside a paper, Outline closed and the page open.
 */
export const PANES = {
  script: { outline: false, notes: true, help: false },
  data: { variables: false },
  plots: { about: true },
  paper: { outline: false, page: true },
  help: {},
} as const;
export type PlaceName = keyof typeof PANES;
export type PaneName<P extends PlaceName> = keyof (typeof PANES)[P];
/** Which panes are open, for each place. */
export type PaneState = { [P in PlaceName]: { -readonly [N in PaneName<P>]: boolean } };

/** How the console stands in the window: one for every place (open decision #435, point 1). */
export interface ConsoleView {
  open: boolean;
  /** Whether it is beside the place shown, and not under it. */
  beside: boolean;
  /** Whether the names made in it, and the script's, are shown. */
  names: boolean;
  /** Its height under the place and its width beside it, each as last dragged, in pixels. */
  height: number;
  width: number;
}

export interface ViewState {
  /** How the console stands. */
  console: ConsoleView;
  /** Which panes of each place are open (#203). */
  panes: PaneState;
  /** The right pane of a place: its width, in pixels. */
  right: { width: number };
  /** The column of Help beside the script: the width it is given, in pixels. */
  beside: { width: number };
  /** The margin editor's view of the scripts. */
  script: {
    /** For each script, by its path, the lines of the statements whose output is unfolded. */
    unfolded: Record<string, number[]>;
    /**
     * When each script last ran, by its path, in milliseconds since 1970 (release 0.5, step
     * 9; open decision #476, point 2): **Open script ▾** says it. The results of a run last
     * as long as the window does; this is remembered after it.
     */
    ran: Record<string, number>;
  };
  /**
   * The data viewer: the frame shown, by its script and the name of its binding (`frameKey`;
   * by the name alone in a file of 0.3.2); the variable chosen for its card; and, for each
   * frame, the variables hidden from the grid.
   * Hiding is the view's alone: a hidden variable is still in every result and export. And
   * for each frame, how it is shown: kept to the rows of a condition, sorted and searched,
   * which the viewer's Copy as Zeff writes as a statement and the script never holds.
   */
  data: {
    frame: string | null;
    variable: string | null;
    hidden: Record<string, string[]>;
    /**
     * For each frame, the columns the reader froze (open decision #390; release 0.4, step
     * 27b), by their names: a frame not named has the usual ones, its first column or a
     * panel's unit and time (`src/data/frozen.ts`); an empty list, none.
     */
    frozen: Record<string, string[]>;
    shown: Record<string, View>;
    /**
     * For each frame, the suggested kinds put off by **Not now** (open decision #305, point
     * 3; release 0.4, step 10), each by its variable and its kind: hidden for the project,
     * and nothing else changed.
     */
    putOff: Record<string, string[]>;
  };
  /**
   * Help: the pages read lately, the newest first, each by what follows the `#` of its
   * address (release 0.5, step 12; open decision #387, point 5; `help/lately.ts`). The
   * front of Help lists them.
   */
  help: { lately: string[] };
  /**
   * The Paper place: the paper it has open, by its path, or `null` where it has none; and the
   * share of the place's width the page takes beside the source; and the size the page is
   * drawn at, to fit the width of its pane or at a per cent of its printed size; and whether
   * the source shown is the paper's settings file and not its writing (release 0.4, step 20),
   * or its file of references (step 21): never both.
   */
  paper: {
    open: string | null;
    share: number;
    size: PageSize;
    settings: boolean;
    references: boolean;
  };
  /** The parts of the file this build does not know, kept as they were (a later build's). */
  others: Record<string, unknown>;
  /** The left pane of a place: its width, in pixels. */
  left: { width: number };
  /**
   * What has been opened, in order: `file:` and a path of the project, or `view:` and a
   * viewer's name. (The one shown is the place; a script opened is shown in the Script place.)
   */
  tabs: string[];
  /** The one shown, one of `tabs`, or `null` where none is open. */
  active: string | null;
  /** The folders folded away in the project tree, by path. */
  folded: string[];
  /** How the window of all the files lists them: as the tree, or the one changed last first. */
  files: FilesView;
  /** The plot viewer: each plot is named by its script and the text of its statement (until 0.4, by the text alone). */
  plots: {
    /** The order of the gallery strip. */
    order: string[];
    /** The plots pinned side by side, two to four of them. */
    pinned: string[];
    /** The plot shown, or `null` for the first of the strip. */
    shown: string | null;
    /**
     * The script whose plots the strip shows alone, by its path, or `null` for the plots of
     * every script (open decision #298, point 3; from release 0.4).
     */
    script: string | null;
    /** The size plots are drawn at: to fit the pane, or a page of a journal or a slide. */
    page: "fit" | "one_column" | "two_column" | "slide";
  };
}

/** The narrowest and the widest the left pane of a place goes. */
export const LEFT_WIDTH = { least: 180, most: 520, usual: 268 } as const;
/** The narrowest and the widest the right pane of a place goes. */
export const RIGHT_WIDTH = { least: 240, most: 560, usual: 310 } as const;

/**
 * The narrowest and the widest the column of Help beside the script goes, and its width in a
 * project that has not set one (open decision #387, point 3: 450 pixels).
 */
export const BESIDE_WIDTH = { least: 300, most: 640, usual: 450 } as const;
/** What the column leaves the rest of the window, whatever width it was given. */
export const BESIDE_LEAVES = 664;

/**
 * The least and the usual height of the console under a place, and what it leaves the rest of
 * the window; and the same of its width beside a place (open decision #435, point 1). A window
 * too narrow for a console of the least width beside a place has it under the place.
 */
export const CONSOLE_HEIGHT = { least: 130, most: 2000, usual: 300, leaves: 260 } as const;
export const CONSOLE_WIDTH = { least: 340, most: 2000, usual: 470, leaves: 940 } as const;

/** The least, the most and the usual share of the Paper place its page takes. */
export const PAGE_SHARE = { least: 0.25, most: 0.75, usual: 0.5 } as const;

/** The size a paper's page is drawn at: to the width of its pane, or a per cent of its printed size. */
export type PageSize = "fit" | number;
/** The sizes a page is drawn at, in per cent of its printed size, from the smallest. */
export const PAGE_SIZES = [50, 67, 80, 90, 100, 110, 125, 150, 175, 200] as const;
/** The smallest and the largest of them. */
export const PAGE_SIZE = { least: 50, most: 200 } as const;

/**
 * The size a step smaller (−1) or larger (+1) than a page now drawn at `now` per cent: the
 * next of the sizes below or above it, and the same size where there is none.
 */
export function pageSizeStep(now: number, direction: -1 | 1): number {
  const next =
    direction === 1
      ? PAGE_SIZES.find((size) => size > now + 0.5)
      : [...PAGE_SIZES].reverse().find((size) => size < now - 0.5);
  return next ?? (direction === 1 ? PAGE_SIZE.most : PAGE_SIZE.least);
}

/** The tab of the plot viewer. */
export const PLOTS = "view:plots";
/** A frame's view as the file has it; `null` where it is not one, or is the frame as it is. */
function viewOf(from: unknown): View | null {
  if (typeof from !== "object" || from === null) return null;
  const one = from as Record<string, unknown>;
  const where = typeof one["where"] === "string" ? one["where"] : "";
  const search = typeof one["search"] === "string" ? one["search"] : "";
  const sort = one["sort"] as Record<string, unknown> | null | undefined;
  const sorted =
    typeof sort === "object" && sort !== null && typeof sort["variable"] === "string"
      ? { variable: sort["variable"], desc: sort["desc"] === true }
      : null;
  if (where === "" && search === "" && sorted === null) return null;
  return { where, sort: sorted, search };
}

/** The tab of the data viewer. */
export const DATA = "view:data";
/** The tab of the Help place. */
export const HELP = "view:help";
/** The tab of the Paper place. */
export const PAPER = "view:paper";
/**
 * The tab of the Settings place (release 0.4, step 15; open decision #300): a place of its
 * own, apart from the places of the work, reached by the gear at the foot of the side menu.
 */
export const SETTINGS = "view:settings";

/** The tab of a file of the project. */
export const fileTab = (path: string) => `file:${path}`;
/** The path of a file's tab, or `null` for a tab that is not a file's. */
export const tabPath = (tab: string) => (tab.startsWith("file:") ? tab.slice(5) : null);

/**
 * The script a project opens on where no file is open in it and it holds no
 * `scripts/main.zeff` (release 0.4.1, step 19): the first of its scripts, in the order the
 * list of its files has them, those of `scripts/` before any other. A study of the example
 * projects is such a project: its scripts are numbered, and none is called `main`. `null`
 * where the project has no script. The interface's own files and the engine's are no scripts
 * of the project.
 */
export function firstScript(paths: readonly string[]): string | null {
  const scripts = paths
    .filter((path) => path.endsWith(".zeff") && !/^\.(zemp|zeff)\//.test(path))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return scripts.find((path) => path.startsWith("scripts/")) ?? scripts[0] ?? null;
}

/** A project opened for the first time: its main script in a tab. */
export function usual(): ViewState {
  return {
    console: {
      open: false,
      beside: false,
      names: true,
      height: CONSOLE_HEIGHT.usual,
      width: CONSOLE_WIDTH.usual,
    },
    panes: {
      script: { ...PANES.script },
      data: { ...PANES.data },
      plots: { ...PANES.plots },
      paper: { ...PANES.paper },
      help: { ...PANES.help },
    },
    right: { width: RIGHT_WIDTH.usual },
    beside: { width: BESIDE_WIDTH.usual },
    script: { unfolded: {}, ran: {} },
    data: { frame: null, variable: null, hidden: {}, frozen: {}, shown: {}, putOff: {} },
    help: { lately: [] },
    paper: { open: null, share: PAGE_SHARE.usual, size: "fit", settings: false, references: false },
    others: {},
    left: { width: LEFT_WIDTH.usual },
    tabs: [fileTab("scripts/main.zeff")],
    active: fileTab("scripts/main.zeff"),
    folded: [],
    files: "latest",
    plots: { order: [], pinned: [], shown: null, script: null, page: "fit" },
  };
}

const within = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));

/** The width the left pane is given when `width` is asked for. */
export const leftWidth = (width: number) =>
  Math.round(within(width, LEFT_WIDTH.least, LEFT_WIDTH.most));

/** The width the right pane is given when `width` is asked for. */
export const rightWidth = (width: number) =>
  Math.round(within(width, RIGHT_WIDTH.least, RIGHT_WIDTH.most));

/** The width the column of Help beside the script is given when `width` is asked for. */
export const besideWidth = (width: number) =>
  Math.round(within(width, BESIDE_WIDTH.least, BESIDE_WIDTH.most));

/**
 * The width the column is drawn at in a window `window` pixels wide: the width it was given,
 * and no more than leaves the rest of the window 664 pixels, so that a column of 450 pixels
 * is 360 in a window of 1,024 (open decision #387, point 3). Never narrower than its least.
 */
export const besideShown = (given: number, window: number) =>
  Math.max(BESIDE_WIDTH.least, Math.min(besideWidth(given), Math.round(window) - BESIDE_LEAVES));

/** The height and the width the console is given when one is asked for. */
export const consoleHeight = (height: number) =>
  Math.round(within(height, CONSOLE_HEIGHT.least, CONSOLE_HEIGHT.most));
export const consoleWidth = (width: number) =>
  Math.round(within(width, CONSOLE_WIDTH.least, CONSOLE_WIDTH.most));

/** Whether a window `width` pixels wide has room for the console beside a place. */
export const consoleFits = (width: number) => width - CONSOLE_WIDTH.leaves >= CONSOLE_WIDTH.least;

/** The most a console may be drawn at in a window of a size: what leaves the rest its room. */
export const consoleMost = (of: "height" | "width", window: number) => {
  const { least, leaves } = of === "height" ? CONSOLE_HEIGHT : CONSOLE_WIDTH;
  return Math.max(least, Math.round(window) - leaves);
};

/** The share of the Paper place the page is given when `share` is asked for, to a hundredth. */
export const pageShare = (share: number) =>
  Math.round(within(share, PAGE_SHARE.least, PAGE_SHARE.most) * 100) / 100;

/** The view state a file holds, each part that cannot be read replaced by the usual one. */
export function readViews(text: string | null): ViewState {
  const state = usual();
  let held: unknown;
  try {
    held = JSON.parse(text ?? "");
  } catch {
    return state;
  }
  if (typeof held !== "object" || held === null) {
    return state;
  }
  const from = held as Record<string, unknown>;
  // The panes of each place, as a file of version 3 says them. A pane the file does not name,
  // or names with anything but a truth value, stands as in a project opened for the first time.
  const panes = from["panes"] as Record<string, unknown> | undefined;
  if (typeof panes === "object" && panes !== null) {
    for (const place of Object.keys(PANES) as PlaceName[]) {
      const said = panes[place] as Record<string, unknown> | undefined;
      if (typeof said !== "object" || said === null) continue;
      const open = state.panes[place] as Record<string, boolean>;
      for (const pane of Object.keys(PANES[place])) {
        if (typeof said[pane] === "boolean") open[pane] = said[pane];
      }
    }
  }
  const console_ = from["console"] as Record<string, unknown> | undefined;
  if (typeof console_ === "object" && console_ !== null) {
    for (const part of ["open", "beside", "names"] as const) {
      if (typeof console_[part] === "boolean") state.console[part] = console_[part];
    }
    const { height, width } = console_;
    if (typeof height === "number" && Number.isFinite(height)) {
      state.console.height = consoleHeight(height);
    }
    if (typeof width === "number" && Number.isFinite(width)) {
      state.console.width = consoleWidth(width);
    }
  }
  // The pages of Help read lately: whatever is not the address of a page is passed over.
  const lately = (from["help"] as Record<string, unknown> | undefined)?.["lately"];
  state.help.lately = keptLately(latelyOf(lately));
  const paper = from["paper"] as Record<string, unknown> | undefined;
  if (typeof paper === "object" && paper !== null) {
    if (typeof paper["open"] === "string" && paper["open"] !== "") state.paper.open = paper["open"];
    if (typeof paper["share"] === "number" && Number.isFinite(paper["share"])) {
      state.paper.share = pageShare(paper["share"]);
    }
    const size = paper["size"];
    if (typeof size === "number" && (PAGE_SIZES as readonly number[]).includes(size)) {
      state.paper.size = size;
    }
    if (paper["settings"] === true) state.paper.settings = true;
    else if (paper["references"] === true) state.paper.references = true;
  }
  const right = from["right"] as Record<string, unknown> | undefined;
  if (typeof right === "object" && right !== null) {
    if (typeof right["width"] === "number" && Number.isFinite(right["width"])) {
      state.right.width = rightWidth(right["width"]);
    }
  }
  const beside = from["beside"] as Record<string, unknown> | undefined;
  if (typeof beside === "object" && beside !== null) {
    if (typeof beside["width"] === "number" && Number.isFinite(beside["width"])) {
      state.beside.width = besideWidth(beside["width"]);
    }
  }
  // A file of version 1 or 2 said three of them where the viewers then kept them.
  const earlier = typeof panes !== "object" || panes === null;
  const script = from["script"] as Record<string, unknown> | undefined;
  if (typeof script === "object" && script !== null) {
    if (earlier && typeof script["notes"] === "boolean") state.panes.script.notes = script["notes"];
    const unfolded = script["unfolded"];
    if (typeof unfolded === "object" && unfolded !== null && !Array.isArray(unfolded)) {
      for (const [path, lines] of Object.entries(unfolded as Record<string, unknown>)) {
        if (Array.isArray(lines)) {
          const kept = lines.filter(
            (line): line is number => Number.isInteger(line) && (line as number) >= 1,
          );
          if (kept.length > 0)
            state.script.unfolded[path] = [...new Set(kept)].sort((a, b) => a - b);
        }
      }
    }
    const ran = script["ran"];
    if (typeof ran === "object" && ran !== null && !Array.isArray(ran)) {
      for (const [path, at] of Object.entries(ran as Record<string, unknown>)) {
        if (typeof at === "number" && Number.isFinite(at) && at > 0) state.script.ran[path] = at;
      }
    }
  }
  const data = from["data"] as Record<string, unknown> | undefined;
  if (typeof data === "object" && data !== null) {
    if (typeof data["frame"] === "string") state.data.frame = data["frame"];
    if (typeof data["variable"] === "string") state.data.variable = data["variable"];
    const hidden = data["hidden"];
    if (typeof hidden === "object" && hidden !== null && !Array.isArray(hidden)) {
      for (const [frame, names] of Object.entries(hidden as Record<string, unknown>)) {
        if (Array.isArray(names)) {
          const kept = [...new Set(names.filter((one): one is string => typeof one === "string"))];
          if (kept.length > 0) state.data.hidden[frame] = kept;
        }
      }
    }
    const frozen = data["frozen"];
    if (typeof frozen === "object" && frozen !== null && !Array.isArray(frozen)) {
      for (const [frame, names] of Object.entries(frozen as Record<string, unknown>)) {
        if (Array.isArray(names)) {
          state.data.frozen[frame] = [
            ...new Set(names.filter((one): one is string => typeof one === "string")),
          ];
        }
      }
    }
    const putOff = data["putOff"];
    if (typeof putOff === "object" && putOff !== null && !Array.isArray(putOff)) {
      for (const [frame, keys] of Object.entries(putOff as Record<string, unknown>)) {
        if (Array.isArray(keys)) {
          const kept = [...new Set(keys.filter((one): one is string => typeof one === "string"))];
          if (kept.length > 0) state.data.putOff[frame] = kept;
        }
      }
    }
    const shown = data["shown"];
    if (typeof shown === "object" && shown !== null && !Array.isArray(shown)) {
      for (const [frame, view] of Object.entries(shown as Record<string, unknown>)) {
        const read = viewOf(view);
        if (read !== null) state.data.shown[frame] = read;
      }
    }
  }
  // What a file of version 1 or 2 said of the layouts that are gone (which one, and the share
  // of the pane its output took) is passed over, not kept as a later build's.
  const known = new Set(["version", "layout", "output", ...Object.keys(state)]);
  for (const [key, value] of Object.entries(from)) {
    if (!known.has(key)) state.others[key] = value;
  }
  const left = from["left"] as Record<string, unknown> | undefined;
  if (typeof left === "object" && left !== null) {
    if (typeof left["width"] === "number" && Number.isFinite(left["width"])) {
      state.left.width = leftWidth(left["width"]);
    }
  }
  const texts = (value: unknown): string[] | null =>
    Array.isArray(value) && value.every((one) => typeof one === "string")
      ? [...new Set(value as string[])]
      : null;
  const tabs = texts(from["tabs"]);
  if (tabs !== null) {
    state.tabs = tabs.filter((tab) => tab.startsWith("file:") || tab.startsWith("view:"));
    const active = from["active"];
    state.active =
      typeof active === "string" && state.tabs.includes(active) ? active : (state.tabs[0] ?? null);
  }
  state.folded = texts(from["folded"]) ?? [];
  if (from["files"] === "tree" || from["files"] === "latest") state.files = from["files"];
  const plots = from["plots"] as Record<string, unknown> | undefined;
  if (typeof plots === "object" && plots !== null) {
    state.plots.order = texts(plots["order"]) ?? [];
    state.plots.pinned = (texts(plots["pinned"]) ?? []).slice(0, 4);
    if (typeof plots["shown"] === "string") state.plots.shown = plots["shown"];
    if (typeof plots["script"] === "string") state.plots.script = plots["script"];
    const page = plots["page"];
    if (page === "fit" || page === "one_column" || page === "two_column" || page === "slide") {
      state.plots.page = page;
    }
  }
  return state;
}

/** The view state as the file holds it: its version first, and the parts not known kept. */
export function writeViews(state: ViewState): string {
  const { others, ...known } = state;
  return `${JSON.stringify({ ...others, version: VIEWS_VERSION, ...known }, null, 2)}\n`;
}

/**
 * The views a start begins from (release 0.2.4, step 11; open decision #220, item 8): whatever
 * place a project was left on, it opens on the Script place, with the file it last showed
 * there; and the first click on Help shows its front. Everything else is as the project
 * keeps it. Within a visit the reader's choices stand: Help returns to the page being read.
 */
export function started(state: ViewState): ViewState {
  const file = (tab: string) => tab.startsWith("file:");
  const active =
    state.active !== null && file(state.active)
      ? state.active
      : (state.tabs.find((tab) => file(tab) && tab.endsWith(".zeff")) ??
        state.tabs.find(file) ??
        null);
  return { ...state, active };
}

/**
 * The views a start begins from where the reader turned to a place while the project's kept
 * view was still being read (release 0.4, step 28): the place stands, the reader having
 * chosen it in the project now open, and everything else is as `started` gives it. A file
 * shown then is the usual view's, not the reader's choice, and is left to `started`.
 */
export function startedAt(state: ViewState, shown: string | null): ViewState {
  const begun = started(state);
  return shown !== null && shown.startsWith("view:")
    ? { ...begun, ...withTab(begun, shown) }
    : begun;
}

/** The lines unfolded in `path` with the output of the statement at `line` unfolded or folded. */
export function unfoldToggled(state: ViewState, path: string, line: number): number[] {
  const now = state.script.unfolded[path] ?? [];
  return now.includes(line)
    ? now.filter((one) => one !== line)
    : [...now, line].sort((a, b) => a - b);
}

/** The tabs with `tab` open and shown; a tab already open is shown, not opened twice. */
export function withTab(state: ViewState, tab: string): Pick<ViewState, "tabs" | "active"> {
  return { tabs: state.tabs.includes(tab) ? state.tabs : [...state.tabs, tab], active: tab };
}
