// The page of keyboard shortcuts, held to the shortcuts the app has (release 0.2.3, step 9b).
// Each key the page lists is a key some test of the browser presses and watches the app
// answer: the page's keys and the tests named here are held to each other, so that a key
// cannot be listed that the app does not answer, nor a test's key dropped from the page
// unnoticed. And every key the script's own editor is given (`Editor.svelte`) is on the page.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readUsing } from "./read";

const at = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const text = (path: string) => readFileSync(at(path), "utf8");

/** Each key of the page, and the test of the browser that presses it: its file and its title. */
const HELD: Record<string, [string, string]> = {
  "⌘K": ["palette", "⌘K opens the palette, typing narrows it, the arrows choose, Escape closes"],
  "⌘1": [
    "frame",
    "⌘1 to ⌘5 open the places, from the script, from a field and from another place; and so does ⌘K",
  ],
  "⌘5": [
    "frame",
    "⌘1 to ⌘5 open the places, from the script, from a field and from another place; and so does ⌘K",
  ],
  "⌘↵": [
    "margin",
    "⌘↵ runs the statement at the cursor with what it needs, and leaves the rest as it was",
  ],
  "⇧⌘F": [
    "find-project",
    "a name is found in two scripts and a paper, grouped by file, each match with its line; a press opens the script at the line and ↵ the paper; Esc closes",
  ],
  "⌘O": [
    "files-window",
    "⌘O opens the window of all the files from every place, and pressed again closes it",
  ],
  F2: [
    "file-actions",
    "the row the keyboard is on answers F2, Delete, ⌘D, ⌘C and ⌘V, and Return opens it; in the field those keys are the field's own",
  ],
  Delete: [
    "file-actions",
    "the row the keyboard is on answers F2, Delete, ⌘D, ⌘C and ⌘V, and Return opens it; in the field those keys are the field's own",
  ],
  "⌘⌫": [
    "file-actions",
    "the row the keyboard is on answers F2, Delete, ⌘D, ⌘C and ⌘V, and Return opens it; in the field those keys are the field's own",
  ],
  "⌘D": [
    "file-actions",
    "the row the keyboard is on answers F2, Delete, ⌘D, ⌘C and ⌘V, and Return opens it; in the field those keys are the field's own",
  ],
  "⌘V": [
    "file-actions",
    "the row the keyboard is on answers F2, Delete, ⌘D, ⌘C and ⌘V, and Return opens it; in the field those keys are the field's own",
  ],
  "⇧↓": [
    "several",
    "several rows are deleted together after one question that counts them; by the keyboard ⇧↓ and ⇧↑ choose, and Delete asks of them all",
  ],
  "⇧↑": [
    "several",
    "several rows are deleted together after one question that counts them; by the keyboard ⇧↓ and ⇧↑ choose, and Delete asks of them all",
  ],
  "⇧⌘E": [
    "names",
    "⇧⌘E exports the project from every place, and is shown in Projects ▾ and in ⌘K",
  ],
  "⌃`": [
    "palette",
    "the console recalls what was typed, opens and closes by the keyboard, and is emptied",
  ],
  "⌘,": ["settings", "the gear, ⌘, and ⌘K open Settings, and ⌘K finds each setting by its name"],
  "⌃R": [
    "history",
    "⌃R lists the statements run three ways, the newest first, none twice, one of several lines on its first",
  ],
  "⌃L": [
    "console-pane",
    "three statements keep their answers under them: a value, a name made, and a long one cut to 13 lines",
  ],
  "⇧↵": [
    "console-pane",
    "the line grows: ↵ in an open bracket and ⇧↵ start a line, and several statements are asked in turn",
  ],
  "⌃Space": [
    "completion",
    "at the start of a statement the script's own names come first, then dataset, import and frame, then the rest",
  ],
  "⌃⇧Space": [
    "card-write",
    "⌃⇧Space moves into the card, the arrows go over its rows and values, ↵ writes, and Esc goes back to the code first and hides the card next",
  ],
  "⌘⇧↵": ["editor", "the script runs from the keyboard, with ⌘↵ and with ⌘⇧↵"],
  "⌥↵": [
    "console-asks",
    "⌥↵ in the script asks the selection, and with none the name the statement makes",
  ],
  "⌥⇧↵": ["margin", "⌥⇧↵ unfolds and folds the output of the statement at the cursor"],
  F1: [
    "help-beside",
    "F1 opens Help beside the script on the name under the cursor, and F1 again closes it",
  ],
  F8: [
    "run-lines",
    "the foot counts the errors and warnings on the lines; F8 opens each in turn from any place, ⇧F8 the one before",
  ],
  "⇧F8": [
    "run-lines",
    "the foot counts the errors and warnings on the lines; F8 opens each in turn from any place, ⇧F8 the one before",
  ],
  "⇧F1": [
    "help",
    "⇧F1 on a function's name opens the Help place at its page, every word the engine's",
  ],
  Tab: ["language", "Tab completes a statement in the console line, as if it followed the script"],
  Esc: ["palette", "⌘K opens the palette, typing narrows it, the arrows choose, Escape closes"],
  "↵": [
    "palette",
    "a statement typed in the console sees the script's bindings and leaves the script unchanged",
  ],
  "↑": [
    "palette",
    "the console recalls what was typed, opens and closes by the keyboard, and is emptied",
  ],
  "↓": [
    "palette",
    "the console recalls what was typed, opens and closes by the keyboard, and is emptied",
  ],
  "/": [
    "help-search",
    "the arrows move through the list, Enter opens the marked or the name as typed, Escape closes, and / goes to the field",
  ],
  "⌘[": [
    "help-history",
    "⌘[ and ⌘] go back and forward through Help, from the keyboard alone, and the app is never left",
  ],
  "⌘]": [
    "help-history",
    "⌘[ and ⌘] go back and forward through Help, from the keyboard alone, and the app is never left",
  ],
  "⌘C": ["data", "a range of cells is copied as the engine wrote them"],
  "⌘J": [
    "paper-bar",
    "Show in page (⌘J) marks where the cursor's text is set on the page, and ⌘J on the page goes back",
  ],
  "⌘F": ["paper-bar", "Find searches the source and replaces in it, from the bar or by ⌘F"],
  "⌃=": [
    "paper-math",
    "⌃= writes an equation in the sentence, set apart on an empty line, and round the words chosen",
  ],
  "Alt =": [
    "paper-math",
    "⌃= writes an equation in the sentence, set apart on an empty line, and round the words chosen",
  ],
  "⌘.": [
    "paper-references",
    "a key that is not in the references is marked at its place as one types, and mended by its nearest match in one press; the press is undone as typing is",
  ],
  "⌥←": [
    "viewer",
    "the thumbnails are reordered with the keyboard, and by dragging one to another's place",
  ],
  "⌥→": [
    "viewer",
    "the thumbnails are reordered with the keyboard, and by dragging one to another's place",
  ],
  "+": [
    "plots-view",
    "a drag zooms a cloud of points along both axes; Pan moves the view; Reset, the keys and Escape go back",
  ],
  "-": [
    "plots-view",
    "a drag zooms a cloud of points along both axes; Pan moves the view; Reset, the keys and Escape go back",
  ],
};

