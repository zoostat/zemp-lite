// A plot from the engine, at the size of its pane (Zemp Specification, section 7: "the engine
// returns a resolution-independent scene, and the viewer redraws it to the exact size of its
// pane"). At Zeff 0.7.0 and 0.8.0 the engine's browser build hands no scene and no plot to an
// interface; a figure leaves it only as a file that `export` writes. So the interface draws a
// plot by running Zeff: to the text of the script it adds, for each plot to be shown, an
// `export` to an SVG file at the size of the place it will be shown in, in millimetres, and
// reads the file the engine wrote. The script the user sees is never changed
// (docs/decisions.md, 15 November 2026).
import { endOf, linesOf } from "../output/place";
import { isPlot, plotTitle } from "../output/printed-head";
import { boundPlots, type Run } from "../output/run";

/**
 * A statement of a run whose value is a plot: the engine printed a plot's summary for it, or
 * it binds a name to a plot, which prints nothing.
 */
export interface PlotStatement {
  /** The script whose run drew it, by its path in the project. */
  script: string;
  /**
   * What the viewer knows it by from one run to the next (the plot shown, the pins, the order
   * of the strip): its script and its `bare` name. From release 0.4 the strip holds the plots
   * of every script's latest run (open decision #298), and two scripts may both draw `shape`.
   */
  id: string;
  /**
   * Its name within its script, which was its whole `id` until release 0.4 and is what a view
   * file of 0.3.2 holds: its `source`, which stays the same where lines are added above it;
   * and for the second plot of a run with the same source (a name bound to a plot and bound
   * again, a name printed twice), the source with ` · 2` after it, and so on.
   */
  bare: string;
  /** The lines it begins and ends on, counted from 1. */
  line: number;
  last: number;
  /**
   * What gives the plot again after the script: its text, as the script has it, or for a
   * plot bound with `let` the name it is bound to.
   */
  source: string;
  /** What the plot is, as the engine's summary heads it: "w2010, log(wage) against educ". */
  title: string;
  /** Its kind: the marks of its layers, as the engine's table of what it drew names them. */
  kind: string;
}

/**
 * The marks of a plot's layers, from the engine's table of what it drew ("layer   mark …"):
 * `points`, `fit band, points, fit line`. Empty where the engine printed no such table.
 */
export function kindOf(printed: string): string {
  const lines = printed.split("\n");
  const head = lines.findIndex((line) => /^\s*layer\s+mark\b/.test(line));
  if (head < 0) return "";
  const at = (lines[head] as string).indexOf("mark");
  const marks: string[] = [];
  for (const line of lines.slice(head + 1)) {
    if (line.trim() === "") break;
    const mark =
      line
        .slice(at)
        .split(/\s{2,}/)[0]
        ?.trim() ?? "";
    if (mark !== "" && !marks.includes(mark)) marks.push(mark);
  }
  return marks.join(", ");
}

/**
 * What a plot is known by: its script, then its name within the script, on a line of its
 * own. A path holds no line break, so the two parts never run together.
 */
export const idOf = (script: string, bare: string) => `${script}\n${bare}`;

/** The statements of a run that ended in a plot, in the order of the script. */
export function plotsOf(run: Run): PlotStatement[] {
  const lines = linesOf(run);
  const bound = boundPlots(run);
  const found = run.statements
    .filter((statement) => statement.state === "done")
    .flatMap((statement) => {
      const last = Math.min(endOf(run.ranges, statement.line), Math.max(lines.length, 1));
      if (isPlot(statement.printed)) {
        return [
          {
            script: run.script,
            id: "",
            bare: "",
            line: statement.line,
            last,
            source: lines.slice(statement.line - 1, last).join("\n"),
            title: plotTitle(statement.printed) ?? "",
            kind: kindOf(statement.printed),
          },
        ];
      }
      // A plot bound with `let`, drawn by its name and named by it (`boundPlots`).
      const name = bound.get(statement.line);
      return name === undefined
        ? []
        : [
            {
              script: run.script,
              id: "",
              bare: "",
              line: statement.line,
              last,
              source: name,
              title: name,
              kind: "",
            },
          ];
    });
  // Each is known by its source, and a second of the same source by its count after it.
  const seen = new Map<string, number>();
  for (const plot of found) {
    const count = (seen.get(plot.source) ?? 0) + 1;
    seen.set(plot.source, count);
    plot.bare = count === 1 ? plot.source : `${plot.source} · ${count}`;
    plot.id = idOf(run.script, plot.bare);
  }
  return found;
}

