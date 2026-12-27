// The Data place (release 0.2, step 13; open decision #75): the frames of the run, each by the
// statement that made it, and the frame chosen as a grid drawn as it is scrolled, every cell
// as the engine prints it.
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import {
  chooseVariable,
  EXAMPLE,
  expect,
  frameShown,
  scriptText,
  test,
  useExample,
  write,
  ownProject,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";

// Copying asks the browser for the clipboard; Chromium under test grants it only when told.
test.beforeEach(async ({ browserName, context }) => {
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  }
});

async function ran(page: Page, press: (target: ReturnType<Page["locator"]>) => Promise<void>) {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  );
  // The place is ready once it says which frame it shows: a press on a word of its row made
  // while the row was still being drawn is lost now and then in WebKit (3 December 2026, and
  // again on 13 December, in "Hide all and Show all", under the whole suite's load).
  await frameShown(page);
}

// The panes of the Data place (release 0.2.1, step 7a; open decision #203): the frames of the
// run at the left, open at first, and the variables at the right, closed at first.
const bar = (page: Page) => page.getByRole("toolbar", { name: "Data: its panes and its controls" });
/** The menu of the frames of the run, in the place's row (release 0.3.1; open decision #245). */
const framesButton = (page: Page) => bar(page).locator('button[aria-haspopup="menu"]');
const framesMenu = (page: Page) =>
  page.getByRole("menu", { name: "Frames of each script's latest run" });
async function chooseFrame(
  page: Page,
  press: (target: ReturnType<Page["locator"]>) => Promise<void>,
  frame: string,
): Promise<void> {
  await press(framesButton(page));
  await press(framesMenu(page).getByRole("menuitem", { name: new RegExp(`^${frame}, `) }));
}
const variablesPane = (page: Page) => page.getByRole("region", { name: "Variables" });
const variablesLink = (page: Page) =>
  bar(page).getByRole("button", { name: "Variables", exact: true });
const dataLink = (page: Page) => bar(page).getByRole("button", { name: "Grid", exact: true });

test("the frames of the run are a menu of the row, each by the statement that made it; the row says the frame's size and its line", async ({
  page,
  press,
}) => {
  // Release 0.3.1, step 8a (open decision #245, which revises #203): until then the frames
  // were a pane at the left, with a link of its own in the bar.
  await ran(page, press);
  await expect(page.getByRole("complementary")).toHaveCount(0);
  await expect(bar(page).getByRole("button", { name: "Frames of the run" })).toHaveCount(0);
  await expect(framesButton(page)).toHaveCount(1);
  // The row (release 0.5, step 10; open decision #476, point 3): the frame's name, the menu
  // of every frame, and how many there are.
  await expect(framesButton(page)).toHaveText("Open frame ▾");
  await expect(framesButton(page)).toHaveAttribute("aria-haspopup", "menu");
  await expect(page.getByTestId("frame-header")).toHaveText("wages");
  await expect(page.getByTestId("frame-count")).toHaveText("2 frames");
  // Its size, in the engine's words, and what made it are said once, at the grid's foot.
  await expect(page.getByTestId("frame-size")).toHaveText(
    "18,412 rows × 11 variables, panel worker × year",
  );
  await expect(page.getByTestId("frame-line")).toHaveText("made by main.zeff, line 4");
  await expect(bar(page)).not.toContainText(/rows ×|line \d/);
  // What the place shows: the grid, and not the variables until they are asked for.
  const shows = bar(page).getByRole("group", { name: "What the place shows" });
  await expect(shows.getByRole("button")).toHaveText(["Grid", "Variables"]);
  await expect(shows.getByRole("button", { name: "Grid" })).toHaveAttribute("aria-pressed", "true");
  await expect(variablesLink(page)).toHaveAttribute("aria-pressed", "false");
  await expect(variablesPane(page)).toHaveCount(0);
  // The menu: every frame of the run, with its size and its line.
  await press(framesButton(page));
  await expect(framesMenu(page)).toContainText("2 frames from 1 script");
  const listed = framesMenu(page).getByRole("menuitem");
  await expect(listed).toHaveText(["wages", "w2010"]);
  await expect(listed.nth(0)).toHaveAttribute("data-keys", "18,412 × 11, line 4");
  await expect(listed.nth(0)).toHaveAttribute("aria-current", "true");
  await expect(listed.nth(1)).toHaveAccessibleName(/^w2010, [\d,]+ × 11, line 5$/);
  // By the keyboard: the arrows move, Enter chooses, and the row says the frame chosen.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(framesMenu(page)).toHaveCount(0);
  await expect(page.getByTestId("frame-header")).toHaveText("w2010");
  await expect(page.getByTestId("frame-size")).toHaveText(
    /^[\d,]+ rows × 11 variables(, panel worker × year)?$/,
  );
  await expect(page.getByTestId("frame-line")).toHaveText("made by main.zeff, line 5");
  await expect(page.getByRole("grid", { name: "The rows of w2010" })).toBeVisible();
  // And by a press.
  await chooseFrame(page, press, "wages");
  await expect(page.getByTestId("frame-header")).toHaveText("wages");
  // The row, in the order of the ruling: the frame, the menu, the count, what the place shows, the
  // rows to keep, the search of the cells, and Copy as Zeff; all on one line of 36 pixels.
  const parts = [
    page.getByTestId("frame-header"),
    framesButton(page),
    page.getByTestId("frame-count"),
    shows,
    bar(page).getByRole("textbox", { name: "Keep rows where" }),
    bar(page).getByRole("button", { name: "Keep", exact: true }),
    bar(page).getByRole("searchbox", { name: "Search the cells" }),
    bar(page).getByRole("button", { name: "Copy as Zeff" }),
  ];
  const lefts: number[] = [];
  for (const part of parts) lefts.push((await part.boundingBox())!.x);
  expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
  expect((await bar(page).boundingBox())!.height).toBe(36);
  // The grid takes the place's whole width, from the side menu to the window's edge.
  const grid = (await page.getByRole("grid").boundingBox())!;
  expect([grid.x, grid.x + grid.width]).toEqual([52, page.viewportSize()!.width]);
});

