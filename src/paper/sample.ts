// The sample paper of the Scratch project (release 0.3, step 15c; the owner's answer to
// question 4): a paper that sets a table and a figure a script of the project exports, there
// when a first visitor opens Paper. From release 0.4, step 20, it holds only its writing, and
// its title, its author and its page are in its settings file beside it, set by the Article
// template. This part of the app is asked for only then, so a visit
// that never opens Paper fetches none of it (the figure alone is 127 kB).
//
// The table and the figure are the engine's own: the files `scripts/paper.zeff` writes when
// it is run, kept in `examples/scratch/output/` and held to the engine byte for byte by a
// test (`sample.node.test.ts`). So the page a visitor first sees is the page **Run** makes.
import paper from "../../examples/scratch/paper/paper.typ?raw";
import settings from "../../examples/scratch/paper/paper.yml?raw";
import references from "../../examples/scratch/refs.bib?raw";
import script from "../../examples/scratch/scripts/paper.zeff?raw";
import table from "../../examples/scratch/output/returns.typ?raw";
import figure from "../../examples/scratch/output/schooling.svg?raw";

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