/** A page of a journal or a slide, by the word `export` knows it by (Language Reference, section 7.6). */
export type Page = "one_column" | "two_column" | "slide";

/** The pages, with their sizes in millimetres as `export` has them. */
export const PAGES: Record<Page, { name: string; width: number; height: number }> = {
  one_column: { name: "One column", width: 89, height: 66 },
  two_column: { name: "Two columns", width: 183, height: 110 },
  slide: { name: "Slide", width: 254, height: 143 },
};

/**
 * A form of the theme `screen` (Language Reference, section 7.6; open decision #349): the
 * viewer shows a plot whose script names no theme in `screen`, in the form the app is in.
 */
export type Form = "light" | "dark";

/**
 * A figure asked for: which plot, by the line its statement begins on, and how large: the
 * size of a place on the screen, in whole pixels, or a named page; and the form of `screen`
 * it is shown in where its script names no theme, the light one where none is given.
 */
export type Wanted = (
  { line: number; width: number; height: number; page?: undefined } | { line: number; page: Page }
) & {
  form?: Form;
  /**
   * The view the plot is drawn under, as its JSON (open decision #350): limits along its
   * axes and keys of a legend switched off, `{}` for none. A figure asked for under a view
   * comes with the frame of its layout, which the viewer finds the mark under the pointer by.
   */
  view?: string;
};

/**
 * The name a figure of a script is kept under by the window: the script, then what was asked
 * for. The figures of every script's latest run are kept side by side (open decision #298).
 */
export const figureKey = (script: string, wanted: Wanted) => `${script}\n${keyOf(wanted)}`;

/** The name a plot's scene is kept under: the script, the line and the view it is seen under. */
export const sceneKey = (script: string, line: number, view: string) =>
  `${script}\n${line}@scene ${view}`;

/** How many scenes the window keeps at once: one for each plot pinned side by side. */
export const SCENES_KEPT = 4;

/** The name the engine's word on a plot's theme is kept under: the script and the line. */
export const themeKey = (script: string, line: number) => `${script}\n${line}`;

/** Whether a name of `figureKey` or of `themeKey` is one of this script's. */
export const ofScript = (key: string, script: string) => key.startsWith(`${script}\n`);

/** The name a figure asked for is kept under: the light form's as it always was. */
export const keyOf = (wanted: Wanted) =>
  `${
    wanted.page === undefined
      ? `${wanted.line}@${wanted.width}x${wanted.height}`
      : `${wanted.line}@${wanted.page}`
  }${wanted.form === "dark" ? "@dark" : ""}${wanted.view === undefined ? "" : `@view ${wanted.view}`}`;

/** The ground of each form of `screen`, as the engine paints it: what a place has until its figure comes. */
export const GROUNDS: Record<Form, string> = { light: "#ffffff", dark: "#15171d" };

/**
 * The ground a figure of the engine's paints itself on, as its SVG says (`<g id="background">`,
 * a rectangle over the whole page): white for a theme of print, and for `screen` the ground
 * of its form. The place a figure stands in takes it, so that no edge of another colour shows
 * while a figure of another size is on its way. `null` for an SVG with no ground of its own.
 */
export function groundOf(svg: string): string | null {
  const found = /<g id="background">\s*<rect\b[^>]*\sfill="(#[0-9A-Fa-f]{6})"/.exec(svg);
  return found === null ? null : (found[1] as string).toLowerCase();
}

/**
 * What the engine says of a plot it laid out: the theme it is shown in, and whether its
 * script names a theme.
 */
export interface ThemeShown {
  theme: string;
  themed: boolean;
  /** Whether the plot draws a diagram, as its figure under a view has said. */
  diagram?: boolean;
}

/**
 * The themes **Save** offers for a plot whose script names none (open decision #349, point
 * 5): the look on the screen first, `screen` in its light form, with `journal`, the theme
 * `export` writes where a script names none, beside it.
 */
