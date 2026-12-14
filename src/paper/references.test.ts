// The reading of a file of references, the labels of a paper, and the nearest name to one
// that is not there (release 0.4, step 21). What Typst does with them is held with Typst
// itself in `references.node.test.ts`.
import { describe, expect, it } from "vitest";
import type { Said } from "./messages";
import { checked, distance, entriesOf, labelsOf, named, nearest, unknownIn } from "./references";

const BIB = `% The works the paper cites.
@string{nber = "National Bureau of Economic Research"}

@book{mincer1974,
  author    = {Mincer, Jacob},
  title     = {Schooling, Experience, and Earnings},
  publisher = nber,
  year      = {1974}
}

@article{card-krueger:1994,
  author = "Card, David and Krueger, Alan B.",
  title = "Minimum Wages and Employment: A Case Study of the {Fast-Food} Industry",
  journal = {American Economic Review},
  year = 1994,
}

@ARTICLE(angrist1996,
  author = {Joshua D. Angrist and Guido W. Imbens and Donald B. Rubin},
  title = {Identification of Causal Effects Using Instrumental Variables},
  date = {1996-06}
)
`;

describe("a file of references, read", () => {
  it("gives each entry's key, its authors' family names, its year, its title and its line", () => {
    expect(entriesOf(BIB)).toEqual([
      {
        key: "mincer1974",
        authors: ["Mincer"],
        year: "1974",
        title: "Schooling, Experience, and Earnings",
        line: 4,
      },
      {
        key: "card-krueger:1994",
        authors: ["Card", "Krueger"],
        year: "1994",
        title: "Minimum Wages and Employment: A Case Study of the Fast-Food Industry",
        line: 11,
      },
      {
        key: "angrist1996",
        authors: ["Angrist", "Imbens", "Rubin"],
        year: "1996",
        title: "Identification of Causal Effects Using Instrumental Variables",
        line: 18,
      },
    ]);
  });

  it("names an entry as a reader would: one author, two, more, none, and no year", () => {
    const [mincer, card, angrist] = entriesOf(BIB);
    expect(named(mincer!)).toBe("Mincer (1974)");
    expect(named(card!)).toBe("Card and Krueger (1994)");
    expect(named(angrist!)).toBe("Angrist et al. (1996)");
    const [untitled, edited, body, bare] = entriesOf(
      [
        "@misc{a, title = {A Report}, year = 2001}",
        "@book{b, editor = {van der Berg, Gerard and others}, year = 2003}",
        "@manual{c, author = {{R Core Team}}, title = {R}}",
        "@misc{d}",
      ].join("\n"),
    );
    expect(named(untitled!)).toBe("A Report (2001)");
    expect(named(edited!)).toBe("van der Berg (2003)");
    expect(named(body!)).toBe("R Core Team");
    expect(named(bare!)).toBe("");
  });

  it("passes over what is no entry, and an entry it cannot follow, and reads the rest", () => {
    const text = [
      "Notes kept between entries are not read, an address such as a@b.org among them.",
      "@comment{ @book{hidden, year = 1} }",
      "% @book{commented, author = {Able, Ann},",
      "%   year = 2000}",
      '@preamble{ "\\newcommand{\\x}{y}" }',
      "@book{broken, title = {No end",
      "",
      "@book{whole, author = {Able, Ann}, year = 2001}",
    ].join("\n");
    expect(entriesOf(text).map((one) => one.key)).toEqual(["whole"]);
    expect(entriesOf("")).toEqual([]);
  });

  it("takes a family name with its particle, from either order of a name", () => {
    const [entry] = entriesOf(
      "@book{k, author = {Ludwig van Beethoven and de la Fuente, Ana and Maria Garc{\\'i}a}}",
    );
    expect(entry?.authors).toEqual(["van Beethoven", "de la Fuente", "García".replace("í", "i")]);
  });
});

describe("the labels a paper writes", () => {
  it("are found by their shape, once each, outside comments", () => {
    const text = [
      "#figure(table[a], caption: [A]) <tbl-main>",
      '// #figure(image("x.svg")) <fig-old>',
      "/* <fig-older> */",
      "= A heading <sec:intro>",
      "See @tbl-main, where $a < b$ and b > c, at https://example.org.",
      "#figure(rect()) <fig.wage_1>  again <tbl-main>",
    ].join("\n");
    expect(labelsOf(text)).toEqual(["tbl-main", "sec:intro", "fig.wage_1"]);
  });
});

