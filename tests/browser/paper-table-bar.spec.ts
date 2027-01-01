// The table's bar (release 0.4.1, step 17b; open decision #437, revamped, point 7): while
// the cursor is in a table typed in the paper, a bar of its own stands in the equation's
// place and names the table and the cursor's cell, and the cells' edges are drawn on the
// page. Every change of the bar (a merge, a split, a row, a column, the lines, across pages,
// landscape) is tried on the page while it is pointed at and written by the click as one
// step of ⌘Z; one that cannot be made is greyed and says why. A cell pressed on the page
// takes the cursor, and with Shift the cells between are chosen. A table the bar cannot read
// has no bar. What each change writes is held in `src/paper/tables/changes.test.ts`, and that
// Typst sets every one of them, each cell where the bar says, in
// `src/paper/tables/table.node.test.ts`.
import type { Locator, Page } from "@playwright/test";
import {
  countAsked,
  expect,
  paperMenu,
  test,
  ownPaper,
  ownProject,
  restOn,
  toldOf,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
const SET = /^Typst 0\.15\.1, set in \d+ ms$/;

type Press = (target: Locator) => Promise<void>;

const foot = (page: Page) => page.getByTestId("paper-typst");
const source = (page: Page) => page.getByRole("region", { name: "The paper's source" });
const box = (page: Page) => page.getByRole("textbox", { name: "The paper's source" });
const lineOf = (page: Page, line: number) =>
  source(page)
    .locator(".cm-content .cm-line")
    .nth(line - 1);
const activeLine = (page: Page) => source(page).locator(".cm-activeLineGutter");
const bar = (page: Page) => page.getByTestId("table-bar");
const name = (page: Page) => page.getByTestId("table-name");
const opener = (page: Page, label: string) => bar(page).getByRole("button", { name: `${label} ▾` });
const menu = (page: Page, label: string) => page.getByRole("menu", { name: label, exact: true });
const line = (page: Page, label: string, item: string) =>
  menu(page, label).getByRole("menuitem", { name: item, exact: true });
const look = (page: Page, item: string) =>
  menu(page, "Lines").getByRole("menuitemradio", { name: item, exact: true });
const tried = (page: Page) => page.getByTestId("paper-tried");
const areas = (page: Page) => page.getByTestId("paper-tried-area");
const edges = (page: Page) => page.getByTestId("paper-cells").locator("line");
const marked = (page: Page) => page.getByTestId("paper-cell-marked");
const sheets = (page: Page) => page.getByTestId("paper-page");

const TRIED = "Tried on page 1, not yet written";

/** The tests' own project, in Paper with the sample paper set. */
async function sample(page: Page, press: Press): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await ownPaper(page, press);
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper.typ");
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
}

/** The text of the source. (These are short: every line is drawn.) */
const shownText = async (page: Page): Promise<string> =>
  (
    await source(page)
      .locator(".cm-content .cm-line")
      .evaluateAll((lines) => lines.map((one) => one.textContent ?? ""))
  ).join("\n");

/** Replace all of the writing by `text`, as typing would. */
async function typed(page: Page, text: string): Promise<void> {
  await box(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
  await expect.poll(() => shownText(page)).toBe(text);
}

/** The cursor at the start of line `line`, then `right` characters along it. */
async function cursorAt(page: Page, at: number, right: number): Promise<void> {
  await lineOf(page, at).click({ position: { x: 1, y: 4 } });
  await expect(activeLine(page)).toHaveText(String(at));
  for (let count = 0; count < right; count += 1) await page.keyboard.press("ArrowRight");
}

/** Point at a choice: with the mouse where the test browser delivers it, and by the event the pointer gives where it does not. */
async function pointAt(target: Locator, mouseWorks: boolean): Promise<void> {
  if (mouseWorks) await target.hover();
  else await target.dispatchEvent("pointerenter");
}

/** The pointer leaves what it was at. */
async function pointAway(page: Page, target: Locator, mouseWorks: boolean): Promise<void> {
  if (mouseWorks) await page.mouse.move(380, 780);
  else await target.dispatchEvent("pointerleave");
}

/** A greyed line of a menu is pressed: nothing may come of it. */
const pressGreyed = (target: Locator) => target.dispatchEvent("click");

/** Take back the last change, as ⌘Z does. */
async function undo(page: Page): Promise<void> {
  await box(page).focus();
  await page.keyboard.press("ControlOrMeta+z");
}

/**
 * Where the cells of the cursor's table stand in the window: the edges across and the
 * upright ones, from the lines drawn on the page, each list from the least.
 */
async function grid(page: Page): Promise<{ across: number[]; upright: number[] }> {
  const drawn = page.getByTestId("paper-cells");
  await expect(drawn).toHaveCount(1);
  const at = await drawn.boundingBox();
  if (at === null) throw new Error("the cells are not drawn");
  const lines = await drawn
    .locator("line")
    .evaluateAll((all) =>
      (all as SVGLineElement[]).map((one) => [
        one.x1.baseVal.value,
        one.y1.baseVal.value,
        one.x2.baseVal.value,
        one.y2.baseVal.value,
      ]),
    );
  const sorted = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);
  return {
    across: sorted(lines.filter((one) => one[1] === one[3]).map((one) => at.y + (one[1] ?? 0))),
    upright: sorted(lines.filter((one) => one[0] === one[2]).map((one) => at.x + (one[0] ?? 0))),
  };
}

