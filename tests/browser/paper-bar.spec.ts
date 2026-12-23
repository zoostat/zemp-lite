// The bar over a paper's source (release 0.4, step 22; open decision #303): **Insert ▾**
// writes a heading, a table or a figure a script exports, an equation, a footnote, a citation
// or a cross-reference, each taken back by ⌘Z; the length of the writing is said as one types,
// in the line at the window's foot from release 0.4.1, step 14 (#403, point 5); **Show in
// page** (⌘J) marks where the cursor's text is set, and ⌘J on the page goes back; **Find**
// searches and replaces; **Wrap long lines**, in **View ▾**, is kept with the settings. What
// Insert writes, and the words counted, are held in `src/paper/bar.test.ts`. The two menus
// and the bar of Typst's problems are held in `paper-bars.spec.ts`.
import type { Locator, Page } from "@playwright/test";
import { expect, paperBar, paperChoose, paperMenu, paperTicked, test } from "./support";

// The Scratch project is given its sample paper, whose script exports a table and a figure.
test.use({ samplePaper: true });

const READY = "engine Zeff 0.10.0 ready";
const SET = /^Typst 0\.15\.1 · set in \d+ ms$/;

type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const foot = (page: Page) => page.getByTestId("paper-typst");
const source = (page: Page) => page.getByRole("region", { name: "The paper's source" });
const box = (page: Page) => page.getByRole("textbox", { name: "The paper's source" });
const tools = (page: Page) => paperBar(page);
const tool = (page: Page, name: string) => tools(page).getByRole("button", { name, exact: true });
const insert = (page: Page) => tools(page).getByRole("button", { name: "Insert ▾" });
const menu = (page: Page) => page.getByRole("menu", { name: "Insert", exact: true });
const length = (page: Page) => page.getByTestId("paper-length");
const shown = (page: Page) => page.getByTestId("paper-shown");
const pagesView = (page: Page) => page.getByTestId("paper-pages-view");
const written = (page: Page) => source(page).locator(".cm-zemp-written");
const activeLine = (page: Page) => source(page).locator(".cm-activeLineGutter");

/** The Scratch project, in Paper with its sample paper set. */
async function sample(page: Page, press: Press): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper.typ");
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
}

/** Replace all of the writing by `text`, as typing would, and wait for it to be set. */
async function typed(page: Page, text: string): Promise<void> {
  await box(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
  await expect.poll(() => shownText(page)).toBe(text.replace(/\n$/, "\n"));
}

/** The text of the source. (These are short: every line is drawn.) */
const shownText = async (page: Page): Promise<string> =>
  (
    await source(page)
      .locator(".cm-content .cm-line")
      .evaluateAll((lines) => lines.map((line) => line.textContent ?? ""))
  ).join("\n");

/**
 * The cursor at the start of line `line`, then `right` characters along it: the line is
 * pressed at its start (the arrow keys would step through the lines as they wrap on screen).
 */
async function cursorAt(page: Page, line: number, right: number): Promise<void> {
  await source(page)
    .locator(".cm-content .cm-line")
    .nth(line - 1)
    .click({ position: { x: 1, y: 4 } });
  await expect(activeLine(page)).toHaveText(String(line));
  for (let count = 0; count < right; count += 1) await page.keyboard.press("ArrowRight");
}

/** Choose an item of Insert, and of its own list where it has one. */
async function choose(page: Page, press: Press, item: RegExp, choice?: RegExp): Promise<void> {
  await press(insert(page));
  await press(menu(page).getByRole("menuitem", { name: item }));
  if (choice !== undefined) {
    await press(menu(page).getByRole("menu").getByRole("menuitem", { name: choice }));
  }
  await expect(menu(page)).toHaveCount(0);
}

const TEXT = "= Wages\n\nA paragraph of words.\n\n#figure(table[A]) <tbl-a>";
/** At the end of the paragraph's words, before its full stop. */
const BEFORE_STOP = "A paragraph of words".length;

test("Insert writes each of its items where the cursor is, shaded a moment, and ⌘Z takes each back", async ({
  page,
  press,
}) => {
  test.slow();
  await sample(page, press);
  await typed(page, TEXT);
  const after = (block: string) =>
    TEXT.replace("words.\n\n#figure", `words.\n\n${block}\n\n#figure`);
  const inline = (piece: string) => TEXT.replace("words.", `words${piece}.`);
  const items: [RegExp, RegExp | undefined, string][] = [
    [/^Heading/, undefined, after("= Heading")],
    [
      /^Table/,
      /^output\/returns\.typ\s*written by scripts\/paper\.zeff, line 13$/,
      after(
        '#figure(\n  kind: table,\n  include "../output/returns.typ",\n  caption: [],\n) <tbl-returns>',
      ),
    ],
    [
      /^Figure/,
      /^output\/schooling\.svg\s*written by scripts\/paper\.zeff, line 23$/,
      after(
        '#figure(\n  image("../output/schooling.svg", width: 80%),\n  caption: [],\n) <fig-schooling>',
      ),
    ],
    // In a sentence an equation is written in the line, its x chosen to be typed over
    // (release 0.4.1, step 16b; `paper-math.spec.ts` has it on a line of its own).
    [/^Equation/, undefined, inline(" $x$")],
    [/^Footnote/, undefined, inline("#footnote[]")],
    [/^Citation/, /^mincer1974\s*Mincer \(1974\)$/, inline(" @mincer1974")],
    // A table's label is listed with the number Typst gave it (release 0.4.1, step 17a).
    [/^Cross-reference/, /^tbl-a\s*Table 1$/, inline(" @tbl-a")],
  ];
  for (const [item, choice, expected] of items) {
    await cursorAt(page, 3, BEFORE_STOP);
    await choose(page, press, item, choice);
    await expect.poll(() => shownText(page)).toBe(expected);
    // What was written is shaded, and then not; the editor has the focus.
    await expect(box(page)).toBeFocused();
    await expect(written(page)).toHaveCount(0, { timeout: 5_000 });
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => shownText(page)).toBe(TEXT);
  }

  // A heading's words are chosen, to be typed over; a table's caption waits for its words.
  await cursorAt(page, 3, BEFORE_STOP);
  await choose(page, press, /^Heading/);
  await expect(written(page)).toHaveCount(1);
  await page.keyboard.type("Results");
  await expect.poll(() => shownText(page)).toBe(after("= Results"));
  await cursorAt(page, 1, 0);
  await choose(page, press, /^Table/, /^output\/returns\.typ/);
  await page.keyboard.type("Returns to schooling.");
  await expect.poll(() => shownText(page)).toContain("  caption: [Returns to schooling.],\n");
  // The table is set on the page: the paper has two tables now, and a table's cells are no
  // words of it.
  await expect(length(page)).toHaveText("9 words · 2 tables", { timeout: 30_000 });
});