describe("the nearest name to one that is not there", () => {
  it("counts a letter put in, taken out, changed, or two neighbours swapped as one", () => {
    expect(distance("mincr1974", "mincer1974")).toBe(1);
    expect(distance("card1999", "card199")).toBe(1);
    expect(distance("card1999", "card1995")).toBe(1);
    expect(distance("tbl-mian", "tbl-main")).toBe(1);
    expect(distance("abc", "abc")).toBe(0);
    expect(distance("", "abc")).toBe(3);
    expect(distance("kitten", "sitting")).toBe(3);
  });

  it("is the nearest within a third of the name's length, capitals apart, the first of two as near", () => {
    const among = ["mincer1974", "card1999", "card1995", "tbl-main"];
    expect(nearest("mincr1974", among)).toBe("mincer1974");
    expect(nearest("Card1999", among)).toBe("card1999");
    expect(nearest("card1998", among)).toBe("card1999");
    expect(nearest("tbl-mian", among)).toBe("tbl-main");
    // Too far from every name, and a short name one letter off at most.
    expect(nearest("angrist1996", among)).toBeNull();
    expect(nearest("ab", ["abcd"])).toBeNull();
    expect(nearest("ab", ["abc"])).toBe("abc");
    expect(nearest("abc", [])).toBeNull();
  });
});

describe("what Typst says of a name that is not there, in the reader's words", () => {
  const said = (message: string): Said => ({
    severity: "error",
    message,
    hints: ["a hint of Typst's"],
    file: "paper/paper.typ",
    line: 3,
    column: 5,
    end_line: 3,
    end_column: 15,
    from: 20,
    to: 30,
  });
  const unknown = (name: string) => said(`label \`<${name}>\` does not exist in the document`);
  const refs = { path: "refs.bib", entries: entriesOf(BIB) };

  it("reads the name from Typst's words, and nothing from other words", () => {
    expect(unknownIn("label `<mincr1974>` does not exist in the document")).toBe("mincr1974");
    expect(unknownIn("unknown variable: nosuch")).toBeNull();
  });

  it("names the file that has no such entry and the nearest entry, and keeps the place", () => {
    const [one] = checked([unknown("mincr1974")], { references: [refs], labels: [] });
    expect(one).toEqual({
      ...unknown("mincr1974"),
      message: "No entry mincr1974 in refs.bib. The nearest is mincer1974, Mincer (1974).",
      hints: [],
      mend: { was: "mincr1974", now: "mincer1974" },
    });
  });

  it("names every file of references the paper reads", () => {
    const more = { path: "paper/more.bib", entries: [] };
    const also = { path: "third.bib", entries: [] };
    const words = (references: (typeof refs)[]) =>
      checked([unknown("zzz")], { references, labels: [] })[0]?.message;
    expect(words([refs, more])).toBe(
      "Nothing in the paper is labelled zzz, and refs.bib or more.bib has no entry of that name.",
    );
    expect(words([refs, more, also])).toBe(
      "Nothing in the paper is labelled zzz, and refs.bib, more.bib or third.bib has no entry of that name.",
    );
  });

  it("offers a label where that is the nearest, and nothing where no name is near", () => {
    const known = { references: [refs], labels: ["tbl-main", "fig-wage"] };
    expect(checked([unknown("fig-wag")], known)[0]).toMatchObject({
      message:
        "Nothing in the paper is labelled fig-wag, and refs.bib has no entry of that name. The nearest is the label fig-wage.",
      mend: { was: "fig-wag", now: "fig-wage" },
    });
    expect(checked([unknown("zzz")], { references: [], labels: [] })[0]).toMatchObject({
      message: "Nothing in the paper is labelled zzz, and its settings name no file of references.",
      mend: { was: "zzz", now: null },
    });
  });

  it("leaves everything else Typst says as it is", () => {
    const other = said("unknown variable: nosuch");
    expect(checked([other], { references: [refs], labels: [] })).toEqual([other]);
  });
});
