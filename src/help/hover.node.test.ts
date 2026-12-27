// The card under the pointer, on the engine the app carries (release 0.2.4, step 9; open
// decision #220, item 6): for every function of the index, the language server's hover on a
// call of it is the page of that function's record, parts joined, and the card set from the
// record has the function's own usage, as the engine's index gives it; and what is not a
// function's page is shown as it is. From release 0.5, step 11, the card is set from the
// record's parts and no text is cut apart (open decision #388). The engine is the worker as
// it is built for the browser (`npm run build:worker`).
import { describe, expect, it } from "vitest";
import type { HelpIndex } from "../engine/messages";
import { askedFor, formsOf, severalOf } from "./forms";
import { cardOf, equivalentsIn, equivalentsOf, namesFor, pageIn, shownFor, wordIn } from "./hover";
import type { FunctionParts, HelpFound, HelpRecord } from "./record";
import { written } from "./written";
import { wholeEngine } from "../../tools/engine-lib.mjs";

interface Built {
  Project: new (name: string) => {
    help(name: string): string;
    helpIn(script: string, text: string, name: string): string;
    language(body: string): string;
  };
  helpIndex(): string;
}

function engine(): Built {
  return wholeEngine<Built>();
}

/** The page of a function as the server's hover says it: under its name alone, no note beside it. */
const hoverOf = (record: HelpRecord & { kind: "function" }) =>
  written({ ...record, page: { ...record.page, on: null }, notes: [] });

