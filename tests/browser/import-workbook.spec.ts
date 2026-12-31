// The import preview of a workbook (release 0.5, step 20): the sheet chosen from the
// workbook's own list, the cells typed, and the readers of workbooks fetched the first time
// one is read, with their line. The workbooks are the engine's own (`tests/workbooks`).
import { readFileSync } from "node:fs";
import type { Locator, Page, Route } from "@playwright/test";
import {
  cursorTo,
  expect,
  faintText,
  filesWindow,
  openFiles,
  ownProject,
  printed,
  scriptText,
  smallestText,
  test,
  write,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
const READERS = /^\/assets\/zeff-readers-0\.11\.0-[0-9a-f]{16}\.wasm$/;
const readers = (url: URL) => READERS.test(url.pathname);

type Press = (target: Locator) => Promise<void>;

// What the app keeps for a visit without a network would answer for the readers in place of
// the host, and the tests here hold them back or cut them off.
test.use({ serviceWorkers: "block" });

const preview = (page: Page) => page.getByTestId("import-preview");
const statement = (page: Page) => page.getByTestId("import-statement");
const said = (page: Page) => page.getByTestId("import-said");
const sheet = (page: Page) => page.getByTestId("import-sheet");
const cells = (page: Page) => page.getByTestId("import-range");
const heads = (page: Page) => page.getByTestId("import-rows").locator("th .name");
const run = (page: Page) => page.getByRole("button", { name: "Run", exact: true });

/** The tests' own project with a short script, the cursor on its blank line, the files open. */
async function opened(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, "let a = 1\n\nprint(a)\n");
  await cursorTo(page, 2);
  await openFiles(page, press);
}

/** Add one of the engine's workbooks by the window's own chooser. */
async function add(page: Page, book: string): Promise<void> {
  await filesWindow(page)
    .getByLabel("Data files to add")
    .setInputFiles({
      name: book,
      mimeType: "application/octet-stream",
      buffer: readFileSync(new URL(`../workbooks/${book}`, import.meta.url)),
    });
}

test("a workbook added is previewed once its readers are fetched, a sheet is chosen and a range typed, and the statement written runs", async ({
  page,
  press,
}) => {
  test.slow();
  await page.setViewportSize({ width: 1280, height: 900 });
  // The readers are kept back, so that the line said while they come can be read.
  let open: () => void = () => {};
  const gate = new Promise<void>((done) => (open = done));
  await page.route(readers, async (route: Route) => {
    await gate;
    await route.continue();
  });
  await opened(page, press);
  await add(page, "deaths.xlsx");
  await expect(preview(page)).toHaveAccessibleName("Import deaths.xlsx");
  await expect(page.getByTestId("import-fetching")).toHaveText(
    /^Fetching the readers of Parquet, Excel and OpenDocument files, which a file of this project needs \(\d+\.\d MB, once\)\.$/,
  );
  await expect(sheet(page)).toBeDisabled();
  open();
  // The first sheet, all its cells, and what the reader says of them.
  await expect(heads(page).first()).toHaveText("Lots of people");
  await expect(page.getByTestId("import-fetching")).toHaveCount(0);
  await expect(statement(page)).toHaveText('let deaths = import("data/deaths.xlsx")');
  await expect(sheet(page).locator("option")).toHaveText(["arts", "other"]);
  await expect(sheet(page)).toHaveValue("arts");
  await expect(said(page)).toContainText("10 formulas are read as the values the spreadsheet");
  await expect(said(page)).toContainText("1 merged area (B4:E4) read as the value of its first");
  // A workbook has no separator to choose.
  await expect(page.getByTestId("import-separator")).toHaveCount(0);

  // With all these notes in a small window what is above scrolls, and OK and Cancel stay.
  await page.setViewportSize({ width: 1180, height: 640 });
  for (const button of ["import-ok", "import-cancel"]) {
    await expect(page.getByTestId(button)).toBeInViewport({ ratio: 1 });
  }
  expect(await preview(page).evaluate((one) => one.scrollHeight > one.clientHeight)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 900 });

  // Another sheet, by its name, and back to the first, which needs none.
  await sheet(page).selectOption("other");
  await expect(statement(page)).toHaveText(
    'let deaths = import("data/deaths.xlsx", sheet: "other")',
  );
  await expect(said(page)).toContainText("from sheet `other`, 2 of 2");
  await sheet(page).selectOption("arts");
  await expect(statement(page)).toHaveText('let deaths = import("data/deaths.xlsx")');

  // Cells that are none are said in the engine's words, and the sheets stay to choose from.
  await cells(page).fill("A5:");
  await expect(said(page)).toContainText('`range: "A5:"` is not a range of cells');
  await expect(sheet(page)).toHaveValue("arts");
  await cells(page).fill("A5:F15");
  await expect(heads(page)).toHaveText([
    "Name",
    "Profession",
    "Age",
    "Has kids",
    "Date of birth",
    "Date of death",
  ]);
  await expect(page.getByTestId("import-rows").locator("tbody tr").first()).toHaveText(
    /David Bowie\s*musician\s*69\s*true\s*1947-01-08\s*2016-01-10/,
  );
  await expect(page.getByTestId("import-facts")).toContainText("Shown are the first 8 of 10 rows.");
  await page.getByTestId("import-names").selectOption("snake");
  await expect(heads(page).nth(3)).toHaveText("has_kids");

  // OK writes it at the cursor, and the script reads the workbook as it was shown.
  await press(page.getByTestId("import-ok"));
  await expect(preview(page)).toHaveCount(0);
  const line = 'let deaths = import("data/deaths.xlsx", range: "A5:F15", names: snake)';
  await expect.poll(() => scriptText(page)).toBe(`let a = 1\n${line}\nprint(a)\n`);
  await write(page, `${line}\nprint(deaths.n_rows())\nprint(deaths.max(age))\n`);
  await press(run(page));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect.poll(() => printed(page)).toMatch(/^10\n\d+\n$/);
});

test("where the readers of workbooks do not come the preview says so, and Try again fetches them", async ({
  page,
  press,
}) => {
  test.slow();
  await page.setViewportSize({ width: 1180, height: 640 });
  const cut = (route: Route) => route.abort("internetdisconnected");
  await page.route(readers, cut);
  await opened(page, press);
  await add(page, "book.ods");
  await expect(said(page)).toContainText(
    "The readers of Parquet, Excel and OpenDocument files could not be fetched",
  );
  const again = page.getByTestId("import-again");
  await expect(again).toBeEnabled();
  expect((await again.boundingBox())!.width).toBeLessThan(160);
  await page.unroute(readers, cut);
  await press(again);
  // An OpenDocument spreadsheet, with a date of its own calendar.
  await expect(heads(page).first()).toHaveText("id");
  await expect(again).toHaveCount(0);
  await expect(said(page)).toContainText("data/book.ods read as OpenDocument: 3 rows");
  await expect(page.getByTestId("import-rows")).toContainText("2023-03-15");
  // The window is whole at this size, its words can be read, and a greyed control says why.
  const whole = await preview(page).evaluate((dialog) => {
    const box = dialog.getBoundingClientRect();
    return box.top >= 0 && box.bottom <= innerHeight && dialog.scrollWidth <= dialog.clientWidth;
  });
  expect(whole).toBe(true);
  expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
  expect(await faintText(preview(page))).toEqual([]);
  await press(page.getByTestId("import-cancel"));
  expect(await scriptText(page)).toBe("let a = 1\n\nprint(a)\n");
});
