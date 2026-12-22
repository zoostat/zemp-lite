// The colours of Zemp Lite: one set of names, with a value in the light theme and one in the
// dark (the owner's design guide, sections 2 and 9; open decision #146), in the quiet look of
// the margin editor (#174; its design, section 14.1): one surface, hairlines, the logo's cobalt (open
// decision #244, which put it in place of the violet of #146). Every colour used
// for text reaches 4.5 to 1 against the grounds it is written on, in both themes (WCAG AA),
// which `tokens.test.ts` computes from this file.

export type ThemeName = "light" | "dark";

/** The names of the colours. A component names a colour by its token, never by its value. */
export const TOKENS = {
  // Grounds, and with them the hairlines and the inks: the cool greys of the revamp (open
  // decision #245, as its mockup draws them), in place of the warmer ones of #146.
  page: { light: "#eceae6", dark: "#0d0e12" },
  window: { light: "#ffffff", dark: "#0d0e12" },
  // A control pointed at, the search and console fields; an unfolded output; an edited line.
  soft: { light: "#f5f6f8", dark: "#15171d" },
  softer: { light: "#fafbfc", dark: "#111217" },
  tint: { light: "#f5f7fd", dark: "#111526" },
  // Hairlines.
  line: { light: "#e6e8ec", dark: "#24272f" },
  "line-strong": { light: "#d7dae0", dark: "#30343e" },
  // The ground of a control, a row or a choice under the pointer, and of a marked choice
  // (release 0.4.1, step 2; open decision #425): the hairline's grey, a shade lighter in the
  // light theme, where the small print measured 4.47 to 1 on the hairline's grey itself.
  hover: { light: "#e9ebef", dark: "#24272f" },
  // Text: main, secondary, small print; `ink-4` is decoration only, never text.
  ink: { light: "#0c0d11", dark: "#f1f2f5" },
  "ink-2": { light: "#4b5160", dark: "#b4b9c6" },
  "ink-3": { light: "#646978", dark: "#9095a3" },
  "ink-4": { light: "#b9b9bf", dark: "#4d4f57" },
  // The logo's cobalt (#244): focus, the selected row, links, the current place; the accent as
  // it is under the pointer; and the one filled button.
  accent: { light: "#2448a8", dark: "#9db2ff" },
  "accent-hover": { light: "#2f57c4", dark: "#bccaff" },
  "accent-soft": { light: "#e9eefb", dark: "#181e38" },
  button: { light: "#2448a8", dark: "#9db2ff" },
  "button-ink": { light: "#ffffff", dark: "#0d1330" },
  // The places, each by a colour of its own that is only ever a line (release 0.4.1, step 3;
  // open decision #425, point 5, after #423): along the top of the place's row, under the
  // chosen view and at the side menu's edge. Script brown, Data teal, Plots cobalt, Paper
  // plum, Help and Settings grey. Never the colour of words.
  "place-script": { light: "#a8520c", dark: "#f4b77e" },
  "place-data": { light: "#0f7b8a", dark: "#6fd3dc" },
  "place-plots": { light: "#2448a8", dark: "#9db2ff" },
  "place-paper": { light: "#a3367c", dark: "#f29ac4" },
  "place-help": { light: "#646978", dark: "#9095a3" },
  // States.
  warning: { light: "#8a5d00", dark: "#e2b552" },
  "warning-soft": { light: "#fbf6e9", dark: "#272215" },
  ok: { light: "#2b7a4b", dark: "#8fdcab" },
  "ok-soft": { light: "#eaf5ee", dark: "#16261c" },
  // An error of the engine. The design guide names no colour for one; this red is the
  // interface's own, held to the same contrast.
  error: { light: "#b3261e", dark: "#f2a39b" },
  "error-soft": { light: "#fcf0ef", dark: "#2a1715" },
  // The ground of a line with an error, and of the block under it (open decision #377, rule
  // 8): the soft red, a shade lighter in the light theme, where a function's teal measured
  // 4.47 to 1 on the soft red itself; on this every colour of code keeps 4.5 to 1.
  "error-line": { light: "#fdf2f1", dark: "#2a1715" },
  // The logo and its watermark.
  "logo-stroke": { light: "#2448a8", dark: "#9db2ff" },
  "logo-centre": { light: "#142a66", dark: "#e3e9ff" },
  "mark-2": { light: "#2448a8", dark: "#9db2ff" },
  "mark-3": { light: "#7d95dc", dark: "#5068c6" },
  // The deep band of the loading screen (the design guide, section 9; open decision #220),
  // in the cobalt's family, with the two inks written on it.
  deep: { light: "#142a66", dark: "#131a38" },
  "deep-ink": { light: "#eef2fd", dark: "#edf1fd" },
  "deep-muted": { light: "#ccd6f3", dark: "#b9c5ea" },
  // Code, the same wherever code is shown. A function's name is teal and an operator slate
  // grey (#244), so that no word of code is read as a control.
  "code-keyword": { light: "#7b4fd6", dark: "#c4a7ff" },
  "code-function": { light: "#0f7b8a", dark: "#6fd3dc" },
  "code-option": { light: "#a3367c", dark: "#f29ac4" },
  "code-operator": { light: "#5d6b82", dark: "#a3adbf" },
  "code-text": { light: "#2b7a4b", dark: "#8fdcab" },
  "code-number": { light: "#a8520c", dark: "#f4b77e" },
  "code-comment": { light: "#646978", dark: "#9095a3" },
  "code-variable": { light: "#3a3a42", dark: "#d4d5da" },
  // The dot before a note, by the kind of what its statement made (open decision #247, K5): a
  // frame, a table, a fit, a plot. Each is kept apart from the accent, from the teal of a
  // function's name and from the colours of state, and from the other three, in both themes
  // (`src/margin/kind.test.ts` measures them). The note's words still say its kind.
  "dot-frame": { light: "#8b3fa0", dark: "#dba0ee" },
  "dot-table": { light: "#667a00", dark: "#c3d45a" },
  "dot-fit": { light: "#c2317a", dark: "#ff8fc0" },
  "dot-plot": { light: "#c2540a", dark: "#ff9d5c" },
} as const satisfies Record<string, Record<ThemeName, string>>;

