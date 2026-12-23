// A table typed in the paper (release 0.4.1, step 17a; open decision #437, revamped, point
// 6): **Table** of Insert opens a grid of up to eight rows by six columns, the rows counted
// under a row of headings, over the tables a script exports. A size pointed at is said and
// tried on the page; a click writes a Typst table in a figure, with Zeff's three lines, a
// caption and the label `<tbl-1>`, the cursor in its first heading; and Cross-reference lists
// the table by the number Typst gives it, counted with a script's tables in the order they
// stand. The text each size writes is held in `src/paper/tables/typed.test.ts`, and that
// Typst sets every one of the 48 in `paper/js/tables.test.mjs`.
import type { Locator, Page } from "@playwright/test";
import { beginPaper, countAsked, expect, paperBar, paperMenu, test } from "./support";

const READY = "engine Zeff 0.10.0 ready";
const SET = /^Typst 0\.15\.1 · set in \d+ ms$/;

type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const foot = (page: Page) => page.getByTestId("paper-typst");
const source = (page: Page) => page.getByRole("region", { name: "The paper's source" });
const box = (page: Page) => page.getByRole("textbox", { name: "The paper's source" });
const lineOf = (page: Page, line: number) =>
  source(page)
    .locator(".cm-content .cm-line")
    .nth(line - 1);
const activeLine = (page: Page) => source(page).locator(".cm-activeLineGutter");
const insert = (page: Page) => paperBar(page).getByRole("button", { name: "Insert ▾" });
const menu = (page: Page) => page.getByRole("menu", { name: "Insert", exact: true });
const item = (page: Page, name: RegExp) => menu(page).getByRole("menuitem", { name });
/** Table's own list, beside the menu: its grid, and the tables a script exports. */
const table = (page: Page) => menu(page).getByRole("menu", { name: "Table" });
const size = (page: Page, name: string) => table(page).getByRole("menuitem", { name, exact: true });
const said = (page: Page) => table(page).getByTestId("insert-size");
const marked = (page: Page) => table(page).locator("button.size.in");
const tried = (page: Page) => page.getByTestId("paper-tried");
const areas = (page: Page) => page.getByTestId("paper-tried-area");
const length = (page: Page) => page.getByTestId("paper-length");
const shaded = (page: Page) => source(page).locator(".cm-zemp-written");

const FROM_SCRIPT = /^output\/returns\.typ\s*written by scripts\/paper\.zeff, line 13$/;
const TRIED = "Tried on page 1, not yet written";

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

/** The text of the source. (These are short: every line is drawn.) */
const shownText = async (page: Page): Promise<string> =>
  (
    await source(page)
      .locator(".cm-content .cm-line")
      .evaluateAll((lines) => lines.map((line) => line.textContent ?? ""))
  ).join("\n");

