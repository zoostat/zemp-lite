// The first line the engine prints for a result, read into its parts (release 0.5, step 2).
//
// The engine heads what it prints with a name and the facts of the result: `frame: 23 rows ×
// 5 variables`, `plot: w1, log(wage) against educ`, `reg: lwage ~ educ`. The app reads that
// line in a few places: to know a print is a plot or a frame, to take a plot's title, a
// frame's panel, and the facts that stand after a name. Until step 2 each place cut the line
// for itself, six of them, at the raised dot the engine then wrote. They all read it here, so
// that when the engine came to write a colon after the name and commas between the facts
// (Zeff 0.11.0, open decision #386; step 3) this one place changed and not six.
//
// Only the headings of results are read here. Where the app joins words of its own with a dot,
// that is the app's own writing and stays where it is written. And the first line of a help
// page is read by Help's own reader (`src/help/read.ts`), which a tool of the build runs under
// Node as it stands and so can call on no other file; from 0.11.0 the engine gives a help page
// as data (release 0.5, step 11) and that reader reads no line at all.

/** What the engine writes between a heading's name and its facts. */
export const AFTER_NAME = ": ";

/** What the engine writes between one fact of a heading and the next. */
export const BETWEEN_FACTS = ", ";

/**
 * A heading's name: a function's (`reg`, `t_test`) or a binding's (`staff`), one word begun
 * with a small letter or an underscore. A colon is common in what a script prints for itself
 * (`Mean: 3.2`, `effect of the course: 4.6`), and such a line is no heading.
 */
const NAME = /^[a-z_][A-Za-z0-9_]*$/;

/** A text as a regular expression that matches it to the letter. */
const literally = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The first line of a print, its end trimmed. */
export const firstLine = (printed: string): string => (printed.split("\n")[0] ?? "").trimEnd();

/** A heading in two: its name, and everything the engine wrote after it. */
export interface Head {
  name: string;
  rest: string;
}

/**
 * A line as a heading: the name before the engine's sign and the rest after it. `null` where
 * the line has no name followed by the sign, which is a line that is no heading (a number, a
 * text, a row of a table).
 */
export function headOf(line: string): Head | null {
  const at = line.indexOf(AFTER_NAME);
  if (at <= 0 || !NAME.test(line.slice(0, at))) return null;
  return { name: line.slice(0, at), rest: line.slice(at + AFTER_NAME.length) };
}

/**
 * What stands after a name in a heading, where the text begins with that name and the engine's
 * sign; `null` where it does not. Given a whole print, it answers for the first line.
 */
export function afterName(printed: string, name: string): string | null {
  const start = `${name}${AFTER_NAME}`;
  return printed.startsWith(start) ? (printed.split("\n")[0] ?? "").slice(start.length) : null;
}

/** Whether a statement printed a plot: the engine heads it `plot`. */
export const isPlot = (printed: string): boolean => afterName(printed, "plot") !== null;

/** The title the engine gives a plot in its heading, or `null` where the print is no plot. */
export const plotTitle = (printed: string): string | null => afterName(printed, "plot");

/** Whether a statement printed a frame: the engine heads it `frame`. */
export const isFrame = (printed: string): boolean => afterName(printed, "frame") !== null;

/** A frame's panel among the facts of its heading. */
const PANEL = new RegExp(`${literally(BETWEEN_FACTS)}panel (\\S+) × (\\S+)`);

/** The panel a frame is, from its heading as the engine writes it: its unit and its time. */
export function panelOf(header: string): { unit: string; time: string } | null {
  const found = PANEL.exec(header);
  return found === null ? null : { unit: found[1] ?? "", time: found[2] ?? "" };
}
