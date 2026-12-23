import { describe, expect, it } from "vitest";
import { Live, ROUNDS } from "./live";
import { Stand } from "./live-fixture";
import * as template from "./template";

const encode = (text: string) => new TextEncoder().encode(text);

const MAIN = "paper/paper.typ";

/** A project of these files, which notes each path it is asked for. */
function project(files: Record<string, string>) {
  const asked: string[] = [];
  return {
    asked,
    files,
    read: (path: string) => {
      asked.push(path);
      const text = files[path];
      return Promise.resolve(text === undefined ? null : encode(text));
    },
  };
}

/** A clock that goes on by ten milliseconds each time it is read. */
function clock(): () => number {
  let at = 0;
  return () => (at += 10);
}

describe("a paper set as it is typed", () => {
  it("is opened in the module once, with the day, and set from its text", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    const first = await live.set("One page.\n");
    expect(first).toEqual({
      text: "One page.\n",
      ok: true,
      pages: [{ width: 595, height: 842, mark: "mark:One page.\n\n" }],
      headings: [],
      figures: [],
      said: [],
      references: [],
      absent: [],
      ms: 10,
    });
    await live.set("One page.\n#pagebreak()\nAnother.\n");
    expect(module.asked).toEqual([
      "open paper/paper.typ",
      "today",
      "text paper/paper.typ",
      "set",
      "outline",
      "text paper/paper.typ",
      "set",
      "outline",
    ]);
  });

  it("gives the files the paper reads from the project as Typst asks for them, a source as text and a figure as bytes", async () => {
    const module = new Stand();
    const files = project({
      "paper/tables/fit.typ": 'educ 0.08\n#image("/output/inner.svg")',
      "output/figure.svg": "<svg/>",
      "output/inner.svg": "<svg inner/>",
    });
    const live = new Live(module, files.read, MAIN, clock());
    const set = await live.set('#include "tables/fit.typ"\n#image("../output/figure.svg")\n');
    expect(set.ok).toBe(true);
    expect(set.absent).toEqual([]);
    // Each was asked of the project once, in the order Typst met them.
    expect(files.asked).toEqual(["paper/tables/fit.typ", "output/inner.svg", "output/figure.svg"]);
    expect(module.asked.filter((one) => !one.startsWith("open") && one !== "today")).toEqual([
      "text paper/paper.typ",
      "set",
      "text paper/tables/fit.typ",
      "set",
      "bytes output/inner.svg",
      "set",
      "bytes output/figure.svg",
      "set",
      "outline",
    ]);
    expect(live.given).toEqual(["output/figure.svg", "output/inner.svg", "paper/tables/fit.typ"]);
    // The time is Typst's alone: four settings of ten milliseconds.
    expect(set.ms).toBe(40);
    // Set again, the paper holds its files: the project is not asked a second time.
    await live.set('#include "tables/fit.typ"\n#image("../output/figure.svg")\nMore.\n');
    expect(files.asked).toHaveLength(3);
  });

  it("names a file the project does not hold, leaves Typst's words of it, and finds it once it is there", async () => {
    const module = new Stand();
    const files = project({});
    const live = new Live(module, files.read, MAIN, clock());
    const text = 'Before.\n#image("../output/wages.svg")\n';
    const lacking = await live.set(text);
    expect(lacking.ok).toBe(false);
    expect(lacking.absent).toEqual(["output/wages.svg"]);
    expect(lacking.said.map((one) => one.message)).toEqual(["file not found"]);
    expect(lacking.pages).toEqual([]);
    // It was looked for once in that setting, and the paper set once.
    expect(files.asked).toEqual(["output/wages.svg"]);
    expect(module.asked.filter((one) => one === "set")).toHaveLength(1);
    // A run has written it since: the next setting finds it.
    files.files["output/wages.svg"] = "<svg/>";
    const found = await live.set(text);
    expect(found.ok).toBe(true);
    expect(found.absent).toEqual([]);
    expect(files.asked).toEqual(["output/wages.svg", "output/wages.svg"]);
  });

  it("keeps the pages of the text that last set where Typst refuses the text as it stands", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    const set = await live.set("A page.\n");
    const refused = await live.set("A page.\n#nosuch()\n");
    expect(refused.ok).toBe(false);
    expect(refused.text).toBe("A page.\n#nosuch()\n");
    expect(refused.pages).toEqual(set.pages);
    expect(refused.said[0]?.message).toBe("unknown variable: nosuch");
    expect(await live.drawn(refused.pages, 0)).toBe("<svg>A page.\n\n</svg>");
  });

  it("asks the module for a page once for a mark, and again only for a page that changed", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    const pages = (await live.set("One.\n#pagebreak()\nTwo.\n#pagebreak()\nThree.\n")).pages;
    expect(await live.drawn(pages, 1)).toBe("<svg>Two.\n</svg>");
    expect(await live.drawn(pages, 1)).toBe("<svg>Two.\n</svg>");
    expect(await live.drawn(pages, 5)).toBe(null);
    expect(module.asked.filter((one) => one.startsWith("page"))).toEqual(["page 1"]);
    // The second page changes: the first, asked for now, and the third are not that page.
    const changed = (await live.set("One.\n#pagebreak()\nTwo, changed.\n#pagebreak()\nThree.\n"))
      .pages;
    expect(changed[0]?.mark).toBe(pages[0]?.mark);
    expect(changed[1]?.mark).not.toBe(pages[1]?.mark);
    expect(await live.drawn(changed, 1)).toBe("<svg>Two, changed.\n</svg>");
    expect(await live.drawn(changed, 0)).toBe("<svg>One.\n</svg>");
    expect(await live.drawn(changed, 0)).toBe("<svg>One.\n</svg>");
    expect(module.asked.filter((one) => one.startsWith("page"))).toEqual([
      "page 1",
      "page 1",
      "page 0",
    ]);
    // A page moved to another place by one put before it is the page held, not asked for again.
    const moved = (
      await live.set(
        "New.\n#pagebreak()\nOne.\n#pagebreak()\nTwo, changed.\n#pagebreak()\nThree.\n",
      )
    ).pages;
    expect(await live.drawn(moved, 2)).toBe("<svg>Two, changed.\n</svg>");
    expect(module.asked.filter((one) => one.startsWith("page"))).toHaveLength(3);
  });

  it("never gives the page of a later setting as the page of an earlier one", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    const first = (await live.set("One.\n")).pages;
    // A second setting is asked for, and then a page of the first, which waits its turn.
    const second = live.set("Another.\n");
    const page = live.drawn(first, 0);
    expect(await page).toBe(null);
    expect(await live.drawn((await second).pages, 0)).toBe("<svg>Another.\n\n</svg>");
  });

  it("makes its settings one at a time, in the order asked, whatever became of the one before", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    let release: () => void = () => {};
    module.hold = new Promise<void>((resolve) => (release = resolve));
    const one = live.set("One.\n");
    const two = live.set("Two.\n");
    await Promise.resolve();
    expect(module.asked.filter((asked) => asked === "set")).toHaveLength(0);
    release();
    expect((await one).text).toBe("One.\n");
    expect((await two).text).toBe("Two.\n");
    expect(module.asked.filter((asked) => asked === "set")).toHaveLength(2);
    // A setting that fails does not stop the next.
    module.set = () => Promise.reject(new Error("the worker failed"));
    await expect(live.set("Three.\n")).rejects.toThrow("the worker failed");
    delete (module as { set?: unknown }).set;
    expect((await live.set("Four.\n")).ok).toBe(true);
  });

  it("gives the headings of the pages that stand, asked of the module only when the pages change", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    const text = "= Returns\nWords.\n#pagebreak()\n== The data\n";
    const set = await live.set(text);
    expect(set.headings.map((one) => [one.level, one.text, one.line, one.page])).toEqual([
      [1, "Returns", 1, 0],
      [2, "The data", 1, 1],
    ]);
    // Set again to the same pages, the headings are those held.
    expect((await live.set(text)).headings).toEqual(set.headings);
    expect(module.asked.filter((one) => one === "outline")).toHaveLength(1);
    // Refused, the pages stand, and their headings with them.
    const refused = await live.set(`${text}#nosuch()\n`);
    expect(refused.ok).toBe(false);
    expect(refused.headings).toEqual(set.headings);
    expect(module.asked.filter((one) => one === "outline")).toHaveLength(1);
    // A heading more: asked again.
    const more = await live.set(`${text}= Results\n`);
    expect(more.headings.map((one) => one.text)).toEqual(["Returns", "The data", "Results"]);
    expect(module.asked.filter((one) => one === "outline")).toHaveLength(2);
    // The tables and figures of the pages come with their headings, asked for in the one asking.
    const drawn = await live.set(`${text}\n#figure(table())\n#figure(image())\n`);
    expect(drawn.figures.map((one) => [one.kind, one.supplement, one.line])).toEqual([
      ["table", "Table", expect.any(Number)],
      ["image", "Figure", expect.any(Number)],
    ]);
    expect(set.figures).toEqual([]);
    expect(module.asked.filter((one) => one === "outline")).toHaveLength(3);
  });

  it("leads a point of a page to its place in the source, and never by the page of a later setting", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    const pages = (await live.set("= Returns\nWords.\nMore words.\n")).pages;
    expect(await live.place(pages, 0, 100, 72 + 14 * 2 + 3)).toEqual({
      file: MAIN,
      offset: 0,
      line: 3,
      column: 1,
    });
    // The margin leads nowhere; nor does a page that is not there.
    expect(await live.place(pages, 0, 10, 100)).toBe(null);
    expect(await live.place(pages, 4, 100, 100)).toBe(null);
    // The paper is set again while a point waits its turn: the point is of a page that is gone.
    const again = live.set("Another text.\n");
    const stale = live.place(pages, 0, 100, 100);
    await again;
    expect(await stale).toBe(null);
    expect(module.asked.filter((one) => one.startsWith("click"))).toEqual(["click 0", "click 0"]);
  });

  it("finds where a line of the source is set on the pages, and never by the pages of a later setting (step 22)", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    const pages = (await live.set("= Returns\nWords.\nMore words.\n")).pages;
    expect(await live.spots(pages, MAIN, 3, 2)).toEqual([{ page: 0, x: 72, y: 72 + 14 * 2 }]);
    expect(await live.spots(pages, "paper/other.typ", 1, 1)).toEqual([]);
    // The paper is set again while the question waits its turn: its pages are gone.
    const again = live.set("Another text.\n");
    const stale = live.spots(pages, MAIN, 1, 1);
    await again;
    expect(await stale).toEqual([]);
    expect(await live.spots([], MAIN, 1, 1)).toEqual([]);
    expect(module.asked.filter((one) => one.startsWith("spot"))).toEqual([
      `spot ${MAIN} 3 2`,
      "spot paper/other.typ 1 1",
    ]);
  });

  it("reads again a file the project has written again, and lets go one that is gone", async () => {
    const module = new Stand();
    const files = project({ "output/fit.typ": "educ 0.08", "output/wages.svg": "<svg/>" });
    const live = new Live(module, files.read, MAIN, clock());
    const text = '#include "../output/fit.typ"\n#image("../output/wages.svg")\n';
    const first = await live.set(text);
    expect(first.ok).toBe(true);
    expect(live.files).toEqual(["output/fit.typ", "output/wages.svg"]);
    // A run wrote the table again, and a file the paper does not read.
    files.files["output/fit.typ"] = "educ 0.09";
    expect(live.written(["output/other.typ"])).toBe(false);
    expect(live.written(["output/fit.typ", "output/other.typ"])).toBe(true);
    const asked = files.asked.length;
    const second = await live.set(text);
    expect(second.pages[0]?.mark).not.toBe(first.pages[0]?.mark);
    expect(await live.drawn(second.pages, 0)).toContain("educ 0.09");
    // Only the file written again was read again, once.
    expect(files.asked.slice(asked)).toEqual(["output/fit.typ"]);
    // The figure is taken out of the project: the paper lacks it, and Typst says so.
    delete files.files["output/wages.svg"];
    expect(live.written(["output/wages.svg"])).toBe(true);
    const third = await live.set(text);
    expect(third.ok).toBe(false);
    expect(third.absent).toEqual(["output/wages.svg"]);
    expect(module.asked).toContain("remove output/wages.svg");
    expect(live.files).toEqual(["output/fit.typ", "output/wages.svg"]);
    // Written at last, a file the paper lacked concerns it, and is found at the next setting.
    files.files["output/wages.svg"] = "<svg again/>";
    expect(live.written(["output/wages.svg"])).toBe(true);
    expect((await live.set(text)).ok).toBe(true);
    // The paper names the figure no more: its files are those it reads now, and the figure
    // written again does not concern it; named again, it is read as it then is.
    await live.set('#include "../output/fit.typ"\n');
    expect(live.files).toEqual(["output/fit.typ"]);
    files.files["output/wages.svg"] = "<svg a third time/>";
    expect(live.written(["output/wages.svg"])).toBe(false);
    const back = await live.set(text);
    expect(live.files).toEqual(["output/fit.typ", "output/wages.svg"]);
    expect(await live.drawn(back.pages, 0)).toContain("<svg a third time/>");
  });

  it("writes the PDF of the paper as it last set, with no time in it, and never of an earlier setting", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    const pages = (await live.set("One.\n#pagebreak()\nTwo.\n")).pages;
    const pdf = await live.pdf(pages);
    expect(new TextDecoder().decode(pdf ?? new Uint8Array())).toBe("%PDF One.\n|Two.\n\n");
    expect(module.asked.filter((one) => one.startsWith("pdf"))).toEqual(["pdf with no time"]);
    // A paper that has never set has no PDF; nor has a setting the paper has left behind.
    expect(await live.pdf([])).toBe(null);
    const again = live.set("Another.\n");
    const stale = live.pdf(pages);
    await again;
    expect(await stale).toBe(null);
    expect(module.asked.filter((one) => one.startsWith("pdf"))).toHaveLength(1);
  });

  it("stops asking where a paper's files never end", async () => {
    const module = new Stand();
    // Every file names another that the project holds.
    const files = {
      asked: 0,
      read: (path: string) => {
        files.asked += 1;
        const count = Number(/(\d+)/.exec(path)?.[1] ?? 0);
        return Promise.resolve(encode(`#include "/chain/${count + 1}.typ"`));
      },
    };
    const live = new Live(module, files.read, MAIN, clock());
    const set = await live.set('#include "/chain/1.typ"\n');
    expect(set.ok).toBe(false);
    expect(files.asked).toBe(ROUNDS);
    expect(set.absent).toHaveLength(1);
  });
});

