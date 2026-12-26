// The two rules of the workspace and a file's colours, in a module of their own (release
// 0.5, step 7): the rules as they were where they lay, a file's colours as the two places
// that show a file chose them, and a second caller that takes the rules alone.
import { describe, expect, it } from "vitest";
import { isYaml as templatesIsYaml } from "../paper/template";
import { coloursOf, editable, isYaml, type Colours } from "./file-kinds";

const NAMES = [
  "scripts/main.zeff",
  "zeff.toml",
  "notes.txt",
  "README.md",
  "paper/paper.yml",
  "paper/paper.yaml",
  "refs.bib",
  "paper/paper.typ",
  "data/wages.csv",
  "output/table.tex",
  "output/fig.svg",
  "SCRIPTS/MAIN.ZEFF",
  "PAPER.YML",
  "no-extension",
  "zeff",
  "a.zeff.bak",
];

describe("which files are edited, and which are YAML", () => {
  it("edits scripts and the plain text beside them, by the end of the name, in either case", () => {
    expect(NAMES.filter(editable)).toEqual([
      "scripts/main.zeff",
      "zeff.toml",
      "notes.txt",
      "README.md",
      "paper/paper.yml",
      "paper/paper.yaml",
      "refs.bib",
      "SCRIPTS/MAIN.ZEFF",
      "PAPER.YML",
    ]);
  });

  it("knows YAML by either ending, and Paper's templates give the same rule", () => {
    expect(NAMES.filter(isYaml)).toEqual(["paper/paper.yml", "paper/paper.yaml", "PAPER.YML"]);
    expect(templatesIsYaml).toBe(isYaml);
  });
});

describe("the colours a file is read in", () => {
  // The script pane's own choice, as it was written there until this step: of a file that is
  // never a paper, with whether it is shown to be read.
  const scriptPane = (path: string, reading: boolean): Colours =>
    isYaml(path) ? "yaml" : reading ? "plain" : "zeff";
  // The Paper place's, as it was written there: of the paper, its settings or its references.
  const paperPlace = (source: string, paper: string): Colours =>
    source === paper ? "typst" : isYaml(source) ? "yaml" : "plain";

  it("are the script pane's for every file it shows, edited or read", () => {
    for (const path of NAMES.filter((name) => !/\.typ$/i.test(name))) {
      for (const reading of [false, true]) {
        expect(coloursOf(path, reading), `${path} ${reading}`).toBe(scriptPane(path, reading));
      }
    }
  });

  it("are the Paper place's for a paper, its settings and its references", () => {
    const paper = "paper/paper.typ";
    for (const source of [paper, "paper/paper.yml", "paper/paper.yaml", "refs.bib"]) {
      expect(coloursOf(source, true), source).toBe(paperPlace(source, paper));
    }
  });

  it("serve a second caller that knows a file's name and nothing else", () => {
    // A window of another build: it has no buffer to ask whether a file is read, and takes
    // the rule of the names alone.
    const shown = Object.fromEntries(NAMES.map((name) => [name, coloursOf(name)]));
    expect(shown).toEqual({
      "scripts/main.zeff": "zeff",
      "zeff.toml": "zeff",
      "notes.txt": "zeff",
      "README.md": "zeff",
      "paper/paper.yml": "yaml",
      "paper/paper.yaml": "yaml",
      "refs.bib": "zeff",
      "paper/paper.typ": "typst",
      "data/wages.csv": "plain",
      "output/table.tex": "plain",
      "output/fig.svg": "plain",
      "SCRIPTS/MAIN.ZEFF": "zeff",
      "PAPER.YML": "yaml",
      "no-extension": "plain",
      zeff: "plain",
      "a.zeff.bak": "plain",
    });
  });
});
