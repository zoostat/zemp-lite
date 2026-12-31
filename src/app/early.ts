// The changes a reader makes to a project's view before its kept view is read, gathered in
// one place (release 0.5, step 29; passed on by release 0.4.1, step 22).
//
// The engine may be ready, and the bars there to press, while the project is still being
// read. What stands until then is the usual view, and the reading replaces it by the view the
// project keeps. A pane pressed in that moment was put back; release 0.4.1 remembered the
// presses of panes, and left two cases: the other changes of the view (a width dragged, a
// fold) were still put back, and a page left in that moment noted nothing, the rest of the
// view not being known yet.
//
// So each such change is written down as what it is, a small fact and not the whole view.
// Once the kept view is read the changes are laid over it, in the order they were made. A page
// left before the reading notes the changes themselves in the browser's own record, which is
// written at once and outlasts the page (as `left.ts` notes a whole view), and the next
// opening of the project lays them over the kept view.
import type { Kept } from "../theme/theme";
import type { FilesView } from "./all-files";
import {
  PANES,
  besideWidth,
  consoleHeight,
  consoleWidth,
  leftWidth,
  pageShare,
  rightWidth,
  type ViewState,
} from "./views";

/** One change of a project's view, as the reader made it. */
export type Early =
  | { kind: "pane"; place: string; pane: string; open: boolean }
  | { kind: "width"; of: "left" | "right" | "beside"; width: number }
  | { kind: "console"; part: "open" | "beside" | "names"; on: boolean }
  | { kind: "console-size"; of: "height" | "width"; size: number }
  | { kind: "share"; share: number }
  | { kind: "fold"; path: string; folded: boolean }
  | { kind: "files"; view: FilesView };

const WIDTHS = {
  left: leftWidth,
  right: rightWidth,
  beside: besideWidth,
} as const;

/**
 * Make a change on a view, in place: the one way a reader's change of a pane, a width, how the
 * console stands, the page's share, a folder's fold or the list of the files comes to the view, before the kept
 * view is read and after it. A width is brought within its limits here, so that a change
 * read from a note is no wider than one dragged. A pane this build does not have is passed
 * over.
 */
export function lay(state: ViewState, change: Early): void {
  if (change.kind === "pane") {
    const place = (PANES as Record<string, Record<string, boolean>>)[change.place];
    if (place === undefined || !(change.pane in place)) return;
    const panes = state.panes as Record<string, Record<string, boolean>>;
    panes[change.place] = { ...panes[change.place], [change.pane]: change.open };
  } else if (change.kind === "width") {
    state[change.of].width = WIDTHS[change.of](change.width);
  } else if (change.kind === "console") {
    state.console = { ...state.console, [change.part]: change.on };
  } else if (change.kind === "console-size") {
    const size = (change.of === "height" ? consoleHeight : consoleWidth)(change.size);
    state.console = { ...state.console, [change.of]: size };
  } else if (change.kind === "share") {
    state.paper = { ...state.paper, share: pageShare(change.share) };
  } else if (change.kind === "fold") {
    const others = state.folded.filter((one) => one !== change.path);
    state.folded = change.folded ? [...others, change.path] : others;
  } else {
    state.files = change.view;
  }
}

/** What a note holds as a change, or `null` where it is not one. */
function changeOf(noted: unknown): Early | null {
  if (typeof noted !== "object" || noted === null) return null;
  const one = noted as Record<string, unknown>;
  const number = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value);
  if (one["kind"] === "pane") {
    const { place, pane, open } = one;
    if (typeof place !== "string" || typeof pane !== "string" || typeof open !== "boolean") {
      return null;
    }
    return { kind: "pane", place, pane, open };
  }
  if (one["kind"] === "width") {
    const { of, width } = one;
    if ((of !== "left" && of !== "right" && of !== "beside") || !number(width)) return null;
    return { kind: "width", of, width };
  }
  if (one["kind"] === "console") {
    const { part, on } = one;
    if ((part !== "open" && part !== "beside" && part !== "names") || typeof on !== "boolean") {
      return null;
    }
    return { kind: "console", part, on };
  }
  if (one["kind"] === "console-size") {
    const { of, size } = one;
    if ((of !== "height" && of !== "width") || !number(size)) return null;
    return { kind: "console-size", of, size };
  }
  if (one["kind"] === "share") {
    return number(one["share"]) ? { kind: "share", share: one["share"] } : null;
  }
  if (one["kind"] === "fold") {
    const { path, folded } = one;
    if (typeof path !== "string" || typeof folded !== "boolean") return null;
    return { kind: "fold", path, folded };
  }
  if (one["kind"] === "files") {
    const view = one["view"];
    return view === "tree" || view === "latest" ? { kind: "files", view } : null;
  }
  return null;
}

const EARLY = "zemp-views-early";

function read(kept: Kept): Record<string, Early[]> {
  try {
    const held = JSON.parse(kept.getItem(EARLY) ?? "{}") as unknown;
    if (typeof held !== "object" || held === null || Array.isArray(held)) return {};
    const all: Record<string, Early[]> = {};
    for (const [folder, noted] of Object.entries(held)) {
      if (!Array.isArray(noted)) continue;
      const changes = noted.map(changeOf).filter((one): one is Early => one !== null);
      if (changes.length > 0) all[folder] = changes;
    }
    return all;
  } catch {
    return {};
  }
}

/**
 * Note the changes made to a project's view before its kept view was read, as its page is
 * left. They follow what an earlier page noted and nobody has taken up: a page loaded twice
 * in a row, each time left before the reading, keeps the changes of both.
 */
export function noteEarly(kept: Kept, folder: string, changes: Early[]): void {
  if (changes.length === 0) return;
  try {
    const all = read(kept);
    kept.setItem(EARLY, JSON.stringify({ ...all, [folder]: [...(all[folder] ?? []), ...changes] }));
  } catch {
    // A browser that keeps no note forgets the changes, as before this step.
  }
}

/** Take up the changes noted for a project, once, in the order they were made. */
export function takeEarly(kept: Kept, folder: string): Early[] {
  const all = read(kept);
  const changes = all[folder];
  if (changes === undefined) return [];
  try {
    kept.setItem(
      EARLY,
      JSON.stringify(Object.fromEntries(Object.entries(all).filter(([name]) => name !== folder))),
    );
  } catch {
    // They are taken up all the same.
  }
  return changes;
}