describe("a paper with a settings file, set by the template (release 0.4, step 20)", () => {
  const SETTINGS = "paper/paper.yml";

  it("is opened by the app's main file, with the template, and reads its settings from the project", async () => {
    const module = new Stand();
    const files = project({ [SETTINGS]: "title: A\n" });
    const live = new Live(module, files.read, MAIN, clock(), { path: SETTINGS, text: null });
    expect(live.settings).toBe(SETTINGS);
    const outcome = await live.set("= Introduction\n");
    expect(outcome.ok).toBe(true);
    expect(outcome.absent).toEqual([]);
    expect(module.asked).toEqual([
      `open ${template.MAIN}`,
      `text ${template.MAIN}`,
      `text ${template.ARTICLE}`,
      `text ${template.LIST}`,
      "today",
      "text paper/paper.typ",
      "set",
      // Typst asked for the settings: they are read from the project, and given as text.
      `text ${SETTINGS}`,
      "set",
      "outline",
    ]);
    expect(files.asked).toEqual([SETTINGS]);
    expect(module.files.get(template.MAIN)).toBe(template.mainOf(MAIN, SETTINGS));
    expect(module.files.get(template.ARTICLE)).toBe(template.ARTICLE_TEXT);
    // With it, the list of the settings the template reads (release 0.4.1, step 11).
    expect(module.files.get(template.LIST)).toBe(template.LIST_TEXT);
    // The files of the project the paper uses: its settings, and neither its own file nor
    // the app's.
    expect(live.files).toEqual([SETTINGS]);
    expect(live.given).toEqual([SETTINGS]);
  });

  it("says of a name the template does not read that it is not read, at its line, with the nearest name to put in its place (release 0.4.1, step 12)", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock(), {
      path: SETTINGS,
      text: "title: A\nrunning-hed: Short\ndigits: 3\nauthor:\n  - name: A\n    emial: a@b.org\n",
    });
    const outcome = await live.set("Text.\n");
    // Typst set the paper: these are warnings of Zemp Lite's own.
    expect(outcome.ok).toBe(true);
    expect(outcome.said.map((one) => [one.severity, one.file, one.line, one.message])).toEqual([
      [
        "warning",
        SETTINGS,
        2,
        "`running-hed` is not a setting of the Article template. The nearest is `running-head`.",
      ],
      [
        "warning",
        SETTINGS,
        3,
        "`digits` is a setting of a later release. This one does not read it yet.",
      ],
      ["warning", SETTINGS, 6, "`emial` is not a setting an author holds. The nearest is `email`."],
    ]);
    expect(outcome.said.map((one) => one.mend)).toEqual([
      { was: "running-hed", now: "running-head", as: "setting" },
      undefined,
      { was: "emial", now: "email", as: "setting" },
    ]);
    // Put right, nothing is said.
    live.typed(SETTINGS, "title: A\nrunning-head: Short\n");
    expect((await live.set("Text.\n")).said).toEqual([]);
  });

  it("gives Typst a font file of the project's own that the settings name, as a font of this paper alone (release 0.4.1, step 12)", async () => {
    const module = new Stand();
    const files = project({ "paper/fonts/Mine.otf": "the bytes of a font" });
    const live = new Live(module, files.read, MAIN, clock(), {
      path: SETTINGS,
      text: "title: A\nfont-files: fonts/Mine.otf\n",
    });
    const outcome = await live.set("Text.\n");
    expect(outcome.ok).toBe(true);
    expect(outcome.said).toEqual([]);
    // Typst asked for the file, since the template reads it: it is read from the project,
    // given as a font of the paper's own and as the file, and the paper set again.
    expect(module.asked.slice(module.asked.indexOf("set"))).toEqual([
      "set",
      "font of the project the bytes of a font",
      "bytes paper/fonts/Mine.otf",
      "set",
      "outline",
    ]);
    expect(live.files).toEqual(["paper/fonts/Mine.otf", SETTINGS]);
    // Set again as it stands: the font is not given again.
    module.asked.length = 0;
    await live.set("Text, again.\n");
    expect(module.asked).toEqual(["text paper/paper.typ", "set", "outline"]);
    // The settings no longer name the file: the paper is opened afresh, so that the face is
    // no longer among Typst's, and is set again from what its files now say.
    module.asked.length = 0;
    live.typed(SETTINGS, "title: A\n");
    const without = await live.set("Text, again.\n");
    expect(without.ok).toBe(true);
    expect(module.asked).toEqual([
      "text paper/paper.typ",
      `text ${SETTINGS}`,
      "set",
      `open ${template.MAIN}`,
      `text ${template.MAIN}`,
      `text ${template.ARTICLE}`,
      `text ${template.LIST}`,
      "today",
      "text paper/paper.typ",
      `text ${SETTINGS}`,
      "set",
      "outline",
    ]);
    expect(module.asked.some((one) => one.startsWith("font"))).toBe(false);
    expect(live.files).toEqual([SETTINGS]);
    // Named again, it is given again.
    module.asked.length = 0;
    live.typed(SETTINGS, "title: A\nfont-files: fonts/Mine.otf\n");
    await live.set("Text, again.\n");
    expect(module.asked).toContain("font of the project the bytes of a font");
    // A font file the project does not hold: Typst's words stand, and the file is named.
    live.typed(SETTINGS, "title: A\nfont-files: fonts/Other.otf\n");
    const lacking = await live.set("Text, again.\n");
    expect(lacking.ok).toBe(false);
    expect(lacking.absent).toEqual(["paper/fonts/Other.otf"]);
  });

  it("is set from the settings as the window holds them, given again only when they change", async () => {
    const module = new Stand();
    const files = project({ [SETTINGS]: "title: Kept\n" });
    const live = new Live(module, files.read, MAIN, clock(), {
      path: SETTINGS,
      text: "title: Typed\n",
    });
    await live.set("Text.\n");
    // The window's text is the settings: the project's copy is not read.
    expect(files.asked).toEqual([]);
    expect(module.files.get(SETTINGS)).toBe("title: Typed\n");
    const count = () => module.asked.filter((one) => one === `text ${SETTINGS}`).length;
    expect(count()).toBe(1);
    await live.set("Text, again.\n");
    expect(count()).toBe(1);
    live.typed(SETTINGS, "title: Typed again\n");
    await live.set("Text, again.\n");
    expect(count()).toBe(2);
    expect(module.files.get(SETTINGS)).toBe("title: Typed again\n");
    // The window's writing of the file to the project is no reason to read it back.
    expect(live.written([SETTINGS])).toBe(true);
    await live.set("Text, again.\n");
    expect(files.asked).toEqual([]);
    expect(module.files.get(SETTINGS)).toBe("title: Typed again\n");
  });

  it("says what Typst says of the app's own files of the settings file", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock(), { path: SETTINGS, text: null });
    // The settings file is not in the project: Typst's words of it are of the app's main file.
    const outcome = await live.set("Text.\n");
    expect(outcome.ok).toBe(false);
    expect(outcome.absent).toEqual([SETTINGS]);
    expect(outcome.said).toEqual([
      expect.objectContaining({ message: "file not found", file: SETTINGS, line: null }),
    ]);
  });

  it("is, with no settings file, opened by its own file as before", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock(), null);
    expect(live.settings).toBeNull();
    await live.set("Text.\n");
    expect(module.asked.slice(0, 3)).toEqual([
      "open paper/paper.typ",
      "today",
      "text paper/paper.typ",
    ]);
    live.typed(SETTINGS, "title: A\n");
    await live.set("Text.\n");
    expect(module.files.has(SETTINGS)).toBe(false);
  });
});