test("Insert says why an item cannot be chosen: no table exported, no file of references, no label", async ({
  page,
  press,
}) => {
  await sample(page, press);
  await typed(page, "Text.\n");
  await press(insert(page));
  const cross = menu(page).getByRole("menuitem", { name: /^Cross-reference/ });
  await expect(cross).toHaveAttribute("aria-disabled", "true");
  await expect(cross).toHaveAttribute("title", "The paper has no label yet, as <tbl-main>");
  // The others are there to choose; Escape closes the menu, and Insert has the focus again.
  for (const name of [/^Table/, /^Figure/, /^Citation/]) {
    await expect(menu(page).getByRole("menuitem", { name })).toHaveAttribute(
      "aria-disabled",
      "false",
    );
  }
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(insert(page)).toBeFocused();
  // By the keyboard: → opens an item's own list, ← closes it, Enter chooses.
  await box(page).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await press(insert(page));
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await expect(menu(page).getByRole("menu", { name: "Table" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(menu(page).getByRole("menu")).toHaveCount(0);
  await expect(menu(page).getByRole("menuitem", { name: /^Table/ })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect.poll(() => shownText(page)).toBe("Text.\n\n= Heading");
});

test("the length of the writing is said as one types, with the tables and figures Typst numbered", async ({
  page,
  press,
}) => {
  await sample(page, press);
  await expect(length(page)).toHaveText("130 words · 1 table · 1 figure");
  await expect(length(page)).toHaveAttribute(
    "title",
    "The text of the paper: headings, paragraphs and captions. The code, the equations and the tables are not counted. Its table and figure from scripts/paper.zeff",
  );
  await box(page).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("Three more words.");
  await expect(length(page)).toHaveText("133 words · 1 table · 1 figure");
  // A comment is not counted.
  await page.keyboard.type(" // and these are not");
  await expect(length(page)).toHaveText("133 words · 1 table · 1 figure");
  await typed(page, "One word\n");
  await expect(length(page)).toHaveText("2 words", { timeout: 30_000 });
  // The length is the writing's, whichever of the paper's files is shown; Insert writes in
  // the writing alone, and Find finds in each.
  await paperChoose(page, press, "Paper", "Settings");
  await expect(length(page)).toHaveText("2 words");
  await expect(insert(page)).toHaveCount(0);
  await expect(tool(page, "Find")).toBeVisible();
});

test("Show in page (⌘J) marks where the cursor's text is set on the page, and ⌘J on the page goes back", async ({
  page,
  press,
}) => {
  test.slow();
  await sample(page, press);
  const button = tool(page, "Show in page");
  await expect(button).toHaveAttribute(
    "title",
    /^Show where the cursor's text is set on the page \((⌘J|Ctrl J)\)$/,
  );
  // The paragraph at line 8 is set on the first page, under the Introduction's heading.
  await cursorAt(page, 8, 2);
  await press(button);
  await expect(shown(page)).toHaveCount(1);
  const first = page.getByTestId("paper-page").first();
  await expect(first.getByTestId("paper-shown")).toHaveCount(1);
  const mark = await shown(page).evaluate((node) => (node as HTMLElement).offsetTop);
  const sheet = await first.evaluate((node) => (node as HTMLElement).offsetHeight);
  expect(mark).toBeGreaterThan(sheet * 0.25);
  expect(mark).toBeLessThan(sheet * 0.6);
  await expect(pagesView(page)).toBeFocused();
  await expect(shown(page)).toHaveCount(0, { timeout: 5_000 });
  // ⌘J on the page: back to the source, its cursor where it was.
  await page.keyboard.press("ControlOrMeta+j");
  await expect(box(page)).toBeFocused();
  await expect(activeLine(page)).toHaveText("8");
  // ⌘J in the source does what the button does: the heading of the second page.
  const second = await shownText(page).then((text) => text.split("\n").indexOf("= The estimates"));
  expect(second).toBeGreaterThan(0);
  await cursorAt(page, second + 1, 3);
  await page.keyboard.press("ControlOrMeta+j");
  await expect(shown(page)).toHaveCount(1);
  await expect(pagesView(page)).toBeFocused();
});

test("Find searches the source and replaces in it, from the bar or by ⌘F", async ({
  page,
  press,
}) => {
  await sample(page, press);
  await typed(page, "Wages rise. Wages fall.\n");
  await press(tool(page, "Find"));
  const find = source(page).getByRole("textbox", { name: "Find" });
  await expect(find).toBeFocused();
  await find.fill("Wages");
  await source(page).getByRole("textbox", { name: "Replace" }).fill("Pay");
  await press(source(page).getByRole("button", { name: "Replace all" }));
  await expect.poll(() => shownText(page)).toBe("Pay rise. Pay fall.\n");
  // (WebKit gives a pressed button no focus: Escape is pressed in the field.)
  await find.focus();
  await page.keyboard.press("Escape");
  await expect(find).toHaveCount(0);
  await box(page).focus();
  await page.keyboard.press("ControlOrMeta+f");
  await expect(source(page).getByRole("textbox", { name: "Find" })).toBeFocused();
});

test("Wrap long lines is kept with the settings: off, a long line runs on and the source scrolls sideways", async ({
  page,
  press,
}) => {
  test.slow();
  await sample(page, press);
  const wrapped = () => paperTicked(page, press, "View", "Wrap long lines");
  const wrap = () => paperChoose(page, press, "View", "Wrap long lines");
  const content = source(page).locator(".cm-content");
  const scroller = source(page).locator(".cm-scroller");
  const sideways = () => scroller.evaluate((node) => node.scrollWidth > node.clientWidth + 1);
  const toggle = page.getByRole("switch", { name: "Wrap a paper's long lines" });
  const kept = () => page.evaluate(() => localStorage.getItem("zemp-paper-wrap"));
  expect(await wrapped()).toBe(true);
  await expect(content).toHaveClass(/cm-lineWrapping/);
  expect(await sideways()).toBe(false);
  await wrap();
  expect(await wrapped()).toBe(false);
  await expect(content).not.toHaveClass(/cm-lineWrapping/);
  expect(await sideways()).toBe(true);
  expect(await kept()).toBe("one-line");
  // The same choice in Settings, under Editing: switched on there, the source wraps again.
  await press(places(page).getByRole("button", { name: "Settings" }));
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await press(toggle);
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  expect(await kept()).toBe("wrap");
  await press(places(page).getByRole("button", { name: "Paper" }));
  expect(await wrapped()).toBe(true);
  await expect(content).toHaveClass(/cm-lineWrapping/);
  // Off again, and kept after a reload. (The paper's own file is not needed for this: the
  // choice is kept with the settings, and Settings shows it.)
  await wrap();
  expect(await wrapped()).toBe(false);
  await page.reload();
  const scratchRow = page.getByRole("button", { name: /^Scratch project/ });
  const status = page.getByRole("status").filter({ hasText: READY });
  await expect(scratchRow.or(status).first()).toBeVisible();
  if (await scratchRow.isVisible()) await press(scratchRow);
  await expect(page.getByRole("status")).toHaveText(READY);
  expect(await kept()).toBe("one-line");
  await press(places(page).getByRole("button", { name: "Settings" }));
  await expect(toggle).toHaveAttribute("aria-checked", "false");
});
