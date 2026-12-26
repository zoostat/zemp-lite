// Two rules of the workspace and a file's colours, chosen from its name alone (release 0.5,
// step 7; Zemp Desktop's point 6): which files the editor opens to be edited, which are
// YAML, and the colours a file is read in. They were single lines inside the workspace's
// state and Paper's templates; a build that wants the rules alone takes this module, which
// brings nothing else with it.

/** The colours the editor reads a file in: Zeff's, Typst's, YAML's, or none. */
export type Colours = "zeff" | "typst" | "yaml" | "plain";

/**
 * Whether the editor opens a file of this name to be edited: scripts and the plain text
 * beside them, a paper's settings file among it (release 0.4, step 20) and a file of
 * references (step 21).
 */
export function editable(path: string): boolean {
  return /\.(zeff|toml|txt|md|ya?ml|bib)$/i.test(path);
}

/** Whether a path is a settings file by its name: YAML. */
export const isYaml = (path: string): boolean => /\.ya?ml$/i.test(path);

/**
 * The colours a file is read in, from its name: a paper's source in Typst's, YAML in its
 * own, any other file the editor edits in Zeff's, and a file that is only read in none.
 * `readOnly` is whether the file is shown to be read and not edited, which is the rule of
 * [`editable`] unless the caller knows otherwise: beside a paper its references are edited
 * and read in no colours, and are given as read.
 */
export function coloursOf(path: string, readOnly: boolean = !editable(path)): Colours {
  if (/\.typ$/i.test(path)) return "typst";
  if (isYaml(path)) return "yaml";
  return readOnly ? "plain" : "zeff";
}