/** Press the middle of the cell at a row and a column of the cursor's table, on the page. */
async function pressCell(
  page: Page,
  row: number,
  column: number,
  mouseWorks: boolean,
  shift = false,
): Promise<void> {
  const { across, upright } = await grid(page);
  const x = ((upright[column] ?? 0) + (upright[column + 1] ?? 0)) / 2;
  const y = ((across[row] ?? 0) + (across[row + 1] ?? 0)) / 2;
  if (mouseWorks) {
    if (shift) await page.keyboard.down("Shift");
    await page.mouse.click(x, y);
    if (shift) await page.keyboard.up("Shift");
  } else {
    const sheet = page.getByTestId("paper-cells").locator("xpath=..");
    await sheet.dispatchEvent("click", { clientX: x, clientY: y, shiftKey: shift, bubbles: true });
  }
}

/** A table of two rows under its headings, by three columns, as Insert writes it and with words in its cells. */
const rows = (...between: string[]) => [
  "#figure(",
  "  table(",
  ...between.map((one) => `    ${one}`),
  "  ),",
  "  caption: [Two groups.],",
  ") <tbl-1>",
];
const THREE = [
  "columns: 3,",
  "align: (left, right, right),",
  "stroke: none,",
  "table.hline(stroke: 0.8pt),",
  "table.header([Group], [Mean], [SD]),",
  "table.hline(stroke: 0.5pt),",
  "[Treated], [1.2], [0.4],",
  "[Control], [0.9], [0.5],",
  "table.hline(stroke: 0.8pt),",
];
const paper = (figure: string[]) =>
  `= Wages\n\nA paragraph of words.\n\n${figure.join("\n")}\n\nThe last words of the paper.`;
const TEXT = paper(rows(...THREE));
/** The lines of `TEXT`: the paragraph, the headings, the two rows, the caption, the last words. */
const PARAGRAPH = 3;
const HEADINGS = 11;
const FIRST_ROW = 13;
const SECOND_ROW = 14;
const CAPTION = 17;
/** How far along its line the first, the second and the third cell of a row begin, inside their brackets. */
const FIRST = 5;
const SECOND = "    [Treated], [".length;
/** `THREE` with some of its lines replaced, each named by how it begins. */
const with_ = (changes: Record<string, string[]>): string[] =>
  THREE.flatMap((one) => {
    const found = Object.keys(changes).find((start) => one.startsWith(start));
    return found === undefined ? [one] : (changes[found] ?? []);
  });

