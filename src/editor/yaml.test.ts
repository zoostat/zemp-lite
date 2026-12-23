// The reader of YAML that colours a paper's settings file (release 0.4.1, step 13; open
// decision #402): the complete file drawn for #401, 63 settings under #124's nine tabs, read
// piece by piece; then what a settings file may hold besides.
import { describe, expect, it } from "vitest";
import { copy, kindOf, start, tokens, type State } from "./yaml";

/** The tokens of each line of a text, as `kind:text`, the lines read one after another. */
function read(text: string, state: State = start()): string[][] {
  return text
    .split("\n")
    .map((line) => tokens(line, state).map((one) => `${one.kind}:${line.slice(one.from, one.to)}`));
}

const one = (line: string) => read(line)[0];

describe("the complete settings file drawn for #401, piece by piece", () => {
  it("colours its opening lines", () => {
    expect(
      read(
        [
          "# The settings of paper/paper.typ. A setting left out takes the template's value.",
          "# A line begun with # is not read.",
        ].join("\n"),
      ),
    ).toEqual([
      ["comment:# The settings of paper/paper.typ. A setting left out takes the template's value."],
      ["comment:# A line begun with # is not read."],
    ]);
  });

  it("colours the Document", () => {
    expect(
      read(
        [
          "# ── Document ─────────────────────────────────────────────",
          "title: Returns to Schooling",
          "subtitle: Evidence from the 1980 Census",
          "running-head: Returns to schooling         # short title at the top of each page",
          "author:",
          "  - name: A. Researcher",
          "    affiliation: Department of Economics",
          "    email: a.researcher@univ.edu",
          "    orcid: 0000-0002-1825-0097",
          "    corresponding: true",
          "  - name: B. Colleague",
          "    affiliation: School of Business",
          "date: today                                # or 14 December 2026",
          "abstract: |",
          "  What the paper asks, and what it finds, in a few sentences.",
          "keywords: [returns to schooling, instrumental variables]",
          'lang: en-GB                                # hyphenation, spelling, the word "Table"',
        ].join("\n"),
      ),
    ).toEqual([
      ["comment:# ── Document ─────────────────────────────────────────────"],
      ["option:title", "operator::", "text:Returns to Schooling"],
      ["option:subtitle", "operator::", "text:Evidence from the 1980 Census"],
      [
        "option:running-head",
        "operator::",
        "text:Returns to schooling",
        "comment:# short title at the top of each page",
      ],
      ["option:author", "operator::"],
      ["operator:-", "option:name", "operator::", "text:A. Researcher"],
      ["option:affiliation", "operator::", "text:Department of Economics"],
      ["option:email", "operator::", "text:a.researcher@univ.edu"],
      ["option:orcid", "operator::", "text:0000-0002-1825-0097"],
      ["option:corresponding", "operator::", "keyword:true"],
      ["operator:-", "option:name", "operator::", "text:B. Colleague"],
      ["option:affiliation", "operator::", "text:School of Business"],
      ["option:date", "operator::", "text:today", "comment:# or 14 December 2026"],
      ["option:abstract", "operator::", "operator:|"],
      ["text:What the paper asks, and what it finds, in a few sentences."],
      [
        "option:keywords",
        "operator::",
        "operator:[",
        "text:returns to schooling",
        "operator:,",
        "text:instrumental variables",
        "operator:]",
      ],
      [
        "option:lang",
        "operator::",
        "text:en-GB",
        'comment:# hyphenation, spelling, the word "Table"',
      ],
    ]);
  });

  it("colours the Template and page", () => {
    expect(
      read(
        [
          "# ── Template and page ────────────────────────────────────",
          "template: article                          # article | apa | economics | thesis | a file",
          "paper: a4                                  # a4 | us-letter",
          "margin: {top: 2.5cm, bottom: 3cm, sides: 2.5cm}   # default: Quarto's margins",
          "columns: 1                                 # 1 | 2",
          "line-spacing: single                       # single | one-and-a-half | double",
          "indent: false                              # first line of each paragraph",
          "page-numbers: foot-centre                  # foot-centre | foot-right | none",
          "title-page: false                          # title and abstract on a page of their own",
          "line-numbers: false                        # for review",
          "anonymous: false                           # for review: authors and emails hidden",
        ].join("\n"),
      ),
    ).toEqual([
      ["comment:# ── Template and page ────────────────────────────────────"],
      [
        "option:template",
        "operator::",
        "text:article",
        "comment:# article | apa | economics | thesis | a file",
      ],
      ["option:paper", "operator::", "text:a4", "comment:# a4 | us-letter"],
      [
        "option:margin",
        "operator::",
        "operator:{",
        "option:top",
        "operator::",
        "number:2.5cm",
        "operator:,",
        "option:bottom",
        "operator::",
        "number:3cm",
        "operator:,",
        "option:sides",
        "operator::",
        "number:2.5cm",
        "operator:}",
        "comment:# default: Quarto's margins",
      ],
      ["option:columns", "operator::", "number:1", "comment:# 1 | 2"],
      [
        "option:line-spacing",
        "operator::",
        "text:single",
        "comment:# single | one-and-a-half | double",
      ],
      ["option:indent", "operator::", "keyword:false", "comment:# first line of each paragraph"],
      [
        "option:page-numbers",
        "operator::",
        "text:foot-centre",
        "comment:# foot-centre | foot-right | none",
      ],
      [
        "option:title-page",
        "operator::",
        "keyword:false",
        "comment:# title and abstract on a page of their own",
      ],
      ["option:line-numbers", "operator::", "keyword:false", "comment:# for review"],
      [
        "option:anonymous",
        "operator::",
        "keyword:false",
        "comment:# for review: authors and emails hidden",
      ],
    ]);
  });

  it("colours the Fonts", () => {
    expect(
      read(
        [
          "# ── Fonts ────────────────────────────────────────────────",
          "font: Libertinus Serif                     # the body text",
          "heading-font: Libertinus Serif             # default: the body font",
          "math-font: Libertinus Math",
          "code-font: DejaVu Sans Mono",
          "font-size: 11pt                            # 10pt | 11pt | 12pt",
          "font-files: [fonts/EBGaramond.otf]         # a font of the project's own",
        ].join("\n"),
      ),
    ).toEqual([
      ["comment:# ── Fonts ────────────────────────────────────────────────"],
      ["option:font", "operator::", "text:Libertinus Serif", "comment:# the body text"],
      [
        "option:heading-font",
        "operator::",
        "text:Libertinus Serif",
        "comment:# default: the body font",
      ],
      ["option:math-font", "operator::", "text:Libertinus Math"],
      ["option:code-font", "operator::", "text:DejaVu Sans Mono"],
      ["option:font-size", "operator::", "number:11pt", "comment:# 10pt | 11pt | 12pt"],
      [
        "option:font-files",
        "operator::",
        "operator:[",
        "text:fonts/EBGaramond.otf",
        "operator:]",
        "comment:# a font of the project's own",
      ],
    ]);
  });

  it("colours the Numbers", () => {
    expect(
      read(
        [
          "# ── Numbers ──────────────────────────────────────────────",
          "digits: 3",
          "p-values: exact                            # exact | apa (p < .001)",
          "leading-zero: true                         # 0.45, or .45",
          'thousands: ","                             # "," | " " | none',
          'decimal-mark: "."                          # "." | ","',
          "minus: true-minus                          # true-minus (−3) | hyphen (-3)",
        ].join("\n"),
      ),
    ).toEqual([
      ["comment:# ── Numbers ──────────────────────────────────────────────"],
      ["option:digits", "operator::", "number:3"],
      ["option:p-values", "operator::", "text:exact", "comment:# exact | apa (p < .001)"],
      ["option:leading-zero", "operator::", "keyword:true", "comment:# 0.45, or .45"],
      ["option:thousands", "operator::", 'text:","', 'comment:# "," | " " | none'],
      ["option:decimal-mark", "operator::", 'text:"."', 'comment:# "." | ","'],
      ["option:minus", "operator::", "text:true-minus", "comment:# true-minus (−3) | hyphen (-3)"],
    ]);
  });

  it("colours the Tables", () => {
    expect(
      read(
        [
          "# ── Tables ───────────────────────────────────────────────",
          "under-estimate: se                         # se | ci | t | p | none",
          "stars: false                               # false | true | [0.10, 0.05, 0.01]",
          "table-notes: true                          # notes written from the fits",
          "table-style: three-rules                   # three-rules | grid | plain",
          "decimal-align: true",
          "column-numbers: true                       # (1) (2) (3) over the columns",
          "table-caption: top                         # top | bottom",
          "table-font-size: 10pt",
        ].join("\n"),
      ),
    ).toEqual([
      ["comment:# ── Tables ───────────────────────────────────────────────"],
      ["option:under-estimate", "operator::", "text:se", "comment:# se | ci | t | p | none"],
      [
        "option:stars",
        "operator::",
        "keyword:false",
        "comment:# false | true | [0.10, 0.05, 0.01]",
      ],
      ["option:table-notes", "operator::", "keyword:true", "comment:# notes written from the fits"],
      [
        "option:table-style",
        "operator::",
        "text:three-rules",
        "comment:# three-rules | grid | plain",
      ],
      ["option:decimal-align", "operator::", "keyword:true"],
      [
        "option:column-numbers",
        "operator::",
        "keyword:true",
        "comment:# (1) (2) (3) over the columns",
      ],
      ["option:table-caption", "operator::", "text:top", "comment:# top | bottom"],
      ["option:table-font-size", "operator::", "number:10pt"],
    ]);
  });

  it("colours the Figures", () => {
    expect(
      read(
        [
          "# ── Figures ──────────────────────────────────────────────",
          "figure-width: 100%                         # of the text's width",
          "figure-shape: 4:3                          # 4:3 | 16:9 | 1:1",
          "figure-theme: journal                      # journal | minimal | slide",
          "greyscale: false                           # for a journal printed in black",
          "plots-in-body-font: true",
          "resolution: 300                            # dots per inch, picture figures only",
          "alt-text: from-caption                     # from-caption | required | off",
        ].join("\n"),
      ),
    ).toEqual([
      ["comment:# ── Figures ──────────────────────────────────────────────"],
      ["option:figure-width", "operator::", "number:100%", "comment:# of the text's width"],
      ["option:figure-shape", "operator::", "number:4:3", "comment:# 4:3 | 16:9 | 1:1"],
      ["option:figure-theme", "operator::", "text:journal", "comment:# journal | minimal | slide"],
      [
        "option:greyscale",
        "operator::",
        "keyword:false",
        "comment:# for a journal printed in black",
      ],
      ["option:plots-in-body-font", "operator::", "keyword:true"],
      [
        "option:resolution",
        "operator::",
        "number:300",
        "comment:# dots per inch, picture figures only",
      ],
      [
        "option:alt-text",
        "operator::",
        "text:from-caption",
        "comment:# from-caption | required | off",
      ],
    ]);
  });

  it("colours the References", () => {
    expect(
      read(
        [
          "# ── References ───────────────────────────────────────────",
          "bibliography: ../refs.bib                  # or a list of files",
          "citation-style: chicago-author-date        # apa | harvard | ieee | a .csl file",
          "cite-methods: true                         # sources of the methods used, cited for you",
          "cite-software: true                        # Zeff, its version and the run record",
          "doi-links: true",
        ].join("\n"),
      ),
    ).toEqual([
      ["comment:# ── References ───────────────────────────────────────────"],
      ["option:bibliography", "operator::", "text:../refs.bib", "comment:# or a list of files"],
      [
        "option:citation-style",
        "operator::",
        "text:chicago-author-date",
        "comment:# apa | harvard | ieee | a .csl file",
      ],
      [
        "option:cite-methods",
        "operator::",
        "keyword:true",
        "comment:# sources of the methods used, cited for you",
      ],
      [
        "option:cite-software",
        "operator::",
        "keyword:true",
        "comment:# Zeff, its version and the run record",
      ],
      ["option:doi-links", "operator::", "keyword:true"],
    ]);
  });

  it("colours the Outputs", () => {
    expect(
      read(
        [
          "# ── Outputs ──────────────────────────────────────────────",
          "format: pdf                                # pdf | docx | html | slides, or a list",
          "pdf-standard: none                         # none | a-2b (archival PDF/A)",
          "tagged-pdf: true                           # read aloud by screen readers",
          "slide-shape: 16:9                          # 16:9 | 4:3",
          "output-folder: output/",
        ].join("\n"),
      ),
    ).toEqual([
      ["comment:# ── Outputs ──────────────────────────────────────────────"],
      [
        "option:format",
        "operator::",
        "text:pdf",
        "comment:# pdf | docx | html | slides, or a list",
      ],
      [
        "option:pdf-standard",
        "operator::",
        "keyword:none",
        "comment:# none | a-2b (archival PDF/A)",
      ],
      ["option:tagged-pdf", "operator::", "keyword:true", "comment:# read aloud by screen readers"],
      ["option:slide-shape", "operator::", "number:16:9", "comment:# 16:9 | 4:3"],
      ["option:output-folder", "operator::", "text:output/"],
    ]);
  });

  it("colours the Analysis", () => {
    expect(
      read(
        [
          "# ── Analysis ─────────────────────────────────────────────",
          "uses: [scripts/clean.zeff, scripts/main.zeff]   # run first; the paper quotes them",
          "chunks: {echo: false, notes: true}",
          "params: {year: 1980, sample: full}",
          "seed: 20261215",
        ].join("\n"),
      ),
    ).toEqual([
      ["comment:# ── Analysis ─────────────────────────────────────────────"],
      [
        "option:uses",
        "operator::",
        "operator:[",
        "text:scripts/clean.zeff",
        "operator:,",
        "text:scripts/main.zeff",
        "operator:]",
        "comment:# run first; the paper quotes them",
      ],
      [
        "option:chunks",
        "operator::",
        "operator:{",
        "option:echo",
        "operator::",
        "keyword:false",
        "operator:,",
        "option:notes",
        "operator::",
        "keyword:true",
        "operator:}",
      ],
      [
        "option:params",
        "operator::",
        "operator:{",
        "option:year",
        "operator::",
        "number:1980",
        "operator:,",
        "option:sample",
        "operator::",
        "text:full",
        "operator:}",
      ],
      ["option:seed", "operator::", "number:20261215"],
    ]);
  });
});