export type SavedIn = "screen" | "journal";
export const SAVED_IN: readonly SavedIn[] = ["screen", "journal"];

/**
 * The theme a saved figure is given by the statement that saves it, or none: `screen` for a
 * plot whose script names no theme, where the look on the screen is chosen. `journal` needs
 * no word, being what `export` writes; and a plot whose script names a theme is saved in it,
 * as it is shown, whatever is chosen. Until the engine has said which the plot is, none.
 */
export function themeSaved(shown: ThemeShown | undefined, chosen: SavedIn): "screen" | null {
  return shown !== undefined && !shown.themed && chosen === "screen" ? "screen" : null;
}

/** The call that gives a plot a theme before it is saved, written after the plot. */
const themed = (theme: "screen" | null) => (theme === null ? "" : `.theme(${theme})`);

/** The size of a figure as `export` is given it: a named page, or millimetres. */
export const sizeArgument = (wanted: Wanted) =>
  wanted.page === undefined
    ? `[${millimetres(wanted.width)}, ${millimetres(wanted.height)}]`
    : wanted.page;

/**
 * The size of a figure asked for, in millimetres: a named page's own, or the place's pixels as
 * `export` would be given them. It is what the engine lays a kept plot out at, so that the
 * figure on the screen is the one the statement with that size writes.
 */
export function sizeIn(wanted: Wanted): { width: number; height: number } {
  return wanted.page === undefined
    ? { width: millimetres(wanted.width), height: millimetres(wanted.height) }
    : { width: PAGES[wanted.page].width, height: PAGES[wanted.page].height };
}

/** A length of the screen in millimetres, to a hundredth: a pixel is 1/96 of an inch. */
export function millimetres(pixels: number): number {
  return Math.round(((pixels * 25.4) / 96) * 100) / 100;
}

/** A length in millimetres in pixels of the screen. */
export function pixels(mm: number): number {
  return (mm * 96) / 25.4;
}

/** The file a figure is written to, in the project's `output/` folder in the worker's memory. */
export const fileOf = (index: number) => `zemp-figure-${index + 1}.svg`;

export interface WithExports {
  /** The text the engine is given: the script, then one `export` for each figure. */
  text: string;
  /** The first line the interface added: what the engine prints or says from there on is not the script's. */
  from: number;
  /** For each figure asked for: where its file is, and the line its `export` begins on. */
  figures: { key: string; file: string; line: number }[];
}

/**
 * The script with an `export` added for each figure asked for. Each plot's own statement is
 * written again inside brackets, with `.export(...)` after it on a line of its own, so that a
 * comment at the end of the statement cannot swallow what is added.
 */
export function withExports(text: string, plots: PlotStatement[], wanted: Wanted[]): WithExports {
  const script = text.replace(/\n+$/, "");
  let line = script === "" ? 1 : script.split("\n").length + 1;
  const from = line;
  const added: string[] = [];
  const figures: WithExports["figures"] = [];
  wanted.forEach((one, index) => {
    const plot = plots.find((candidate) => candidate.line === one.line);
    if (plot === undefined) {
      return;
    }
    const file = fileOf(index);
    const statement = `(${plot.source}\n).export("${file}", size: ${sizeArgument(one)})`;
    figures.push({ key: keyOf(one), file: `output/${file}`, line });
    added.push(statement);
    line += statement.split("\n").length;
  });
  return {
    text: `${script === "" ? "" : `${script}\n`}${added.map((one) => `${one}\n`).join("")}`,
    from,
    figures,
  };
}