describe("the card of a hover, on the whole index of Zeff 0.11.0", () => {
  const built = engine();
  const index = JSON.parse(built.helpIndex()) as HelpIndex;
  const project = new built.Project("hover");
  const found = (name: string) => (JSON.parse(project.help(name)) as HelpFound).record;
  const page = (name: string): HelpRecord & { kind: "function" } => {
    const record = found(name);
    if (record?.kind !== "function") throw new Error(`${name} is no function`);
    return record;
  };
  const several = severalOf(index);

  it("is, for every function of one name, set from the record its hover is the page of", () => {
    let held = 0;
    for (const one of index.packages.flatMap((each) => each.functions)) {
      if (several.has(one.name)) continue;
      const record = page(one.name);
      const hover = hoverOf(record);
      const hovered = pageIn(hover, [record]);
      expect(hovered, one.name).toEqual({ kind: "function", page: record.page });
      if (hovered === null) continue;
      // The card: the function's name, what it does as the index gives it, and its usage
      // (release 0.3.1, step 7; the usage alone until then).
      const card = cardOf(hovered, one.names);
      expect(card.name, one.name).toBe(one.name);
      expect(card.does, one.name).toBe(one.summary);
      expect(card.usage, one.name).toBe(one.usage);
      expect(shownFor(hover, [record], index), one.name).toEqual({ kind: "function", card });
      // The names the index gives the function are those of this page.
      expect(namesFor(index, record.page), one.name).toEqual(one.names);
      held += 1;
    }
    expect(held).toBeGreaterThan(200);
  });

  it("is, for a name with two functions, the card of the one the hover is the page of", () => {
    let held = 0;
    for (const name of [...several].sort()) {
      const forms = formsOf(index, name);
      // The records of the word, as the window asks for them: the name, then each function.
      const records = [found(name), ...forms.map((one) => found(askedFor(one)))];
      for (const one of forms) {
        const record = page(askedFor(one));
        const hover = hoverOf(record);
        expect(hover, `${name} ${one.words}`).not.toBe(record.text);
        const hovered = pageIn(hover, records);
        expect(hovered, `${name} ${one.words}`).toEqual({ kind: "function", page: record.page });
        if (hovered === null) continue;
        const card = cardOf(hovered, one.function.names);
        expect(card.name, `${name} ${one.words}`).toBe(name);
        expect(card.does, `${name} ${one.words}`).toBe(one.function.summary);
        expect(card.usage, `${name} ${one.words}`).toBe(one.function.usage);
        expect(namesFor(index, record.page), `${name} ${one.words}`).toEqual(one.function.names);
        held += 1;
      }
      // The chooser of them is the page of neither: it is shown as it is.
      const chooser = found(name);
      expect(pageIn(chooser?.text ?? "", records), name).toBeNull();
      expect(shownFor(chooser?.text ?? "", records, index), name).toEqual({
        kind: "words",
        text: chooser?.text,
      });
    }
    expect(held).toBe(19);
  });

  it("is the language server's own hover, on a call, a function with a namespace and a script's own", () => {
    const uri = "file:///project/scripts/main.zeff";
    const text = [
      "/// Twice a number.",
      "fn twice(x: Float) -> Float { x * 2 }",
      "let d = dataset(wages)",
      "let m = d.reg(wage ~ educ)",
      "d.summary()",
      "twice(2)",
      "dist.normal(0, 1)",
      "",
    ].join("\n");
    const ask = (body: object) =>
      (JSON.parse(project.language(JSON.stringify(body))) as string[]).map(
        (one) =>
          JSON.parse(one) as {
            result?: {
              contents?: { value?: string };
              range?: Parameters<typeof wordIn>[1];
            } | null;
          },
      );
    ask({ jsonrpc: "2.0", id: 1, method: "initialize", params: { capabilities: {} } });
    ask({ jsonrpc: "2.0", method: "initialized", params: {} });
    ask({
      jsonrpc: "2.0",
      method: "textDocument/didOpen",
      params: { textDocument: { uri, languageId: "zeff", version: 1, text } },
    });
    const lines = text.split("\n");
    const hoverOn = (line: number, name: string) => {
      const character = (lines[line] ?? "").lastIndexOf(name) + 1;
      const [answer] = ask({
        jsonrpc: "2.0",
        id: 10 + line,
        method: "textDocument/hover",
        params: { textDocument: { uri }, position: { line, character } },
      });
      const said = answer?.result?.contents?.value ?? "";
      const range = answer?.result?.range;
      return { said, word: range === undefined ? "" : wordIn(text, range) };
    };
    const inScript = (name: string) =>
      (JSON.parse(project.helpIn("scripts/main.zeff", text, name)) as HelpFound).record;

    // A call of a function of one name: the word is the name, and the hover its page.
    const reg = hoverOn(3, "reg");
    expect(reg.word).toBe("reg");
    expect(shownFor(reg.said, [inScript("reg")], index)).toEqual({
      kind: "function",
      card: {
        name: "reg",
        does: "Linear regression by least squares, with fixed effects",
        usage: page("reg").page.usage,
        equivalents: "Equivalents: R lm(), fixest::feols(); Stata regress, reghdfe.",
      },
    });
    // A name with two: the record of the one the call would run.
    const summary = hoverOn(4, "summary");
    const forms = formsOf(index, "summary");
    const records = [inScript("summary"), ...forms.map((one) => inScript(askedFor(one)))];
    const which = pageIn(summary.said, records);
    expect(which?.kind === "function" && which.page.on).toBe("of a frame");
    // A function with its namespace: the word has both, as the function's name does, and
    // the part after the dot alone is no function.
    const normal = hoverOn(6, "normal");
    expect(normal.word).toBe("dist.normal");
    expect(inScript("normal")).toBeNull();
    const hovered = pageIn(normal.said, [inScript("normal"), inScript("dist.normal")]);
    expect(hovered?.kind === "function" && hovered.page.name).toBe("dist.normal");
    // A function the script defines: the page of the project's own function, for that script.
    const twice = hoverOn(5, "twice");
    expect(twice.word).toBe("twice");
    expect(found("twice")).toBeNull();
    expect(shownFor(twice.said, [inScript("twice")], index)).toEqual({
      kind: "function",
      card: {
        name: "twice",
        does: "Twice a number.",
        usage: "twice(x: Float)",
        equivalents: null,
      },
    });
    // A binding: no record is its page, and the card shows what the server says.
    const binding = hoverOn(3, "m");
    expect(binding.said).not.toBe("");
    expect(shownFor(binding.said, [inScript(binding.word)], index)).toEqual({
      kind: "words",
      text: binding.said,
    });
  });

  it("is what the server said, as it is, for what is not a function's page", () => {
    const records = [found("reg"), found("nonesuch"), null];
    for (const said of [
      "wages: Frame, 18,412 rows × 12 columns",
      "no function or package is called `nonesuch`",
      "",
    ]) {
      expect(pageIn(said, records), said).toBeNull();
      expect(shownFor(said, records), said).toEqual({ kind: "words", text: said });
    }
    // The whole page is the hover, not its beginning or a page that has more.
    const reg = page("reg");
    expect(pageIn(hoverOf(reg).slice(0, 400), [reg])).toBeNull();
    expect(pageIn(`${hoverOf(reg)}\nMORE\n`, [reg])).toBeNull();
    expect(
      wordIn("a\nb", { start: { line: 0, character: 0 }, end: { line: 1, character: 1 } }),
    ).toBe("");
  });

  it("names what a function matches in R and Stata, in its page's own words, where the page names any", () => {
    // The three the mockup of the revamp draws, and what Zeff 0.10.0 says of them.
    const names = (name: string) =>
      index.packages.flatMap((each) => each.functions).find((one) => one.name === name)?.names ??
      [];
    const card = (name: string, given = names(name)) =>
      cardOf({ kind: "function", page: page(name).page }, given);
    expect(equivalentsIn(page("dataset").page)).toBe(
      "Equivalents: R data(); Stata sysuse, webuse.",
    );
    expect(equivalentsIn(page("mean").page)).toBe("Equivalents: R mean().");
    // Its page's sentence comes before what the index gives: the page says it at more length.
    expect(card("dataset").equivalents).toBe("Equivalents: R data(); Stata sysuse, webuse.");
    // (`summary` is the name of two functions: the chooser of them is the page of neither, and
    // the language server answers with the one the call would run.)
    expect(several.has("summary")).toBe(true);
    expect(found("summary")?.kind).toBe("functions");
    expect(equivalentsIn(page("summary of a frame").page)).toBe(
      "Equivalents: R summary(); Stata summarize.",
    );
    // The page of `reg` says it too from Zeff 0.10.0 (until then the card wrote the sentence
    // from the names the engine's catalogue gives the function, as it still does for a page
    // that has none: `equivalentsOf`, below).
    const ofReg = "Equivalents: R lm(), fixest::feols(); Stata regress, reghdfe.";
    expect(equivalentsIn(page("reg").page)).toBe(ofReg);
    expect(card("reg").equivalents).toBe(ofReg);
    expect(card("reg", []).equivalents).toBe(ofReg);
    // A page that names none: the card says what the catalogue gives the function.
    const bare: FunctionParts = { ...page("reg").page, coming_from: null };
    expect(equivalentsIn(bare)).toBeNull();
    expect(cardOf({ kind: "function", page: bare }, names("reg")).equivalents).toBe(
      equivalentsOf(names("reg")),
    );
    // What a page only mentions in its examples is not what the function matches.
    expect(equivalentsOf(names("mean"))).toBeNull();
    expect(
      equivalentsOf([
        { of: "Stata", name: "regress", shown: "regress", from: "catalogue" },
        { of: "R", name: "lm", shown: "lm()", from: "catalogue" },
        { of: "R", name: "lm", shown: "lm()", from: "catalogue" },
        { of: "R", name: "by", shown: "by()", from: "page" },
      ]),
    ).toBe("Equivalents: R lm(); Stata regress.");
    expect(equivalentsOf([])).toBeNull();
    // Every function: the sentence is in its page as printed, or there is none.
    let named = 0;
    for (const one of index.packages.flatMap((each) => each.functions)) {
      if (several.has(one.name)) continue;
      const record = page(one.name);
      const said = equivalentsIn(record.page);
      if (said === null) continue;
      expect(record.text.replace(/\s+/g, " "), one.name).toContain(said);
      named += 1;
    }
    // Every page names them from Zeff 0.10.0 (until then, the pages in the fuller form alone):
    // the 267 functions that have their name to themselves (263 at 0.10.0).
    expect(named).toBe(267);
  });
});