test("a press on a column's head chooses the column and opens the variable's card at the right; until then the grid has the whole width", async ({
  page,
  press,
}) => {
  // Release 0.4, step 7 (open decision #266, the row "A column's head pressed"). From 0.3.1
  // to 0.3.2 a press selected the column and a line under the table said its summary.
  await ran(page, press);
  const grid = page.getByRole("grid");
  const card = page.getByTestId("variable-card");
  const foot = page.getByTestId("data-foot");
  const head = (name: string) => grid.getByRole("columnheader", { name, exact: true });
  const pick = (name: string) => head(name).getByRole("button").first();
  // Nothing chosen: no card, the grid to the window's edge, and the line says how.
  await expect(card).toHaveCount(0);
  await expect(foot).toContainText("Press a column's head for its card");
  await expect(grid.locator(".cell.of-chosen")).toHaveCount(0);
  const whole = (await grid.boundingBox())!;
  expect(whole.x + whole.width).toBe(page.viewportSize()!.width);
  // A number: its head pressed, which says so to a screen reader; the card at the right.
  await press(pick("wage"));
  await expect(pick("wage")).toHaveAttribute("aria-pressed", "true");
  await expect(card).toBeVisible();
  await expect(card.getByRole("heading", { name: "wage", exact: true })).toBeVisible();
  await expect(variablesPane(page)).toHaveCount(0);
  const [table, beside] = [(await grid.boundingBox())!, (await card.boundingBox())!];
  expect(beside.x).toBeGreaterThanOrEqual(table.x + table.width - 1);
  expect(beside.x + beside.width).toBe(page.viewportSize()!.width);
  await expect(foot).not.toContainText("Press a column's head");
  // Its figures are the engine's.
  await expect(card.getByTestId("variable-asking")).toHaveCount(0);
  const statistics = card.getByTestId("variable-statistics");
  await expect(statistics).toContainText("mean");
  await expect(statistics).toContainText("median");
  // Its cells are tinted, every row of the column and no other column's.
  const tinted = await grid.locator('[data-testid="data-row"] .cell.of-chosen').count();
  expect(tinted).toBe(await grid.getByTestId("data-row").count());
  expect(tinted).toBeGreaterThan(10);
  // **Show in Variables**: the same card in the Variables tab.
  await press(card.getByRole("button", { name: "Show in Variables ›" }));
  const pane = variablesPane(page);
  await expect(pane.getByRole("heading", { name: "wage", exact: true })).toBeVisible();
  const there = (await pane.getByTestId("variable-statistics").innerText()).replace(/\s+/g, " ");
  expect(there).toContain("mean");
  // Back in Data the column is still the one chosen; its head pressed again closes the card.
  await press(dataLink(page));
  await expect(pick("wage")).toHaveAttribute("aria-pressed", "true");
  await expect(card).toBeVisible();
  await press(pick("wage"));
  await expect(pick("wage")).toHaveAttribute("aria-pressed", "false");
  await expect(card).toHaveCount(0);
  // By the keyboard: Enter on a head; then another; and the card's × closes it.
  await pick("educ").focus();
  await page.keyboard.press("Enter");
  await expect(card.getByRole("heading", { name: "educ", exact: true })).toBeVisible();
  await pick("industry").focus();
  await page.keyboard.press("Enter");
  await expect(card.getByRole("heading", { name: "industry", exact: true })).toBeVisible();
  await expect(pick("educ")).toHaveAttribute("aria-pressed", "false");
  await expect(card.getByTestId("variable-asking")).toHaveCount(0);
  await expect(card.getByTestId("variable-statistics")).toContainText(/distinct values\s*\d+/);
  // The arrows of a head still sort, with the card open.
  await press(head("industry").getByRole("button", { name: "Sort by industry" }));
  await expect(head("industry").getByRole("button", { name: "Sort by industry" })).toHaveText("↑");
  await expect(card.getByRole("heading", { name: "industry", exact: true })).toBeVisible();
  await press(card.getByRole("button", { name: "Close the card" }));
  await expect(card).toHaveCount(0);
});