describe("a paper that cites from a file of references (release 0.4, step 21)", () => {
  const REFS = "refs.bib";
  const BIB = "@book{mincer1974,\n  author = {Mincer, Jacob},\n  year = {1974}\n}\n";
  const cites = (key: string) => `See @${key}.\n#bibliography("../refs.bib")\n`;

  it("gives the file as text, names it among the paper's references, and is set from it as it is typed", async () => {
    const module = new Stand();
    const files = project({ [REFS]: BIB });
    const live = new Live(module, files.read, MAIN, clock());
    // Before the paper has read it, a file of references typed elsewhere is none of its.
    expect(live.takes(REFS)).toBe(false);
    const outcome = await live.set(cites("mincer1974"));
    expect(outcome.ok).toBe(true);
    expect(outcome.references).toEqual([REFS]);
    expect(module.asked).toContain(`text ${REFS}`);
    expect(live.takes(REFS)).toBe(true);
    expect(live.takes("other.bib")).toBe(false);
    // An entry typed into the file in the window: given at the next setting, and the
    // project's copy, which the window writes, is not read back.
    const more = `${BIB}@book{card1999,\n  author = {Card, David},\n  year = {1999}\n}\n`;
    expect((await live.set(cites("card1999"))).ok).toBe(false);
    live.typed(REFS, more);
    files.asked.length = 0;
    expect(live.written([REFS])).toBe(true);
    expect((await live.set(cites("card1999"))).ok).toBe(true);
    expect(files.asked).toEqual([]);
    expect(module.files.get(REFS)).toBe(more);
  });

  it("takes a file of references it lacks, once typed in the window, from the window", async () => {
    const module = new Stand();
    const files = project({});
    const live = new Live(module, files.read, MAIN, clock());
    const first = await live.set(cites("mincer1974"));
    expect(first.absent).toEqual([REFS]);
    expect(live.takes(REFS)).toBe(true);
    live.typed(REFS, BIB);
    const second = await live.set(cites("mincer1974"));
    expect(second.ok).toBe(true);
    expect(second.absent).toEqual([]);
  });

  it("says a key that is not there in the reader's words, with the nearest entry to put in its place", async () => {
    const live = new Live(new Stand(), project({ [REFS]: BIB }).read, MAIN, clock());
    const outcome = await live.set(cites("mincr1974"));
    expect(outcome.ok).toBe(false);
    expect(outcome.said).toEqual([
      expect.objectContaining({
        file: MAIN,
        line: 1,
        message: "No entry mincr1974 in refs.bib. The nearest is mincer1974, Mincer (1974).",
        mend: { was: "mincr1974", now: "mincer1974" },
      }),
    ]);
  });

  it("offers a label of the paper, and of a source it includes, for one mistyped", async () => {
    const files = project({ "paper/more.typ": "#figure([]) <fig-wage>\n" });
    const live = new Live(new Stand(), files.read, MAIN, clock());
    const text = '#include "more.typ"\n#figure([]) <tbl-main>\n';
    expect((await live.set(`${text}See @tbl-main and @fig-wage.\n`)).ok).toBe(true);
    const outcome = await live.set(`${text}See @tbl-main and @fig-wag.\n`);
    expect(outcome.said.map((one) => [one.message, one.mend])).toEqual([
      [
        "Nothing in the paper is labelled fig-wag, and its settings name no file of references. The nearest is the label fig-wage.",
        { was: "fig-wag", now: "fig-wage" },
      ],
    ]);
  });
});

