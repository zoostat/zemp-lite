import { describe, expect, it } from "vitest";
import type { Said } from "./messages";
import {
  ARTICLE,
  ARTICLE_TEXT,
  LIST,
  LIST_TEXT,
  SETTINGS,
  languageOf,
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
      "paper: a4          # or us-letter",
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
      "\n# bibliography: ../refs.bib\n# citation-style: chicago-author-date\n",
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

  it("holds the thirteen settings of 0.4 and the eight of the document and the page, each once", () => {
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
      "bibliography",
      "citation-style",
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
      "citation-style": "chicago-author-date",
    });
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
