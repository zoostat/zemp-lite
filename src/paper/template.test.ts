import { describe, expect, it } from "vitest";
import type { Said } from "./messages";
import {
  ARTICLE,
  ARTICLE_TEXT,
  CARRIED,
  LATER,
  LIST,
  LIST_TEXT,
  SECTIONS,
  SETTINGS,
  isFont,
  languageOf,
  noteOf,
  unread,
  unreadSaid,
  MAIN,
  firstReferences,
  firstSettings,
  firstWriting,
  isBib,
  isOwn,
  isYaml,
  mainOf,
  paperOf,
  placed,
  settingAt,
  settingLine,
  settingsOf,
} from "./template";
import { entriesOf } from "./references";

const said = (over: Partial<Said>): Said => ({
  severity: "error",
  message: "",
  hints: [],
  file: null,
  line: null,
  column: null,
  end_line: null,
  end_column: null,
  from: null,
  to: null,
  ...over,
});

describe("a paper's settings file (release 0.4, step 20)", () => {
  it("is the file of the paper's name in .yml beside it", () => {
    expect(settingsOf("paper/paper.typ")).toBe("paper/paper.yml");
    expect(settingsOf("paper/Returns.TYP")).toBe("paper/Returns.yml");
    expect(settingsOf("drafts/a.b.typ")).toBe("drafts/a.b.yml");
    expect(isYaml("paper/paper.yml")).toBe(true);
    expect(isYaml("paper/paper.YAML")).toBe(true);
    expect(isYaml("paper/paper.typ")).toBe(false);
  });

  it("is a paper's only where a paper of its name stands beside it", () => {
    const papers = ["paper/paper.typ", "paper/second.typ", "output/returns.typ"];
    expect(paperOf("paper/paper.yml", papers)).toBe("paper/paper.typ");
    expect(paperOf("output/returns.yml", papers)).toBe("output/returns.typ");
    // No paper of that name beside it; another folder's; a file that is no settings file.
    expect(paperOf("paper/third.yml", papers)).toBeNull();
    expect(paperOf("second.yml", papers)).toBeNull();
    expect(paperOf("paper/paper.typ", papers)).toBeNull();
    expect(paperOf("paper/paper.yaml", papers)).toBeNull();
  });
});

describe("the main file Typst is given for a paper with settings", () => {
  it("reads the settings, sets the template over the paper, and includes the paper", () => {
    // The same three lines are written out in `paper/tests/common/mod.rs` and in
    // `paper/js/worker.test.mjs`, where the sample's PDF is held to its digest.
    expect(mainOf("paper/paper.typ", "paper/paper.yml")).toBe(
      '#import "/.zemp/typst/article.typ": article\n' +
        '#show: article.with(yaml("/paper/paper.yml"), folder: "/paper")\n' +
        '#include "/paper/paper.typ"\n',
    );
  });

  it("writes a path as Typst reads a string, whatever signs the name holds", () => {
    const main = mainOf('paper/a "b" \\c.typ', 'paper/a "b" \\c.yml');
    expect(main).toContain('yaml("/paper/a \\"b\\" \\\\c.yml")');
    expect(main).toContain('#include "/paper/a \\"b\\" \\\\c.typ"');
  });

  it("stands with the template in a folder of the app's own, which holds no file of a project", () => {
    expect(isOwn(MAIN)).toBe(true);
    expect(isOwn(ARTICLE)).toBe(true);
    expect(isOwn("paper/paper.typ")).toBe(false);
    expect(isOwn(".zemp/typstx/main.typ")).toBe(false);
    expect(MAIN.startsWith(".zemp/")).toBe(true);
    // The template is carried with the build, and defines what the main file imports.
    expect(ARTICLE_TEXT).toContain('#let article(settings, folder: "", body) = {');
  });
});