describe("a change tried on the page (release 0.4.1, step 16a)", () => {
  const TEXT = "= One\nA page.\n#pagebreak()\nTwo.\n";
  /** `TEXT` with a heading written at the end of its first page, and where that heading stands. */
  const at = TEXT.indexOf("#pagebreak");
  const WITH = `${TEXT.slice(0, at)}= Tried\n${TEXT.slice(at)}`;

  it("sets the text tried apart from the paper, whose pages, headings, places and PDF stay its own", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    const set = await live.set(TEXT);
    const page = await live.drawn(set.pages, 0);
    const asked = module.asked.length;
    const trial = await live.tried(WITH, at, at + 7);
    expect(trial).toEqual({
      text: WITH,
      from: at,
      to: at + 7,
      ok: true,
      pages: [
        { width: 595, height: 842, mark: "mark:= One\nA page.\n= Tried\n" },
        { width: 595, height: 842, mark: "mark:Two.\n\n" },
      ],
      // Round the heading, at its line of the first page.
      areas: [{ page: 0, x: 72, y: 100, width: 100, height: 14 }],
      said: [],
      absent: [],
      ms: 10,
    });
    // The module was asked to try it, and for nothing else: no setting, no page, no headings.
    expect(module.asked.slice(asked)).toEqual([`try ${MAIN} ${at} ${at + 7}`]);
    // A page the change does not reach is the paper's own page, mark for mark.
    expect(trial.pages[1]?.mark).toBe(set.pages[1]?.mark);
    expect(trial.pages[0]?.mark).not.toBe(set.pages[0]?.mark);
    // The paper is as it last set: its page, the place of a point of it, its PDF.
    expect(await live.drawn(set.pages, 0)).toBe(page);
    expect(await live.place(set.pages, 0, 100, 90)).toEqual({
      file: MAIN,
      offset: 0,
      line: 2,
      column: 1,
    });
    const pdf = await live.pdf(set.pages);
    expect(new TextDecoder().decode(pdf ?? new Uint8Array())).toBe(
      "%PDF = One\nA page.\n|Two.\n\n",
    );
    // The trial's page is another, asked of the module by its place.
    expect(await live.triedDrawn(trial, 0)).toBe("<svg>= One\nA page.\n= Tried\n</svg>");
    expect(await live.triedDrawn(trial, 5)).toBeNull();
    // The page is known by its mark: a copy of the trial, as a screen may hold, is drawn too.
    expect(await live.triedDrawn(structuredClone(trial), 0)).toBe(
      "<svg>= One\nA page.\n= Tried\n</svg>",
    );
    // The next setting is of the paper's own text, and is the paper as it was.
    const again = await live.set(TEXT);
    expect(again.pages).toEqual(set.pages);
    expect(again.headings).toEqual(set.headings);
    // Its headings were not asked for again: the pages are the pages that stood.
    expect(module.asked.filter((one) => one === "outline")).toHaveLength(1);
  });

  it("reads a file the text tried asks for from the project, and never a font file", async () => {
    const module = new Stand();
    const files = project({ "paper/tables/fit.typ": "A table.", "paper/fonts/Face.otf": "font" });
    const live = new Live(module, files.read, MAIN, clock());
    await live.set("One.\n");
    const tried = 'One.\n#include "tables/fit.typ"\n';
    const trial = await live.tried(tried, 5, tried.length - 1);
    expect(trial.ok).toBe(true);
    expect(trial.absent).toEqual([]);
    expect(trial.pages[0]?.mark).toBe("mark:One.\nA table.\n\n\n");
    // Tried, the file found and given as a source, and tried again: Typst's time is of both.
    expect(files.asked).toEqual(["paper/tables/fit.typ"]);
    expect(module.asked.filter((one) => one.startsWith("try"))).toHaveLength(2);
    expect(module.asked).toContain("text paper/tables/fit.typ");
    expect(trial.ms).toBe(20);
    // The paper does not name the file, and does not read it.
    expect(live.files).toEqual([]);
    expect((await live.set("One.\n")).pages[0]?.mark).toBe("mark:One.\n\n");
    // A file the project does not hold is named, with Typst's words of it, and no page is held.
    const lacking = await live.tried('One.\n#include "tables/none.typ"\n', 5, 33);
    expect(lacking.ok).toBe(false);
    expect(lacking.pages).toEqual([]);
    expect(lacking.absent).toEqual(["paper/tables/none.typ"]);
    expect(lacking.said[0]?.message).toBe("file not found");
    expect(await live.triedDrawn(lacking, 0)).toBeNull();
    // A font file is a paper's by its settings, which a change tried does not touch.
    const font = await live.tried('One.\n#image("fonts/Face.otf")\n', 5, 30);
    expect(font.absent).toEqual(["paper/fonts/Face.otf"]);
    expect(files.asked).not.toContain("paper/fonts/Face.otf");
    expect(module.asked.some((one) => one.startsWith("font"))).toBe(false);
  });

  it("gives a page of a trial only while the module holds that trial, and lets a trial go once", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    await live.set(TEXT);
    const first = await live.tried(WITH, at, at + 7);
    const second = await live.tried(WITH.replace("= Tried", "= Other"), at, at + 7);
    // The module holds the second: the first one's page is no longer to be had.
    expect(await live.triedDrawn(first, 0)).toBeNull();
    expect(await live.triedDrawn(second, 0)).toBe("<svg>= One\nA page.\n= Other\n</svg>");
    await live.untry();
    expect(await live.triedDrawn(second, 0)).toBeNull();
    await live.untry();
    expect(module.asked.filter((one) => one === "untry")).toEqual(["untry"]);
    expect(module.asked.filter((one) => one.startsWith("tried page"))).toEqual(["tried page 0"]);
  });

  it("waits its turn behind a setting, and a setting behind it", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    await live.set(TEXT);
    let release: () => void = () => undefined;
    module.hold = new Promise<void>((resolve) => (release = resolve));
    const setting = live.set(`${TEXT}More.\n`);
    const trying = live.tried(WITH, at, at + 7);
    const after = live.set(TEXT);
    release();
    await setting;
    const trial = await trying;
    await after;
    const order = module.asked.filter((one) => one === "set" || one.startsWith("try"));
    expect(order).toEqual(["set", "set", `try ${MAIN} ${at} ${at + 7}`, "set"]);
    // The trial is of the text it was given, whatever the paper was set from around it.
    expect(trial.pages[0]?.mark).toBe("mark:= One\nA page.\n= Tried\n");
    // The setting after it took the module's pages back to the paper's: the trial's page is
    // still the trial's, for as long as it is held.
    expect(await live.triedDrawn(trial, 0)).toBe("<svg>= One\nA page.\n= Tried\n</svg>");
  });
});

