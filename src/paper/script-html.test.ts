// A script with its output as one HTML page (release 0.3.2, step 9; open decision #263): the
// page from a run, held to what the PDF's document holds, on the same script and run.
import { describe, expect, it } from "vitest";
import type { Ranged } from "../engine/messages";
import { begin, end, hear } from "../output/run";
import { NOT_SHOWN } from "./script-document";
import { input, NOTE, RANGES, TABLE, TEXT } from "./script-fixture";
import { base64, escaped, scriptHtml } from "./script-html";

/** A text of the page read back as it was written: the three escapes undone. */
const read = (html: string) =>
  html
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");

/** What stands between the tags of each element of a class, in order, read back. */
const parts = (page: string, name: string): string[] =>
  [...page.matchAll(new RegExp(`<(pre|p) class="${name}">([\\s\\S]*?)</\\1>`, "g"))].map((one) =>
    read(one[2] as string),
  );

/** The lines of code of the page, each with its number. */
const lines = (page: string): [number, string][] =>
  [...page.matchAll(/<span class="line"><span class="n">(\d+)<\/span>([\s\S]*?)<\/span>/g)].map(
    (one) => [Number(one[1]), read(one[2] as string)],
  );

describe("a text in the page", () => {
  it("is escaped where it would begin a tag or a name, and read back as it was", () => {
    for (const text of [
      "a < b && c > d",
      "<script>alert(1)</script>",
      "&amp; already",
      "wäge → ε ≥ 0",
    ]) {
      expect(read(escaped(text))).toBe(text);
      expect(escaped(text)).not.toMatch(/<|>/);
    }
  });

  it("is carried in base 64 by its bytes, whatever its characters", () => {
    for (const text of ["", "a", "ab", "abc", "<svg>ε ≥ 0</svg>", "the histogram\n"]) {
      expect(
        new TextDecoder().decode(Uint8Array.from(atob(base64(text)), (c) => c.charCodeAt(0))),
      ).toBe(text);
    }
  });
});