test("a whole number's least, median and greatest are said as the engine prints each of those values alone, and its mean and sd as its summary prints them", async ({
  page,
  press,
}) => {
  // The owner's, in use, on 3 December 2026: `female` selected, the line read "min 0.000 ·
  // median 0 · max 1.000". The least and the greatest were cells of the engine's summary
  // table, which prints every figure to three decimals; the median was the engine's print of
  // the value itself.
  await ran(page, press);
  const grid = page.getByRole("grid");
  const card = page.getByTestId("variable-card");
  const pick = (name: string) =>
    grid.getByRole("columnheader", { name, exact: true }).getByRole("button").first();
  /** What the engine prints for a statement typed in the console line. */
  const entries = page.getByRole("log", { name: "Console output" }).getByTestId("entry");
  const printedFor = async (statement: string) => {
    const before = await entries.count();
    const field = page.getByRole("textbox", { name: /^Console/ });
    await field.fill(statement);
    await field.press("Enter");
    await expect(entries).toHaveCount(before + 1);
    const printed = entries.last().getByTestId("console-printed");
    await expect(printed).not.toBeEmpty();
    return (await printed.innerText()).trim();
  };
  /** The card's statistics, each by its name (release 0.4, step 7: the line under the table is gone). */
  const figures = async () =>
    Object.fromEntries(
      await card
        .getByTestId("variable-statistics")
        .locator("tr")
        .evaluateAll((rows) =>
          rows.map((row) => [
            row.querySelector("th")?.textContent?.trim() ?? "",
            row.querySelector("td")?.textContent?.trim() ?? "",
          ]),
        ),
    ) as Record<string, string>;
  for (const name of ["female", "educ"]) {
    await press(pick(name));
    await expect(card.getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(card.getByTestId("variable-asking")).toHaveCount(0);
    const said = await figures();
    for (const key of ["mean", "sd", "min", "median", "max"]) expect(said[key], name).toBeDefined();
    // The least, the median and the greatest: the engine's own print of each value alone.
    expect(said["min"], name).toBe(await printedFor(`wages.min(${name})`));
    expect(said["median"], name).toBe(await printedFor(`wages.median(${name})`));
    expect(said["max"], name).toBe(await printedFor(`wages.max(${name})`));
    for (const key of ["min", "median", "max"])
      expect(said[key], `${name} ${key}`).toMatch(/^\d+$/);
    // The mean and the sd: cells of the engine's summary of the variable, to three decimals.
    const summary = await printedFor(`wages.summary([${name}])`);
    for (const key of ["mean", "sd"]) {
      expect(said[key], `${name} ${key}`).toMatch(/^\d+\.\d{3}$/);
      expect(summary, `${name} ${key}`).toContain(said[key]!);
    }
  }
  // As the released engine printed them for the whole frame (tests/scripts/properties.json).
  // A console line makes the frames again, and the card asks its figures again.
  await expect(card.getByTestId("variable-statistics")).toContainText("min");
  expect((await figures())["min"]).toBe("8");
  expect((await figures())["max"]).toBe("20");
  // A number that is not whole is as it was: its least and greatest from its summary.
  await press(pick("wage"));
  await expect(card.getByRole("heading", { name: "wage", exact: true })).toBeVisible();
  await expect(card.getByTestId("variable-asking")).toHaveCount(0);
  const wage = await figures();
  expect(wage["min"]).toBe("3.530");
  expect(wage["max"]).toBe("152.390");
});

test("the rows of the table are 25 pixels high, under a head that holds each column's name, its kind where it is not a number's and, only when some are missing, their count in amber", async ({
  page,
  press,
}) => {
  await ran(page, press);
  const grid = page.getByRole("grid");
  await expect(grid.getByTestId("data-row").first()).toBeVisible();
  const heights = await grid
    .getByTestId("data-row")
    .evaluateAll((rows) => [...new Set(rows.map((row) => row.getBoundingClientRect().height))]);
  expect(heights).toEqual([25]);
  const tops = await grid
    .getByTestId("data-row")
    .evaluateAll((rows) => rows.slice(0, 4).map((row) => row.getBoundingClientRect().top));
  expect(tops.slice(1).map((top, at) => top - tops[at]!)).toEqual([25, 25, 25]);
  // Release 0.4, step 7 (open decision #266): no histogram and no summary line in a head.
  const head = (name: string) => grid.getByRole("columnheader", { name, exact: true });
  // A number's type is in the head's tooltip (release 0.4.1, step 3; open decision #425).
  await expect(head("wage").getByRole("button").first()).toHaveText(/^wage\s*211 NA$/);
  await expect(head("wage").getByRole("button").first()).toHaveAttribute("title", /^decimal, /);
  await expect(head("wage").getByTestId("head-missing")).toHaveCSS(
    "color",
    await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.color = "var(--warning)";
      document.body.append(probe);
      const colour = getComputedStyle(probe).color;
      probe.remove();
      return colour;
    }),
  );
  await expect(head("educ").getByRole("button").first()).toHaveText(/^educ$/);
  await expect(head("educ").getByRole("button").first()).toHaveAttribute(
    "title",
    /^whole number, /,
  );
  await expect(head("educ").getByTestId("head-missing")).toHaveCount(0);
  await expect(head("female").getByRole("button").first()).toHaveText(/^female\s*labelled$/);
  await expect(head("industry").getByRole("button").first()).toHaveText(/^industry\s*category$/);
  await expect(grid.getByTestId("spark")).toHaveCount(0);
  await expect(page.getByTestId("column-summary")).toHaveCount(0);
  // The line under the grid: the rows and the columns, and how a card is opened.
  await expect(page.getByTestId("data-foot")).toHaveText(
    /^18,412 rows × 11 variables, panel worker × year\s*11 of 11 columns shown\s*made by main\.zeff, line 4\s*Press a column's head for its card$/,
  );
});