describe("the reader of YAML, for the colours of a settings file", () => {
  it("reads a value written without quotes as a keyword, a number or a size, or text", () => {
    for (const word of ["true", "false", "none"]) expect(kindOf(word), word).toBe("keyword");
    for (const number of [
      "3",
      "0.05",
      "-2",
      ".5",
      "11pt",
      "2.5cm",
      "25mm",
      "1in",
      "1.5em",
      "100%",
      "4:3",
      "16:9",
    ]) {
      expect(kindOf(number), number).toBe("number");
    }
    // What only looks like one: a date, an ORCID iD, a version, a word that begins with one.
    for (const text of [
      "today",
      "a4",
      "en-GB",
      "2026-12-01",
      "0000-0002-1825-0097",
      "1.2.3",
      "True",
      "null",
      "11 pt",
      "truely",
    ]) {
      expect(kindOf(text), text).toBe("text");
    }
  });

  it("takes a # for a note only at the line's beginning or after a space", () => {
    expect(one("title: Draft #2")).toEqual([
      "option:title",
      "operator::",
      "text:Draft",
      "comment:#2",
    ]);
    expect(one("title: Draft#2")).toEqual(["option:title", "operator::", "text:Draft#2"]);
    expect(one('title: "Draft #2"  # the second')).toEqual([
      "option:title",
      "operator::",
      'text:"Draft #2"',
      "comment:# the second",
    ]);
    expect(one("  # set in")).toEqual(["comment:# set in"]);
    // A line of a new paper's file not yet put to use is a note whole, whatever it holds.
    expect(one("# margin: {top: 2.5cm, bottom: 3cm, sides: 2.5cm}  # in cm, mm, in or pt")).toEqual(
      ["comment:# margin: {top: 2.5cm, bottom: 3cm, sides: 2.5cm}  # in cm, mm, in or pt"],
    );
  });

  it("reads text in quotes as text, with the signs it holds, to its closing quote", () => {
    expect(one('title: "Wages: a study, [1980]"')).toEqual([
      "option:title",
      "operator::",
      'text:"Wages: a study, [1980]"',
    ]);
    expect(one("title: 'It''s here' # a note")).toEqual([
      "option:title",
      "operator::",
      "text:'It''s here'",
      "comment:# a note",
    ]);
    expect(one('title: "A \\"quoted\\" word"')).toEqual([
      "option:title",
      "operator::",
      'text:"A \\"quoted\\" word"',
    ]);
    // Quotes never closed: text to the line's end, and the next line is read afresh.
    expect(read('title: "Never closed\npaper: a4')).toEqual([
      ["option:title", "operator::", 'text:"Never closed'],
      ["option:paper", "operator::", "text:a4"],
    ]);
    // A name in quotes is a name.
    expect(one('"a name": 3')).toEqual(['option:"a name"', "operator::", "number:3"]);
  });

  it("takes a colon for a name's only where a space or the line's end follows it", () => {
    expect(one("figure-shape: 4:3")).toEqual(["option:figure-shape", "operator::", "number:4:3"]);
    expect(one("at: 10:30 in the morning")).toEqual([
      "option:at",
      "operator::",
      "text:10:30 in the morning",
    ]);
    expect(one("url: https://example.org/a")).toEqual([
      "option:url",
      "operator::",
      "text:https://example.org/a",
    ]);
    expect(one("author:")).toEqual(["option:author", "operator::"]);
    expect(one("columns : 2")).toEqual(["option:columns", "operator::", "number:2"]);
    // A line that names nothing is text: the second line of a value, a word alone.
    expect(one("  and goes on here")).toEqual(["text:and goes on here"]);
  });

  it("reads a text of several lines to the first line not set in further, blank lines and all", () => {
    const text = [
      "abstract: |  # what it finds",
      "  We ask: what are the returns?",
      "",
      "  # this is the abstract's, and no note",
      "    true",
      "keywords: [a, b]",
      "author:",
      "  - name: A",
      "    note: >-",
      "      Folded text: here,",
      "      and here.",
      "    email: a@b.org",
    ].join("\n");
    expect(read(text)).toEqual([
      ["option:abstract", "operator::", "operator:|", "comment:# what it finds"],
      ["text:We ask: what are the returns?"],
      [],
      ["text:# this is the abstract's, and no note"],
      ["text:true"],
      [
        "option:keywords",
        "operator::",
        "operator:[",
        "text:a",
        "operator:,",
        "text:b",
        "operator:]",
      ],
      ["option:author", "operator::"],
      ["operator:-", "option:name", "operator::", "text:A"],
      ["option:note", "operator::", "operator:>-"],
      ["text:Folded text: here,"],
      ["text:and here."],
      ["option:email", "operator::", "text:a@b.org"],
    ]);
    // A bar that begins no such text is text.
    expect(one("values: a | b")).toEqual(["option:values", "operator::", "text:a | b"]);
  });

  it("reads a list and a group left open at a line's end on the lines after it", () => {
    const text = [
      "margin: {",
      "  top: 2.5cm,   # the head",
      "  sides: 3cm",
      "}",
      "stars: [0.10,",
      "  0.05, 0.01]",
      "paper: a4",
    ].join("\n");
    expect(read(text)).toEqual([
      ["option:margin", "operator::", "operator:{"],
      ["option:top", "operator::", "number:2.5cm", "operator:,", "comment:# the head"],
      ["option:sides", "operator::", "number:3cm"],
      ["operator:}"],
      ["option:stars", "operator::", "operator:[", "number:0.10", "operator:,"],
      ["number:0.05", "operator:,", "number:0.01", "operator:]"],
      ["option:paper", "operator::", "text:a4"],
    ]);
    // A group in a list, and a list in a group.
    expect(one("uses: [{file: a.zeff, runs: [1, 2]}, none]")).toEqual([
      "option:uses",
      "operator::",
      "operator:[",
      "operator:{",
      "option:file",
      "operator::",
      "text:a.zeff",
      "operator:,",
      "option:runs",
      "operator::",
      "operator:[",
      "number:1",
      "operator:,",
      "number:2",
      "operator:]",
      "operator:}",
      "operator:,",
      "keyword:none",
      "operator:]",
    ]);
  });

  it("reads the dash of a list's item, of a list within it, and the marks of a document", () => {
    expect(one("- wages")).toEqual(["operator:-", "text:wages"]);
    expect(one("  - - 3")).toEqual(["operator:-", "operator:-", "number:3"]);
    expect(one("-")).toEqual(["operator:-"]);
    // A dash with no space after it is of the value: a number below nought, a word.
    expect(one("- -3")).toEqual(["operator:-", "number:-3"]);
    expect(one("-wages")).toEqual(["text:-wages"]);
    expect(read("---\ntitle: A\n...")).toEqual([
      ["operator:---"],
      ["option:title", "operator::", "text:A"],
      ["operator:..."],
    ]);
  });

  it("passes over a sign that closes nothing, and a line of spaces", () => {
    expect(one("title: a ] b")).toEqual(["option:title", "operator::", "text:a ] b"]);
    expect(one("]")).toEqual(["text:]"]);
    expect(one("   ")).toEqual([]);
    expect(one("")).toEqual([]);
  });

  it("gives every piece its place in the line, in order and not over another", () => {
    const state = start();
    for (const line of [
      "margin: {top: 2.5cm, bottom: 3cm, sides: 2.5cm}   # default",
      '  - name: "A. Researcher"   # the first',
      "abstract: |",
      "    What the paper asks.",
    ]) {
      let before = 0;
      for (const token of tokens(line, state)) {
        expect(token.from, line).toBeGreaterThanOrEqual(before);
        expect(token.to, line).toBeGreaterThan(token.from);
        expect(token.to, line).toBeLessThanOrEqual(line.length);
        before = token.to;
      }
    }
  });

  it("copies what is open, so that a line read twice is read the same", () => {
    const state = start();
    tokens("abstract: |", state);
    const kept = copy(state);
    expect(tokens("  The text.", state)).toEqual(tokens("  The text.", kept));
    tokens("stars: [0.10,", state);
    const open = copy(state);
    tokens("0.05]", state);
    expect(state.open).toEqual([]);
    expect(open.open).toEqual(["["]);
  });
});