describe("a new paper", () => {
  it("holds a heading to write under, and no #import, #show or #set", () => {
    const text = firstWriting();
    expect(text).toBe("= Introduction\n\n");
    expect(text).not.toMatch(/#(import|show|set)/);
  });

  it("has its title in its settings file, from its name, with the template and the paper", () => {
    const text = firstSettings("returns to schooling.yml");
    const read = text.split("\n").filter((line) => line !== "" && !line.startsWith("#"));
    expect(read).toEqual([
      "title: Returns to schooling",
      "template: article",
      "paper: a4                              # a4 | us-letter",
    ]);
    // The first line says whose settings these are.
    expect(text.split("\n")[0]).toContain("returns to schooling.typ");
    // The other settings are shown as lines not read, so the page says nothing unwritten.
    for (const name of ["author", "date", "abstract", "keywords"]) {
      expect(text).toContain(`\n# ${name}:`);
    }
    expect(text.endsWith("\n")).toBe(true);
  });

  it("has its title in quotes where a sign in it would mean something to YAML", () => {
    expect(firstSettings("wages: a study.yml")).toContain('\ntitle: "Wages: a study"\n');
    expect(firstSettings("draft #2.yml")).toContain('\ntitle: "Draft #2"\n');
    expect(firstSettings("paper-2.yml")).toContain("\ntitle: Paper-2\n");
    expect(firstSettings("2026.yml")).toContain("\ntitle: 2026\n");
  });
});

describe("what Typst says of a setting", () => {
  const text = "title: A\n# paper: a4\npaper: a5\nfont: Nosuch\n";

  it("finds a setting's line by its name, a line not read apart", () => {
    expect(settingLine(text, "title")).toBe(1);
    expect(settingLine(text, "paper")).toBe(3);
    expect(settingLine(text, "template")).toBeNull();
  });

  it("is said of the settings file, at the setting's line, where the template refuses it", () => {
    const [one] = placed(
      [
        said({
          message: "assertion failed: paper: the Article template is set on `a4` or on `us-letter`",
          file: ARTICLE,
          line: 80,
          column: 3,
          end_line: 83,
          end_column: 4,
          from: 3000,
          to: 3100,
        }),
      ],
      "paper/paper.yml",
      text,
    );
    expect(one).toEqual(
      said({
        message: "paper: the Article template is set on `a4` or on `us-letter`",
        file: "paper/paper.yml",
        line: 3,
        column: 1,
        end_line: 3,
        end_column: 1,
      }),
    );
  });

  it("is said of the file with no line where the setting is not written, or the text not known", () => {
    const refused = said({ message: "assertion failed: template: no", file: ARTICLE, line: 70 });
    expect(placed([refused], "paper/paper.yml", text)[0]).toMatchObject({
      file: "paper/paper.yml",
      line: null,
      message: "template: no",
    });
    expect(placed([refused], "paper/paper.yml", null)[0]?.line).toBeNull();
    // What is said of the app's main file (the settings file is not there) likewise.
    const absent = said({ message: "file not found (searched at paper/paper.yml)", file: MAIN });
    expect(placed([absent], "paper/paper.yml", null)[0]).toMatchObject({
      file: "paper/paper.yml",
      line: null,
      message: "file not found (searched at paper/paper.yml)",
    });
  });

  it("places Typst's warning of a face it was not given at the setting `font`", () => {
    const warned = said({
      severity: "warning",
      message: "unknown font family: nosuch",
      file: ARTICLE,
      line: 99,
    });
    expect(placed([warned], "paper/paper.yml", text)[0]).toMatchObject({
      severity: "warning",
      file: "paper/paper.yml",
      line: 4,
    });
  });

  it("leaves what is said of the paper and of the settings file itself as it is", () => {
    const own = said({ message: "unknown variable: x", file: "paper/paper.typ", line: 4 });
    const yaml = said({ message: "failed to parse YAML", file: "paper/paper.yml", line: 2 });
    const none = said({ message: "something", file: null });
    expect(placed([own, yaml, none], "paper/paper.yml", text)).toEqual([own, yaml, none]);
  });
});

describe("the settings of a paper's references (release 0.4, step 21)", () => {
  const lineOf = (mark: string): number =>
    ARTICLE_TEXT.split("\n").findIndex((line) => line.includes(mark)) + 1;

  it("knows the lines of the template that read the file of references and the style", () => {
    expect(settingAt(lineOf("// @setting bibliography"))).toBe("bibliography");
    expect(settingAt(lineOf("// @setting citation-style"))).toBe("citation-style");
    expect(settingAt(1)).toBeNull();
    expect(settingAt(null)).toBeNull();
    expect(settingAt(100_000)).toBeNull();
  });

  it("says what Typst says at such a line of the settings file, at that setting's line, begun with its name", () => {
    const text = "title: A\nbibliography: ../refs.bib\ncitation-style: chicago\n";
    const [one] = placed(
      [
        said({
          message: "unknown style: chicago",
          file: ARTICLE,
          line: lineOf("// @setting citation-style"),
          column: 7,
          end_line: lineOf("// @setting citation-style"),
          end_column: 12,
          from: 10,
          to: 15,
        }),
      ],
      "paper/paper.yml",
      text,
    );
    expect(one).toMatchObject({
      message: "citation-style: unknown style: chicago",
      file: "paper/paper.yml",
      line: 3,
    });
  });

  it("shows a new paper how a file of references is named, on lines not yet read", () => {
    const first = firstSettings("Wages");
    expect(first).toContain(
      "\n# bibliography: ../refs.bib            # one file, or a list of files\n# citation-style: chicago-author-date ",
    );
    expect(settingLine(first, "bibliography")).toBeNull();
  });

  it("makes a file of references that holds no entry, and knows such a file by its name", () => {
    expect(entriesOf(firstReferences())).toEqual([]);
    expect(firstReferences()).toContain("% @book{mincer1974,");
    expect(isBib("refs.bib")).toBe(true);
    expect(isBib("paper/More.BIB")).toBe(true);
    expect(isBib("refs.bib.txt")).toBe(false);
  });
});

describe("the list of the settings the template reads (release 0.4.1, step 11; open decision #401)", () => {
  const named = (name: string) => SETTINGS.find((one) => one.name === name);

  it("is a file of the app's own beside the template, which reads it by its name", () => {
    expect(LIST).toBe(".zemp/typst/article.json");
    expect(isOwn(LIST)).toBe(true);
    expect(ARTICLE_TEXT).toContain('#let listed = json("article.json").settings');
    expect((JSON.parse(LIST_TEXT) as { settings: unknown[] }).settings).toHaveLength(
      SETTINGS.length,
    );
  });

  it("holds the thirteen settings of 0.4, the eight of the document and the page, and the eight of fonts, links and the PDF, each once", () => {
    expect(SETTINGS.map((one) => one.name)).toEqual([
      "title",
      "subtitle",
      "running-head",
      "author",
      "date",
      "abstract",
      "keywords",
      "lang",
      "template",
      "paper",
      "margin",
      "columns",
      "line-spacing",
      "indent",
      "page-numbers",
      "title-page",
      "line-numbers",
      "anonymous",
      "font",
      "heading-font",
      "math-font",
      "code-font",
      "font-size",
      "font-files",
      "bibliography",
      "citation-style",
      "doi-links",
      "pdf-standard",
      "tagged-pdf",
    ]);
    // What an author holds, and a margin.
    expect(named("author")?.holds).toEqual([
      "name",
      "affiliation",
      "email",
      "orcid",
      "corresponding",
    ]);
    expect(named("margin")?.holds).toEqual(["top", "bottom", "sides"]);
  });

  it("gives each setting the default #401 gives it", () => {
    const defaults = Object.fromEntries(
      SETTINGS.filter((one) => one.default !== undefined).map((one) => [one.name, one.default]),
    );
    expect(defaults).toEqual({
      lang: "en-GB",
      template: "article",
      paper: "a4",
      columns: "1",
      "line-spacing": "single",
      indent: false,
      "page-numbers": "foot-centre",
      "title-page": false,
      "line-numbers": false,
      anonymous: false,
      font: "Libertinus Serif",
      "math-font": "Libertinus Math",
      "code-font": "DejaVu Sans Mono",
      "font-size": "11pt",
      "citation-style": "chicago-author-date",
      "doi-links": true,
      "pdf-standard": "none",
      "tagged-pdf": true,
    });
    // The faces that are the defaults are those Zemp Lite carries.
    expect(CARRIED).toEqual(["Libertinus Serif", "Libertinus Math", "DejaVu Sans Mono"]);
    // A running head, a margin, and the rest have none: left out, they are not there, or
    // are the template's own (the margins of its page).
    for (const name of ["title", "subtitle", "running-head", "author", "date", "margin"]) {
      expect(named(name)?.default, name).toBeUndefined();
    }
  });

  it("gives each setting that is one of a few values those values, its default among them", () => {
    const choices = Object.fromEntries(
      SETTINGS.filter((one) => one.kind === "choice").map((one) => [one.name, one.values]),
    );
    expect(choices).toEqual({
      template: ["article"],
      paper: ["a4", "us-letter"],
      columns: ["1", "2"],
      "line-spacing": ["single", "one-and-a-half", "double"],
      "page-numbers": ["foot-centre", "foot-right", "none"],
      "font-size": ["10pt", "11pt", "12pt"],
      "pdf-standard": ["none", "a-2b"],
    });
    for (const one of SETTINGS.filter((each) => each.kind === "choice")) {
      expect(one.values, one.name).toContain(one.default);
      // Another way of writing a value means one of the values.
      for (const meant of Object.values(one.also ?? {}))
        expect(one.values, one.name).toContain(meant);
    }
    expect(named("page-numbers")?.also).toEqual({ "foot-center": "foot-centre" });
    expect(SETTINGS.filter((one) => one.kind === "flag").map((one) => one.name)).toEqual([
      "indent",
      "title-page",
      "line-numbers",
      "anonymous",
      "doi-links",
      "tagged-pdf",
    ]);
  });

  it("is read by the template for every setting of a few values and every one that is true or false", () => {
    for (const one of SETTINGS) {
      if (one.kind === "flag")
        expect(ARTICLE_TEXT, one.name).toContain(`flag(settings, "${one.name}")`);
      if (one.kind === "choice" && one.name !== "template" && one.name !== "paper") {
        expect(ARTICLE_TEXT, one.name).toContain(`choice(settings, "${one.name}")`);
      }
    }
  });
});

describe("a new paper's settings file (release 0.4.1, step 12; open decision #401)", () => {
  const first = firstSettings("study.yml");
  /** The file with every line that is a setting's put to use: `# ` taken from its beginning. */
  const used = first
    .split("\n")
    .map((line) => (/^# *(- )?[\w-]+:( |$)|^# {3}\S/.test(line) ? line.slice(2) : line))
    .join("\n");

  it("lists every setting the template reads, and no other, in the list's order", () => {
    const names = used
      .split("\n")
      .map((line) => /^([a-z][\w-]*):/.exec(line)?.[1])
      .filter((name) => name !== undefined);
    expect(names).toEqual(SETTINGS.map((one) => one.name));
    // Put to use whole, the file names nothing the template does not read, and the only
    // lines still not read are its words to its reader.
    expect(unread(used)).toEqual([]);
    expect(
      used.split("\n").filter((line) => line.startsWith("#") && !line.startsWith("# ──")),
    ).toEqual([
      "# The settings of the paper beside this file, study.typ.",
      "# Typst reads them as you type, and a setting left out takes the Article",
      "# template's. A line begun with # is not read: take the # and the space",
      "# after it away to use the line.",
      "# The works the paper cites, as @key in its writing, are listed at its",
      "# end from a file of references, found from this file's folder.",
    ]);
    expect(used).toContain(
      "\nauthor:\n  - name: A. Researcher\n    affiliation: Department of Economics\n    email: a.researcher@example.org\n    orcid: 0000-0002-1825-0097\n    corresponding: true\n",
    );
    // As it is made, three settings are written and the rest are lines not read.
    expect(unread(first)).toEqual([]);
    expect(
      first
        .split("\n")
        .map((line) => /^([a-z][\w-]*):/.exec(line)?.[1])
        .filter((name) => name !== undefined),
    ).toEqual(["title", "template", "paper"]);
    expect(SETTINGS.filter((one) => one.written === true).map((one) => one.name)).toEqual([
      "title",
      "template",
      "paper",
    ]);
  });

  it("has what an author holds, each on a line of its own", () => {
    const author = SETTINGS.find((one) => one.name === "author");
    for (const held of author?.holds ?? []) {
      expect(first, held).toMatch(new RegExp(`\\n# {3}(- | {2})${held}: `));
    }
  });

  it("is in parts, each under its heading, in the list's order", () => {
    expect(SECTIONS).toEqual(["Document", "Template and page", "Fonts", "References", "Outputs"]);
    expect(first.split("\n").filter((line) => line.startsWith("# ──"))).toEqual(
      SECTIONS.map((section) => `# ── ${section} `.padEnd(60, "─")),
    );
    // Every setting is of one of the parts, and a part's settings stand together.
    const parts = SETTINGS.map((one) => one.section);
    expect(parts.filter((part, index) => part !== parts[index - 1])).toEqual(SECTIONS);
  });

  it("says a setting's values after it, from the list, so that the two cannot differ", () => {
    for (const one of SETTINGS) {
      const note = noteOf(one);
      if (one.kind === "choice" && (one.values?.length ?? 0) > 1) {
        expect(note, one.name).toContain((one.values ?? []).join(" | "));
      }
      if (one.kind === "flag") expect(note, one.name).toMatch(/^true \| false/);
      if (note === null || one.first.length > 1) continue;
      expect(first, one.name).toContain(`${one.first[0] ?? ""}`);
      expect(first, one.name).toMatch(
        new RegExp(`\\n(# )?${one.name}: [^\\n]*  # ${note.replace(/[|.]/g, "\\$&")}\\n`),
      );
    }
    expect(noteOf(SETTINGS.find((one) => one.name === "pdf-standard") ?? SETTINGS[0]!)).toBe(
      "none | a-2b: a-2b is PDF/A",
    );
    // A setting of one value, or of words, says only what the list says of it.
    expect(noteOf(SETTINGS.find((one) => one.name === "template") ?? SETTINGS[0]!)).toBeNull();
    expect(noteOf(SETTINGS.find((one) => one.name === "font") ?? SETTINGS[0]!)).toBe(
      "the body text",
    );
  });

  it("writes each setting's line with the value the template gives where it is left out", () => {
    for (const one of SETTINGS) {
      if (one.default === undefined) continue;
      expect(one.first, one.name).toEqual([`${one.name}: ${String(one.default)}`]);
    }
  });

  it("begins the notes of its lines at one column, where the line is not longer", () => {
    const columns = first
      .split("\n")
      .filter((line) => / {2}# /.test(line))
      .map((line) => line.indexOf("  # ") + 2);
    expect(Math.min(...columns)).toBe(39);
    expect(columns.filter((column) => column === 39).length).toBe(columns.length - 1);
    // A note is a few words, so that a line is short: none is longer than 73 letters,
    // which a pane of Paper shows without folding it in a window 1440 wide.
    expect(first.split("\n").filter((line) => line.length > 73)).toEqual([]);
  });
});

describe("a name the template does not read (release 0.4.1, step 12; open decision #401)", () => {
  it("is found at its line, with the nearest name the list has", () => {
    expect(unread("title: A\nrunning-hed: B\nlinespacing: double\nfonts: X\n")).toEqual([
      { name: "running-hed", line: 2, under: null, near: "running-head", later: false },
      { name: "linespacing", line: 3, under: null, near: "line-spacing", later: false },
      { name: "fonts", line: 4, under: null, near: "font", later: false },
    ]);
    // Capitals apart, the name is the list's.
    expect(unread("Title: A\n")[0]).toMatchObject({ name: "Title", near: "title" });
    // A name near none has none.
    expect(unread("watermark: draft\n")[0]).toMatchObject({ name: "watermark", near: null });
  });

  it("is found under an author, among what an author holds", () => {
    const text = "author:\n  - name: A\n    emial: a@b.org\n  - nme: B\n- affilation: C\n";
    expect(unread(text)).toEqual([
      { name: "emial", line: 3, under: "author", near: "email", later: false },
      { name: "nme", line: 4, under: "author", near: "name", later: false },
      { name: "affilation", line: 5, under: "author", near: "affiliation", later: false },
    ]);
  });

  it("is not looked for in a line not read, in a text of several lines, or between braces", () => {
    const text = [
      "# nosuch: 1",
      "abstract: |",
      "  We ask: what are the returns?",
      "  nosuch: this is the abstract's",
      "margin: {top: 2cm, lefft: 3cm}",
      "keywords:",
      "  - wages: and schooling",
      "",
    ].join("\n");
    expect(unread(text)).toEqual([]);
    // What stands under a name that is not read is not looked at: one thing is said.
    expect(unread("authors:\n  - nme: A\n").map((one) => one.name)).toEqual(["authors"]);
  });

  it("is a setting of a later release where #401 names it, said so and not mended", () => {
    expect(LATER).toHaveLength(30);
    expect(LATER).toContain("digits");
    expect(LATER).toContain("output-folder");
    // No name is both read and later.
    expect(LATER.filter((name) => SETTINGS.some((one) => one.name === name))).toEqual([]);
    const said = unreadSaid("paper/paper.yml", "title: A\ndigits: 3\nstars: true\n");
    expect(said.map((one) => [one.line, one.severity, one.message, one.mend])).toEqual([
      [
        2,
        "warning",
        "`digits` is a setting of a later release. This one does not read it yet.",
        undefined,
      ],
      [
        3,
        "warning",
        "`stars` is a setting of a later release. This one does not read it yet.",
        undefined,
      ],
    ]);
  });

  it("is said as a warning at its line of the settings file, with what one press puts in its place", () => {
    const said = unreadSaid("paper/paper.yml", "title: A\ncolumn: 2\nwatermark: x\n");
    expect(said).toHaveLength(2);
    expect(said[0]).toMatchObject({
      severity: "warning",
      file: "paper/paper.yml",
      line: 2,
      column: 1,
      message: "`column` is not a setting of the Article template. The nearest is `columns`.",
      mend: { was: "column", now: "columns", as: "setting" },
    });
    expect(said[1]).toMatchObject({
      line: 3,
      message: "`watermark` is not a setting of the Article template. It is not read.",
      mend: { was: "watermark", now: null, as: "setting" },
    });
    expect(unreadSaid("paper/paper.yml", null)).toEqual([]);
  });
});

describe("a face a setting names", () => {
  const unknown = (face: string): Said =>
    said({ severity: "warning", message: `unknown font family: ${face}`, file: ARTICLE, line: 1 });

  it("is said plainly where Zemp Lite does not carry it and no file gives it, at the setting that names it", () => {
    const text =
      'title: A\nfont: Libertinus Serif\nheading-font: EB Garamond   # a note\ncode-font: "Fira Code"\n';
    // Typst says a face in small letters; the setting's own writing of it is shown.
    const [heading, code, other] = placed(
      [unknown("eb garamond"), unknown("fira code"), unknown("times")],
      "paper/paper.yml",
      text,
    );
    expect(heading).toMatchObject({
      severity: "warning",
      file: "paper/paper.yml",
      line: 3,
      message:
        "heading-font: Zemp Lite has no face named `EB Garamond`, and no file of `font-files` gives one. Its faces are Libertinus Serif, Libertinus Math and DejaVu Sans Mono.",
    });
    expect(code).toMatchObject({ line: 4 });
    expect(code?.message).toMatch(/^code-font: Zemp Lite has no face named `Fira Code`/);
    // A face no setting names (the writing's own `#set text`) is said of `font`, as before.
    expect(other?.message).toMatch(/^font: Zemp Lite has no face named `times`/);
    expect(other?.line).toBe(2);
  });

  it("knows a font file by its name", () => {
    expect(isFont("paper/fonts/EBGaramond.otf")).toBe(true);
    expect(isFont("fonts/Inter.TTF")).toBe(true);
    expect(isFont("fonts/Collection.ttc")).toBe(true);
    expect(isFont("fonts/licence.txt")).toBe(false);
    expect(isFont("refs.bib")).toBe(false);
  });
});

describe("a setting written under another", () => {
  const text = [
    "title: A",
    "author:",
    "  - name: A. Researcher",
    "    orcid: 0000-0002-1825-0097",
    "  - name: B. Writer",
    '    orcid: "1825-0097"   # not yet whole',
    "    corresponding: maybe",
    "margin:",
    "  top: 2 cm",
    "",
  ].join("\n");

  it("is found at its own line: the first of its name, or the one that writes the value named", () => {
    expect(settingLine(text, "orcid")).toBe(4);
    expect(settingLine(text, "orcid", "1825-0097")).toBe(6);
    expect(settingLine(text, "orcid", "0000-0002-1825-0097")).toBe(4);
    // A value no line writes: the first of the name.
    expect(settingLine(text, "orcid", "nothing")).toBe(4);
    expect(settingLine(text, "corresponding")).toBe(7);
    // A setting of the file itself is found before one written under another.
    expect(settingLine(text, "margin")).toBe(8);
    expect(settingLine(`top: 1\n${text}`, "top")).toBe(1);
    expect(settingLine(text, "top")).toBe(9);
    expect(settingLine(text, "bottom")).toBeNull();
    // A line that is not read is none.
    expect(settingLine("author:\n#   orcid: 1\n", "orcid")).toBeNull();
  });

  it("has what the template says of it placed at that line", () => {
    const [one, two] = placed(
      [
        said({
          message:
            "assertion failed: orcid: `1825-0097` is not an ORCID iD, which is written as `0000-0002-1825-0097`",
          file: ARTICLE,
          line: 110,
        }),
        said({
          message: "assertion failed: corresponding: this setting is `true` or `false`",
          file: ARTICLE,
          line: 68,
        }),
      ],
      "paper/paper.yml",
      text,
    );
    expect(one).toMatchObject({ file: "paper/paper.yml", line: 6, column: 1 });
    expect(one?.message).toMatch(/^orcid: `1825-0097` is not an ORCID iD/);
    expect(two).toMatchObject({ file: "paper/paper.yml", line: 7 });
  });
});

describe("the language a settings file names", () => {
  it("is read as the template reads it: its letters small, and its region's where one is named", () => {
    expect(languageOf("title: A\nlang: en-US\n")).toEqual({ lang: "en", region: "us" });
    expect(languageOf("lang: en-GB\n")).toEqual({ lang: "en", region: "gb" });
    expect(languageOf("lang: de\n")).toEqual({ lang: "de", region: null });
    expect(languageOf('lang: "de-AT"   # Austrian\n')).toEqual({ lang: "de", region: "at" });
    expect(languageOf("lang: 'fr'\n")).toEqual({ lang: "fr", region: null });
    expect(languageOf("lang: EN_us\n")).toEqual({ lang: "en", region: "us" });
  });

  it("is none where the file names none, names what is no language, or is not there", () => {
    expect(languageOf(null)).toBeNull();
    expect(languageOf("")).toBeNull();
    expect(languageOf("title: A\n# lang: de\n")).toBeNull();
    expect(languageOf("lang:\n")).toBeNull();
    expect(languageOf("lang: english\n")).toBeNull();
    // Written under another setting, it is not the paper's.
    expect(languageOf("author:\n  lang: de\n")).toBeNull();
  });
});
