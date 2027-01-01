// A change tried on the page (release 0.4.1, step 16a; open decision #437, point 8): a choice
// of **Insert ▾** that is pointed at is drawn on the pages as it would be, the change
// outlined in the accent and brought into view; moving away puts the pages back, with
// nothing set again; nothing is written before the click, which one ⌘Z takes back. The keys
// try a choice as the pointer does. Where the rectangles stand is held on Typst itself
// (`paper/tests/tried.rs`), the time on a paper of thirty pages under Node
// (`paper/js/worker.test.mjs`), and that of ten choices passed over only the last is set, in
// `src/paper/live.svelte.test.ts`.
import type { Locator, Page } from "@playwright/test";
import {
  beginPaper,
  countAsked,
  expect,
  paperBar,
  paperMenu,
  test,
  write,
  ownPaper,
  ownProject,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
const SET = /^Typst 0\.15\.1, set in \d+ ms$/;
/** The accent as a line on a page, which is white in both themes. */
const ACCENT = "rgb(36, 72, 168)";

type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const foot = (page: Page) => page.getByTestId("paper-typst");
const source = (page: Page) => page.getByRole("region", { name: "The paper's source" });
const box = (page: Page) => page.getByRole("textbox", { name: "The paper's source" });
const insert = (page: Page) => paperBar(page).getByRole("button", { name: "Insert ▾" });
const menu = (page: Page) => page.getByRole("menu", { name: "Insert", exact: true });
const item = (page: Page, name: RegExp) => menu(page).getByRole("menuitem", { name });
const choice = (page: Page, name: RegExp) =>
  menu(page).getByRole("menu").getByRole("menuitem", { name });
const activeLine = (page: Page) => source(page).locator(".cm-activeLineGutter");
const view = (page: Page) => page.getByTestId("paper-pages-view");
const sheets = (page: Page) => page.getByTestId("paper-page");
const count = (page: Page) => page.getByTestId("paper-pages");
const words = (page: Page) => page.getByTestId("paper-tried");
const areas = (page: Page) => page.getByTestId("paper-tried-area");

const TRIED = "Tried on page 2, not yet written";
const TABLE = /^output\/returns\.typ\s*written by scripts\/paper\.zeff, line 13$/;
/**
 * A paper of two pages in a few lines of source, its end at the top of the second: what is
 * put in at the end is on the second page, out of view from the top of the first, and the
 * first page is the same page with it and without.
 */
const TEXT = "= Wages\n\n#lorem(120)\n\n#pagebreak()\n\nThe last words of the paper.";
/**
 * A paper whose writing fills its first page and runs on to the second: what is put in near
 * its head moves the lines of the second page, though it does not stand on that page.
 */
const OVER = "= Wages\n\n#lorem(700)\n\nThe last words of the paper.";
const FIGURE =
  '#figure(\n  kind: table,\n  include "../output/returns.typ",\n  caption: [],\n) <tbl-returns>';

/** The text of the source. (These are short: every line is drawn.) */
const shownText = async (page: Page): Promise<string> =>
  (
    await source(page)
      .locator(".cm-content .cm-line")
      .evaluateAll((lines) => lines.map((line) => line.textContent ?? ""))
  ).join("\n");

/** How far down its pages the pane is. */
const scrolled = (page: Page) => view(page).evaluate((pane) => Math.round(pane.scrollTop));

/** The pictures drawn on the pages, by their addresses. */
const pictures = (page: Page) =>
  sheets(page)
    .locator("img")
    .evaluateAll((all) => all.map((one) => (one as HTMLImageElement).src));

/** The tests' own project in Paper, the sample paper's writing put in place of by `text`, the cursor at its end. */
async function longPaper(page: Page, press: Press, text = TEXT): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await ownPaper(page, press);
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper.typ");
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
  // The sample paper's own pages, which are not this writing's.
  await expect
    .poll(async () => (await pictures(page)).filter((one) => one.startsWith("blob:")).length)
    .toBeGreaterThanOrEqual(2);
  const sample = await pictures(page);
  await box(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
  await expect.poll(() => shownText(page)).toBe(text);
  await expect(count(page)).toHaveText("2 pages");
  await expect(foot(page)).toHaveText(SET);
  // Both pages of this writing are drawn, and the pane is at its top. The foot says "set"
  // from the sample's setting on, and the sample's pictures stand until this writing's are
  // drawn: read then, they were taken for the paper's own, and the pages drawn a moment
  // later were other pictures (on GitHub's machine, after release 0.5, step 38).
  await expect
    .poll(async () => {
      const now = await pictures(page);
      return (
        now.length === 2 && now.every((one) => one.startsWith("blob:") && !sample.includes(one))
      );
    })
    .toBe(true);
  expect(await scrolled(page)).toBe(0);
}

/**
 * Point at a choice: with the mouse where the test browser delivers it, and by the event
 * the pointer gives where it does not.
 */
async function pointAt(target: Locator, mouseWorks: boolean): Promise<void> {
  if (mouseWorks) await target.hover();
  else await target.dispatchEvent("pointerenter");
}

/** The line round a rectangle: its colour, and that it has no fill and does not fade in. */
const lineOf = (area: Locator) =>
  area.evaluate((one) => {
    const drawn = getComputedStyle(one, "::after");
    return {
      line: `${drawn.borderTopStyle} ${drawn.borderTopColor}`,
      fill: drawn.backgroundColor,
      own: getComputedStyle(one).backgroundColor,
      fades: `${drawn.animationName} ${drawn.transitionDuration}`,
    };
  });

test.describe("in a paper of the tests' own project", () => {
  // The tests' own project is brought with the sample paper in it, whose script exports a table and a figure.
  test.use({ samplePaper: true });

  test("a table pointed at in Insert is drawn on the page and outlined, moving away puts the page back, and a click writes it for ⌘Z to take back", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    const asked = await countAsked(page);
    await longPaper(page, press);
    const before = {
      pictures: await pictures(page),
      count: await count(page).textContent(),
      foot: await foot(page).textContent(),
      sets: await asked("set"),
      drawn: await asked("page"),
    };
    expect(await asked("try")).toBe(0);

    // Pointed at: the pages as they would be, the table outlined on the last page and
    // brought into view.
    await press(insert(page));
    await pointAt(item(page, /^Table/), mouseWorks);
    await expect(words(page)).toHaveText("");
    await pointAt(choice(page, TABLE), mouseWorks);
    await expect(words(page)).toHaveText(TRIED);
    await expect(areas(page)).toHaveCount(1);
    await expect(areas(page)).toBeInViewport({ ratio: 1 });
    expect(await scrolled(page)).toBeGreaterThan(300);
    const place = await areas(page).boundingBox();
    expect(place?.width).toBeGreaterThan(120);
    expect(place?.height).toBeGreaterThan(120);
    // The accent as a line, with no fill, and there at once.
    expect(await lineOf(areas(page))).toEqual({
      line: `solid ${ACCENT}`,
      fill: "rgba(0, 0, 0, 0)",
      own: "rgba(0, 0, 0, 0)",
      fades: "none 0s",
    });
    // Nothing is written, and the paper was not set: Typst tried the text once, apart.
    expect(await shownText(page)).toBe(TEXT);
    expect(await asked("set")).toBe(before.sets);
    expect(await asked("try")).toBe(1);
    await expect(page.getByTestId("shown-file")).toHaveText("paper.typ saved");

    // The pointer moved away, the menu still open: the pages as they were, picture for
    // picture, the pane where it was, and nothing set again.
    if (mouseWorks) await page.mouse.move(380, 640);
    else await menu(page).dispatchEvent("pointerleave");
    await expect(areas(page)).toHaveCount(0);
    await expect(words(page)).toHaveText("");
    await expect.poll(() => scrolled(page)).toBe(0);
    await expect(menu(page)).toBeVisible();
    expect(await pictures(page)).toEqual(before.pictures);
    await expect(count(page)).toHaveText(before.count ?? "");
    await expect(foot(page)).toHaveText(before.foot ?? "");
    expect(await asked("set")).toBe(before.sets);
    expect(await asked("page")).toBe(before.drawn);
    expect(await shownText(page)).toBe(TEXT);

    // Pointed at again and clicked: the text is written, the page that was tried is the
    // page of the paper, with no page drawn again, and the pane stays at the table.
    await pointAt(item(page, /^Table/), mouseWorks);
    await pointAt(choice(page, TABLE), mouseWorks);
    await expect(words(page)).toHaveText(TRIED);
    await expect(areas(page)).toHaveCount(1);
    const tried = await pictures(page);
    await press(choice(page, TABLE));
    await expect(menu(page)).toHaveCount(0);
    await expect.poll(() => shownText(page)).toBe(`${TEXT}\n\n${FIGURE}`);
    // It is a trial no more: no words, and no line.
    await expect(words(page)).toHaveText("");
    await expect(areas(page)).toHaveCount(0);
    await expect.poll(() => asked("set")).toBe(before.sets + 1);
    await expect(foot(page)).toHaveText(SET);
    await expect(page.getByTestId("paper-length")).toContainText("1 table");
    expect(await pictures(page)).toEqual(tried);
    expect(await asked("page")).toBe(before.drawn);
    expect(await scrolled(page)).toBeGreaterThan(300);
    await expect(box(page)).toBeFocused();

    // One ⌘Z takes it back: the click was one edit, and the trials before it were none.
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => shownText(page)).toBe(TEXT);
    await expect(page.getByTestId("paper-length")).not.toContainText("table");
    await expect.poll(() => asked("set")).toBe(before.sets + 2);
  });

  test("a menu opened from the keyboard under a pointer at rest is the keys' alone, until the pointer moves", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.skip(!mouseWorks, "this test browser does not deliver the mouse where it is aimed");
    test.slow();
    // A browser tells an item that opens under a pointer at rest that the pointer came. The
    // list the keys were in closed by it (on GitHub's machine, in WebKit, at release 0.5,
    // step 40, where the pointer lay still from the press before).
    await longPaper(page, press);
    await press(insert(page));
    const equation = (await item(page, /^Equation/).boundingBox())!;
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
    const [x, y] = [equation.x + equation.width / 2, equation.y + equation.height / 2];
    await page.mouse.move(x - 4, y);
    await page.mouse.move(x, y);
    await insert(page).focus();
    await page.keyboard.press("Enter");
    await expect(item(page, /^Heading/)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await expect(choice(page, /^1 row by 1 column$/)).toBeFocused();
    // (Long enough for the browser's word of it to have come.)
    await page.waitForTimeout(400);
    await expect(choice(page, /^1 row by 1 column$/)).toBeFocused();
    await expect(page.getByTestId("insert-size")).toContainText("1");
    // The hand moves, on the same item: now it is pointed at, and the list beside closes.
    await page.mouse.move(x + 3, y);
    await expect(choice(page, /^1 row by 1 column$/)).toHaveCount(0);
    await expect(words(page)).toHaveText(TRIED);
  });

  test("the keys try a choice as the pointer does, and Escape puts the page back", async ({
    page,
    press,
  }) => {
    test.slow();
    const asked = await countAsked(page);
    await longPaper(page, press);
    const sets = await asked("set");
    // Opened from the keyboard, the keys are at Heading, which is tried.
    await insert(page).focus();
    await page.keyboard.press("Enter");
    await expect(item(page, /^Heading/)).toBeFocused();
    await expect(words(page)).toHaveText(TRIED);
    await expect(areas(page)).toHaveCount(1);
    await expect(areas(page)).toBeInViewport({ ratio: 1 });
    const heading = await areas(page).boundingBox();
    // An item with a list of its own is not tried itself: the pages go back, and the pane
    // stays where the change would be.
    await page.keyboard.press("ArrowDown");
    await expect(item(page, /^Table/)).toBeFocused();
    await expect(words(page)).toHaveText("");
    await expect(areas(page)).toHaveCount(0);
    expect(await scrolled(page)).toBeGreaterThan(300);
    // Its first size, once the keys are in its list: a table of one row under its heading
    // (release 0.4.1, step 17a; `paper-table.spec.ts` has the grid's keys).
    await page.keyboard.press("ArrowRight");
    await expect(choice(page, /^1 row by 1 column$/)).toBeFocused();
    await expect(words(page)).toHaveText(TRIED);
    await expect(areas(page)).toHaveCount(1);
    // Down the grid's eight rows, and on to the table a script exports.
    for (let row = 0; row < 8; row += 1) await page.keyboard.press("ArrowDown");
    await expect(choice(page, TABLE)).toBeFocused();
    await expect(words(page)).toHaveText(TRIED);
    await expect(areas(page)).toHaveCount(1);
    // Its outline takes the place of the last size's, which was a few lines high.
    await expect
      .poll(async () => (await areas(page).boundingBox())?.height ?? 0)
      .toBeGreaterThan((heading?.height ?? 0) * 3);
    await page.keyboard.press("ArrowLeft");
    await expect(item(page, /^Table/)).toBeFocused();
    await expect(areas(page)).toHaveCount(0);
    // A footnote: its mark in the line, and its number at the foot of the page. (Figure,
    // Equation, Numbered equation and Symbol are passed on the way.)
    for (let count = 0; count < 5; count += 1) await page.keyboard.press("ArrowDown");
    await expect(item(page, /^Footnote/)).toBeFocused();
    await expect(words(page)).toHaveText(TRIED);
    await expect(areas(page)).toHaveCount(2);
    // Escape: the menu closed, the pages and the pane as they were, the button focused.
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
    await expect(words(page)).toHaveText("");
    await expect(areas(page)).toHaveCount(0);
    await expect.poll(() => scrolled(page)).toBe(0);
    await expect(insert(page)).toBeFocused();
    expect(await shownText(page)).toBe(TEXT);
    expect(await asked("set")).toBe(sets);
    // Enter on a choice the keys are at writes it, as a click does.
    await page.keyboard.press("Enter");
    await expect(words(page)).toHaveText(TRIED);
    await page.keyboard.press("Enter");
    await expect(menu(page)).toHaveCount(0);
    await expect.poll(() => shownText(page)).toBe(`${TEXT}\n\n= Heading`);
    await expect(words(page)).toHaveText("");
    await expect(areas(page)).toHaveCount(0);
    await expect.poll(() => asked("set")).toBe(sets + 1);
  });

  test("of many choices passed over at once only the last is tried, and a choice that is not tried puts the pages back", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    const asked = await countAsked(page);
    await longPaper(page, press);
    await press(insert(page));
    // The pointer over a heading and a footnote, five times each, with no rest on any.
    await menu(page).evaluate((list) => {
      const items = [...list.querySelectorAll<HTMLElement>(':scope > [role="menuitem"]')];
      const named = (name: string) =>
        items.find((one) => (one.textContent ?? "").trim().startsWith(name));
      for (let turn = 0; turn < 5; turn += 1) {
        named("Heading")?.dispatchEvent(new PointerEvent("pointerenter"));
        named("Footnote")?.dispatchEvent(new PointerEvent("pointerenter"));
      }
    });
    await expect(words(page)).toHaveText(TRIED);
    await expect(areas(page)).toHaveCount(2);
    expect(await asked("try")).toBe(1);
    // Symbol opens the symbols and writes nothing itself, so it is not tried: pointed at, it
    // puts the pages back. (An equation is tried from release 0.4.1, step 16b.)
    await pointAt(item(page, /^Symbol/), mouseWorks);
    await expect(words(page)).toHaveText("");
    await expect(areas(page)).toHaveCount(0);
    await pointAt(item(page, /^Equation/), mouseWorks);
    await expect(words(page)).toHaveText(TRIED);
    await expect(areas(page)).toHaveCount(1);
    // A press outside the menu closes it: the pages and the pane are as they were.
    await pointAt(item(page, /^Heading/), mouseWorks);
    await expect(areas(page)).toHaveCount(1);
    const pane = await view(page).boundingBox();
    if (pane === null) throw new Error("the pages have no place on the screen");
    if (mouseWorks) {
      await page.mouse.click(pane.x + pane.width / 2, pane.y + pane.height / 2);
      await expect(menu(page)).toHaveCount(0);
      await expect(areas(page)).toHaveCount(0);
      await expect.poll(() => scrolled(page)).toBe(0);
    }
    expect(await shownText(page)).toBe(TEXT);
  });

  test("a page the change moves without standing on it is drawn as it would be too, for each choice in its turn", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    const asked = await countAsked(page);
    await longPaper(page, press, OVER);
    // The cursor at the end of the paper's first line, its heading.
    await page.keyboard.press("ControlOrMeta+Home");
    await page.keyboard.press("End");
    const before = await pictures(page);
    const sets = await asked("set");
    /** The second page is drawn, and by none of these pictures. */
    const secondIsNew = (...old: (string | undefined)[]) =>
      expect
        .poll(async () => {
          const now = await pictures(page);
          const second = now[1] ?? "";
          return now.length === 2 && second.startsWith("blob:") && !old.includes(second);
        })
        .toBe(true);

    // A heading under the first: it stands on the first page, and the lines of the second
    // are moved down by it.
    await press(insert(page));
    await pointAt(item(page, /^Heading/), mouseWorks);
    await expect(words(page)).toHaveText("Tried on page 1, not yet written");
    await expect(areas(page)).toHaveCount(1);
    await secondIsNew(before[1]);
    const heading = await pictures(page);
    expect(heading[0]).not.toBe(before[0]);
    // A footnote: its mark and its words are on the first page, and the second page is
    // neither the paper's own nor the one the heading made.
    await pointAt(item(page, /^Footnote/), mouseWorks);
    await expect(areas(page)).toHaveCount(2);
    await expect(words(page)).toHaveText("Tried on page 1, not yet written");
    await secondIsNew(before[1], heading[1]);
    // Each page of each trial was drawn once, and the paper was not set.
    expect(await asked("tried-page")).toBe(4);
    expect(await asked("try")).toBe(2);
    expect(await asked("set")).toBe(sets);
    // Moved away: both pages are the paper's own pictures again.
    if (mouseWorks) await page.mouse.move(380, 640);
    else await menu(page).dispatchEvent("pointerleave");
    await expect(areas(page)).toHaveCount(0);
    await expect.poll(() => pictures(page)).toEqual(before);
    expect(await asked("set")).toBe(sets);
    expect(await shownText(page)).toBe(OVER);

    // A press on a page while a change is tried on it (the menu opened by the keys, the
    // pointer never in it) closes the menu and leads nowhere in the source: the page it fell
    // on is gone by the time the press is heard. The next press at the same point is asked
    // of Typst, as a press on a page always was.
    if (mouseWorks) {
      const pane = await view(page).boundingBox();
      if (pane === null) throw new Error("the pages have no place on the screen");
      const at = { x: pane.x + pane.width / 2, y: pane.y + 300 };
      const clicks = await asked("click");
      await page.keyboard.press("Escape");
      await expect(menu(page)).toHaveCount(0);
      await expect(insert(page)).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(item(page, /^Heading/)).toBeFocused();
      await expect(areas(page)).toHaveCount(1);
      await page.mouse.click(at.x, at.y);
      await expect(menu(page)).toHaveCount(0);
      await expect(areas(page)).toHaveCount(0);
      await expect(activeLine(page)).toHaveText("1");
      await page.mouse.click(at.x, at.y);
      await expect.poll(() => asked("click")).toBe(clicks + 1);
      // Typst is asked one thing at a time, in the order asked: once a trial asked after
      // both presses has come, both have been heard, and only the second was asked of it.
      await box(page).focus();
      await page.keyboard.press("ControlOrMeta+Home");
      await page.keyboard.press("End");
      await press(insert(page));
      await pointAt(item(page, /^Heading/), mouseWorks);
      await expect(areas(page)).toHaveCount(1);
      expect(await asked("click")).toBe(clicks + 1);
    }
  });

  test("the line round a change is the same cobalt in the dark theme, on the page's white", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    await longPaper(page, press);
    await press(page.getByRole("switch", { name: "Dark" }));
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await press(insert(page));
    await pointAt(item(page, /^Heading/), mouseWorks);
    await expect(areas(page)).toHaveCount(1);
    expect((await lineOf(areas(page))).line).toBe(`solid ${ACCENT}`);
    expect(
      await sheets(page)
        .last()
        .evaluate((sheet) => getComputedStyle(sheet).backgroundColor),
    ).toBe("rgb(255, 255, 255)");
  });
});