/** An SVG as the address of an image, which a page shows without running anything in it. */
export function imageOf(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** A figure of the engine with a rule of style written into it, after the tag that opens it. */
function styled(svg: string, rule: string): string {
  const opened = svg.indexOf(">", svg.indexOf("<svg"));
  return opened < 0
    ? svg
    : `${svg.slice(0, opened + 1)}<style>${rule}</style>${svg.slice(opened + 1)}`;
}

/**
 * A figure with its marks faded, and the marks of a figure alone, on no ground: laid one
 * over the other, they bring a group forward while the pointer is on its key of the legend
 * (open decision #350, point 4). The engine's figure names its groups: the marks of each
 * panel are in `panel`, `panel-2` and so on, and the rest (the ground, the grid, the axes,
 * the legends) in groups of other names.
 */
export const faded = (svg: string) => styled(svg, ':root>g[id^="panel"]{opacity:0.25}');
export const marksAlone = (svg: string) =>
  styled(svg, ':root>g:not([id^="panel"]){visibility:hidden}');

/** The width and height an SVG of the engine gives itself, in pixels of the screen (it writes them in points). */
export function sizeOf(svg: string): { width: number; height: number } | null {
  const found = /<svg[^>]*\swidth="([\d.]+)pt"\sheight="([\d.]+)pt"/.exec(svg);
  return found === null
    ? null
    : { width: (Number(found[1]) * 96) / 72, height: (Number(found[2]) * 96) / 72 };
}

/** A plot as it is saved under a view: its expression, and the calls written after it. */
export interface Seen {
  expression: string;
  calls: string[];
}

/** A plot with calls after it, one to a line, as the engine's formatter keeps a chain. */
function chained(seen: Seen, calls: string[]): string {
  // In brackets where the statement has a comment, which would swallow what follows it.
  const whole = seen.expression.includes("//") ? `(${seen.expression}\n)` : seen.expression;
  return [whole, ...seen.calls, ...calls].join("\n    ");
}

/** The formats `export` writes a plot in. */
export type Format = "svg" | "pdf" | "png";

/**
 * The script with one `export` added, of a plot to a file of the format and size chosen: what
 * the interface runs to save a figure. Gives the file to read back.
 *
 * The `export` is written straight after the plot's own statement (from release 0.3, step 7b;
 * until then, after the script). There the plot's name still holds that plot, where a name
 * bound again further down would hold another; and the file is written before any statement
 * further down can fail. The lines below it move down, which matters to nothing: the run is
 * made for the file alone. With `theme`, the plot is given that theme before it is written
 * (`.theme(screen)`), as the statement **Save** shows has it. With `seen`, the plot is
 * written as the reader looks at it (open decision #350, point 5).
 */
export function withExport(
  text: string,
  plot: PlotStatement,
  format: Format,
  size: string,
  theme: "screen" | null = null,
  seen: Seen | null = null,
): { text: string; file: string } {
  const script = text.replace(/\n+$/, "");
  const lines = script === "" ? [] : script.split("\n");
  const file = `zemp-export.${format}`;
  const at = Math.min(Math.max(plot.last, 0), lines.length);
  const added =
    seen === null
      ? [`(${plot.source}`, `)${themed(theme)}.export("${file}", size: ${size})`]
      : chained(seen, ending(theme, file, size)).split("\n");
  return {
    text: `${[...lines.slice(0, at), ...added, ...lines.slice(at)].join("\n")}\n`,
    file: `output/${file}`,
  };
}

/** The calls that end the statement of a file, each to stand on a line of its own. */
const ending = (theme: "screen" | null, file: string, size: string) => [
  ...(theme === null ? [] : [themed(theme)]),
  `.export("${file}", size: ${size})`,
];

/** A name for a plot's file: the name it is bound to, where its statement is a name alone. */
export function nameOf(plot: PlotStatement): string {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(plot.source.trim())
    ? plot.source.trim()
    : `figure-line-${plot.line}`;
}

/**
 * The Zeff statement that writes this plot to a file, for the user to copy into a script:
 * what the viewer's Export does, written as code (Zemp Specification, section 7, "Export").
 * It names the theme where one is given the plot: `p.theme(screen).export(…)`. With `seen`,
 * it is the statement of the figure as the reader looks at it, one call to a line.
 */
export function exportStatement(
  plot: PlotStatement,
  format: Format,
  size: string,
  theme: "screen" | null = null,
  seen: Seen | null = null,
): string {
  const file = `output/${nameOf(plot)}.${format}`;
  if (seen !== null) return chained(seen, ending(theme, file, size));
  const source = plot.source.trim();
  const named = /^[A-Za-z_][A-Za-z0-9_]*$/.test(source);
  return `${named ? source : `(${plot.source}\n)`}${themed(theme)}.export("${file}", size: ${size})`;
}
