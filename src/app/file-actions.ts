// What can be done with a row of the project's files, and the key that does each (release
// 0.4.1, step 7; open decision #394, points 1 to 3, 5 and 9). One list serves the menu of
// **⋯**, the menu a right-click opens, and the keys: **Open** first; what is made in a folder
// (a script, a paper, a text file, a folder, files from the computer); then Rename, Move to,
// Duplicate, Copy, Paste and Delete, each only where it applies. What the engine and Zemp
// open by name is not renamed, moved or deleted, and says why where a key asks for it.
//
// Nothing here touches a file: each deed is carried out by the operations of release 0.2.2
// (`src/project/files.ts`), as before.
import { PAPERS } from "../paper/place";
import { fixed, fixedWhy, own, placeOf } from "../project/files";
import { versioned } from "../project/versions";
import { isMac } from "./mac";

/** What is done with a row. */
export type Deed =
  | "open"
  | "import"
  | "new-script"
  | "new-paper"
  | "new-text"
  | "new-folder"
  | "add"
  | "paste"
  | "rename"
  | "move"
  | "duplicate"
  | "copy"
  | "delete"
  | "save"
  | "versions";

/** A file or a folder of the project; the project's own folder is the folder of path `""`. */
export interface Row {
  path: string;
  kind: "file" | "folder";
}

/** An item of a row's menu. */
export interface Item {
  deed: Deed;
  name: string;
  /** The keys that do the same, as this computer writes them. */
  keys?: string;
  /** Why it cannot be chosen: it is then greyed, and says so. */
  why?: string;
  /** Whether a thin rule stands before it. */
  rule?: boolean;
}

/** The keys of a deed as this computer writes them; none where it has no key. */
export function keysOf(deed: Deed, mac: boolean = isMac()): string | undefined {
  switch (deed) {
    case "open":
      return "↵";
    case "rename":
      return "F2";
    case "delete":
      // A Mac's keyboard has no Delete key of its own: there it is ⌘⌫, as in the Finder.
      return mac ? "⌘⌫" : "Delete";
    case "duplicate":
      return mac ? "⌘D" : "Ctrl D";
    case "copy":
      return mac ? "⌘C" : "Ctrl C";
    case "paste":
      return mac ? "⌘V" : "Ctrl V";
    default:
      return undefined;
  }
}

/** A key as it is pressed: what a keyboard event says of it. */
export interface Pressed {
  key: string;
  shiftKey: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
}

/**
 * The deed a key asks for, on the row the keys are on; `null` where the key is none of them.
 * Return opens, F2 renames, Delete deletes (on a Mac ⌘⌫ too), and D, C and V with this
 * computer's key for commands duplicate, copy and paste.
 */
export function deedOfKey(event: Pressed, mac: boolean = isMac()): Deed | null {
  const command = mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  const bare = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey;
  if (bare && event.key === "Enter") return "open";
  if (bare && event.key === "F2") return "rename";
  if (bare && event.key === "Delete") return "delete";
  if (!command || event.shiftKey || event.altKey) return null;
  if (mac && event.key === "Backspace") return "delete";
  const letter = event.key.toLowerCase();
  if (letter === "d") return "duplicate";
  if (letter === "c") return "copy";
  if (letter === "v") return "paste";
  return null;
}

/** The folder a thing pasted on a row goes into: the folder itself, or the one a file lies in. */
export const pasteInto = (row: Row): string =>
  row.kind === "folder" ? row.path : placeOf(row.path).parent;

/**
 * Why a deed is not done to a row, as a sentence; `null` where it is done. What is fixed is
 * not renamed, moved or deleted; what is Zemp's or the engine's own is not copied either, and
 * nothing is made in it or pasted into it.
 */
export function refusal(deed: Deed, row: Row): string | null {
  if (row.path === "") {
    return ["new-script", "new-paper", "new-text", "new-folder", "add", "paste"].includes(deed)
      ? null
      : "That is done with a file or a folder, not with the project itself.";
  }
  const kept = `\`${row.path}\` is kept by Zemp and the engine`;
  switch (deed) {
    case "rename":
    case "move":
      return fixed(row.path) ? fixedWhy(row.path, "renamed or moved") : null;
    case "delete":
      return fixed(row.path) ? fixedWhy(row.path, "deleted") : null;
    case "duplicate":
    case "copy":
      return own(row.path) ? `${kept}, and is not copied.` : null;
    case "paste":
      return own(pasteInto(row)) ? `${kept}. Choose another place.` : null;
    case "new-script":
    case "new-text":
    case "new-folder":
    case "add":
      return row.kind === "folder" && !own(row.path)
        ? null
        : row.kind === "file"
          ? "That is made in a folder."
          : `${kept}. Choose another place.`;
    case "new-paper":
      return row.kind === "folder" && row.path === PAPERS
        ? null
        : `A paper is made in the folder \`${PAPERS}\`.`;
    case "versions":
      return row.kind === "file" && versioned(row.path)
        ? null
        : "Earlier versions are kept of scripts, papers and the plain text beside them.";
    default:
      return null;
  }
}

/**
 * The items of a row's menu, in order. `opens` says whether the app opens the file, and
 * `closed` why not where it does not; `imports` whether **Import** opens it in the import
 * preview, for a text that **Open** shows in Script (release 0.5, step 22); `copied` is what ⌘C last took, if anything.
 */
export function itemsOf(
  row: Row,
  has: { opens: boolean; closed?: string; imports?: boolean; copied: string | null },
  mac: boolean = isMac(),
): Item[] {
  const item = (deed: Deed, name: string, more: Partial<Item> = {}): Item => {
    const keys = keysOf(deed, mac);
    return { deed, name, ...(keys === undefined ? {} : { keys }), ...more };
  };
  const applies = (deed: Deed): boolean => refusal(deed, row) === null;
  const making: Item[] = [
    ...(applies("new-script") ? [item("new-script", "New script")] : []),
    ...(row.path === "" || applies("new-paper") ? [item("new-paper", "New paper")] : []),
    ...(applies("new-text") ? [item("new-text", "New text file")] : []),
    ...(applies("new-folder") ? [item("new-folder", "New folder")] : []),
    ...(applies("add") ? [item("add", "Add files")] : []),
    ...(has.copied !== null && applies("paste") ? [item("paste", "Paste")] : []),
  ];
  if (row.path === "") return making;
  const changing: Item[] = [
    ...(applies("rename") ? [item("rename", "Rename")] : []),
    ...(applies("move") ? [item("move", "Move to")] : []),
    ...(applies("duplicate") ? [item("duplicate", "Duplicate")] : []),
    ...(applies("copy") ? [item("copy", "Copy")] : []),
    ...(applies("delete") ? [item("delete", "Delete")] : []),
  ];
  const ruled = (items: Item[]): Item[] =>
    items.map((one, at) => (at === 0 ? { ...one, rule: true } : one));
  if (row.kind === "file") {
    return [
      item(
        "open",
        "Open",
        has.opens ? {} : { why: has.closed ?? "It is not a file the app opens." },
      ),
      ...(has.imports === true ? [item("import", "Import")] : []),
      ...ruled([...changing, item("save", "Save a copy")]),
      // The file as it was earlier (release 0.5, step 36; open decision #400).
      ...(applies("versions") ? [item("versions", "Versions", { rule: true })] : []),
    ];
  }
  const rest = [...changing, item("save", "Save as a zip")];
  return making.length === 0 ? rest : [...making, ...ruled(rest)];
}