/** Replace all of the writing by `text`, as typing would. */
async function typed(page: Page, text: string): Promise<void> {
  await box(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
  await expect.poll(() => shownText(page)).toBe(text);
}

/**
 * The cursor at the start of line `line`, then `right` characters along it: the line is
 * pressed at its start (the arrow keys would step through the lines as they wrap on screen).
 */
async function cursorAt(page: Page, line: number, right: number): Promise<void> {
  await lineOf(page, line).click({ position: { x: 1, y: 4 } });
  await expect(activeLine(page)).toHaveText(String(line));
  for (let count = 0; count < right; count += 1) await page.keyboard.press("ArrowRight");
}

/**
 * Point at a choice: with the mouse where the test browser delivers it, and by the event
 * the pointer gives where it does not.
 */
async function pointAt(target: Locator, mouseWorks: boolean): Promise<void> {
  if (mouseWorks) await target.hover();
  else await target.dispatchEvent("pointerenter");
}

/** Insert opened, and Table's list beside it. */
async function openTable(page: Page, press: Press, mouseWorks: boolean): Promise<void> {
  await press(insert(page));
  await pointAt(item(page, /^Table/), mouseWorks);
  await expect(table(page)).toBeVisible();
}

/** A paper of a heading and two paragraphs, on one page. */
const TEXT = "= Wages\n\nA paragraph of words.\n\nThe last words of the paper.";
/** The line of the first paragraph, and the end of its words, before its full stop. */
const PARAGRAPH = 3;
const BEFORE_STOP = "A paragraph of words".length;
const after = (block: string) => TEXT.replace("words.\n\n", `words.\n\n${block}\n\n`);

/** A table of two rows under its headings, by three columns, as a click writes it. */
const TWO_BY_THREE = [
  "#figure(",
  "  table(",
  "    columns: 3,",
  "    align: (left, right, right),",
  "    stroke: none,",
  "    table.hline(stroke: 0.8pt),",
  "    table.header([], [], []),",
  "    table.hline(stroke: 0.5pt),",
  "    [], [], [],",
  "    [], [], [],",
  "    table.hline(stroke: 0.8pt),",
  "  ),",
  "  caption: [Write the caption here.],",
  ") <tbl-1>",
].join("\n");
/** One of two rows by two columns, with its label. */
const twoByTwo = (label: string) =>
  [
    "#figure(",
    "  table(",
    "    columns: 2,",
    "    align: (left, right),",
    "    stroke: none,",
    "    table.hline(stroke: 0.8pt),",
    "    table.header([], []),",
    "    table.hline(stroke: 0.5pt),",
    "    [], [],",
    "    [], [],",
    "    table.hline(stroke: 0.8pt),",
    "  ),",
    "  caption: [Write the caption here.],",
    `) <${label}>`,
  ].join("\n");

test.describe("in the sample project", () => {
  // The Scratch project is given its sample paper, whose script exports a table.
  test.use({ samplePaper: true });

  test("Table opens a grid of 48 sizes over the tables of a script; a size pointed at is said and tried on the page, and nothing is written before the click", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    const asked = await countAsked(page);
    await sample(page, press);
    await typed(page, TEXT);
    await expect(foot(page)).toHaveText(SET);
    await cursorAt(page, PARAGRAPH, BEFORE_STOP);
    const sets = await asked("set");

    // The item opens a list of its own, and is not tried itself.
    await press(insert(page));
    await expect(item(page, /^Table/)).toHaveAttribute("aria-haspopup", "menu");
    await expect(item(page, /^Table/)).toHaveAttribute("aria-disabled", "false");
    await pointAt(item(page, /^Table/), mouseWorks);
    await expect(table(page)).toBeVisible();
    await expect(item(page, /^Table/)).toHaveAttribute("aria-expanded", "true");
    await expect(tried(page)).toHaveText("");
    // The grid: eight rows of six boxes, each named by its size, none marked yet.
    await expect(table(page).locator("button.size")).toHaveCount(48);
    await expect(size(page, "1 row by 1 column")).toBeVisible();
    await expect(size(page, "8 rows by 6 columns")).toBeVisible();
    await expect(table(page).locator(".head")).toHaveText("Headings, then point at a size");
    await expect(marked(page)).toHaveCount(0);
    // Under it, the tables a script exports, as before.
    await expect(table(page).getByRole("group", { name: "From a script" })).toBeVisible();
    await expect(table(page).locator(".headed")).toHaveText("From a script");
    await expect(table(page).getByRole("menuitem", { name: FROM_SCRIPT })).toBeVisible();

    // Pointed at, a size is said, the boxes up to it are marked, and the page is drawn with
    // the table on it, in one outline.
    await pointAt(size(page, "3 rows by 4 columns"), mouseWorks);
    await expect(said(page)).toHaveText("3 rows, 4 columns");
    await expect(table(page).locator(".head")).toHaveText("Headings, then 3 rows, 4 columns");
    await expect(marked(page)).toHaveCount(12);
    await expect(tried(page)).toHaveText(TRIED);
    await expect(areas(page)).toHaveCount(1);
    await expect(areas(page)).toBeInViewport({ ratio: 1 });
    const three = await areas(page).boundingBox();
    // A larger one: said, marked and tried in its turn, and taller on the page.
    await pointAt(size(page, "8 rows by 6 columns"), mouseWorks);
    await expect(said(page)).toHaveText("8 rows, 6 columns");
    await expect(marked(page)).toHaveCount(48);
    await expect(tried(page)).toHaveText(TRIED);
    await expect
      .poll(async () => (await areas(page).boundingBox())?.height ?? 0)
      .toBeGreaterThan((three?.height ?? 0) + 30);
    // The least: one row under its heading, in the singular.
    await pointAt(size(page, "1 row by 1 column"), mouseWorks);
    await expect(said(page)).toHaveText("1 row, 1 column");
    await expect(marked(page)).toHaveCount(1);
    await expect(tried(page)).toHaveText(TRIED);

    // Nothing is written, and the paper was not set again: Typst tried each text apart.
    expect(await shownText(page)).toBe(TEXT);
    expect(await asked("set")).toBe(sets);
    await expect(page.locator("header .file")).toHaveText("/ paper.typ · saved");

    // A table from a script pointed at: no size is said any more, and that table is tried.
    await pointAt(table(page).getByRole("menuitem", { name: FROM_SCRIPT }), mouseWorks);
    await expect(said(page)).toHaveText("point at a size");
    await expect(marked(page)).toHaveCount(0);
    await expect(tried(page)).toHaveText(TRIED);
    await expect
      .poll(async () => (await areas(page).boundingBox())?.height ?? 0)
      .toBeGreaterThan(120);

    // The pointer out of the menu: the pages are the paper's own again.
    if (mouseWorks) await page.mouse.move(380, 700);
    else await menu(page).dispatchEvent("pointerleave");
    await expect(areas(page)).toHaveCount(0);
    await expect(tried(page)).toHaveText("");
    await expect(menu(page)).toBeVisible();
    expect(await shownText(page)).toBe(TEXT);
    expect(await asked("set")).toBe(sets);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
  });

  test("a click writes the table under a row of headings with its caption and its label, the cursor in the first heading, and ⌘Z takes it back", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    await sample(page, press);
    await typed(page, TEXT);
    await cursorAt(page, PARAGRAPH, BEFORE_STOP);
    await openTable(page, press, mouseWorks);
    await pointAt(size(page, "2 rows by 3 columns"), mouseWorks);
    await expect(tried(page)).toHaveText(TRIED);
    await press(size(page, "2 rows by 3 columns"));

    // Written after the cursor's paragraph, a blank line before and after it, shaded a
    // moment; the menu is closed, what was tried is the paper, and the editor has the focus.
    await expect(menu(page)).toHaveCount(0);
    await expect.poll(() => shownText(page)).toBe(after(TWO_BY_THREE));
    await expect(tried(page)).toHaveText("");
    await expect(areas(page)).toHaveCount(0);
    await expect(box(page)).toBeFocused();
    await expect(shaded(page).first()).toBeVisible();
    await expect(shaded(page)).toHaveCount(0, { timeout: 5_000 });
    // Typst counts it: a table of the paper, whose caption is four words of its writing.
    await expect(length(page)).toHaveText("15 words · 1 table", { timeout: 30_000 });
    await expect(foot(page)).toHaveText(SET);
    await expect(page.getByTestId("paper-problem")).toHaveCount(0);

    // The cursor waits in the first heading: what is typed is that heading.
    await expect(activeLine(page)).toHaveText("11");
    await page.keyboard.insertText("Group");
    await expect
      .poll(() => shownText(page))
      .toBe(
        after(TWO_BY_THREE.replace("table.header([], [], [])", "table.header([Group], [], [])")),
      );
    // The cells of a table are no words of the paper's length.
    await expect(length(page)).toHaveText("15 words · 1 table");

    // ⌘Z takes back the heading, and once more the table: the click was one edit.
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => shownText(page)).toBe(after(TWO_BY_THREE));
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => shownText(page)).toBe(TEXT);
    await expect(length(page)).toHaveText("11 words", { timeout: 30_000 });
  });

  test("a typed table is listed in Cross-reference by its number, counted with a script's table in the order they stand, and the next one takes the next label", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    await sample(page, press);
    // A paper with a table from a script under its paragraph.
    const fromScript =
      '#figure(\n  kind: table,\n  include "../output/returns.typ",\n  caption: [From a script.],\n) <tbl-returns>';
    const paper = `= Wages\n\nA paragraph of words.\n\n${fromScript}`;
    await typed(page, paper);
    await expect(length(page)).toHaveText("8 words · 1 table", { timeout: 30_000 });
    const crossed = (name: RegExp) =>
      menu(page).getByRole("menu", { name: "Cross-reference" }).getByRole("menuitem", { name });

    // The script's table alone is Table 1.
    await cursorAt(page, PARAGRAPH, BEFORE_STOP);
    await press(insert(page));
    await pointAt(item(page, /^Cross-reference/), mouseWorks);
    await expect(crossed(/^tbl-returns\s*Table 1$/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);

    // A table typed above it: it is Table 1, and the script's is Table 2.
    await cursorAt(page, PARAGRAPH, BEFORE_STOP);
    await openTable(page, press, mouseWorks);
    await press(size(page, "2 rows by 2 columns"));
    const withTyped = paper.replace("words.\n\n", `words.\n\n${twoByTwo("tbl-1")}\n\n`);
    await expect.poll(() => shownText(page)).toBe(withTyped);
    await expect(length(page)).toHaveText("12 words · 2 tables", { timeout: 30_000 });
    await cursorAt(page, PARAGRAPH, BEFORE_STOP);
    await press(insert(page));
    await pointAt(item(page, /^Cross-reference/), mouseWorks);
    await expect(crossed(/^tbl-1\s*Table 1$/)).toBeVisible();
    await expect(crossed(/^tbl-returns\s*Table 2$/)).toBeVisible();
    await expect(
      menu(page).getByRole("menu", { name: "Cross-reference" }).getByRole("menuitem"),
    ).toHaveCount(2);

    // Chosen, it is referred to in the sentence, and Typst sets the reference.
    await press(crossed(/^tbl-1\s*Table 1$/));
    await expect(menu(page)).toHaveCount(0);
    const referred = withTyped.replace("words.", "words @tbl-1.");
    await expect.poll(() => shownText(page)).toBe(referred);
    await expect(length(page)).toHaveText("13 words · 2 tables", { timeout: 30_000 });
    await expect(foot(page)).toHaveText(SET);
    await expect(page.getByTestId("paper-problem")).toHaveCount(0);

    // The next table typed, at the paper's end, is <tbl-2>, and Table 3 where it stands.
    await box(page).focus();
    await page.keyboard.press("ControlOrMeta+End");
    await openTable(page, press, mouseWorks);
    await press(size(page, "2 rows by 2 columns"));
    await expect.poll(() => shownText(page)).toBe(`${referred}\n\n${twoByTwo("tbl-2")}`);
    await expect(length(page)).toHaveText("17 words · 3 tables", { timeout: 30_000 });
    await cursorAt(page, PARAGRAPH, BEFORE_STOP);
    await press(insert(page));
    await pointAt(item(page, /^Cross-reference/), mouseWorks);
    await expect(crossed(/^tbl-1\s*Table 1$/)).toBeVisible();
    await expect(crossed(/^tbl-returns\s*Table 2$/)).toBeVisible();
    await expect(crossed(/^tbl-2\s*Table 3$/)).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("the keys move over the grid a row or a column at a time, go on to the tables of a script, and Return writes the size they are at", async ({
    page,
    press,
  }) => {
    test.slow();
    await sample(page, press);
    await typed(page, TEXT);
    await cursorAt(page, PARAGRAPH, BEFORE_STOP);
    const focused = (name: string) => expect(size(page, name)).toBeFocused();

    // Opened from the keyboard: ↓ to Table, → into its grid, the keys at its first size,
    // which is said and tried.
    await insert(page).focus();
    await page.keyboard.press("Enter");
    await expect(item(page, /^Heading/)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(item(page, /^Table/)).toBeFocused();
    await expect(table(page)).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await focused("1 row by 1 column");
    await expect(said(page)).toHaveText("1 row, 1 column");
    await expect(tried(page)).toHaveText(TRIED);
    await expect(areas(page)).toHaveCount(1);

    // → and ↓ a column and a row, each size said and marked as the keys come to it.
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await focused("1 row by 3 columns");
    await page.keyboard.press("ArrowDown");
    await focused("2 rows by 3 columns");
    await expect(said(page)).toHaveText("2 rows, 3 columns");
    await expect(marked(page)).toHaveCount(6);
    await expect(tried(page)).toHaveText(TRIED);
    // End and Home along the row, and no further at its ends or at the grid's top.
    await page.keyboard.press("End");
    await focused("2 rows by 6 columns");
    await page.keyboard.press("ArrowRight");
    await focused("2 rows by 6 columns");
    await page.keyboard.press("Home");
    await focused("2 rows by 1 column");
    await page.keyboard.press("ArrowUp");
    await focused("1 row by 1 column");
    await page.keyboard.press("ArrowUp");
    await focused("1 row by 1 column");

    // ↓ from the last row goes on to the tables of a script, where no size is said; ↑ comes
    // back to the last row.
    for (let row = 0; row < 7; row += 1) await page.keyboard.press("ArrowDown");
    await focused("8 rows by 1 column");
    await page.keyboard.press("ArrowDown");
    await expect(table(page).getByRole("menuitem", { name: FROM_SCRIPT })).toBeFocused();
    await expect(said(page)).toHaveText("point at a size");
    await expect(marked(page)).toHaveCount(0);
    await expect(tried(page)).toHaveText(TRIED);
    // The list ends there: ↓ stays.
    await page.keyboard.press("ArrowDown");
    await expect(table(page).getByRole("menuitem", { name: FROM_SCRIPT })).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await focused("8 rows by 1 column");
    await expect(said(page)).toHaveText("8 rows, 1 column");

    // ← in the first column closes the list: the keys are at Table, and the pages go back.
    await page.keyboard.press("ArrowLeft");
    await expect(table(page)).toHaveCount(0);
    await expect(item(page, /^Table/)).toBeFocused();
    await expect(areas(page)).toHaveCount(0);
    expect(await shownText(page)).toBe(TEXT);
    // Escape in the grid does the same, and a second Escape closes the menu.
    await page.keyboard.press("ArrowRight");
    await focused("1 row by 1 column");
    await page.keyboard.press("Escape");
    await expect(table(page)).toHaveCount(0);
    await expect(item(page, /^Table/)).toBeFocused();
    await expect(menu(page)).toBeVisible();

    // Return writes the size the keys are at: two rows by two columns.
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await focused("2 rows by 2 columns");
    await page.keyboard.press("Enter");
    await expect(menu(page)).toHaveCount(0);
    await expect.poll(() => shownText(page)).toBe(after(twoByTwo("tbl-1")));
    await expect(box(page)).toBeFocused();
    await page.keyboard.insertText("Year");
    await expect
      .poll(() => shownText(page))
      .toBe(after(twoByTwo("tbl-1").replace("table.header([], [])", "table.header([Year], [])")));
  });
});

test("a project whose scripts export no table offers the grid all the same, and says so under it", async ({
  page,
  press,
  mouseWorks,
}) => {
  test.slow();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await beginPaper(page, press);
  await page.getByRole("textbox", { name: "The new paper's name" }).press("Enter");
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper.typ");
  await typed(page, "= Wages\n\nA paragraph of the paper.");
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });

  await press(insert(page));
  // Table can be chosen: its grid is there, and where the tables of a script would be
  // listed a line says that there is none. The line is no choice.
  await expect(item(page, /^Table/)).toHaveAttribute("aria-disabled", "false");
  await pointAt(item(page, /^Table/), mouseWorks);
  await expect(table(page).locator("button.size")).toHaveCount(48);
  const none = table(page).getByRole("menuitem", { name: "No script exports a table yet" });
  await expect(none).toBeVisible();
  await expect(none).toHaveAttribute("aria-disabled", "true");
  await expect(none).toHaveAttribute(
    "title",
    "A table is listed here once a script of the project exports one to a .typ file",
  );
  // (The test's own press would wait for a line that is greyed to be a choice.)
  await none.dispatchEvent("click");
  await expect(menu(page)).toBeVisible();
  expect(await shownText(page)).toBe("= Wages\n\nA paragraph of the paper.");
  // Figure has nothing to offer, and says why.
  await expect(item(page, /^Figure/)).toHaveAttribute("aria-disabled", "true");
  await expect(item(page, /^Figure/)).toHaveAttribute(
    "title",
    "No script of the project exports a figure (a picture)",
  );
  // A size is written as in any paper.
  await pointAt(item(page, /^Table/), mouseWorks);
  await press(size(page, "1 row by 1 column"));
  await expect(menu(page)).toHaveCount(0);
  await expect
    .poll(() => shownText(page))
    .toBe(
      [
        "= Wages",
        "",
        "A paragraph of the paper.",
        "",
        "#figure(",
        "  table(",
        "    columns: 1,",
        "    align: (left,),",
        "    stroke: none,",
        "    table.hline(stroke: 0.8pt),",
        "    table.header([]),",
        "    table.hline(stroke: 0.5pt),",
        "    [],",
        "    table.hline(stroke: 0.8pt),",
        "  ),",
        "  caption: [Write the caption here.],",
        ") <tbl-1>",
      ].join("\n"),
    );
  await expect(length(page)).toContainText("1 table", { timeout: 30_000 });
  await expect(page.getByTestId("paper-problem")).toHaveCount(0);
});