describe("a script with its output, as a page", () => {
  it("heads with the script, the project and the engine, and says how the results stand", () => {
    const page = scriptHtml(input());
    expect(page.startsWith("<!doctype html>\n")).toBe(true);
    expect(page).toContain("<title>scripts/main.zeff</title>");
    expect(page).toContain("<h1>scripts/main.zeff</h1>");
    expect(parts(page, "about")).toEqual([
      "Project Scratch · Zeff 0.10.0 · 4 statements, each result of the script as it stands",
    ]);
  });

  it("holds every line of the script once, with its number, as it was typed", () => {
    const page = scriptHtml(input());
    const typed = TEXT.split("\n").slice(0, -1);
    expect(lines(page)).toEqual(typed.map((line, at) => [at + 1, line]));
  });

  it("puts each statement's result under its line: what it printed, its figure, what the engine said", () => {
    const page = scriptHtml(input());
    const at = (text: string) => {
      const found = page.indexOf(text);
      expect(found, text).toBeGreaterThan(-1);
      return found;
    };
    const order = [
      at('<span class="n">4</span>w.summary([wage])'),
      at(`<pre class="printed">${escaped(TABLE.replace(/\n$/, ""))}</pre>`),
      at(`<pre class="said">${escaped(NOTE.replace(/\n$/, ""))}</pre>`),
      at('<span class="n">5</span>let p = w.plot(x: wage)'),
      at('<span class="n">6</span>    .histogram(bins: 30)'),
      at('<p class="figure"><img alt="The figure of line 5" src="data:image/svg+xml;base64,'),
      at('<span class="n">7</span>print(w.n_rows())'),
      at('<pre class="printed">15571</pre>'),
    ];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // Every character of what the engine printed and said is there, as it was.
    expect(parts(page, "printed")).toEqual([TABLE.replace(/\n$/, ""), "15571"]);
    expect(parts(page, "said")).toEqual([NOTE.replace(/\n$/, "")]);
  });

  it("carries a figure as the engine drew it, whole, inside the page", () => {
    const drawn =
      '<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"><g id="clip-1"/></svg>\n';
    const page = scriptHtml(input({ figures: { 5: drawn } }));
    const carried = /src="data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)"/.exec(page)?.[1] ?? "";
    expect(atob(carried)).toBe(drawn);
    // One figure of the run, one picture of the page.
    expect(page.match(/<img /g)).toHaveLength(1);
  });

  it("is one file that asks nothing of any server, and holds no script", () => {
    const page = scriptHtml(input());
    // Nothing in it is fetched: no address, no sheet or script of another file, no face named
    // by an address. Its one picture is carried inside it.
    expect(page).not.toMatch(/https?:|ftp:|wss?:/);
    expect(page).not.toMatch(/<script|<link|<iframe|<object|<embed|@import|url\(/i);
    expect(
      [...page.matchAll(/\b(?:src|href)="([^"]*)"/g)].map((one) => one[1]?.slice(0, 19)),
    ).toEqual(["data:image/svg+xml;"]);
  });

  it("names only faces the reader's own computer has, each list ending with a kind of face", () => {
    // The page can fetch no font, so it names none of the app's own, which travel with the
    // app and not with the page; and every list of faces ends with a kind any computer has.
    const page = scriptHtml(input());
    const style = /<style>([\s\S]*?)<\/style>/.exec(page)?.[1] ?? "";
    const lists = [...style.matchAll(/font:\s*[^;]*?(?:\d+px\/[\d.]+)\s+([^;]+);/g)].map(
      (one) => one[1] as string,
    );
    expect(lists).toHaveLength(2);
    for (const list of lists) {
      expect(list).toMatch(/(sans-serif|monospace)$/);
      expect(list).not.toMatch(/Atkinson|JetBrains|Newsreader/);
    }
    expect(style).not.toContain("@font-face");
  });

  it("gives the same file for the same script and run", () => {
    expect(scriptHtml(input())).toBe(scriptHtml(input()));
  });

  it("says the run at its foot, as the window does", () => {
    const page = scriptHtml(input());
    expect(/<footer><p>([^<]*)<\/p><\/footer>/.exec(page)?.[1]).toMatch(
      /^Run 0 · 9:05 · 4 statements in \d+ ms$/,
    );
  });

  it("shows no result of an earlier text: an edited statement, those below it, and one added are said to be so", () => {
    const text = TEXT.replace("w.summary([wage])", "w.summary([wage, educ])").replace(
      "print(w.n_rows())\n",
      "print(w.n_rows())\nprint(1)\n",
    );
    const ranges: Ranged[] = [...RANGES, { line: 8, end: 8, kind: "statement" }];
    const page = scriptHtml(input({ text, ranges }));
    expect(parts(page, "not-shown")).toEqual([
      NOT_SHOWN.edited,
      NOT_SHOWN.stale,
      NOT_SHOWN.stale,
      NOT_SHOWN.unrun,
    ]);
    expect(page).not.toContain("27.37");
    expect(page).not.toContain("15571");
    expect(page).not.toContain("<img");
    expect(parts(page, "about")[0]).toContain(
      "5 statements, 4 without a result of the script as it stands",
    );
  });

  it("sets a script that has not run as the script alone, and says so at its head and its foot", () => {
    const page = scriptHtml(input({ run: null, figures: {} }));
    expect(parts(page, "about")).toEqual(["Project Scratch · Zeff 0.10.0 · 4 statements, not run"]);
    expect(parts(page, "printed")).toEqual([]);
    expect(parts(page, "not-shown")).toEqual([]);
    expect(lines(page)).toHaveLength(7);
    expect(page).toContain("<footer><p>Not run yet</p></footer>");
  });

  it("sets what the engine's check found before the script, an error as the engine wrote it, and says how the run ended", () => {
    const refused = begin("scripts/main.zeff", TEXT, 0, "9:05");
    hear(refused, { type: "ranges", statements: RANGES }, 0);
    const error =
      "error[Z0102]: unknown name `wagez` (line 4)\n  4 | w.summary([wagez])\n    |            ^^^^^ <not a variable>\n";
    hear(refused, { type: "output", stdout: "", stderr: error }, 1);
    end(
      refused,
      {
        exitCode: 1,
        stdout: "",
        stderr: "",
        statements: [],
        frames: [],
        written: [],
        stopped: false,
      },
      2,
    );
    const page = scriptHtml(input({ run: refused, figures: {} }));
    // Before the script's first line, whole, its spaces and its marks kept.
    expect(parts(page, "said")).toEqual([error.replace(/\n$/, "")]);
    expect(page.indexOf('<pre class="said">')).toBeLessThan(page.indexOf('<pre class="code">'));
    expect(parts(page, "about")[0]).toContain("the run ended with an error");
    expect(/<footer><p>([^<]*)<\/p><\/footer>/.exec(page)?.[1]).toContain("ended with an error");
  });
});
