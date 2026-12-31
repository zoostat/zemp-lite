import { describe, expect, it } from "vitest";
import { meantBy, movedTo, namingIn, reads, wasAt, type Moved } from "./naming";

const file = (from: string, to: string | null): Moved => ({ from, to, folder: false });
const folder = (from: string, to: string | null): Moved => ({ from, to, folder: true });
/** The lines changed, each as it would stand, and the lines left, each with why. */
const said = (path: string, text: string, moved: Moved[]) => {
  const read = namingIn(path, text, moved);
  return {
    changed: read.lines.filter((one) => one.now !== null).map((one) => [one.line, one.now]),
    left: read.lines.filter((one) => one.now === null).map((one) => [one.line, one.why]),
    text: read.text,
  };
};

describe("the files whose lines are read", () => {
  it("are the scripts, the papers, the settings files and the manifest", () => {
    expect(
      ["scripts/a.zeff", "paper/p.typ", "paper/p.yml", "paper/p.yaml", "zeff.toml"].map(reads),
    ).toEqual([true, true, true, true, true]);
    expect(["data/x.csv", "README.md", "output/t.docx", "refs.bib"].map(reads)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
});

describe("where a path now is", () => {
  it("follows a file that moved, and what lies in a folder that did", () => {
    const moved = [file("data/x.csv", "data/y.csv"), folder("old", "new/kept")];
    expect(movedTo("data/x.csv", moved)).toEqual({ to: "data/y.csv" });
    expect(movedTo("old/a/b.csv", moved)).toEqual({ to: "new/kept/a/b.csv" });
    expect(movedTo("old", moved)).toEqual({ to: "new/kept" });
    expect(movedTo("older/a.csv", moved)).toBeNull();
    expect(movedTo("data/x.csv.bak", moved)).toBeNull();
    // A file's path is not a folder's: nothing lies in it.
    expect(movedTo("data/x.csv/more", moved)).toBeNull();
    expect(movedTo("gone/a", [folder("gone", null)])).toEqual({ to: null });
  });

  it("is told back to where a file stood", () => {
    const moved = [file("paper/p.typ", "drafts/p.typ"), folder("old", "new"), file("x", null)];
    expect(wasAt("drafts/p.typ", moved)).toBe("paper/p.typ");
    expect(wasAt("new/deep/q.typ", moved)).toBe("old/deep/q.typ");
    expect(wasAt("scripts/a.zeff", moved)).toBe("scripts/a.zeff");
  });
});

describe("a path as a paper writes it", () => {
  it("is from the paper's folder, or from the project's after a slash", () => {
    expect(meantBy("paper", "../output/t.typ")).toBe("output/t.typ");
    expect(meantBy("paper", "sections/intro.typ")).toBe("paper/sections/intro.typ");
    expect(meantBy("paper", "./intro.typ")).toBe("paper/intro.typ");
    expect(meantBy("paper", "/refs.bib")).toBe("refs.bib");
    expect(meantBy("", "refs.bib")).toBe("refs.bib");
    expect(meantBy("paper/deep", "../../refs.bib")).toBe("refs.bib");
    expect(meantBy("paper", "a/../b.typ")).toBe("paper/b.typ");
  });

  it("is none where it leaves the project", () => {
    expect(meantBy("paper", "../../refs.bib")).toBeNull();
    expect(meantBy("", "../refs.bib")).toBeNull();
  });
});

describe("a script that names a file that moved", () => {
  const moved = [file("data/wages.csv", "data/raw/pay.csv")];

  it("has the path changed in import, and nothing else on its line", () => {
    const text = 'let wages = import("data/wages.csv")  // the wages\nwages.describe()\n';
    const read = namingIn("scripts/a.zeff", text, moved);
    expect(read.text).toBe(
      'let wages = import("data/raw/pay.csv")  // the wages\nwages.describe()\n',
    );
    expect(read.lines).toEqual([
      {
        file: "scripts/a.zeff",
        line: 1,
        was: 'let wages = import("data/wages.csv")  // the wages',
        now: 'let wages = import("data/raw/pay.csv")  // the wages',
        marks: { was: [[20, 34]], now: [[20, 36]] },
        why: null,
      },
    ]);
  });

  it("has it changed wherever it stands whole as a text of the code", () => {
    const text = [
      'let files = ["data/wages.csv", "data/prices.csv"]',
      'let again = import("./data/wages.csv", sheet: 1)',
      'let raw = import(r"data/wages.csv")',
      'import("data/wages.csv").join(import("data/wages.csv"), by: id)',
    ].join("\n");
    expect(said("scripts/a.zeff", text, moved).text).toBe(
      [
        'let files = ["data/raw/pay.csv", "data/prices.csv"]',
        'let again = import("./data/raw/pay.csv", sheet: 1)',
        'let raw = import(r"data/raw/pay.csv")',
        'import("data/raw/pay.csv").join(import("data/raw/pay.csv"), by: id)',
      ].join("\n"),
    );
  });

  it("is left where the path is in a comment, or part of a longer text", () => {
    const text = [
      "// reads data/wages.csv, as the office sent it",
      '// let wages = import("data/wages.csv")',
      'let note = "from data/wages.csv, cleaned"',
      'let wages = import("data/wages.csv") // once data/wages.csv',
    ].join("\n");
    const read = said("scripts/a.zeff", text, moved);
    expect(read.left).toEqual([
      [1, "comment"],
      [2, "comment"],
      [3, "within"],
    ]);
    // The line that is changed keeps its comment as it was.
    expect(read.changed).toEqual([
      [4, 'let wages = import("data/raw/pay.csv") // once data/wages.csv'],
    ]);
  });

  it("is left where the path is built from parts, and listed where only the file's name is written", () => {
    const text = [
      'let folder = "data/"',
      'let wages = import(folder + "wages.csv")',
      'let other = import("data/" + name + ".csv")',
    ].join("\n");
    const read = said("scripts/a.zeff", text, moved);
    expect(read.text).toBe(text);
    expect(read.changed).toEqual([]);
    expect(read.left).toEqual([[2, "name"]]);
  });

  it("is neither changed nor listed where the name is part of another name", () => {
    const text = [
      'import("mydata/wages.csv")',
      'import("data/wages.csv.bak")',
      'import("data/wages.csvx")',
      'import("old-data/wages.csv")',
      'import("data/wages.csv/part")',
      'import("x.data/wages.csv")',
      "// see mydata/wages.csv and data/wages.csv.gz",
      'import("Data/wages.csv")',
      'import("data/wages")',
    ].join("\n");
    const read = said("scripts/a.zeff", text, moved);
    expect(read.text).toBe(text);
    expect(read.changed).toEqual([]);
    expect(read.left).toEqual([]);
  });

  it("is listed with the path marked, at the end of a sentence too", () => {
    const read = namingIn("scripts/a.zeff", "// It reads data/wages.csv.", moved);
    expect(read.lines.map((one) => [one.why, one.marks.was])).toEqual([["comment", [[12, 26]]]]);
  });

  it("is not read for what a text with a backslash means", () => {
    const text = 'import("data\\/wages.csv")\nimport("data/wages.csv\\n")';
    expect(said("scripts/a.zeff", text, moved).text).toBe(text);
  });

  it("writes a quote of the new name as a text of the script does", () => {
    const read = said("scripts/a.zeff", 'import("data/wages.csv")\nimport(r"data/wages.csv")', [
      file("data/wages.csv", 'data/the "new" pay.csv'),
    ]);
    expect(read.changed).toEqual([[1, 'import("data/the \\"new\\" pay.csv")']]);
    // A raw text cannot hold a quote: its line is left.
    expect(read.left).toEqual([[2, "loose"]]);
  });
});

describe("a script that writes a file that moved", () => {
  it("has the path changed in save and export, written whole", () => {
    const text = [
      'pay.save("output/pay.csv")',
      'report([m]).export("output/pay.csv", title: "output/pay.csv")',
      "figure.export(",
      '    "output/pay.csv",',
      "    size: [120, 78],",
      ")",
    ].join("\n");
    const read = said("scripts/a.zeff", text, [file("output/pay.csv", "output/wages.csv")]);
    expect(read.changed).toEqual([
      [1, 'pay.save("output/wages.csv")'],
      [2, 'report([m]).export("output/wages.csv", title: "output/wages.csv")'],
      [4, '    "output/wages.csv",'],
    ]);
  });

  it("has a bare name changed, which is a file of output", () => {
    const text = [
      'pay.save("pay.csv")',
      'export(table, "pay.csv")',
      "pay.save(",
      '    "pay.csv")',
      'let again = import("pay.csv")',
      'pay.save("format", "pay.csv")',
    ].join("\n");
    const read = said("scripts/a.zeff", text, [file("output/pay.csv", "output/wages.csv")]);
    expect(read.changed).toEqual([
      [1, 'pay.save("wages.csv")'],
      [2, 'export(table, "wages.csv")'],
      [4, '    "wages.csv")'],
    ]);
    // `import("pay.csv")` reads a file beside the manifest, which is another file; a second
    // text of a call is not the path it writes.
    expect(read.left).toEqual([
      [5, "name"],
      [6, "name"],
    ]);
  });

  it("has a bare name written whole where the file goes into a folder of output", () => {
    const read = said("scripts/a.zeff", 'pay.save("pay.csv")', [
      file("output/pay.csv", "output/tables/pay.csv"),
    ]);
    expect(read.changed).toEqual([[1, 'pay.save("output/tables/pay.csv")']]);
  });

  it("is left where a script could not write to the new place", () => {
    const text =
      'pay.save("pay.csv")\npay.save("output/pay.csv")\nlet back = import("output/pay.csv")';
    const read = said("scripts/a.zeff", text, [file("output/pay.csv", "data/pay.csv")]);
    expect(read.left).toEqual([
      [1, "write"],
      [2, "write"],
    ]);
    // What reads the file follows it.
    expect(read.changed).toEqual([[3, 'let back = import("data/pay.csv")']]);
  });

  it("is changed in a folder a script wrote into before, though it is not output", () => {
    const read = said("scripts/a.zeff", 'pay.save("data/derived/pay.csv")', [
      file("data/derived/pay.csv", "data/derived/wages.csv"),
    ]);
    expect(read.changed).toEqual([[1, 'pay.save("data/derived/wages.csv")']]);
  });

  it("does not take a bare name for a file of output anywhere but in save and export", () => {
    const text = 'let label = "pay.csv"\nsaved("pay.csv")\nmy_export("pay.csv")';
    const read = said("scripts/a.zeff", text, [file("output/pay.csv", "output/wages.csv")]);
    expect(read.changed).toEqual([]);
    expect(read.text).toBe(text);
  });
});

describe("a script that names a folder that moved", () => {
  const moved = [folder("data/raw", "data/sources")];

  it("has every path under it changed, and the folder's own with its slash", () => {
    const text = [
      'let a = import("data/raw/a.csv")',
      'let b = import("data/raw/deep/b.csv")',
      'let where = "data/raw/"',
      'let c = import("data/rawer/c.csv")',
      'let d = import("data/raw")',
    ].join("\n");
    const read = said("scripts/a.zeff", text, moved);
    expect(read.changed).toEqual([
      [1, 'let a = import("data/sources/a.csv")'],
      [2, 'let b = import("data/sources/deep/b.csv")'],
      [3, 'let where = "data/sources/"'],
      [5, 'let d = import("data/sources")'],
    ]);
    expect(read.left).toEqual([]);
  });

  it("leaves a folder's name alone, which may be a word of the script", () => {
    const text = 'let kind = "output"\nfigure.export("output/f.svg")\n// the output of the run';
    const read = said("scripts/a.zeff", text, [folder("output", "results")]);
    // A script cannot write into the folder's new name: its line is listed and left.
    expect(read.left).toEqual([
      [1, "word"],
      [2, "write"],
    ]);
    expect(read.text).toBe(text);
  });

  it("changes what a script writes into a folder of output that was renamed", () => {
    const read = said("scripts/a.zeff", 'figure.export("output/figs/f.svg")', [
      folder("output/figs", "output/figures"),
    ]);
    expect(read.changed).toEqual([[1, 'figure.export("output/figures/f.svg")']]);
  });
});

describe("a name alone", () => {
  it("is left where a file beside the manifest has no ending", () => {
    const read = said("scripts/a.zeff", 'let x = import("notes")\nlet y = "notes"', [
      file("notes", "notes.txt"),
    ]);
    expect(read.left).toEqual([
      [1, "word"],
      [2, "word"],
    ]);
  });

  it("is changed where it has an ending", () => {
    const read = said("scripts/a.zeff", 'let x = import("wages.csv")', [
      file("wages.csv", "data/wages.csv"),
    ]);
    expect(read.changed).toEqual([[1, 'let x = import("data/wages.csv")']]);
  });
});

describe("a module that moved", () => {
  it("has its use lines listed and left", () => {
    const text = [
      "use functions::clean",
      "use functions::clean::share_missing",
      "use functions::cleaner",
      "  use functions::other",
    ].join("\n");
    const read = said("scripts/a.zeff", text, [
      file("functions/clean.zeff", "functions/tidy.zeff"),
    ]);
    expect(read.left).toEqual([
      [1, "use"],
      [2, "use"],
    ]);
    expect(read.text).toBe(text);
  });
});

describe("a paper that names a file that moved", () => {
  const paper = [
    "= Results",
    "",
    "#figure(",
    '  image("../output/graph.svg", width: 46%),',
    "  caption: [The graph, from `output/graph.svg`.],",
    ")",
    '#include "../output/table.typ"',
    '#include "/output/table.typ"',
    '#include "sections/intro.typ"',
    "// once ../output/graph.svg was a PNG",
    "The file output/graph.svg is drawn by the script.",
  ].join("\n");

  it("has the path changed in include and image, written from where the paper stands", () => {
    const read = said("paper/paper.typ", paper, [
      file("output/graph.svg", "output/figures/dag.svg"),
      file("output/table.typ", "paper/tables/t1.typ"),
    ]);
    expect(read.changed).toEqual([
      [4, '  image("../output/figures/dag.svg", width: 46%),'],
      [7, '#include "tables/t1.typ"'],
      [8, '#include "/paper/tables/t1.typ"'],
    ]);
    // The prose names it as the project does, and a comment as the paper did.
    expect(read.left).toEqual([
      [5, "loose"],
      [10, "comment"],
      [11, "loose"],
    ]);
  });

  it("has a path beside it changed, and one under a folder that moved", () => {
    const read = said("paper/paper.typ", paper, [folder("paper/sections", "paper/parts")]);
    expect(read.changed).toEqual([[9, '#include "parts/intro.typ"']]);
    const up = said("paper/paper.typ", paper, [folder("paper/sections", "sections")]);
    expect(up.changed).toEqual([[9, '#include "../sections/intro.typ"']]);
  });

  it("is left where a paper names the path written from the project's folder in its prose", () => {
    const read = said("paper/paper.typ", "See /output/graph.svg and `../output/graph.svg`.", [
      file("output/graph.svg", "output/dag.svg"),
    ]);
    expect(read.left).toEqual([[1, "loose"]]);
    expect(read.changed).toEqual([]);
  });

  it("changes nothing where the paper and what it names moved together", () => {
    const text = '#include "sections/intro.typ"\n#image("../output/graph.svg")';
    const read = said("drafts/paper.typ", text, [folder("paper", "drafts")]);
    expect(read.changed).toEqual([]);
    expect(read.left).toEqual([]);
  });

  it("reads a paper that moved from where it stood, and writes from where it stands", () => {
    // The paper went down a folder in the same move as its table went elsewhere.
    const read = said("paper/deep/paper.typ", '#include "../output/table.typ"', [
      file("paper/paper.typ", "paper/deep/paper.typ"),
      file("output/table.typ", "output/t1.typ"),
    ]);
    expect(read.changed).toEqual([[1, '#include "../../output/t1.typ"']]);
  });

  it("leaves a name without a folder or an ending, and a text with a backslash", () => {
    const read = said("paper/paper.typ", '#include "intro"\n#include "in\\tro.typ"', [
      file("paper/intro", "paper/first"),
      file("paper/in\\tro.typ", "paper/x.typ"),
    ]);
    expect(read.changed).toEqual([]);
    // A text with a backslash is not read for what it means: its line is listed, and left.
    expect(read.left).toEqual([
      [1, "word"],
      [2, "within"],
    ]);
  });

  it("keeps a leading ./ where the file is still beside or below", () => {
    const read = said("paper/paper.typ", '#include "./intro.typ"', [
      file("paper/intro.typ", "paper/parts/intro.typ"),
    ]);
    expect(read.changed).toEqual([[1, '#include "./parts/intro.typ"']]);
  });
});

describe("a settings file that names a file that moved", () => {
  const settings = [
    "# The settings of the paper beside this file. refs.bib is at the top.",
    "title: On ../refs.bib and other files",
    "bibliography: ../refs.bib",
    "font-files:",
    "  - fonts/Inter.otf",
    '  - "fonts/Inter Bold.otf"   # the bold face',
    "  - '/paper/fonts/It''s.otf'",
    "abstract: |",
    "  We cite ../refs.bib here.",
    "keywords: [../refs.bib, wages]",
  ].join("\n");

  it("has the path changed where a setting names files, in the quotes it was written in", () => {
    const read = said("paper/paper.yml", settings, [
      file("refs.bib", "paper/works.bib"),
      file("paper/fonts/Inter.otf", "fonts/Inter Regular.otf"),
      file("paper/fonts/Inter Bold.otf", "paper/fonts/Bold.otf"),
      file("paper/fonts/It's.otf", "paper/fonts/It's new.otf"),
    ]);
    expect(read.changed).toEqual([
      [3, "bibliography: works.bib"],
      [5, "  - ../fonts/Inter Regular.otf"],
      [6, '  - "fonts/Bold.otf"   # the bold face'],
      [7, "  - '/paper/fonts/It''s new.otf'"],
    ]);
    expect(read.left).toEqual([
      [1, "comment"],
      [2, "setting"],
      [9, "setting"],
      [10, "setting"],
    ]);
  });

  it("writes a name in quotes where it could not stand without", () => {
    const read = said("paper/paper.yml", "bibliography: refs.bib\nfont-files: [a.otf, b.otf]", [
      file("paper/refs.bib", "paper/refs: all, #1.bib"),
      file("paper/a.otf", "paper/a, b.otf"),
    ]);
    expect(read.changed).toEqual([
      [1, 'bibliography: "refs: all, #1.bib"'],
      [2, 'font-files: ["a, b.otf", b.otf]'],
    ]);
  });

  it("follows a folder that moved", () => {
    const read = said("paper/paper.yml", "font-files:\n  - fonts/Inter.otf\n  - fonts/Bold.otf", [
      folder("paper/fonts", "faces"),
    ]);
    expect(read.changed).toEqual([
      [2, "  - ../faces/Inter.otf"],
      [3, "  - ../faces/Bold.otf"],
    ]);
  });
});

describe("the manifest", () => {
  it("has the folders it names listed and left", () => {
    const text =
      '[project]\nname = "data/derived"\nwritable = ["data/derived", "out"]  # "data/derived"';
    const read = said("zeff.toml", text, [folder("data/derived", "data/made")]);
    expect(read.left).toEqual([
      [2, "manifest"],
      [3, "manifest"],
    ]);
    expect(read.text).toBe(text);
  });
});

describe("a path that is gone", () => {
  it("is listed where it was named, with no line as it would stand", () => {
    const text =
      'let w = import("data/wages.csv")\n// data/wages.csv\nlet x = import("data/other.csv")';
    const read = namingIn("scripts/a.zeff", text, [file("data/wages.csv", null)]);
    expect(read.text).toBe(text);
    expect(read.lines.map((one) => [one.line, one.now, one.why])).toEqual([
      [1, null, null],
      [2, null, "comment"],
    ]);
  });
});

describe("a file that names nothing that moved", () => {
  it("is as it was, and so is a file that is not read", () => {
    const text = 'let w = import("data/wages.csv")\r\nw\r\n';
    expect(namingIn("scripts/a.zeff", text, [file("data/x.csv", "data/y.csv")])).toEqual({
      lines: [],
      text,
    });
    expect(
      namingIn("README.md", "see data/x.csv", [file("data/x.csv", "data/y.csv")]).lines,
    ).toEqual([]);
    expect(namingIn("scripts/a.zeff", text, []).lines).toEqual([]);
  });

  it("keeps the ends of its lines where a line is changed", () => {
    const text = 'let w = import("data/x.csv")\r\nw\r\n';
    expect(namingIn("scripts/a.zeff", text, [file("data/x.csv", "data/y.csv")]).text).toBe(
      'let w = import("data/y.csv")\r\nw\r\n',
    );
  });
});