export type Token = keyof typeof TOKENS;

/**
 * The values the interface drew in until release 0.3.1, each as six hexadecimal digits: the
 * violet of #146 in every use it had, and the blue that function names were. No built file
 * may hold one (`tests/browser/built-files.spec.ts`), whether a token or a colour written out.
 */
export const OLD_COLOURS = [
  "5b3a9e",
  "b9a4f0",
  "f3effb",
  "201a33",
  "1a1330",
  "9b7fdb",
  "2e1a5e",
  "e4dbfa",
  "7e62c4",
  "1b1530",
  "f3effc",
  "f1ecfc",
  "d6ccf2",
  "c3b6e8",
  "f8f6fd",
  "141120",
  "1f63c2",
  "8cbcff",
] as const;

/** The text colours, each with the grounds it is written on. */
export const TEXT_ON: Partial<Record<Token, Token[]>> = {
  ink: [
    "window",
    "soft",
    "softer",
    "tint",
    "page",
    "hover",
    "accent-soft",
    "warning-soft",
    "error-soft",
    "error-line",
  ],
  "ink-2": [
    "window",
    "soft",
    "softer",
    "tint",
    "page",
    "hover",
    "warning-soft",
    "error-soft",
    "error-line",
  ],
  "ink-3": ["window", "soft", "softer", "tint", "hover"],
  accent: ["window", "soft", "softer", "hover", "accent-soft", "error-line", "warning-soft"],
  "accent-hover": ["window", "soft", "softer", "accent-soft"],
  "button-ink": ["button", "accent-hover"],
  "deep-ink": ["deep"],
  "deep-muted": ["deep"],
  warning: ["window", "soft", "softer", "hover", "warning-soft"],
  ok: ["window", "soft", "ok-soft"],
  error: ["window", "soft", "softer", "hover", "error-soft", "error-line"],
  "code-keyword": ["window", "soft", "tint", "error-line", "warning-soft"],
  "code-function": ["window", "soft", "tint", "error-line", "warning-soft"],
  "code-option": ["window", "soft", "tint", "error-line", "warning-soft"],
  "code-operator": ["window", "soft", "tint", "error-line", "warning-soft"],
  "code-text": ["window", "soft", "tint", "error-line", "warning-soft"],
  "code-number": ["window", "soft", "tint", "error-line", "warning-soft"],
  "code-comment": ["window", "soft", "tint", "error-line", "warning-soft"],
  "code-variable": ["window", "soft", "tint", "error-line", "warning-soft"],
};

/** The style sheet of the tokens: `--window` and the rest, for each theme. */
export function tokensCss(): string {
  const block = (theme: ThemeName) =>
    Object.entries(TOKENS)
      .map(([name, value]) => `  --${name}: ${value[theme]};`)
      .join("\n");
  return (
    `:root {\n${block("light")}\n  color-scheme: light;\n}\n` +
    `:root[data-theme="dark"] {\n${block("dark")}\n  color-scheme: dark;\n}\n`
  );
}

/** The relative luminance of a colour written `#rrggbb` (WCAG 2). */
export function luminance(colour: string): number {
  const channel = (at: number) => {
    const value = parseInt(colour.slice(at, at + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** The contrast of two colours, from 1 to 21 (WCAG 2). */
export function contrast(one: string, other: string): number {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a) as [
    number,
    number,
  ];
  return (light + 0.05) / (dark + 0.05);
}
