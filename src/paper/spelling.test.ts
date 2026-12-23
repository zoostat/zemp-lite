// Spelling in a paper, the app's side (release 0.4, step 23; open decision #303, point 5):
// which word list a paper is judged by, the asking, and what the control says.
import { describe, expect, it } from "vitest";
import type { Spelt } from "./messages";
import {
  ableWords,
  check,
  languageWords,
  listOf,
  spellingWords,
  unableWords,
  type List,
  type ListFiles,
  type Speller,
} from "./spelling";
import { noticeOf } from "./words/lists";

/**
 * A stand-in for the module's worker: it reads the language from the text's first line
 * (`lang` or `lang-region`, or none), holds the lists it is given, and marks every `wrng`.
 */
class Stand implements Speller {
  held = new Set<string>();
  given: { name: string; files: ListFiles; british: boolean }[] = [];
  asked: string[] = [];
  /** The language each asking named beside the text (`of`), or `null`. */
  of: (string | null)[] = [];

  async words(name: string, files: ListFiles, british: boolean): Promise<void> {
    this.given.push({ name, files, british });
    this.held.add(name);
  }

  async spell(text: string, list: string, of?: string): Promise<Spelt> {
    this.asked.push(list);
    this.of.push(of ?? null);
    // The language is the text's own, or the one named beside it, as a rule of Typst names
    // one: the module reads it from that where it is given.
    const [lang = null, region = null] =
      of === undefined
        ? (/^#(\w+)(?:-(\w+))?\n/.exec(text)?.slice(1) ?? [])
        : (/lang: "(\w+)"(?:, region: "(\w+)")?/.exec(of)?.slice(1) ?? []);
    const at = text.indexOf("wrng");
    const holds = this.held.has(list);
    return {
      lang,
      region,
      list: holds ? list : null,
      marks: holds && at >= 0 ? [[at, at + 4]] : [],
    };
  }
}

const files = (list: List): Promise<ListFiles> =>
  Promise.resolve({ aff: `aff of ${list}`, dic: `dic of ${list}`, more: "logit" });

describe("the word list a paper is judged by", () => {
  it("is British English where the paper names no language, or English and no region", () => {
    expect(listOf(null, null)).toBe("en-GB");
    expect(listOf("en", null)).toBe("en-GB");
    expect(listOf("en", "gb")).toBe("en-GB");
    // English of another place than the United States is nearer the British list.
    expect(listOf("en", "au")).toBe("en-GB");
    expect(listOf(null, "us")).toBe("en-US");
  });

  it("is American English where the paper says it is of the United States", () => {
    expect(listOf("en", "us")).toBe("en-US");
  });

  it("is none for a paper in another language", () => {
    expect(listOf("de", null)).toBeNull();
    expect(listOf("fr", "ch")).toBeNull();
    // Its region says nothing of English.
    expect(listOf("es", "us")).toBeNull();
  });

  it("is called as a reader calls the language", () => {
    expect(languageWords(null, null)).toBe("British English");
    expect(languageWords("en", "us")).toBe("American English");
    expect(languageWords("de", null)).toBe("German");
    expect(languageWords("fr", "ch")).toBe("French");
    // A code that is no language's is given as it is written.
    expect(languageWords("zzzz", null)).toBe("zzzz");
  });
});

describe("the asking", () => {
  it("fetches the list the first time, gives it to the worker once, and asks again", async () => {
    const worker = new Stand();
    const fetched: List[] = [];
    const fetch = (list: List) => (fetched.push(list), files(list));
    expect(await check(worker, fetch, "A wrng word.")).toEqual({
      lang: null,
      region: null,
      list: "en-GB",
      marks: [[2, 6]],
    });
    expect(fetched).toEqual(["en-GB"]);
    expect(worker.given).toEqual([
      {
        name: "en-GB",
        files: { aff: "aff of en-GB", dic: "dic of en-GB", more: "logit" },
        british: true,
      },
    ]);
    expect(worker.asked).toEqual(["en-GB", "en-GB"]);
    // The next text is asked of once, and nothing is fetched.
    expect((await check(worker, fetch, "No word.")).marks).toEqual([]);
    expect(fetched).toEqual(["en-GB"]);
    expect(worker.asked).toEqual(["en-GB", "en-GB", "en-GB"]);
  });

  it("takes the list of the language the paper names, whatever was guessed", async () => {
    const worker = new Stand();
    const fetched: List[] = [];
    const fetch = (list: List) => (fetched.push(list), files(list));
    const found = await check(worker, fetch, "#en-us\nA wrng word.");
    expect(found).toEqual({ lang: "en", region: "us", list: "en-US", marks: [[9, 13]] });
    expect(fetched).toEqual(["en-US"]);
    expect(worker.given[0]).toMatchObject({ name: "en-US", british: false });
    // Guessed right the next time, it is asked once.
    worker.asked = [];
    await check(worker, fetch, "#en-us\nA wrng word.", "en-US");
    expect(worker.asked).toEqual(["en-US"]);
    expect(fetched).toEqual(["en-US"]);
  });

  it("takes the language the settings file names, where the paper's writing names none (release 0.4.1, step 11)", async () => {
    const worker = new Stand();
    const fetched: List[] = [];
    const fetch = (list: List) => (fetched.push(list), files(list));
    const american = { lang: "en", region: "us" };
    expect(await check(worker, fetch, "A wrng word.", "en-GB", american)).toEqual({
      lang: "en",
      region: "us",
      list: "en-US",
      marks: [[2, 6]],
    });
    expect(fetched).toEqual(["en-US"]);
    // Asked once as the text stands, then with the settings' language named beside it.
    expect(worker.of).toEqual([
      null,
      '#set text(lang: "en", region: "us")',
      '#set text(lang: "en", region: "us")',
    ]);
    // A language with no region, and one the app has no list for: nothing is judged or fetched.
    const german = await check(worker, fetch, "Ein wrng Wort.", "en-US", {
      lang: "de",
      region: null,
    });
    expect(german).toEqual({ lang: "de", region: null, list: null, marks: [] });
    expect(worker.of.at(-1)).toBe('#set text(lang: "de")');
    expect(fetched).toEqual(["en-US"]);
  });

  it("leaves a rule of the paper's writing the last word over the settings file", async () => {
    const worker = new Stand();
    const found = await check(worker, files, "#en-us\nA wrng word.", "en-GB", {
      lang: "de",
      region: null,
    });
    expect(found).toMatchObject({ lang: "en", region: "us", list: "en-US" });
    // The settings' language was never named to the module.
    expect(worker.of.every((one) => one === null)).toBe(true);
    // No language in the settings: as before.
    expect(await check(worker, files, "A wrng word.", "en-GB", null)).toMatchObject({
      lang: null,
      list: "en-GB",
    });
  });

  it("judges nothing, and fetches nothing, for a paper in a language with no list", async () => {
    const worker = new Stand();
    const found = await check(
      worker,
      () => Promise.reject(new Error("nothing is to be fetched")),
      "#de\nEin wrng Wort.",
    );
    expect(found).toEqual({ lang: "de", region: null, list: null, marks: [] });
    expect(worker.given).toEqual([]);
  });

  it("fails where the list cannot be fetched, or the worker does not hold what it was given", async () => {
    const worker = new Stand();
    await expect(
      check(worker, () => Promise.reject(new Error("no network")), "A wrng word."),
    ).rejects.toThrow("no network");
    worker.words = () => Promise.resolve();
    await expect(check(worker, files, "A wrng word.")).rejects.toThrow(
      "the worker does not hold the word list en-GB",
    );
  });
});

describe("what the control says", () => {
  const found = (lang: string | null, region: string | null, list: List | null) => ({
    lang,
    region,
    list,
    marks: [],
  });

  it("where it rests: what it does, the language, or why nothing is underlined", () => {
    expect(spellingWords(false, null, false)).toBe(
      "Underline the misspelt words of the text. Code, labels, file names and equations are never underlined",
    );
    expect(spellingWords(true, null, false)).toBe(
      "Misspelt words of the text are underlined. Choose to stop",
    );
    expect(spellingWords(true, found(null, null, "en-GB"), false)).toBe(
      "Misspelt words of the text are underlined, in British English. Choose to stop",
    );
    expect(spellingWords(true, found("en", "us", "en-US"), false)).toBe(
      "Misspelt words of the text are underlined, in American English. Choose to stop",
    );
    expect(spellingWords(true, found("de", null, null), false)).toBe(
      "Zemp Lite has no word list for German, the language this paper names: nothing is underlined",
    );
    expect(spellingWords(true, null, true)).toBe(
      "The word list could not be fetched, so nothing is underlined. It is asked for again as you type",
    );
    // Where the browser keeps a newer release than this window's, the list is one the host no
    // longer has: asking again does not bring it, and the page is to be loaded again.
    expect(spellingWords(true, null, true, true)).toBe(
      "Zemp Lite was updated while this window was open, and the server no longer has this window's word list. Load the page again to check spelling",
    );
    // A newer release changes nothing where the list came.
    expect(spellingWords(true, null, false, true)).toBe(spellingWords(true, null, false));
    expect(spellingWords(false, null, true, true)).toBe(spellingWords(false, null, false));
  });

  it("at the foot of the window, only where it can underline nothing", () => {
    expect(unableWords(null, false)).toBeNull();
    expect(unableWords(found(null, null, "en-GB"), false)).toBeNull();
    expect(unableWords(found("de", null, null), false)).toBe(
      "no word list for German: spelling is not checked",
    );
    expect(unableWords(null, true)).toBe(
      "the word list could not be fetched: spelling is not checked",
    );
    expect(unableWords(null, true, true)).toBe(
      "load the page again to check spelling: Zemp Lite was updated",
    );
    expect(unableWords(null, false, true)).toBeNull();
  });

  it("and when that has passed, that it is at work again, or off", () => {
    expect(ableWords(true, found(null, null, "en-GB"))).toBe(
      "spelling is checked again, in British English",
    );
    expect(ableWords(true, found("en", "us", "en-US"))).toBe(
      "spelling is checked again, in American English",
    );
    expect(ableWords(true, null)).toBe("spelling is checked again");
    expect(ableWords(false, null)).toBe("spelling is off");
    expect(ableWords(false, found("de", null, null))).toBe("spelling is off");
  });
});

describe("the notice of the word lists", () => {
  it("is the British list's whole, with the lines of the American list's that differ", () => {
    const british = "en_GB-ise Hunspell Dictionary\nThe notice.\nBuilt for en_GB-ise\n";
    const american = "en_US Hunspell Dictionary\nThe notice.\nBuilt for en_US\n";
    expect(noticeOf(british, american)).toBe(
      "en_GB-ise Hunspell Dictionary\nThe notice.\nBuilt for en_GB-ise\n\n" +
        "The American word list carries the same notice, with these lines in place of the British list's:\n\n" +
        "  en_US Hunspell Dictionary\n  Built for en_US\n",
    );
  });
});