test.describe("with a table no run has written yet", () => {
  /** A script that writes a table for a paper, from the wages that ship with Zeff. */
  const SCRIPT = [
    "let w = dataset(wages).where(year == 2019)",
    "let m = w.reg(wage ~ educ, se: robust)",
    'report([m]).export("output/fit.typ")',
    "",
  ].join("\n");
  const FIT = /^output\/fit\.typ\s*written by scripts\/main\.zeff, line 3$/;

  test("a change that needs a file not yet written says which script to run, and is tried once the script has run", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    await ownProject(page, press);
    await expect(page.getByRole("status")).toHaveText(READY);
    await write(page, SCRIPT);
    await expect(page.getByText("saving")).toHaveCount(0);
    await press(places(page).getByRole("button", { name: "Paper" }));
    await beginPaper(page, press);
    await page.getByRole("textbox", { name: "The new paper's name" }).press("Enter");
    await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper.typ");
    await box(page).focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText("= Wages\n\nA paragraph of the paper.");
    await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
    await expect(count(page)).toHaveText("1 page");
    await expect
      .poll(async () => (await pictures(page)).filter((one) => one.startsWith("blob:")).length)
      .toBe(1);
    const before = await pictures(page);

    await press(insert(page));
    await pointAt(item(page, /^Table/), mouseWorks);
    await pointAt(choice(page, FIT), mouseWorks);
    await expect(words(page)).toHaveText(
      "This cannot be tried yet. Run scripts/main.zeff to make output/fit.typ.",
    );
    // The pages are the paper's own, with no line on them, and nothing is written.
    await expect(areas(page)).toHaveCount(0);
    expect(await pictures(page)).toEqual(before);
    await expect(count(page)).toHaveText("1 page");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
    await expect(words(page)).toHaveText("");
    expect(await shownText(page)).toBe("= Wages\n\nA paragraph of the paper.");

    // The script run from Script, and back in Paper the table is tried.
    await press(places(page).getByRole("button", { name: "Script" }));
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
    await press(places(page).getByRole("button", { name: "Paper" }));
    await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
    await box(page).focus();
    await press(insert(page));
    await pointAt(item(page, /^Table/), mouseWorks);
    await pointAt(choice(page, FIT), mouseWorks);
    await expect(words(page)).toHaveText("Tried on page 1, not yet written");
    await expect(areas(page)).toHaveCount(1);
    expect((await areas(page).boundingBox())?.height).toBeGreaterThan(60);
    expect(await shownText(page)).toBe("= Wages\n\nA paragraph of the paper.");
  });
});