test("the grid draws only the rows near its window, and every row is reached by scrolling", async ({
  page,
  press,
}) => {
  await ran(page, press);
  const grid = page.getByRole("grid");
  const rows = grid.getByTestId("data-row");
  await expect(rows.first()).toContainText("1");
  // Of 18,412 rows, only those near the window are on the page.
  expect(await rows.count()).toBeLessThan(120);
  // A row number and its cells; numbers to the right.
  await expect(grid.getByRole("columnheader", { name: "wage", exact: true })).toBeVisible();
  // Down to the last row: it is fetched and drawn.
  await grid.evaluate((node) => node.scrollTo(0, node.scrollHeight));
  const last = grid.locator('[data-testid="data-row"][aria-rowindex="18413"]');
  await expect(last).toBeVisible();
  await expect(last.getByRole("rowheader")).toHaveText("18412");
  await expect(last.getByRole("gridcell").first()).not.toHaveText("…");
  // The header stays at the top of the grid's window.
  const head = (await grid.getByRole("columnheader", { name: "wage", exact: true }).boundingBox())!;
  const box = (await grid.boundingBox())!;
  expect(Math.abs(head.y - box.y)).toBeLessThan(2);
});

test("a missing value is written NA, never blank", async ({ page, press }) => {
  await ran(page, press);
  const grid = page.getByRole("grid");
  // The example's summary says 6 rows of wage in 2010 are missing; in the whole frame some are.
  const missing = grid.getByRole("gridcell", { name: "NA", exact: true });
  for (let step = 0; step < 60 && (await missing.count()) === 0; step++) {
    await grid.evaluate((node) => node.scrollBy(0, node.clientHeight * 3));
    await page.waitForTimeout(60);
  }
  await expect(missing.first()).toBeVisible();
  expect(await grid.getByRole("gridcell", { name: "", exact: true }).count()).toBe(0);
});

test("Columns ▾ hides and shows a variable by its box and by the keyboard; Hide all and Show all act on every one; hiding is kept for each frame", async ({
  page,
  press,
}) => {
  // Release 0.4, steps 7 and 8 (open decision #266): the boxes of the Variables list, and the ×
  // of a head, moved to **Columns ▾**; the Variables tab is the dictionary.
  await ran(page, press);
  const grid = page.getByRole("grid");
  const educ = grid.getByRole("columnheader", { name: "educ", exact: true });
  await expect(educ).toBeVisible();
  await expect(grid.getByRole("button", { name: "Hide educ" })).toHaveCount(0);
  const columns = page.getByTestId("columns-button");
  const list = page.getByRole("dialog", { name: "Columns shown" });
  await expect(columns).toHaveAccessibleName("Columns, 11 of 11 shown");
  await press(columns);
  await expect(list).toBeVisible();
  await expect(columns).toHaveAttribute("aria-expanded", "true");
  await expect(list.getByRole("checkbox")).toHaveCount(11);
  await expect(
    list.getByRole("listitem").filter({ has: page.locator(".mono", { hasText: /^wage$/ }) }),
  ).toContainText("decimal");
  const box = list.getByRole("checkbox", { name: "Show educ in the grid" });
  await box.uncheck();
  await expect(educ).toHaveCount(0);
  await expect(page.getByTestId("columns-count")).toHaveText("10 of 11 shown");
  await expect(columns).toHaveAccessibleName("Columns, 10 of 11 shown");
  await expect(page.getByTestId("data-foot")).toContainText("10 of 11 columns");
  // By the keyboard, the focus staying on the box.
  await box.focus();
  await page.keyboard.press("Space");
  await expect(box).toBeChecked();
  await expect(box).toBeFocused();
  await expect(educ).toBeVisible();
  // Escape closes it, the focus back on its button.
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  await expect(columns).toBeFocused();
  // Hide all; another frame keeps its own; Show all.
  await press(columns);
  await press(list.getByRole("button", { name: "Hide all" }));
  await expect(grid.getByRole("columnheader")).toHaveCount(1);
  await press(page.getByTestId("frame-size"));
  await expect(list).toHaveCount(0);
  await chooseFrame(page, press, "w2010");
  await expect(columns).toHaveAccessibleName("Columns, 11 of 11 shown");
  await chooseFrame(page, press, "wages");
  await expect(columns).toHaveAccessibleName("Columns, 0 of 11 shown");
  await press(columns);
  await press(list.getByRole("button", { name: "Show all" }));
  await expect(educ).toBeVisible();
  await expect(columns).toHaveAccessibleName("Columns, 11 of 11 shown");
});