describe("the cells of a table on the pages (release 0.4.1, step 17b)", () => {
  const TEXT = "= One\nA page.\n#figure(\n  table(\n    columns: 3,\n    [a], [b], [c],\n  ),\n)\n";
  const table = TEXT.indexOf("table(");

  it("are asked for the paper's own file, and given as rectangles that name their row and column", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    const set = await live.set(TEXT);
    const drawn = await live.drawn(set.pages, 0);
    const asked = module.asked.length;
    const cells = await live.cells(TEXT.replace("table(", "table(fill: black,"), table);
    expect(cells).toEqual([
      { page: 0, x: 72, y: 100, width: 50, height: 20, column: 0, row: 0, columns: 1, rows: 1 },
      { page: 0, x: 122, y: 100, width: 50, height: 20, column: 1, row: 0, columns: 1, rows: 1 },
      { page: 0, x: 172, y: 100, width: 50, height: 20, column: 2, row: 0, columns: 1, rows: 1 },
    ]);
    // The module was asked for the cells and for nothing else, and the paper is as it was:
    // its pages are its own, and the page drawn is still the page of its text.
    expect(module.asked.slice(asked)).toEqual([`cells ${MAIN} ${table}`]);
    expect(await live.drawn(set.pages, 0)).toBe(drawn);
    expect(module.asked.slice(asked).filter((one) => one === "set")).toEqual([]);
  });

  it("are none where Typst finds no table there, or refuses the text", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    await live.set(TEXT);
    expect(await live.cells(TEXT, table + 1)).toEqual([]);
    expect(await live.cells(`${TEXT}#nosuch()\n`, table)).toEqual([]);
  });

  it("leave a trial that is held as it was, and wait their turn behind a setting", async () => {
    const module = new Stand();
    const live = new Live(module, project({}).read, MAIN, clock());
    await live.set(TEXT);
    const at = TEXT.indexOf("#figure");
    const tried = `${TEXT.slice(0, at)}= Tried\n${TEXT.slice(at)}`;
    const trial = await live.tried(tried, at, at + 7);
    let release: () => void = () => undefined;
    module.hold = new Promise<void>((resolve) => (release = resolve));
    const setting = live.set(TEXT);
    const finding = live.cells(tried, tried.indexOf("table("));
    release();
    await setting;
    expect(await finding).toHaveLength(3);
    const order = module.asked.filter((one) => one === "set" || one.startsWith("cells"));
    expect(order).toEqual(["set", "set", `cells ${MAIN} ${tried.indexOf("table(")}`]);
    // The trial's page is the trial's still.
    const mark = trial.pages[0]?.mark ?? "";
    expect(mark).toContain("= Tried");
    expect(await live.triedDrawn(trial, 0)).toBe(`<svg>${mark.slice("mark:".length)}</svg>`);
  });
});
