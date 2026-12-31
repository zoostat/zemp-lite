// A run's own rows (release 0.5, step 28; Zemp Desktop's points 14 to 16). A filter in Data
// keeps rows of the frame the run left and runs nothing of the script again, so the rows of
// a script that draws at random with no seed are the run's own. A filter and a report that
// is being built can each be cancelled.
import type { Locator, Page } from "@playwright/test";
import { expect, frameShown, ownProject, test, write } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

async function opened(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

async function toData(page: Page, press: Press): Promise<void> {
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  );
  await frameShown(page);
}

/** Ask for a command by its name. */
async function command(page: Page, name: string): Promise<void> {
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill(name);
  await expect(page.getByRole("option").first()).toContainText(name);
  await page.keyboard.press("Enter");
}

/**
 * The first variable's value in every row the grid draws, from the top: as numbers, since
 * the grid draws a column with as many decimals as the rows it shows want.
 */
const values = (page: Page): Promise<number[]> =>
  page
    .getByRole("grid")
    .getByTestId("data-row")
    .evaluateAll((rows) =>
      rows.map((row) => {
        const cell = row.querySelector('[role="gridcell"]')?.textContent?.trim() ?? "";
        // A row whose cells have not come yet is drawn empty: no number.
        return cell === "" ? Number.NaN : Number(cell);
      }),
    );

/** The forty rows of the frame, once every one of them is drawn with its number. */
async function allForty(page: Page): Promise<number[]> {
  await expect
    .poll(async () => {
      const drawn = await values(page);
      return drawn.length === 40 && drawn.every((one) => Number.isFinite(one));
    })
    .toBe(true);
  return values(page);
}

const where = (page: Page) => page.getByRole("textbox", { name: "Keep rows where" });
const footRun = (page: Page) => page.getByTestId("foot-run");

// Forty numbers drawn with no seed, and then a loop that takes some seconds, which the
// tests of the two Cancel controls need: a run that is still going when they are pressed.
const DRAWN = "let d = frame(x = dist.normal(0, 1).draw(40))\n";
const SLOW = `${DRAWN}let w = dataset(wages)
for i in 1..30000 {
    let rows = w.where(year == 2015).n_rows()
}
`;

test("a filter keeps rows of the frame the run left, where the script draws with no seed", async ({
  page,
  press,
}) => {
  await opened(page, press);
  await write(page, `${DRAWN}print(d.n_rows())\n`);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await toData(page, press);
  const drawn = await allForty(page);
  const positive = drawn.filter((cell) => cell > 0);
  expect(positive.length).toBeGreaterThan(0);
  expect(positive.length).toBeLessThan(40);
  // Kept three times over: each time the rows are those the run drew, in its order. A second
  // run of the script, which is how the rows were kept until this step, would draw others.
  for (const condition of ["x > 0", "x <= 0", "x > 0"]) {
    await where(page).fill(condition);
    await where(page).press("Enter");
    const wanted = drawn.filter((cell) => cell > 0 === (condition === "x > 0"));
    await expect(page.getByTestId("kept-count")).toHaveText(`${wanted.length} of 40 rows`);
    await expect.poll(() => values(page)).toEqual(wanted);
  }
  await press(page.getByRole("button", { name: "Clear" }));
  await expect.poll(() => values(page)).toEqual(drawn);
});

test("a filter that waits for the engine can be cancelled, and every row stays", async ({
  page,
  press,
}) => {
  test.setTimeout(180_000);
  await opened(page, press);
  await write(page, SLOW);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 90_000 });
  await toData(page, press);
  const before = await allForty(page);
  // A run is going, so the filter waits its turn; it says so, with the control that stops it.
  await where(page).fill("x > 0");
  await command(page, "Run the script");
  await expect(footRun(page)).toHaveAttribute("data-state", "running");
  await where(page).press("Enter");
  const going = page.getByTestId("filter-going");
  await expect(going).toHaveText(/^The engine is keeping the rows of the condition\s*Cancel$/);
  await press(going.getByRole("button", { name: "Cancel" }));
  await expect(page.getByTestId("filter-stopped")).toHaveText(
    "The filter was cancelled, and every row is shown.",
  );
  await expect(going).toHaveCount(0);
  // The run was not stopped by it, and goes to its end.
  await expect(footRun(page)).toHaveAttribute("data-state", "running");
  await expect(footRun(page)).not.toHaveAttribute("data-state", "running", { timeout: 90_000 });
  await expect(page.getByRole("status")).toHaveText("done");
  // Every row of the new run is shown, and the condition is still typed, for Keep to ask again.
  await expect(page.getByTestId("kept-count")).toHaveCount(0);
  await expect(where(page)).toHaveValue("x > 0");
  // The rows are those of the new run, which drew afresh: the page is read once every one
  // of them is drawn (in WebKit the rows stood empty for a moment, and none was positive).
  await expect.poll(async () => (await allForty(page)).join()).not.toBe(before.join());
  const drawn = await allForty(page);
  await press(page.getByRole("button", { name: "Keep", exact: true }));
  const positive = drawn.filter((cell) => cell > 0);
  await expect(page.getByTestId("kept-count")).toHaveText(`${positive.length} of 40 rows`);
  await expect(page.getByTestId("filter-stopped")).toHaveCount(0);
  await expect.poll(() => values(page)).toEqual(positive);
});

test("a report that is being built can be cancelled, and the engine runs again after it", async ({
  page,
  press,
}) => {
  test.setTimeout(180_000);
  await opened(page, press);
  // The loop, and then a file that is not there: the report runs all of it again.
  await write(page, `${SLOW}let none = import("data/none.csv")\n`);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("ended with exit code 1", { timeout: 90_000 });
  await command(page, "Report a problem");
  const report = page.getByRole("dialog", { name: "Report a problem" });
  await expect(report.getByRole("status")).toContainText("The engine is building the report");
  await press(report.getByRole("button", { name: "Cancel" }));
  await expect(report).toHaveCount(0);
  // The engine was stopped and is started again for the next run, with the project.
  await write(page, "print(6 * 7)\n");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 60_000 });
  await expect(page.getByTestId("block").first()).toContainText("42");
  // And a report asked for again is built to its end.
  await write(page, 'let none = import("data/none.csv")\n');
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("ended with exit code 1");
  await command(page, "Report a problem");
  await expect(report.getByTestId("report-what")).toContainText("an error, Z0715");
  await expect(report.getByRole("button", { name: "Cancel" })).toHaveCount(0);
});