test("Variables is the dictionary: one row a variable, Find over names and labels, the chips, and a row pressed opens the card at the right", async ({
  page,
  press,
}) => {
  // Release 0.4, step 8 (open decision #266, the rows Variables and The card). From 0.3.1 to
  // 0.3.2 Variables was a list of names, one variable shown in its place.
  await ran(page, press);
  const grid = page.getByRole("grid");
  const pane = variablesPane(page);
  await press(variablesLink(page));
  await expect(variablesLink(page)).toHaveAttribute("aria-pressed", "true");
  await expect(grid).toHaveCount(0);
  const rows = pane.getByTestId("dictionary-row");
  await expect(rows).toHaveCount(11);
  expect((await pane.boundingBox())!.x).toBe(52);
  const row = (name: string) => pane.locator(`[data-testid="dictionary-row"][data-name="${name}"]`);
  const cells = async (name: string) =>
    (await row(name).getByRole("cell").allInnerTexts()).map((one) =>
      one.replace(/\s+/g, " ").trim(),
    );
  // A number: its name and label, its type, no values, its missing, its measure, its summary.
  await expect(row("wage").getByTestId("dictionary-summary")).toHaveText(/^mean \S+ sd \S+$/);
  const wage = await cells("wage");
  expect(wage[1]).toMatch(/^wage /);
  expect(wage[2]).toBe("Float");
  expect(wage[3]).toBe("—");
  expect(wage[4]).toBe("211");
  // A labelled variable: its codes and labels, and its shares as the engine's tabulate gives them.
  const union = await cells("union");
  expect(union[2]).toBe("Int, labels");
  expect(union[3]).toBe("0 no, 1 yes");
  expect(union[4]).toBe("none");
  expect(union[7]).toBe("no 68.2%, yes 31.8%, no NA");
  // A category: its levels counted, and its largest level.
  await expect(row("industry").getByTestId("dictionary-summary")).toHaveText(
    /^largest \S+ [\d.]+%$/,
  );
  // Find, over names and labels.
  const find = pane.getByRole("searchbox", { name: "Find a variable or a label" });
  await find.fill("hour");
  await expect(rows).toHaveCount(2);
  await expect(row("hours")).toHaveCount(1);
  await expect(row("wage")).toHaveCount(1);
  await expect(row("wage").locator("mark")).toHaveText("Hour");
  await find.fill("");
  // The chips: all, the numbers, the labelled, the categories, those with missing values.
  const chips = pane.getByRole("group", { name: "Which variables" }).getByRole("button");
  await expect(chips).toHaveText([
    /^All\s*11$/,
    /^Numbers\s*8$/,
    /^Labelled\s*2$/,
    /^Categories\s*1$/,
    /^With missing\s*3$/,
  ]);
  for (const [at, count] of [
    [1, 8],
    [2, 2],
    [3, 1],
    [4, 3],
    [0, 11],
  ] as const) {
    await press(chips.nth(at));
    await expect(chips.nth(at)).toHaveAttribute("aria-pressed", "true");
    await expect(rows).toHaveCount(count);
  }
  // A row pressed: the card at the right, the same card as Data's.
  const card = pane.getByTestId("variable-card");
  await expect(card).toHaveCount(0);
  await press(row("wage").getByRole("button").first());
  await expect(card.getByRole("heading", { name: "wage", exact: true })).toBeVisible();
  await expect(row("wage")).toHaveClass(/sel/);
  await expect(card.getByTestId("variable-statistics")).toContainText("mean");
  const [table, beside] = [
    (await pane.locator(".dict").boundingBox())!,
    (await card.boundingBox())!,
  ];
  // The dictionary scrolls within its own width, at the card's left.
  expect(beside.x).toBeGreaterThanOrEqual(table.x + table.width - 1);
  expect(beside.x + beside.width).toBe(page.viewportSize()!.width);
  // **Show in Grid**: the grid, the same card at its right.
  await press(card.getByRole("button", { name: "Show in Grid ›" }));
  await expect(grid).toBeVisible();
  await expect(
    page.getByTestId("variable-card").getByRole("heading", { name: "wage", exact: true }),
  ).toBeVisible();
  await press(variablesLink(page));
  await expect(card.getByRole("heading", { name: "wage", exact: true })).toBeVisible();
  await press(card.getByRole("button", { name: "Close the card" }));
  await expect(card).toHaveCount(0);
});

// Step 14b: the view kept to a condition, sorted and searched by the engine; the headers'
// distributions; copying a range; Copy as Zeff (#114).

/** The numbers of a column among the rows drawn, in order. */
async function numbers(page: Page, column: number): Promise<number[]> {
  const rows = page.getByRole("grid").getByTestId("data-row");
  const count = Math.min(await rows.count(), 8);
  const found: number[] = [];
  for (let at = 0; at < count; at++) {
    const cell = rows.nth(at).getByRole("gridcell").nth(column);
    found.push(Number(await cell.textContent()));
  }
  return found;
}

test("a header sorts the rows as data.sort does, and Copy as Zeff copies the sort", async ({
  page,
  press,
}) => {
  await ran(page, press);
  const grid = page.getByRole("grid");
  const sort = grid.getByRole("button", { name: "Sort by wage" });
  await press(sort);
  await expect(sort).toHaveText("↑");
  await press(sort);
  await expect(sort).toHaveText("↓");
  // wage is the third variable: its column is the third cell of a row.
  await expect
    .poll(async () => {
      const wages = await numbers(page, 2);
      return wages.length > 3 && wages.every((one, at) => at === 0 || one <= wages[at - 1]!);
    })
    .toBe(true);
  // Sorting keeps every row.
  await expect(page.getByTestId("kept-count")).toHaveCount(0);
  await press(page.getByRole("button", { name: "Copy as Zeff" }));
  await expect(page.getByTestId("data-copied")).toHaveText("copied wages.sort(wage, desc: true)");
  // Pressed once more, the sort is gone and nothing is left to copy.
  await press(sort);
  await expect(sort).toHaveText("↕");
  await expect(page.getByRole("button", { name: "Copy as Zeff" })).toBeDisabled();
});

