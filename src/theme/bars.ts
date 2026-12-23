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
import type { Kept } from "./theme";

/** The buttons of each bar, in the order they stand, each with the words it shows. */
export const BAR_BUTTONS = {
  script: [
    ["outline", "Outline"],
    ["notes", "Notes"],
    ["fold", "Fold all"],
    ["unfold", "Unfold all"],
    ["export", "Export ▾"],
    ["size", "A− 14 A+"],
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
    outline: false,
    notes: true,
    fold: true,
    unfold: true,
    export: true,
    size: true,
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
 * A bar as it will look, in pieces, as the bars themselves are laid out. Script's: the panes'
 * words at the left, a rule, the room, Fold all and Unfold all, a rule, and the rest at the
 * right end. Paper's: the menus and Outline, a rule, and what writes and finds. A rule stands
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
  const panes = group("outline", "notes");
  const folds = group("fold", "unfold");
  const rest = group("export", "size", "check", "run");
  return [
    ...panes,
    ...(panes.length > 0 ? ["rule" as const] : []),
    "space",
    ...folds,
    ...(folds.length > 0 && rest.length > 0 ? ["rule" as const] : []),
    ...rest,
  ];
}