/** The keys the page lists, each once, in its order. */
function keysOfThePage(): string[] {
  const doc = readUsing(text("src/using/pages/keyboard-shortcuts.md"));
  const pieces = doc.blocks.flatMap((block) =>
    block.kind === "paragraph" ? block.pieces : block.kind === "list" ? block.items.flat() : [],
  );
  return [...new Set(pieces.filter((piece) => piece.kind === "key").map((piece) => piece.text))];
}

/** A key as the editor is given it (`Shift-Mod-Enter`), as the page writes it (`⌘⇧↵`). */
function written(key: string): string {
  const parts = key.split("-");
  const last = parts.pop() ?? "";
  const marks = [
    parts.includes("Mod") ? "⌘" : "",
    parts.includes("Ctrl") ? "⌃" : "",
    parts.includes("Alt") ? "⌥" : "",
    parts.includes("Shift") ? "⇧" : "",
  ].join("");
  return `${marks}${last === "Enter" ? "↵" : last}`;
}

describe("the page of keyboard shortcuts", () => {
  it("lists the keys the tests of the browser press, and no other", () => {
    expect(keysOfThePage().sort()).toEqual(Object.keys(HELD).sort());
  });

  it("names for each key a test there is, by its title", () => {
    for (const [key, [spec, title]] of Object.entries(HELD)) {
      const tests = text(`tests/browser/${spec}.spec.ts`);
      expect(tests.replace(/\s+/g, " ").includes(title), `${key}: ${spec} › ${title}`).toBe(true);
    }
  });

  it("has every key the script's editor is given", () => {
    // A key that is another on a Mac is listed as the Mac's, in whose signs the page is written.
    const given = [
      ...text("src/editor/Editor.svelte").matchAll(/key: "([^"]+)"(?:,\s*mac: "([^"]+)")?/g),
    ].map((found) => found[2] ?? found[1] ?? "");
    // (Escape is every editor's key for taking a card away, and is on the page as Esc.)
    expect(given.filter((key) => key !== "Escape").sort()).toEqual([
      "Alt-Enter",
      "Ctrl-=",
      "F1",
      "Mod-Enter",
      "Shift-Alt-Enter",
      "Shift-F1",
      "Shift-Mod-Enter",
    ]);
    const keys = keysOfThePage();
    for (const key of given.filter((one) => one !== "Escape")) {
      expect(keys, key).toContain(written(key));
    }
    expect(written("Shift-F1")).toBe("⇧F1");
    expect(written("Shift-Mod-Enter")).toBe("⌘⇧↵");
    expect(written("Alt-Enter")).toBe("⌥↵");
    expect(written("Shift-Alt-Enter")).toBe("⌥⇧↵");
    expect(written("Ctrl-=")).toBe("⌃=");
  });
});