test("a condition keeps the rows where gives, with a live count, and says what the engine said", async ({
  page,
  press,
}) => {
  await ran(page, press);
  const where = page.getByRole("textbox", { name: "Keep rows where" });
  await where.fill("year == 2015 && female == 1");
  await where.press("Enter");
  await expect(page.getByTestId("kept-count")).toHaveText(/^[\d,]+ of 18,412 rows$/);
  // year is the second variable: every row drawn is of 2015.
  await expect.poll(async () => (await numbers(page, 1)).every((one) => one === 2015)).toBe(true);
  await press(page.getByRole("button", { name: "Copy as Zeff" }));
  await expect(page.getByTestId("data-copied")).toHaveText(
    "copied wages.where(year == 2015 && female == 1)",
  );
  // The note of rows dropped where the condition was NA, in the engine's words.
  await where.fill("exper > 10");
  await where.press("Enter");
  await expect(page.getByTestId("filter-said")).toHaveText(/^note/);
  // A condition the engine cannot run: its error, and every row.
  await where.fill("yaer > 1");
  await where.press("Enter");
  await expect(page.getByTestId("filter-said")).toHaveText(/^error/);
  await expect(page.getByRole("alert")).toBeVisible();
  await press(page.getByRole("button", { name: "Clear" }));
  await expect(where).toHaveValue("");
  await expect(page.getByTestId("kept-count")).toHaveCount(0);
});

test("a search keeps the rows with a cell that holds it, and marks the cells", async ({
  page,
  press,
}) => {
  await ran(page, press);
  await page.getByRole("searchbox", { name: "Search the cells" }).fill("mining");
  await expect(page.getByTestId("kept-count")).toHaveText(/^[\d,]+ of 18,412 rows$/);
  const rows = page.getByRole("grid").getByTestId("data-row");
  await expect(rows.first().locator(".cell.match")).toHaveText("Mining");
  // A search is the viewer's alone: there is nothing to copy as Zeff.
  await expect(page.getByRole("button", { name: "Copy as Zeff" })).toBeDisabled();
  await page.getByRole("searchbox", { name: "Search the cells" }).fill("");
  await expect(page.getByTestId("kept-count")).toHaveCount(0);
});

test("a variable's card draws its distribution, as the engine counts it; a head draws none", async ({
  page,
  press,
}) => {
  // Release 0.4, step 7 (open decision #266): the small histogram of each head went to the card.
  await ran(page, press);
  const grid = page.getByRole("grid");
  const card = page.getByTestId("variable-card");
  const pick = (name: string) =>
    grid.getByRole("columnheader", { name, exact: true }).getByRole("button").first();
  await expect(grid.getByTestId("spark")).toHaveCount(0);
  await press(pick("female"));
  const female = card.getByTestId("variable-shape");
  await expect(female).toHaveAttribute("aria-label", "male 9,491, female 8,921");
  await expect(female.locator("rect")).toHaveCount(2);
  await press(pick("wage"));
  await expect(card.getByTestId("variable-shape")).toHaveAttribute(
    "aria-label",
    /^\d+ bins of the engine's histogram$/,
  );
});

test("a range of cells is copied as the engine wrote them", async ({
  page,
  press,
  browserName,
}) => {
  await ran(page, press);
  const rows = page.getByRole("grid").getByTestId("data-row");
  await rows.nth(0).getByRole("gridcell").nth(1).click();
  await rows
    .nth(2)
    .getByRole("gridcell")
    .nth(3)
    .click({ modifiers: ["Shift"] });
  await expect(page.getByRole("button", { name: "Copy 3 × 3 cells" })).toBeVisible();
  await expect(page.getByRole("gridcell", { selected: true })).toHaveCount(9);
  await page.getByRole("grid").press("ControlOrMeta+c");
  await expect(page.getByTestId("data-copied")).toHaveText("copied 3 rows × 3 columns of cells");
  if (browserName === "chromium") {
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    const lines = copied.trimEnd().split("\n");
    expect(lines).toHaveLength(3);
    for (let at = 0; at < 3; at++) {
      const cells = await rows.nth(at).getByRole("gridcell").allTextContents();
      expect(lines[at]).toBe(cells.slice(1, 4).join("\t"));
    }
  }
});

// Step 7b: one variable's properties, every number a cell of what the engine prints for the
// statements of tests/scripts/properties.json, which the released `zeff run` printed.
const KEPT = (
  JSON.parse(readFileSync(new URL("../scripts/properties.json", import.meta.url), "utf8")) as {
    cases: { base: string; name: string; key: string; printed: string }[];
  }
).cases;
const kept = (base: string, name: string) =>
  KEPT.filter((one) => one.base === base && one.name === name)
    .map((one) => one.printed)
    .join("\n");

/** Choose a variable by its column's header, and wait until the engine has answered. */
async function chosen(
  page: Page,
  press: (target: ReturnType<Page["locator"]>) => Promise<void>,
  name: string,
) {
  return chooseVariable(page, press, name);
}
/** The rows of a table of the pane, each as its cells. */
const rowsOf = (table: ReturnType<Page["locator"]>) =>
  table
    .locator("tbody tr, tfoot tr")
    .evaluateAll((rows) =>
      rows.map((row) => [...row.children].map((cell) => cell.textContent?.trim() ?? "")),
    );

