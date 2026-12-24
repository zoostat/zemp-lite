// A sample paper, for the tests: a paper that sets a table and a figure a script of its
// project exports. From release 0.4, step 20, it holds only its writing, and its title, its
// author and its page are in its settings file beside it, set by the Article template. Until
// release 0.4.1, step 20c, the app gave it to the Scratch project the first time Paper was
// opened there; Zemp Lite has no Scratch project now (open decision #433, as amended), so
// nothing of the app reads this file, and the tests' own project brings the paper in its zip.
//
// The table and the figure are the engine's own: the files `scripts/paper.zeff` writes when
// it is run, kept in `tests/sandbox/output/` and held to the engine byte for byte by a
// test (`sample.node.test.ts`). So the page a visitor first sees is the page **Run** makes.
import paper from "../../tests/sandbox/paper/paper.typ?raw";
import settings from "../../tests/sandbox/paper/paper.yml?raw";
import references from "../../tests/sandbox/refs.bib?raw";
import script from "../../tests/sandbox/scripts/paper.zeff?raw";
import table from "../../tests/sandbox/output/returns.typ?raw";
import figure from "../../tests/sandbox/output/schooling.svg?raw";

/** The sample's paper, by its path in the project. */
export const SAMPLE_PAPER = "paper/paper.typ";
/** Its settings file. */
export const SAMPLE_SETTINGS = "paper/paper.yml";
/** Its file of references (release 0.4, step 21), at the project's root. */
export const SAMPLE_REFERENCES = "refs.bib";
/** The script that writes the sample's table and figure. */
export const SAMPLE_SCRIPT = "scripts/paper.zeff";
/** The files that script writes. */
export const SAMPLE_WRITTEN = ["output/returns.typ", "output/schooling.svg"];

/** The files of the sample, each by its path in the project, with its text. */
export const SAMPLE: { path: string; text: string }[] = [
  { path: SAMPLE_SCRIPT, text: script },
  { path: "output/returns.typ", text: table },
  { path: "output/schooling.svg", text: figure },
  { path: SAMPLE_SETTINGS, text: settings },
  { path: SAMPLE_REFERENCES, text: references },
  { path: SAMPLE_PAPER, text: paper },
];
