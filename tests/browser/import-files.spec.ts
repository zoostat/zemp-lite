// The import preview of Parquet, Arrow and Stata files (release 0.5, step 21): the labels and
// missing codes a Stata file carries, in the preview and then in Variables; the columns of a
// Parquet file chosen; and a damaged Arrow file, which stops the engine in a browser (open
// decision #454), refused in one sentence with the app going on. The files are the engine's
// own (`tests/data-files`).
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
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
type Press = (target: Locator) => Promise<void>;

const preview = (page: Page) => page.getByTestId("import-preview");
const statement = (page: Page) => page.getByTestId("import-statement");
const said = (page: Page) => page.getByTestId("import-said");
const heads = (page: Page) => page.getByTestId("import-rows").locator("th .name");
const head = (page: Page, name: string) =>
  page
    .getByTestId("import-rows")
    .locator("th")
    .filter({ has: page.locator(".name", { hasText: new RegExp(`^${name}$`) }) });
const run = (page: Page) => page.getByRole("button", { name: "Run", exact: true });
const kept = (file: string) => readFileSync(new URL(`../data-files/${file}`, import.meta.url));

async function opened(page: Page, press: Press, text = "let a = 1\n\nprint(a)\n"): Promise<void> {
  await page.setViewportSize({ width: 1180, height: 640 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, text);
  await cursorTo(page, 2);
}

async function add(page: Page, press: Press, name: string, buffer: Buffer): Promise<void> {
  await openFiles(page, press);
  await filesWindow(page)
    .getByLabel("Data files to add")
    .setInputFiles({ name, mimeType: "application/octet-stream", buffer });
  await expect(preview(page)).toHaveAccessibleName(`Import ${name}`);
}

test("a Stata file is previewed with its labels, value labels and missing codes, and Variables has them after the run", async ({
  page,
  press,
}) => {
  test.slow();
  await opened(page, press);
  await add(page, press, "survey.dta", kept("haven_118.dta"));
  await expect(statement(page)).toHaveText('let survey = import("data/survey.dta")');
  // The value labels under the name, the codes of the missing values beside their count, and
  // the cells by their labels, as the engine prints them.
  await expect(head(page, "level").locator(".labels")).toContainText("low");
  await expect(head(page, "level").locator(".missing")).toHaveText(/^, \d NA from \.[a-z]/);
  await expect(page.getByTestId("import-rows").locator("th .label")).toHaveCount(2);
  await expect(page.getByTestId("import-rows").locator("tbody tr").first()).toContainText("low");
  await expect(said(page)).toContainText("data/survey.dta read as Stata, version 118");
  // The file says everything of itself: nothing is asked but how its names are written.
  for (const none of ["import-separator", "import-sheet", "import-columns", "import-header"]) {
    await expect(page.getByTestId(none)).toHaveCount(0);
  }
  expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
  expect(await faintText(preview(page))).toEqual([]);
  await expect(page.getByTestId("import-ok")).toBeInViewport({ ratio: 1 });
  const codes = (await head(page, "level").locator(".missing").innerText()).split("from ")[1]!;

  await press(page.getByTestId("import-ok"));
  await expect(preview(page)).toHaveCount(0);
  await press(run(page));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  );
  await press(page.getByRole("button", { name: "Variables", exact: true }));
  const row = page.locator('[data-testid="dictionary-row"][data-name="level"]');
  await expect(row).toContainText("low");
  await press(row.getByRole("button").first());
  await expect(page.getByTestId("variable-missing")).toContainText(
    `Their codes in the file: ${codes.trim()}.`,
  );
  // A quarter is a period, which this engine does not count: Variables asks nothing it would
  // refuse, and shows no refusal as a figure.
  const quarter = page.locator('[data-testid="dictionary-row"][data-name="quarter"]');
  await expect(quarter.getByTestId("dictionary-summary")).toHaveText("—");
  await press(quarter.getByRole("button").first());
  await expect(page.getByTestId("variable-missing")).toHaveText(
    "1 of 5 values are missing: read as NA.",
  );
  await expect(page.getByTestId("variable-said")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Variables" })).not.toContainText("error[");
});

test("the columns of a Parquet file are chosen, and the statement reads those alone", async ({
  page,
  press,
}) => {
  test.slow();
  await opened(page, press);
  await add(page, press, "wide.parquet", kept("r_wide.parquet"));
  const columns = page.getByTestId("import-columns");
  await expect(columns).toHaveText("All 121");
  await expect(heads(page)).toHaveCount(121);
  await press(columns);
  const fields = page.getByTestId("import-fields");
  await expect(fields.getByRole("checkbox")).toHaveCount(121);
  // None is nothing to read yet, and OK says so.
  await press(fields.getByRole("button", { name: "None" }));
  await expect(page.getByTestId("import-ok")).toBeDisabled();
  await expect(page.getByTestId("import-ok")).toHaveAttribute(
    "title",
    "Choose a column to read first",
  );
  await fields.getByRole("checkbox", { name: "c003", exact: true }).check();
  await fields.getByRole("checkbox", { name: "c001", exact: true }).check();
  // In the order of the file, whichever was ticked first.
  await expect(columns).toHaveText("2 of 121");
  await expect(statement(page)).toHaveText(
    'let wide = import("data/wide.parquet", columns: [c001, c003])',
  );
  await expect(heads(page)).toHaveText(["c001", "c003"]);
  await expect(page.getByTestId("import-ok")).toBeInViewport({ ratio: 1 });
  await press(page.getByTestId("import-ok"));
  const line = 'let wide = import("data/wide.parquet", columns: [c001, c003])';
  await expect.poll(() => scriptText(page)).toBe(`let a = 1\n${line}\nprint(a)\n`);
  await write(page, `${line}\nprint(wide.variables())\n`);
  await press(run(page));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect.poll(() => printed(page)).toBe('["c001", "c003"]\n');
});

test("a damaged Arrow file that stops the engine is refused in one sentence, and the app goes on with the project as it was", async ({
  page,
  press,
}) => {
  test.slow();
  const text = "let a = frame(x = [1, 2, 3])\n\nprint(a.n_rows())\n";
  await opened(page, press, text);
  await press(run(page));
  await expect(page.getByRole("status")).toHaveText("done");
  const damaged = kept("r_frame.arrow");
  damaged[1568] = 255;
  await add(page, press, "damaged.arrow", damaged);
  await expect(said(page).locator(".said")).toHaveCount(1);
  await expect(said(page)).toContainText(
    "`data/damaged.arrow` is damaged or not a whole Arrow file: the engine stopped on it, and was started again",
  );
  await expect(page.getByTestId("import-ok")).toBeDisabled();
  await expect(page.getByTestId("import-ok")).toHaveAttribute("title", /^The engine stopped on/);
  await press(page.getByTestId("import-cancel"));
  // Escape then closes the window of the files, which has the keys again.
  // The script and the page are as they were, another file is previewed, and the script runs.
  expect(await scriptText(page)).toBe(text);
  await page.keyboard.press("Escape");
  await expect(filesWindow(page)).toHaveCount(0);
  await add(page, press, "whole.arrow", kept("r_frame.arrow"));
  await expect(heads(page).first()).toHaveText("i");
  await expect(page.getByTestId("import-ok")).toBeEnabled();
  await press(page.getByTestId("import-cancel"));
  await page.keyboard.press("Escape");
  await expect(filesWindow(page)).toHaveCount(0);
  // Data shows the frame of the last run again, though the engine that made it has ended.
  const places = page.getByRole("navigation", { name: "Places" });
  await press(places.getByRole("button", { name: "Data" }));
  await expect(page.getByTestId("data-row").first()).toBeVisible({ timeout: 20_000 });
  await press(places.getByRole("button", { name: "Script" }));
  await write(page, text.replace("n_rows()", "n_rows() + 1"));
  await press(run(page));
  await expect.poll(() => printed(page), { timeout: 20_000 }).toBe("4\n");
});
