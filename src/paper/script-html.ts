// A script with its output, as one HTML page (release 0.3.2, step 9; open decision #263:
// **Export ▾**, "Script with output, as HTML"). It holds what the PDF of step 17 holds, by
// the same rules (`script-document.ts`): the project, the script's name and the engine's
// version at its head; the script as typed, each line with its number; under each statement
// what the engine printed, its figure as the engine drew it, and what the engine said; and at
// its foot the run's line. A statement edited since it ran, one below such a change, and one
// never run are said to be so, in words, and no older result is set in their place.
//
// The page is one file that asks nothing of any server: its looks are written in it, its
// faces are the reader's own, and each figure is the engine's SVG carried whole inside the
// page. It has no script. The same script and run give the same file.
import { runSentence } from "../app/foot";
import { NOT_SHOWN, standingLine, standings, type Scripted } from "./script-document";

/** A text as HTML writes it between tags: the three characters that would begin a tag or a name escaped. */
export function escaped(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** A text as HTML writes it between the quotes of an attribute. */
const attribute = (text: string): string => escaped(text).replace(/"/g, "&quot;");

/** A print without the line break it ends with, which is not a line of it. */
const trimmed = (text: string) => text.replace(/\n+$/, "");

/** A text in base 64, by its bytes in UTF-8. */
export function base64(text: string): string {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = new TextEncoder().encode(text);
  let out = "";
  for (let at = 0; at < bytes.length; at += 3) {
    const [a, b, c] = [bytes[at] as number, bytes[at + 1], bytes[at + 2]];
    const three = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += letters[(three >> 18) & 63] as string;
    out += letters[(three >> 12) & 63] as string;
    out += b === undefined ? "=" : (letters[(three >> 6) & 63] as string);
    out += c === undefined ? "=" : (letters[three & 63] as string);
  }
  return out;
}

/** The page's looks: black on white, the code and the prints in the reader's own fixed face. */
const STYLE = `
  body { background: #fff; color: #111; font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; margin: 0; }
  main, header, footer { box-sizing: border-box; margin: 0 auto; max-width: 62rem; padding: 0 1.5rem; }
  header { padding-top: 2rem; }
  h1 { font-size: 1.35rem; margin: 0; overflow-wrap: anywhere; }
  .about { border-bottom: 1px solid #c8c8c8; color: #4a4a4a; font-size: 0.9rem; margin: 0.25rem 0 0; padding-bottom: 0.8rem; }
  pre { font: 13px/1.55 ui-monospace, "SF Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace; margin: 0; }
  .code { margin: 0.9rem 0 0.4rem; white-space: pre-wrap; overflow-wrap: anywhere; }
  .code .line { display: block; padding-left: 3.4em; text-indent: -3.4em; }
  .code .n { color: #6b6b6b; display: inline-block; margin-right: 1em; text-align: right; text-indent: 0; user-select: none; width: 2.4em; }
  .printed, .said { border-left: 1px solid #9a9a9a; margin: 0.3rem 0 0.6rem 3.4em; overflow-x: auto; padding: 0.15rem 0 0.15rem 0.8rem; }
  .said { border-left: 3px solid #3c3c3c; white-space: pre-wrap; }
  .figure { margin: 0.5rem 0 0.8rem 3.4em; }
  .figure img { display: block; height: auto; max-width: min(100%, 40rem); width: 100%; }
  .not-shown { color: #555; font-size: 0.9rem; font-style: italic; margin: 0.2rem 0 0.6rem 3.4em; }
  footer { color: #4a4a4a; font-size: 0.9rem; padding-bottom: 2.5rem; padding-top: 0; }
  footer p { border-top: 1px solid #c8c8c8; margin: 1.4rem 0 0; padding-top: 0.7rem; }
  @media print { main, header, footer { max-width: none; padding: 0; } .printed { overflow: visible; white-space: pre-wrap; } }
`;

/** The page of a script with its output. */
export function scriptHtml(input: Scripted): string {
  const lines = input.text.split("\n");
  if (lines.at(-1) === "") lines.pop();
  const out: string[] = [];
  out.push("<!doctype html>");
  out.push('<html lang="en">');
  out.push("<head>");
  out.push('<meta charset="utf-8">');
  out.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
  out.push(`<title>${escaped(input.script)}</title>`);
  out.push(`<style>${STYLE}</style>`);
  out.push("</head>");
  out.push("<body>");
  out.push("<header>");
  out.push(`<h1>${escaped(input.script)}</h1>`);
  out.push(
    `<p class="about">${escaped(`Project ${input.project} · Zeff ${input.engine} · ${standingLine(input)}`)}</p>`,
  );
  out.push("</header>");
  out.push("<main>");
  const run = input.run;
  const printed = (text: string) =>
    out.push(`<pre class="printed">${escaped(trimmed(text))}</pre>`);
  const said = (text: string) => out.push(`<pre class="said">${escaped(trimmed(text))}</pre>`);
  // What the engine's check found before any statement ran stands before the script.
  if (run !== null && run.beforeRaw.trim() !== "") said(run.beforeRaw);
  const how = standings(input);
  // The script in pieces, each ending with a statement, whose output follows it.
  const statements = input.ranges
    .filter((range) => range.kind === "statement")
    .slice()
    .sort((a, b) => a.line - b.line);
  let next = 1;
  const code = (from: number, to: number) => {
    const last = Math.min(to, lines.length);
    if (last < from) return;
    const rows = lines
      .slice(from - 1, last)
      .map(
        (line, at) =>
          `<span class="line"><span class="n">${from + at}</span>${escaped(line)}</span>`,
      );
    // (The rows are blocks: no line break stands between them, which `pre` would draw.)
    out.push(`<pre class="code">${rows.join("")}</pre>`);
  };
  for (const range of statements) {
    if (range.end < next) continue;
    code(next, range.end);
    next = range.end + 1;
    const standing = how.get(range.line) ?? { kind: "unrun" as const };
    if (standing.kind === "fresh") {
      const { statement } = standing;
      if (statement.printed !== "") printed(statement.printed);
      const figure = input.figures[statement.line];
      if (figure !== undefined) {
        // The engine's own SVG, whole, as a picture of the page: nothing of it is rewritten.
        out.push(
          `<p class="figure"><img alt="${attribute(`The figure of line ${range.line}`)}" src="data:image/svg+xml;base64,${base64(figure)}"></p>`,
        );
      }
      if (statement.saidRaw.trim() !== "") said(statement.saidRaw);
    } else if (standing.kind !== "silent" && run !== null) {
      out.push(`<p class="not-shown">${escaped(NOT_SHOWN[standing.kind])}</p>`);
    }
  }
  code(next, lines.length);
  // What the engine printed or said after the last statement, where the text is the one that ran.
  if (run !== null && run.text === input.text) {
    if (run.afterPrinted !== "") printed(run.afterPrinted);
    if (run.afterRaw.trim() !== "") said(run.afterRaw);
  }
  out.push("</main>");
  // The run's sentence, as the foot of the window has it; a script not run says so.
  const sentence = run === null ? null : runSentence(run);
  const foot = sentence === null ? "Not run yet" : `${sentence.head} · ${sentence.rest}`;
  out.push(`<footer><p>${escaped(foot)}</p></footer>`);
  out.push("</body>");
  out.push("</html>");
  return `${out.join("\n")}\n`;
}
