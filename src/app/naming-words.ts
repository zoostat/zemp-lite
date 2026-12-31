// The words of the note after a rename or a move, and of **Change these lines too** (release
// 0.5, step 35; open decision #394, point 8): how many lines name the old path, what would be
// changed, why a line is left, and what was done.

import type { Naming, Why } from "./naming";

/** Why a line is left as it is, in a few words after its place. */
export const WHY: Record<Why, string> = {
  comment: "the path is in a comment",
  within: "the path is part of a longer text",
  word: "a name alone may be a word of the text",
  name: "the file's name alone may be joined to another folder",
  loose: "the path is not a text in quotes of the code",
  setting: "this is not a setting that names a file",
  write: "a script cannot write to the new place",
  use: "a `use` line names a module, and is yours to change",
  manifest: "`zeff.toml` is yours to change",
};

/** `a line`, `3 lines`. */
export const linesWords = (count: number): string => (count === 1 ? "a line" : `${count} lines`);

/** `a file`, `3 files`. */
const filesWords = (count: number): string => (count === 1 ? "a file" : `${count} files`);

/** The files of some lines, each once, in the order met. */
export const filesOf = (lines: readonly Pick<Naming, "file">[]): string[] => [
  ...new Set(lines.map((one) => one.file)),
];

/** What is said over the lines as they would stand. */
export function wouldWords(count: number): string {
  return count === 1
    ? "This line would be changed, the path and nothing else on it:"
    : `These ${count} lines would be changed, the path and nothing else on each:`;
}

/** What is said over the lines that are left. */
export const leftWords = (count: number): string =>
  count === 1 ? "A line is left as it is:" : `${count} lines are left as they are:`;

/** The name of the control that makes the changes shown. */
export const changeName = (count: number): string =>
  count === 1 ? "Change the line" : `Change ${count} lines`;

/** What is said once the lines are changed. */
export function changedWords(lines: number, files: readonly string[]): string {
  const where = files.length === 1 ? `\`${files[0]}\`` : filesWords(files.length);
  const undo =
    files.length === 1
      ? "The change is one step of the file's undo."
      : "Each file's change is one step of its undo.";
  return `${lines === 1 ? "A line was" : `${lines} lines were`} changed in ${where}. ${undo}`;
}

/** The same, for the line at the window's foot. */
export const changedStatus = (lines: number, files: number): string =>
  `changed ${linesWords(lines)} in ${filesWords(files)}`;

/** What is said of files that were edited between the showing and the change, or the undo. */
export function sinceWords(files: readonly string[]): string {
  if (files.length === 0) return "";
  const named = files.map((file) => `\`${file}\``);
  const listed =
    named.length <= 2
      ? named.join(" and ")
      : `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`;
  return files.length === 1
    ? `${listed} was edited meanwhile, and is left as it is.`
    : `${listed} were edited meanwhile, and are left as they are.`;
}

/** The line at the window's foot once **Undo** has put the lines back. */
export const undoneStatus = (lines: number): string =>
  lines === 1 ? "the line is as it was" : `the ${lines} lines are as they were`;

/** A line cut where it is marked: what stands before, in and after each mark. */
export function pieces(
  line: string,
  marks: readonly [number, number][],
): { text: string; marked: boolean }[] {
  const found: { text: string; marked: boolean }[] = [];
  let last = 0;
  for (const [from, to] of marks) {
    if (from > last) found.push({ text: line.slice(last, from), marked: false });
    found.push({ text: line.slice(from, to), marked: true });
    last = to;
  }
  if (last < line.length) found.push({ text: line.slice(last), marked: false });
  return found;
}