test("a number's properties are the engine's: its type, its rows and missing, its distribution and its statistics", async ({
  page,
  press,
}) => {
  await ran(page, press);
  const pane = await chosen(page, press, "wage");
  await expect(pane.getByTestId("variable-label")).not.toBeEmpty();
  await expect(pane.getByTestId("variable-facts")).toHaveText(
    /Type\s*Float\s*Unit\s*USD per hour\s*Rows\s*18,412\s*Missing\s*211, 1\.1 %/,
  );
  const statistics = await rowsOf(pane.getByTestId("variable-statistics"));
  expect(statistics).toEqual([
    ["N", "18,201"],
    ["mean", "27.370"],
    ["sd", "14.027"],
    ["min", "3.530"],
    ["first quartile", "17.56"],
    ["median", "24.35"],
    ["third quartile", "33.73"],
    ["max", "152.390"],
    ["distinct values", "5022"],
  ]);
  // Every number of the pane is a cell of what the released `zeff run` printed: none is the
  // interface's own.
  const printed = kept("wages", "wage");
  for (const [, cell] of statistics) expect(printed).toContain(cell);
  for (const cell of ["18,412", "211", "1.1"]) expect(printed).toContain(cell);
  // The distribution is drawn from the engine's bins, with the least and the greatest at its ends.
  await expect(pane.getByTestId("variable-shape")).toHaveAttribute(
    "aria-label",
    /^\d+ bins of the engine's histogram$/,
  );
  await expect(pane.locator(".ends")).toHaveText(/^3\.530\s*152\.390$/);
  // A number of many values is not counted value by value.
  await expect(pane.getByTestId("variable-values")).toHaveCount(0);
});

test("a category's properties are each level's count and share, and a whole number of few labelled values has both", async ({
  page,
  press,
}) => {
  await ran(page, press);
  const pane = await chosen(page, press, "industry");
  await expect(pane.getByTestId("variable-facts")).toHaveText(
    /Type\s*Category\s*Rows\s*18,412\s*Missing\s*0$/,
  );
  const levels = await rowsOf(pane.getByTestId("variable-values"));
  expect(levels).toHaveLength(13);
  expect(levels[0]).toEqual(["Agriculture", "535", "2.9"]);
  expect(levels[11]).toEqual(["Public administration", "1,421", "7.7"]);
  expect(levels[12]).toEqual(["Total", "18,412", "100.0"]);
  const printed = kept("wages", "industry");
  for (const row of levels) for (const cell of row) expect(printed).toContain(cell);
  expect(await rowsOf(pane.getByTestId("variable-statistics"))).toEqual([
    ["N", "18,412"],
    ["distinct values", "12"],
  ]);
  // Years of schooling, a whole number of thirteen values: the engine draws it as a number
  // (its header is a histogram), so it has a number's statistics and is not counted by value.
  await chosen(page, press, "educ");
  expect(await rowsOf(pane.getByTestId("variable-statistics"))).toEqual([
    ["N", "18,412"],
    ["mean", "13.491"],
    ["sd", "2.485"],
    // (A whole number's least and greatest are the engine's prints of those values alone,
    // as its median is: the owner's ruling of 3 December 2026. Until then `8.000`, `20.000`.)
    ["min", "8"],
    ["first quartile", "12"],
    ["median", "14"],
    ["third quartile", "15"],
    ["max", "20"],
    ["distinct values", "13"],
  ]);
  await expect(pane.getByTestId("variable-values")).toHaveCount(0);
  // Union membership, a whole number of two labelled values: a number's statistics, and each
  // value counted under its label.
  await chosen(page, press, "union");
  const member = await rowsOf(pane.getByTestId("variable-statistics"));
  expect(member).toEqual([
    ["N", "18,412"],
    ["mean", "0.318"],
    ["sd", "0.466"],
    ["min", "0"],
    ["first quartile", "0"],
    ["median", "0"],
    ["third quartile", "1"],
    ["max", "1"],
    ["distinct values", "2"],
  ]);
  const members = await rowsOf(pane.getByTestId("variable-values"));
  expect(members).toEqual([
    ["no", "12,556", "68.2"],
    ["yes", "5,856", "31.8"],
    ["Total", "18,412", "100.0"],
  ]);
  const union = kept("wages", "union");
  for (const row of [...member, ...members]) {
    for (const cell of row.slice(1)) expect(union).toContain(cell);
  }
});

