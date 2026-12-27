// The buttons of Script's bar and of Paper's (release 0.4.1, step 15; open decision #403,
// points 8 and 9): Settings → Bars has a switch for each, and a button switched off leaves the
// bar and nothing else: its key answers as before and its line stays in ⌘K. As Zemp Lite
// starts every button is on but **Outline**, in both bars: the pane opens from ⌘K, from
// **View ▾** in Paper, or once its button is switched on.
//
// Kept in this browser for every project, as the other settings are, under one name,
// `zemp-bars`: the buttons the reader has switched away from how Zemp Lite starts, and no
// others, so that a button a later release adds, or starts differently, reaches every reader
// who never chose for it. Where nothing is kept, or what is kept is no answer, the bars are as
// Zemp Lite starts: so they are in a browser that last ran 0.4, which kept nothing of them.
//
// From release 0.5, step 9 (open decision #476, point 2) Script's bar has **Open script ▾** at
// its left, and its buttons stand in another order; **Notes** is called **Margin**. It is kept
// under the name it had, `notes`, so that a bar kept by 0.4.1 is read with nothing lost.
//
// From release 0.5, step 13 (open decision #387, point 3) Script's bar has **Help** after
// **Margin**: it shows and hides the column of Help beside the script, as F1 does. A bar
// kept before this step says nothing of it, and the button stands.
import type { Kept } from "./theme";

/** The buttons of each bar, in the order they stand, each with the words it shows. */
export const BAR_BUTTONS = {
  script: [
    ["open", "Open script ▾"],
    ["outline", "Outline"],
    ["export", "Export ▾"],
    ["size", "A− 14 A+"],
    ["fold", "Fold all"],
    ["unfold", "Unfold all"],
    ["notes", "Margin"],
    ["help", "Help"],
    ["check", "Check"],
    ["run", "Run"],
  ],
  paper: [
    ["paper", "Paper ▾"],
    ["view", "View ▾"],
    ["outline", "Outline"],
    ["insert", "Insert ▾"],
    ["find", "Find"],
    ["show", "Show in page"],
  ],
} as const;

export type BarName = keyof typeof BAR_BUTTONS;
export type ButtonOf<B extends BarName> = (typeof BAR_BUTTONS)[B][number][0];
/** Which buttons of each bar are shown. */
export type Bars = { [B in BarName]: Record<ButtonOf<B>, boolean> };

/** The bars as Zemp Lite starts: every button but Outline (#403, point 8). */
export const USUAL_BARS: Bars = {
  script: {
    open: true,
    outline: false,
    export: true,
    size: true,
    fold: true,
    unfold: true,
    notes: true,
    help: true,
    check: true,
    run: true,
  },
  paper: { paper: true, view: true, outline: false, insert: true, find: true, show: true },
};

/** The name the choices are kept under. */
export const BARS_KEY = "zemp-bars";

const BAR_NAMES = Object.keys(BAR_BUTTONS) as BarName[];
const copy = (bars: Bars): Bars => ({ script: { ...bars.script }, paper: { ...bars.paper } });

/** The bars kept: as Zemp Lite starts, but for each button the reader switched. */
export function keptBars(kept: Kept): Bars {
  const bars = copy(USUAL_BARS);
  let read: unknown;
  try {
    read = JSON.parse(kept.getItem(BARS_KEY) ?? "null");
  } catch {
    return bars;
  }
  if (typeof read !== "object" || read === null) return bars;
  for (const bar of BAR_NAMES) {
    const chosen = (read as Record<string, unknown>)[bar];
    if (typeof chosen !== "object" || chosen === null) continue;
    const shown = bars[bar] as Record<string, boolean>;
    for (const [button] of BAR_BUTTONS[bar]) {
      const value = (chosen as Record<string, unknown>)[button];
      if (typeof value === "boolean") shown[button] = value;
    }
  }
  return bars;
}

/** The buttons that differ from how Zemp Lite starts: what is kept, and no more. */
export function switched(bars: Bars): Partial<Record<BarName, Record<string, boolean>>> {
  const differing: Partial<Record<BarName, Record<string, boolean>>> = {};
  for (const bar of BAR_NAMES) {
    const shown = bars[bar] as Record<string, boolean>;
    const usual = USUAL_BARS[bar] as Record<string, boolean>;
    for (const [button] of BAR_BUTTONS[bar]) {
      if (shown[button] !== usual[button]) (differing[bar] ??= {})[button] = shown[button] ?? false;
    }
  }
  return differing;
}

/** Whether the bars are as Zemp Lite starts. */
export const asStarted = (bars: Bars): boolean => Object.keys(switched(bars)).length === 0;

/**
 * Keep the bars. Bars as Zemp Lite starts are kept as nothing at all. Storage that refuses (a
 * private window) loses the choice, and nothing else.
 */
export function keepBars(kept: Kept, bars: Bars): void {
  try {
    const differing = switched(bars);
    if (Object.keys(differing).length === 0) {
      if (kept.removeItem !== undefined) kept.removeItem(BARS_KEY);
      else kept.setItem(BARS_KEY, "{}");
    } else kept.setItem(BARS_KEY, JSON.stringify(differing));
  } catch {
    // The choice holds for this visit.
  }
}

/** The buttons of a bar that are shown, by the words each shows, in their order. */
export function shownWords(bars: Bars, bar: BarName): string[] {
  const shown = bars[bar] as Record<string, boolean>;
  return BAR_BUTTONS[bar].filter(([button]) => shown[button]).map(([, words]) => words);
}

/** A piece of a bar as Settings draws it: a button's words, a thin rule, or the room between. */
export type Drawn = { words: string } | "rule" | "space";

/**
 * A bar as it will look, in pieces, as the bars themselves are laid out. Script's: Open script
 * and Outline at the left, the room, and at the right end three groups: the export and the
 * code's size; what folds, and what shows the margin and Help; Check and Run. Paper's: the menus and Outline, a rule, and what writes and finds. A rule stands
 * only between two groups that both have a button shown.
 */
export function drawnBar(bars: Bars, bar: BarName): Drawn[] {
  const shown = bars[bar] as Record<string, boolean>;
  const group = (...buttons: string[]): Drawn[] =>
    BAR_BUTTONS[bar]
      .filter(([button]) => buttons.includes(button) && shown[button])
      .map(([, words]) => ({ words }));
  if (bar === "paper") {
    const first = group("paper", "view", "outline");
    const second = group("insert", "find", "show");
    return [
      ...first,
      ...(first.length > 0 && second.length > 0 ? ["rule" as const] : []),
      ...second,
    ];
  }
  const right = [
    group("export", "size"),
    group("fold", "unfold", "notes", "help"),
    group("check", "run"),
  ].filter((one) => one.length > 0);
  return [
    ...group("open", "outline"),
    "space",
    ...right.flatMap((one, at) => (at === 0 ? one : ["rule" as const, ...one])),
  ];
}