test.describe("in the sample project", () => {
  test.use({ samplePaper: true });

  test("the cursor in a typed table brings the table's bar, which names the table and the cell, and the cells' edges on the page; out of the table both go", async ({
    page,
    press,
  }) => {
    test.slow();
    const asked = await countAsked(page);
    await sample(page, press);
    await typed(page, TEXT);
    await expect(foot(page)).toHaveText(SET);

    // In the text: no bar of a table, and no cell drawn.
    await cursorAt(page, PARAGRAPH, 3);
    await expect(bar(page)).toHaveCount(0);
    await expect(edges(page)).toHaveCount(0);
    expect(await asked("cells")).toBe(0);

    // In a heading: the bar, in the place of the equation's, with the table's number as
    // Typst gave it; and the edges of the nine cells, each drawn once, four across and four
    // upright, dashed.
    await cursorAt(page, HEADINGS, "    table.header([".length);
    await expect(bar(page)).toBeVisible();
    await expect(bar(page)).toHaveAttribute("role", "toolbar");
    await expect(name(page)).toHaveText("Table 1, heading, column 1");
    // The words are said as they change: the cursor's cell is told without being looked for.
    await expect(name(page)).toHaveAttribute("role", "note");
    await expect(name(page)).toHaveAttribute("aria-live", "polite");
    await expect(edges(page)).toHaveCount(8);
    await expect(page.getByTestId("paper-cells")).toHaveAttribute("aria-hidden", "true");
    expect(
      await edges(page)
        .first()
        .evaluate((one) => getComputedStyle(one).strokeDasharray),
    ).toBe("3px, 2px");
    const { across, upright } = await grid(page);
    expect(across).toHaveLength(4);
    expect(upright).toHaveLength(4);
    // They lie on the table as it is drawn: inside the page, under the paragraph.
    const sheet = await sheets(page).first().boundingBox();
    expect(across[0]).toBeGreaterThan((sheet?.y ?? 0) + 60);
    expect(upright[0]).toBeGreaterThan(sheet?.x ?? 0);
    expect(upright[3]).toBeLessThan((sheet?.x ?? 0) + (sheet?.width ?? 0));
    expect(await asked("cells")).toBe(1);
    // The bar: its menus, Split, and the two that stay pressed.
    for (const label of ["Merge", "Row", "Column", "Lines"]) {
      await expect(opener(page, label)).toHaveAttribute("aria-haspopup", "menu");
      await expect(opener(page, label)).toHaveAttribute("aria-expanded", "false");
    }
    await expect(bar(page).getByRole("button", { name: "Split" })).toBeDisabled();
    await expect(bar(page).getByRole("button", { name: "Split" })).toHaveAttribute(
      "title",
      "The cell is not merged",
    );
    await expect(bar(page).getByRole("button", { name: "Across pages" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(bar(page).getByRole("button", { name: "Landscape" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    // From cell to cell the bar follows, and Typst is not asked again: the table is the same.
    await cursorAt(page, FIRST_ROW, SECOND);
    await expect(name(page)).toHaveText("Table 1, row 1, column 2");
    await cursorAt(page, SECOND_ROW, "    [Control], [0.9], [".length);
    await expect(name(page)).toHaveText("Table 1, row 2, column 3");
    await cursorAt(page, CAPTION, 4);
    await expect(name(page)).toHaveText("Table 1");
    await expect(edges(page)).toHaveCount(8);
    expect(await asked("cells")).toBe(1);

    // A letter typed in a cell: the table is set again, and its cells are found again.
    await cursorAt(page, FIRST_ROW, FIRST);
    await page.keyboard.insertText("The ");
    await expect(foot(page)).toHaveText(SET);
    await expect.poll(() => asked("cells")).toBe(2);
    await expect(edges(page)).toHaveCount(8);
    await expect.poll(async () => (await grid(page)).upright[1]).toBeGreaterThan(upright[1] ?? 0);
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);

    // In a formula inside a cell the bar is the equation's.
    await cursorAt(page, FIRST_ROW, SECOND);
    await page.keyboard.insertText("$x$");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByTestId("equation-bar")).toBeVisible();
    await expect(bar(page)).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await expect(bar(page)).toBeVisible();
    await expect(page.getByTestId("equation-bar")).toHaveCount(0);
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);

    // Out of the table: the bar goes, and the edges with it.
    await cursorAt(page, PARAGRAPH, 3);
    await expect(bar(page)).toHaveCount(0);
    await expect(edges(page)).toHaveCount(0);
  });

  test("a table written in a way the bar does not read has no bar, and one a script exports has none", async ({
    page,
    press,
  }) => {
    test.slow();
    await sample(page, press);
    // A comment among the cells, a footer, a cell given a place of its own.
    const unread = [
      rows("columns: 2,", "[a], [b], // a note", "[c], [d],"),
      rows("columns: 2,", "[a], [b],", "table.footer([c], [d]),"),
      rows("columns: 2,", "table.cell(x: 1, y: 0)[a], [b],"),
    ];
    for (const figure of unread) {
      await typed(page, paper(figure));
      await cursorAt(page, 8, 5);
      await expect(activeLine(page)).toHaveText("8");
      await expect(bar(page)).toHaveCount(0);
      await expect(edges(page)).toHaveCount(0);
      // Nothing wrote into it: the table is as it was typed, to the letter.
      expect(await shownText(page)).toBe(paper(figure));
    }
    // The same cells without what was not read: the bar is there.
    await typed(page, paper(rows("columns: 2,", "[a], [b],", "[c], [d],")));
    await cursorAt(page, 8, 5);
    await expect(name(page)).toHaveText(/^Table( 1)?, row 1, column 1$/);
    // A table from a script is a file the paper includes: no bar.
    await typed(
      page,
      '= Wages\n\n#figure(\n  kind: table,\n  include "../output/returns.typ",\n  caption: [From a script.],\n) <tbl-returns>\n',
    );
    await cursorAt(page, 5, 6);
    await expect(bar(page)).toHaveCount(0);
  });

  test("a row is tried on the page while it is pointed at and written by the click as one step of ⌘Z; a row that cannot be deleted says why", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    const asked = await countAsked(page);
    await sample(page, press);
    await typed(page, TEXT);
    await expect(foot(page)).toHaveText(SET);
    await cursorAt(page, FIRST_ROW, FIRST);
    await expect(name(page)).toHaveText("Table 1, row 1, column 1");
    await expect(edges(page)).toHaveCount(8);
    const sets = await asked("set");

    await press(opener(page, "Row"));
    await expect(menu(page, "Row")).toBeVisible();
    await expect(menu(page, "Row").locator("[role^='menuitem']")).toHaveText([
      "Add a row above",
      "Add a row below",
      "Delete this row",
    ]);
    await expect(tried(page)).toHaveText("");
    // Pointed at: the pages are drawn as they would be, the table in one outline, its cells
    // dashed, the three cells of the new row marked.
    await pointAt(line(page, "Row", "Add a row below"), mouseWorks);
    await expect(tried(page)).toHaveText(TRIED);
    await expect(areas(page)).toHaveCount(1);
    await expect(edges(page)).toHaveCount(9);
    await expect(marked(page)).toHaveCount(3);
    const outline = await areas(page).boundingBox();
    const first = await marked(page).first().boundingBox();
    expect(first?.y ?? 0).toBeGreaterThan(outline?.y ?? 0);
    expect((first?.y ?? 0) + (first?.height ?? 0)).toBeLessThan(
      (outline?.y ?? 0) + (outline?.height ?? 0),
    );
    // Nothing is written, and the paper was not set again.
    expect(await shownText(page)).toBe(TEXT);
    expect(await asked("set")).toBe(sets);
    // At another line the page is tried with that one.
    await pointAt(line(page, "Row", "Delete this row"), mouseWorks);
    await expect(edges(page)).toHaveCount(7);
    await expect(marked(page)).toHaveCount(0);
    await expect(tried(page)).toHaveText(TRIED);
    // Out of the menu: the pages are the paper's own again.
    if (mouseWorks) await page.mouse.move(380, 780);
    else await menu(page, "Row").dispatchEvent("pointerleave");
    await expect(areas(page)).toHaveCount(0);
    await expect(tried(page)).toHaveText("");
    await expect(edges(page)).toHaveCount(8);

    // The click writes it: a row of empty cells under the cursor's, the cursor in it.
    await pointAt(line(page, "Row", "Add a row below"), mouseWorks);
    await expect(marked(page)).toHaveCount(3);
    await press(line(page, "Row", "Add a row below"));
    await expect(menu(page, "Row")).toHaveCount(0);
    const added = paper(
      rows(...with_({ "[Treated]": ["[Treated], [1.2], [0.4],", "[], [], [],"] })),
    );
    await expect.poll(() => shownText(page)).toBe(added);
    // The cursor stays in its cell, at the end of the cell's words, and the source has the
    // keys again.
    await expect(name(page)).toHaveText("Table 1, row 1, column 1");
    await expect(activeLine(page)).toHaveText(String(FIRST_ROW));
    await expect(box(page)).toBeFocused();
    await expect(foot(page)).toHaveText(SET);
    await expect(edges(page)).toHaveCount(9);
    await expect(marked(page)).toHaveCount(0);
    await expect(tried(page)).toHaveText("");
    await page.keyboard.insertText(" group");
    await expect
      .poll(() => shownText(page))
      .toContain("    [Treated group], [1.2], [0.4],\n    [], [], [],\n    [Control]");
    // ⌘Z takes back the word, and once more the row: one step each.
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(added);
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);
    await expect(name(page)).toHaveText("Table 1, row 1, column 1");
    await expect(edges(page)).toHaveCount(8);
    // A row above: the cursor's cell is then in the second row.
    await press(opener(page, "Row"));
    await press(line(page, "Row", "Add a row above"));
    await expect
      .poll(() => shownText(page))
      .toBe(paper(rows(...with_({ "[Treated]": ["[], [], [],", "[Treated], [1.2], [0.4],"] }))));
    await expect(name(page)).toHaveText("Table 1, row 2, column 1");
    await expect(activeLine(page)).toHaveText(String(FIRST_ROW + 1));
    // The cursor's row deleted, with its cells: the cursor goes to the row that takes its place.
    await press(opener(page, "Row"));
    await pointAt(line(page, "Row", "Delete this row"), mouseWorks);
    await expect(edges(page)).toHaveCount(8);
    await press(line(page, "Row", "Delete this row"));
    await expect
      .poll(() => shownText(page))
      .toBe(paper(rows(...with_({ "[Treated]": ["[], [], [],"] }))));
    await expect(name(page)).toHaveText("Table 1, row 2, column 1");
    await undo(page);
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);

    // In a heading, a row above is a second row of headings, and a row below is the first
    // row under the headings' line.
    await cursorAt(page, HEADINGS, "    table.header([".length);
    await press(opener(page, "Row"));
    await press(line(page, "Row", "Add a row above"));
    await expect
      .poll(() => shownText(page))
      .toBe(
        paper(
          rows(
            ...with_({
              "table.header": ["table.header(", "  [], [], [],", "  [Group], [Mean], [SD],", "),"],
            }),
          ),
        ),
      );
    await expect(name(page)).toHaveText("Table 1, heading 2, column 1");
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);
    await press(opener(page, "Row"));
    await press(line(page, "Row", "Add a row below"));
    await expect
      .poll(() => shownText(page))
      .toBe(paper(rows(...with_({ "[Treated]": ["[], [], [],", "[Treated], [1.2], [0.4],"] }))));
    await expect(name(page)).toHaveText("Table 1, heading, column 1");
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);

    // A table of one row: the row cannot go, and the line says why.
    await typed(page, paper(rows("columns: 2,", "[a], [b],")));
    await cursorAt(page, 8, 5);
    await expect(name(page)).toHaveText(/row 1, column 1$/);
    await press(opener(page, "Row"));
    const only = line(page, "Row", "Delete this row");
    await expect(only).toHaveAttribute("aria-disabled", "true");
    await expect(only).toHaveAttribute("title", "It is the table's only row");
    await pressGreyed(only);
    await expect(menu(page, "Row")).toBeVisible();
    expect(await shownText(page)).toBe(paper(rows("columns: 2,", "[a], [b],")));
    await page.keyboard.press("Escape");
    await expect(menu(page, "Row")).toHaveCount(0);
  });

  test("cells are merged and split again, a column is added and deleted with its width and its side, and each is one step of ⌘Z", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    await sample(page, press);
    await typed(page, TEXT);
    await expect(foot(page)).toHaveText(SET);
    await cursorAt(page, FIRST_ROW, FIRST);
    await expect(edges(page)).toHaveCount(8);

    // Merge: the cells selected need two or more, and the line says how to choose them.
    await press(opener(page, "Merge"));
    const several = line(page, "Merge", "Merge the cells selected");
    await expect(several).toHaveAttribute("aria-disabled", "true");
    await expect(several).toHaveAttribute(
      "title",
      "Select two or more cells first: click one in the page and shift-click another",
    );
    await expect(line(page, "Merge", "Merge with the cell below")).toHaveAttribute(
      "aria-disabled",
      "false",
    );
    // With the cell to the right: tried, the merged cell marked, then written.
    await pointAt(line(page, "Merge", "Merge with the cell to the right"), mouseWorks);
    await expect(tried(page)).toHaveText(TRIED);
    await expect(marked(page)).toHaveCount(1);
    await press(line(page, "Merge", "Merge with the cell to the right"));
    const merged = paper(
      rows(...with_({ "[Treated]": ["table.cell(colspan: 2)[Treated 1.2], [0.4],"] })),
    );
    await expect.poll(() => shownText(page)).toBe(merged);
    await expect(name(page)).toHaveText("Table 1, row 1, column 1");
    await expect(foot(page)).toHaveText(SET);
    // The merged cell has no edge inside it: the upright edge after the first column is in
    // two parts, over it and under it.
    await expect(edges(page)).toHaveCount(9);

    // Split is offered now, tried and made: the cells are two again, the new one empty.
    const split = bar(page).getByRole("button", { name: "Split" });
    await expect(split).toBeEnabled();
    await expect(split).toHaveAttribute(
      "title",
      "Make a merged cell the cells it was again, the new ones empty",
    );
    await pointAt(split, mouseWorks);
    await expect(tried(page)).toHaveText(TRIED);
    await expect(marked(page)).toHaveCount(2);
    await pointAway(page, split, mouseWorks);
    await expect(tried(page)).toHaveText("");
    await press(split);
    await expect
      .poll(() => shownText(page))
      .toBe(paper(rows(...with_({ "[Treated]": ["[Treated 1.2], [], [0.4],"] }))));
    await expect(split).toBeDisabled();
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(merged);
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);

    // A heading is not merged with a cell under the headings.
    await cursorAt(page, HEADINGS, "    table.header([".length);
    await press(opener(page, "Merge"));
    await expect(line(page, "Merge", "Merge with the cell below")).toHaveAttribute(
      "title",
      "A heading is not merged with a cell under the headings",
    );
    await page.keyboard.press("Escape");

    // A column to the right of the second: the count, the sides and every row follow.
    await cursorAt(page, FIRST_ROW, SECOND);
    await expect(name(page)).toHaveText("Table 1, row 1, column 2");
    await press(opener(page, "Column"));
    await expect(menu(page, "Column").locator("[role^='menuitem']")).toHaveText([
      "Add a column to the left",
      "Add a column to the right",
      "Delete this column",
    ]);
    await pointAt(line(page, "Column", "Add a column to the right"), mouseWorks);
    await expect(tried(page)).toHaveText(TRIED);
    await expect(marked(page)).toHaveCount(3);
    await expect(edges(page)).toHaveCount(9);
    await press(line(page, "Column", "Add a column to the right"));
    const wider = paper(
      rows(
        ...with_({
          "columns:": ["columns: 4,"],
          "align:": ["align: (left, right, right, right),"],
          "table.header": ["table.header([Group], [Mean], [], [SD]),"],
          "[Treated]": ["[Treated], [1.2], [], [0.4],"],
          "[Control]": ["[Control], [0.9], [], [0.5],"],
        }),
      ),
    );
    await expect.poll(() => shownText(page)).toBe(wider);
    // The cursor stays in its cell.
    await expect(name(page)).toHaveText("Table 1, row 1, column 2");
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);
    // A column to the left: the cursor's cell is then in the third.
    await press(opener(page, "Column"));
    await press(line(page, "Column", "Add a column to the left"));
    await expect
      .poll(() => shownText(page))
      .toBe(
        paper(
          rows(
            ...with_({
              "columns:": ["columns: 4,"],
              "align:": ["align: (left, right, right, right),"],
              "table.header": ["table.header([Group], [], [Mean], [SD]),"],
              "[Treated]": ["[Treated], [], [1.2], [0.4],"],
              "[Control]": ["[Control], [], [0.9], [0.5],"],
            }),
          ),
        ),
      );
    await expect(name(page)).toHaveText("Table 1, row 1, column 3");
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);

    // The second column deleted, with its cells.
    await cursorAt(page, FIRST_ROW, SECOND);
    await press(opener(page, "Column"));
    await press(line(page, "Column", "Delete this column"));
    await expect
      .poll(() => shownText(page))
      .toBe(
        paper(
          rows(
            ...with_({
              "columns:": ["columns: 2,"],
              "align:": ["align: (left, right),"],
              "table.header": ["table.header([Group], [SD]),"],
              "[Treated]": ["[Treated], [0.4],"],
              "[Control]": ["[Control], [0.5],"],
            }),
          ),
        ),
      );
    await expect(foot(page)).toHaveText(SET);
    await expect(edges(page)).toHaveCount(7);
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);
  });

  test("Lines shows the four looks as Typst sets them with the table's own ticked, and draws or hides the line under a row", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    await sample(page, press);
    await typed(page, TEXT);
    await expect(foot(page)).toHaveText(SET);
    await cursorAt(page, FIRST_ROW, FIRST);
    await expect(edges(page)).toHaveCount(8);

    await press(opener(page, "Lines"));
    await expect(menu(page, "Lines").locator("[role^='menuitem']")).toHaveText([
      "✓Zeff's three lines",
      "Every cell lined",
      "A frame",
      "No lines",
      "Draw a line under this row",
    ]);
    await expect(look(page, "Zeff's three lines")).toHaveAttribute("aria-checked", "true");
    for (const other of ["Every cell lined", "A frame", "No lines"]) {
      await expect(look(page, other)).toHaveAttribute("aria-checked", "false");
    }
    // Each look has its picture, Typst's own, the four of one size.
    const pictures = menu(page, "Lines").getByTestId("look-picture");
    await expect(pictures).toHaveCount(4);
    await expect(pictures.locator(".set")).toHaveCount(4);
    const sizes = await pictures
      .locator(".set")
      .evaluateAll((all) => all.map((one) => `${one.clientWidth} ${one.clientHeight}`));
    expect(new Set(sizes).size).toBe(1);
    expect(sizes[0]).toMatch(/^4[0-5] 2[5-9]$/);

    // A look pointed at is tried, and the click writes it.
    await pointAt(look(page, "Every cell lined"), mouseWorks);
    await expect(tried(page)).toHaveText(TRIED);
    await expect(marked(page)).toHaveCount(0);
    expect(await shownText(page)).toBe(TEXT);
    await press(look(page, "Every cell lined"));
    const lined = paper(rows(...with_({ "stroke:": ["stroke: 0.5pt,"], "table.hline": [] })));
    await expect.poll(() => shownText(page)).toBe(lined);
    await expect(name(page)).toHaveText("Table 1, row 1, column 1");
    await press(opener(page, "Lines"));
    await expect(look(page, "Every cell lined")).toHaveAttribute("aria-checked", "true");
    await expect(look(page, "Zeff's three lines")).toHaveAttribute("aria-checked", "false");
    // Where every cell is lined, the line under a row is hidden, not drawn.
    await expect(line(page, "Lines", "Hide the line under this row")).toBeVisible();
    await press(look(page, "A frame"));
    await expect
      .poll(() => shownText(page))
      .toBe(
        paper(
          rows(
            "columns: 3,",
            "align: (left, right, right),",
            "stroke: none,",
            "table.hline(stroke: 0.5pt),",
            "table.vline(x: 0, stroke: 0.5pt),",
            "table.vline(x: 3, stroke: 0.5pt),",
            "table.header([Group], [Mean], [SD]),",
            "table.hline(stroke: 0.5pt),",
            "[Treated], [1.2], [0.4],",
            "[Control], [0.9], [0.5],",
            "table.hline(stroke: 0.5pt),",
          ),
        ),
      );
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(lined);
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);

    // The line under the cursor's row: drawn, and the table's look is then no one of the four.
    await press(opener(page, "Lines"));
    await press(line(page, "Lines", "Draw a line under this row"));
    await expect
      .poll(() => shownText(page))
      .toBe(
        paper(
          rows(
            ...with_({
              "[Treated]": ["[Treated], [1.2], [0.4],", "table.hline(stroke: 0.5pt),"],
            }),
          ),
        ),
      );
    await press(opener(page, "Lines"));
    for (const each of ["Zeff's three lines", "Every cell lined", "A frame", "No lines"]) {
      await expect(look(page, each)).toHaveAttribute("aria-checked", "false");
    }
    await press(line(page, "Lines", "Hide the line under this row"));
    await expect.poll(() => shownText(page)).toBe(TEXT);
  });

  test("the keys open a menu at its first line, which is tried; the arrows move, Escape closes and gives the button the focus, Return makes the change", async ({
    page,
    press,
  }) => {
    test.slow();
    await sample(page, press);
    await typed(page, TEXT);
    await expect(foot(page)).toHaveText(SET);
    await cursorAt(page, FIRST_ROW, FIRST);
    await expect(edges(page)).toHaveCount(8);

    await opener(page, "Row").focus();
    await page.keyboard.press("Enter");
    await expect(menu(page, "Row")).toBeVisible();
    await expect(line(page, "Row", "Add a row above")).toBeFocused();
    await expect(tried(page)).toHaveText(TRIED);
    await expect(marked(page)).toHaveCount(3);
    await page.keyboard.press("ArrowDown");
    await expect(line(page, "Row", "Add a row below")).toBeFocused();
    await page.keyboard.press("End");
    await expect(line(page, "Row", "Delete this row")).toBeFocused();
    await expect(edges(page)).toHaveCount(7);
    await page.keyboard.press("ArrowDown");
    await expect(line(page, "Row", "Add a row above")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu(page, "Row")).toHaveCount(0);
    await expect(opener(page, "Row")).toBeFocused();
    await expect(tried(page)).toHaveText("");
    await expect(edges(page)).toHaveCount(8);
    expect(await shownText(page)).toBe(TEXT);

    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await expect(line(page, "Row", "Add a row below")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect
      .poll(() => shownText(page))
      .toBe(paper(rows(...with_({ "[Treated]": ["[Treated], [1.2], [0.4],", "[], [], [],"] }))));
    await expect(box(page)).toBeFocused();
    await press(opener(page, "Row"));
    await expect(menu(page, "Row")).toBeVisible();
    // Tab leaves the menu, which closes.
    await page.keyboard.press("Tab");
    await expect(menu(page, "Row")).toHaveCount(0);
  });

  test("a menu of the bar opened from the keyboard under a pointer at rest is the keys' alone, until the pointer moves", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.skip(!mouseWorks, "this test browser does not deliver the mouse where it is aimed");
    await sample(page, press);
    await typed(page, TEXT);
    await cursorAt(page, FIRST_ROW, FIRST);
    await press(opener(page, "Lines"));
    const all = menu(page, "Lines").getByRole("menuitemradio");
    await expect(all).toHaveCount(4);
    const at = await restOn(page, all.nth(3));
    await page.keyboard.press("Escape");
    await expect(menu(page, "Lines")).toHaveCount(0);
    await opener(page, "Lines").focus();
    await page.keyboard.press("Enter");
    await expect(all.nth(0)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(all.nth(1)).toBeFocused();
    await toldOf(all.nth(3), at);
    await expect(all.nth(1)).toBeFocused();
    // The keys go on from their own line.
    await page.keyboard.press("ArrowDown");
    await expect(all.nth(2)).toBeFocused();
    // The hand moves, on the same line: now it is pointed at.
    await page.mouse.move(at.x + 3, at.y);
    await expect(all.nth(3)).toBeFocused();
  });

  test("a cell pressed on the page takes the cursor; with Shift the cells between are chosen, marked on the page, and merged", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    await sample(page, press);
    await typed(page, TEXT);
    await expect(foot(page)).toHaveText(SET);
    await cursorAt(page, HEADINGS, "    table.header([".length);
    await expect(name(page)).toHaveText("Table 1, heading, column 1");
    await expect(edges(page)).toHaveCount(8);

    // A press on the cell of the second row, third column: the cursor is in its text, and
    // what is typed is written there.
    await pressCell(page, 2, 2, mouseWorks);
    await expect(name(page)).toHaveText("Table 1, row 2, column 3");
    await expect(activeLine(page)).toHaveText(String(SECOND_ROW));
    await expect(box(page)).toBeFocused();
    await page.keyboard.insertText("!");
    // It stands in that cell, at the letter pressed, and nothing else has changed.
    await expect.poll(() => shownText(page)).toMatch(/\[Control\], \[0\.9\], \[[0.5]*![0.5]*\],/);
    expect((await shownText(page)).replace("!", "")).toBe(TEXT);
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);
    await expect(foot(page)).toHaveText(SET);

    // From the first row's second cell, Shift and a press on the cell under the third
    // column: the four cells between are chosen, in the source and on the page.
    await pressCell(page, 1, 1, mouseWorks);
    await expect(name(page)).toHaveText("Table 1, row 1, column 2");
    await expect(marked(page)).toHaveCount(0);
    await pressCell(page, 2, 2, mouseWorks, true);
    await expect(name(page)).toHaveText("Table 1, 4 cells");
    await expect(marked(page)).toHaveCount(4);
    expect(await shownText(page)).toBe(TEXT);

    // Merged: one cell over the two rows and the two columns, with the words of all four.
    await press(opener(page, "Merge"));
    const several = line(page, "Merge", "Merge the cells selected");
    await expect(several).toHaveAttribute("aria-disabled", "false");
    await pointAt(several, mouseWorks);
    await expect(tried(page)).toHaveText(TRIED);
    await expect(marked(page)).toHaveCount(1);
    await press(several);
    const merged = paper(
      rows(
        ...with_({
          "[Treated]": ["[Treated], table.cell(colspan: 2, rowspan: 2)[1.2 0.4 0.9 0.5],"],
          "[Control]": ["[Control],"],
        }),
      ),
    );
    await expect.poll(() => shownText(page)).toBe(merged);
    await expect(name(page)).toHaveText("Table 1, row 1, column 2");
    await expect(marked(page)).toHaveCount(0);
    await expect(foot(page)).toHaveText(SET);
    // The merged cell is one cell on the page: a press anywhere in it is in it.
    await cursorAt(page, HEADINGS, "    table.header([".length);
    await expect(name(page)).toHaveText("Table 1, heading, column 1");
    await pressCell(page, 2, 2, mouseWorks);
    await expect(name(page)).toHaveText("Table 1, row 1, column 2");
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);

    // A press outside the cells goes where a press on the page always went: on the caption,
    // which stands over the table, to the caption's line, which is the table's and no cell's.
    if (mouseWorks) {
      await expect(foot(page)).toHaveText(SET);
      const at = await grid(page);
      const middle = ((at.upright[0] ?? 0) + (at.upright[at.upright.length - 1] ?? 0)) / 2;
      let onCaption = false;
      for (const above of [8, 12, 16, 20, 24, 28]) {
        await page.mouse.click(middle, (at.across[0] ?? 0) - above);
        onCaption = await expect(activeLine(page))
          .toHaveText(String(CAPTION), { timeout: 800 })
          .then(
            () => true,
            () => false,
          );
        if (onCaption) break;
      }
      expect(onCaption).toBe(true);
      await expect(name(page)).toHaveText("Table 1");
      await expect(edges(page)).toHaveCount(8);
    }
  });

  test("Across pages needs a label and writes one line above the table; Landscape turns the table on a page of its own; a second press takes each back", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    await sample(page, press);
    await typed(page, TEXT);
    await expect(foot(page)).toHaveText(SET);
    await cursorAt(page, FIRST_ROW, FIRST);
    await expect(edges(page)).toHaveCount(8);
    await expect(page.getByTestId("paper-pages")).toHaveText("1 page");
    const across = bar(page).getByRole("button", { name: "Across pages" });
    const turned = bar(page).getByRole("button", { name: "Landscape" });

    // Across pages: tried while pointed at, then written, and it stays pressed.
    await expect(across).toHaveAttribute(
      "title",
      "Let the table go on at the top of the next page, under its headings again",
    );
    // This table is whole on its page either way, so no page is drawn otherwise and nothing
    // is outlined: the trial says so.
    await pointAt(across, mouseWorks);
    await expect(tried(page)).toHaveText("Tried, not yet written");
    await expect(areas(page)).toHaveCount(0);
    expect(await shownText(page)).toBe(TEXT);
    await pointAway(page, across, mouseWorks);
    await expect(tried(page)).toHaveText("");
    await press(across);
    const running = TEXT.replace("#figure(", "#show <tbl-1>: set block(breakable: true)\n#figure(");
    await expect.poll(() => shownText(page)).toBe(running);
    await expect(across).toHaveAttribute("aria-pressed", "true");
    await expect(across).toHaveAttribute(
      "title",
      "The table runs across pages. Press to keep it whole on one page",
    );
    await expect(name(page)).toHaveText("Table 1, row 1, column 1");

    // Landscape with it: the two lines round both, a page of its own that is wider than high.
    await pointAt(turned, mouseWorks);
    await expect(tried(page)).toHaveText(/^Tried on page \d, not yet written$/);
    await pointAway(page, turned, mouseWorks);
    await press(turned);
    const both = running
      .replace("#show <tbl-1>", "#page(flipped: true)[\n#show <tbl-1>")
      .replace(") <tbl-1>", ") <tbl-1>\n]");
    await expect.poll(() => shownText(page)).toBe(both);
    await expect(turned).toHaveAttribute("aria-pressed", "true");
    await expect(across).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("paper-pages")).toHaveText("3 pages");
    await expect(foot(page)).toHaveText(SET);
    await expect(edges(page)).toHaveCount(8);
    const second = await sheets(page).nth(1).boundingBox();
    expect(second?.width ?? 0).toBeGreaterThan((second?.height ?? 0) * 1.2);
    const firstSheet = await sheets(page).first().boundingBox();
    expect(firstSheet?.height ?? 0).toBeGreaterThan((firstSheet?.width ?? 0) * 1.2);
    // The cells are drawn on the turned page.
    await expect(sheets(page).nth(1).getByTestId("paper-cells")).toHaveCount(1);

    // Each pressed again: the paper is the text it was, by ⌘Z too.
    await press(turned);
    await expect.poll(() => shownText(page)).toBe(running);
    await expect(turned).toHaveAttribute("aria-pressed", "false");
    await press(across);
    await expect.poll(() => shownText(page)).toBe(TEXT);
    await expect(across).toHaveAttribute("aria-pressed", "false");
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(running);
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(both);
    await undo(page);
    await undo(page);
    await expect.poll(() => shownText(page)).toBe(TEXT);

    // A table with no label: Across pages is greyed and says what it needs. Landscape is not.
    await typed(page, TEXT.replace(") <tbl-1>", ")"));
    await cursorAt(page, FIRST_ROW, FIRST);
    await expect(name(page)).toHaveText(/^Table( 1)?, row 1, column 1$/);
    await expect(across).toBeDisabled();
    await expect(across).toHaveAttribute(
      "title",
      "Across pages needs a label after the table's closing bracket, such as <tbl-1>",
    );
    await expect(turned).toBeEnabled();
  });

  test("a table too long for its page goes on across pages, under its headings again, once Across pages is pressed", async ({
    page,
    press,
    mouseWorks,
  }) => {
    test.slow();
    await sample(page, press);
    // Sixty rows under two headings: more than a page holds.
    const long = [
      "Before.",
      "",
      "#figure(",
      "  table(",
      "    columns: 2,",
      "    table.header([Name], [Value]),",
      ...Array.from({ length: 60 }, (_one, row) => `    [r${row + 1}], [v${row + 1}],`),
      "  ),",
      "  caption: [Long.],",
      ") <tbl-long>",
      "",
      "After.",
    ].join("\n");
    await box(page).focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(long);
    await expect(foot(page)).toHaveText(SET);
    // The source is longer than its pane: back to its head, where the table begins.
    await page.keyboard.press("ControlOrMeta+Home");
    await expect(lineOf(page, 1)).toHaveText("Before.");
    await cursorAt(page, 6, "    table.header([".length);
    await expect(name(page)).toHaveText("Table 1, heading, column 1");
    // Kept whole, the table stands on one page, which it runs off at the foot.
    const drawn = page.getByTestId("paper-cells");
    await expect(drawn).toHaveCount(1);
    const pagesBefore = await page.getByTestId("paper-pages").textContent();

    const across = bar(page).getByRole("button", { name: "Across pages" });
    await pointAt(across, mouseWorks);
    await expect(tried(page)).toHaveText(/^Tried on pages \d to \d, not yet written$/);
    await expect.poll(() => drawn.count()).toBeGreaterThan(1);
    await pointAway(page, across, mouseWorks);
    await expect(tried(page)).toHaveText("");
    await expect(drawn).toHaveCount(1);

    await press(across);
    await expect(lineOf(page, 3)).toHaveText("#show <tbl-long>: set block(breakable: true)");
    await expect(lineOf(page, 4)).toHaveText("#figure(");
    await expect(across).toHaveAttribute("aria-pressed", "true");
    await expect(foot(page)).toHaveText(SET);
    // The table begins on the first page now and goes on: its cells are drawn on each page
    // it runs over, the two headings at the head of each.
    await expect.poll(() => drawn.count()).toBeGreaterThan(1);
    await expect(sheets(page).first().getByTestId("paper-cells")).toHaveCount(1);
    await expect(sheets(page).nth(1).getByTestId("paper-cells")).toHaveCount(1);
    expect(await page.getByTestId("paper-pages").textContent()).not.toBe("1 page");
    // Pressed again, the table is whole on one page as before.
    await press(across);
    await expect(lineOf(page, 3)).toHaveText("#figure(");
    await expect(across).toHaveAttribute("aria-pressed", "false");
    await expect(foot(page)).toHaveText(SET);
    await expect(drawn).toHaveCount(1);
    await expect(page.getByTestId("paper-pages")).toHaveText(pagesBefore ?? "");
  });
});