test("a frame kept to a condition gives that condition's statistics, asked again when it changes", async ({
  page,
  press,
}) => {
  await ran(page, press);
  const pane = await chosen(page, press, "wage");
  await expect(pane.getByTestId("variable-facts")).toContainText("18,412");
  const condition = page.getByRole("textbox", { name: "Keep rows where" });
  await condition.fill("year == 2015");
  await condition.press("Enter");
  await expect(page.getByTestId("kept-count")).toHaveText("2,179 of 18,412 rows");
  await expect(pane.getByTestId("variable-facts")).toHaveText(
    /Type\s*Float\s*Unit\s*USD per hour\s*Rows\s*2,179\s*Missing\s*27, 1\.2 %/,
  );
  const statistics = await rowsOf(pane.getByTestId("variable-statistics"));
  expect(statistics.slice(0, 1)).toEqual([["N", "2,152"]]);
  expect(statistics.slice(4, 7)).toEqual([
    ["first quartile", "17.6275"],
    ["median", "24.045"],
    ["third quartile", "33.175"],
  ]);
  expect(statistics.at(-1)).toEqual(["distinct values", "1661"]);
  const printed = kept("wages.where(year == 2015)", "wage");
  for (const [, cell] of statistics) expect(printed).toContain(cell);
  // The condition taken away, the whole frame's again.
  await condition.fill("");
  await condition.press("Enter");
  await expect(pane.getByTestId("variable-facts")).toContainText("18,412");
  await expect
    .poll(async () => (await rowsOf(pane.getByTestId("variable-statistics")))[0])
    .toEqual(["N", "18,201"]);
});

test("a variable's properties are of the frame of the script that ran, not of another script's frame of that name", async ({
  page,
  press,
}) => {
  // Found reading the hosted alpha at 0.2.1: both the returns to schooling and the showcase
  // of plots make a frame `wages`, of 15,571 and of 18,201 rows; with the showcase run, the
  // pane gave the statistics of the other script's.
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("plots.zeff");
  await page.keyboard.press("Enter");
  await expect.poll(() => scriptText(page)).toMatch(/^\/\/ Plots in Zeff/);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  );
  await expect(page.getByTestId("frame-size")).toHaveText(/^18,201 rows × 12 variables/);
  const pane = await chosen(page, press, "wage");
  // The showcase drops the rows without a wage: 18,201 rows, none missing.
  await expect(pane.getByTestId("variable-facts")).toHaveText(
    /Type\s*Float\s*Unit\s*USD per hour\s*Rows\s*18,201\s*Missing\s*0$/,
  );
  expect((await rowsOf(pane.getByTestId("variable-statistics")))[0]).toEqual(["N", "18,201"]);
});

test("a date's properties are its rows, its least and its greatest, and its distinct values", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, "let firms = dataset(firms)\n");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  );
  const pane = await chosen(page, press, "founded");
  await expect(pane.getByTestId("variable-facts")).toHaveText(
    /Type\s*Date\s*Rows\s*400\s*Missing\s*0$/,
  );
  expect(await rowsOf(pane.getByTestId("variable-statistics"))).toEqual([
    ["N", "400"],
    ["min", "1950-01-15"],
    ["max", "2009-11-26"],
    ["distinct values", "396"],
  ]);
  await expect(pane.getByTestId("variable-values")).toHaveCount(0);
  await expect(pane.getByTestId("variable-said")).toHaveCount(0);
});

test("the card changes nothing: an edit is offered as a statement, and looking at a variable writes none", async ({
  page,
  press,
}) => {
  await ran(page, press);
  const pane = variablesPane(page);
  // A category, a whole number and a variable with labelled codes. In 0.2 each offered a
  // change to copy as a statement, and from 0.2.1 none (#203); from 0.4 the card offers its
  // edits by name (#266, the row Edits in Variables), and nothing more until one is begun.
  const offered: Record<string, string[]> = {
    industry: ["Name", "Label", "Type", "Levels"],
    educ: ["Name", "Label", "Type"],
    union: ["Name", "Label", "Value labels", "Type"],
  };
  for (const name of ["industry", "educ", "union"]) {
    await chooseVariable(page, press, name);
    await expect(pane.getByRole("heading", { name, exact: true })).toBeVisible();
    const card = pane.getByTestId("variable-card");
    await expect(card.getByRole("combobox")).toHaveCount(0);
    await expect(card.getByRole("textbox")).toHaveCount(0);
    await expect(card.getByRole("button", { name: /copy|add to script/i })).toHaveCount(0);
    // What it does offer: the way to Data and the card's ×, its edits, and the script's lines.
    await expect(card.getByRole("button").nth(0)).toHaveText("Show in Grid ›");
    await expect(card.getByRole("button", { name: "Close the card" })).toHaveCount(1);
    await expect(card.getByTestId("variable-edits").getByRole("button")).toHaveText(
      offered[name] ?? [],
    );
    await expect(
      card.getByRole("button").filter({ hasNotText: /^(Show in Grid ›|×|line \d+)$/ }),
    ).toHaveCount((offered[name] ?? []).length);
  }
  // The script is as it was: the place wrote nothing into it.
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Script" }),
  );
  // (Folded, so that the editor draws the whole script and not only the lines near its window.)
  await press(page.getByRole("button", { name: "Fold all", exact: true }));
  await expect.poll(() => scriptText(page)).toBe(EXAMPLE);
});

test("every header shows its variable's whole name, its type and its count of NA", async ({
  page,
  press,
}) => {
  await ran(page, press);
  const grid = page.getByRole("grid");
  await expect(grid.getByRole("columnheader", { name: "wage", exact: true })).toBeVisible();
  const cut = await grid
    .locator(".vname, .vfacts")
    .evaluateAll((all) =>
      all
        .filter((one) => one.scrollWidth > one.clientWidth + 0.5)
        .map((one) => `${one.textContent} (${one.clientWidth} of ${one.scrollWidth} px)`),
    );
  expect(cut).toEqual([]);
});
