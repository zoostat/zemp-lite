// The check of names (release 0.3.2, step 10; open decision #263): no control, menu item or
// command of Zemp Lite ends in an ellipsis. It reads every source of a screen and every page
// of Help's own, finds each "…" that is drawn (not one in a comment), and passes it only
// where it is one of the three things an ellipsis still says in the app:
//   1. work going on, after its word: `running…`, `checking…`, `Opening…`, `drawing…`;
//   2. a value not yet known, standing alone in its place: `…`;
//   3. a text cut short where it would be too long, which the code itself cuts.
// Anything else is a name with an ellipsis, said with its file and line, and the check fails.
// In a page of Help a control is named in bold: no bold name ends in one either.
//
// Usage: node tools/check-names.mjs [root]      (the root is this repository by default)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Work going on: the words an ellipsis may follow. */
export const GOING = [
  "running",
  "checking",
  "starting",
  "Opening",
  "drawing",
  "asking the engine",
  "asking again",
  "setting the paper",
  "setting again",
];

// A source without its comments (two slashes to the line's end, a block between a slash
// with a star and a star with a slash, and the markup's own between its arrows), their line
// breaks kept so that a line keeps its number.
export function withoutComments(text) {
  const blank = (found) => found.replace(/[^\n]/g, " ");
  return text
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(
      /(^|[^:"'`\\])\/\/[^\n]*/g,
      (found, before) => before + blank(found.slice(before.length)),
    );
}

/** Whether the ellipsis at `at` of a line is one the app may draw; a sentence of why not, else. */
export function allowed(line, at) {
  const before = line.slice(0, at);
  const after = line.slice(at + 1);
  // Work going on, after its word; or after the name of what is being exported.
  if (GOING.some((word) => before.endsWith(word))) return true;
  if (/Exporting \$\{[^}]+\}$/.test(before)) return true;
  // A value not yet known: the ellipsis alone between quotes, between tags, in a branch of
  // the markup, or on a line of its own.
  if (/["'`]$/.test(before) && /^["'`]/.test(after)) return true;
  if (/(>|\})\s*$/.test(before) && /^\s*(<|\{)/.test(after)) return true;
  if (before.trim() === "" && after.trim() === "") return true;
  // A text cut short by the code: what was kept of it, joined, and then the ellipsis.
  if (/\.join\(""\)\}$/.test(before)) return true;
  return false;
}

/** Every file under a folder with one of the endings, by its path from the root. */
function files(root, folder, endings) {
  const at = path.join(root, folder);
  if (!fs.existsSync(at)) return [];
  return fs.readdirSync(at, { withFileTypes: true }).flatMap((entry) => {
    const inside = path.join(folder, entry.name);
    if (entry.isDirectory()) return files(root, inside, endings);
    return endings.some((ending) => entry.name.endsWith(ending)) ? [inside] : [];
  });
}

/** The names with an ellipsis under a root: each with its file, its line and the line's words. */
export function found(root) {
  const breaches = [];
  const sources = files(root, "src", [".svelte", ".ts"]).filter(
    (file) => !/\.test\.ts$/.test(file),
  );
  for (const file of [...sources, "index.html"]) {
    if (!fs.existsSync(path.join(root, file))) continue;
    const lines = withoutComments(fs.readFileSync(path.join(root, file), "utf8")).split("\n");
    lines.forEach((line, index) => {
      for (let at = line.indexOf("…"); at >= 0; at = line.indexOf("…", at + 1)) {
        if (!allowed(line, at)) breaches.push({ file, line: index + 1, text: line.trim() });
      }
    });
  }
  // A page of Help's own names a control in bold.
  for (const file of files(root, path.join("src", "using", "pages"), [".md"])) {
    const lines = fs.readFileSync(path.join(root, file), "utf8").split("\n");
    lines.forEach((line, index) => {
      for (const bold of line.matchAll(/\*\*([^*]+)\*\*/g)) {
        if (bold[1].trimEnd().endsWith("…")) {
          breaches.push({ file, line: index + 1, text: `**${bold[1]}**` });
        }
      }
    });
  }
  return breaches;
}

if (
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const root = path.resolve(
    process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  );
  const breaches = found(root);
  if (breaches.length === 0) {
    console.log("the check of names: no control, menu item or command ends in an ellipsis");
  } else {
    console.error(`the check of names: ${breaches.length} with an ellipsis`);
    for (const one of breaches) console.error(`  ${one.file}:${one.line}  ${one.text}`);
    process.exit(1);
  }
}
