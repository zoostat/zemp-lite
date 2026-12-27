// Variables: the dictionary, and the card (release 0.4, step 8; open decision #266, the rows
// Variables and The card; #306, the shares; #265, the five examples). One row a variable:
// its name with its label and unit, its type, its values, its missing values, its measure and
// panel role, a sketch of its distribution and a summary; Find over names and labels; the
// chips; and the card, the same in both tabs.
//
// The project is the tests' own, with the scripts a first visitor meets: `main.zeff` makes `wages`, a panel of
// workers by year, 15,571 rows and 13 variables.
import type { Locator, Page } from "@playwright/test";
import { expect, test, frameShown, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** The number of the window's last run, as the foot says it: 0 before the first. */
async function runs(page: Page): Promise<number> {
  const said = (await page.getByTestId("foot-run").textContent()) ?? "";
  return Number(/^\s*Run (\d+)/.exec(said)?.[1] ?? 0);
}

async function run(page: Page, press: Press): Promise<void> {
  const before = await runs(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveText(new RegExp(`^\\s*Run ${before + 1}\\b`), {
    timeout: 45_000,
  });
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 45_000 });
}

const bar = (page: Page) => page.getByRole("toolbar", { name: "Data: its panes and its controls" });
const grid = (page: Page) => page.getByRole("grid");

async function toData(page: Page, press: Press): Promise<void> {
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  );
  await expect(grid(page).getByTestId("data-row").first()).toBeVisible({ timeout: 20_000 });
}

const pane = (page: Page) => page.getByRole("region", { name: "Variables" });
const row = (page: Page, name: string) =>
  pane(page).locator(`[data-testid="dictionary-row"][data-name="${name}"]`);
const cells = async (page: Page, name: string) =>
  (await row(page, name).getByRole("cell").allInnerTexts()).map((one) =>
    // The label and its unit are two boxes that touch, which the reading parts with a space.
    one.replace(/\s+/g, " ").replaceAll(" , ", ", ").trim(),
  );

/** What the engine prints for a statement typed in the console line. */
async function printedFor(page: Page, statement: string): Promise<string> {
  const entries = page.getByRole("log", { name: "Console output" }).getByTestId("entry");
  const before = await entries.count();
  const field = page.getByRole("textbox", { name: /^Console/ });
  await field.fill(statement);
  await field.press("Enter");
  await expect(entries).toHaveCount(before + 1);
  const printed = entries.last().getByTestId("console-printed");
  await expect(printed).not.toBeEmpty();
  return (await printed.innerText()).trim();
}

async function toVariables(page: Page, press: Press): Promise<void> {
  await toData(page, press);
  await frameShown(page);
  await press(bar(page).getByRole("button", { name: "Variables", exact: true }));
  await expect(pane(page).getByTestId("dictionary-row")).toHaveCount(13);
  await expect(row(page, "wage").getByTestId("dictionary-summary")).not.toHaveText("…", {
    timeout: 20_000,
  });
}

test("the dictionary of wages, a panel: one row a variable, with its label and unit, type, values, missing, measure and role, distribution and summary", async ({
  page,
  press,
}) => {
  test.setTimeout(90_000);
  await scratch(page, press);
  await run(page, press);
  await toVariables(page, press);
  const heads = await pane(page).getByTestId("dictionary").locator("thead th").allInnerTexts();
  expect(heads.map((one) => one.trim())).toEqual([
    "",
    "Variable and label",
    "Type",
    "Values",
    "Missing",
    "Measure",
    "Distribution",
    "Summary",
  ]);
  // A number with missing values, a label and a unit.
  const wage = await cells(page, "wage");
  expect(wage[0]).toBe("3");
  expect(wage[1]).toBe("wage Hourly wage, USD per hour");
  expect(wage.slice(2, 5)).toEqual(["Float", "—", "188"]);
  // Every figure the engine's: the mean and sd of its summary.
  const summary = await printedFor(page, "wages.summary([wage])");
  const [mean, sd] = summary
    .split("\n")
    .find((line) => line.trim().startsWith("wage"))!
    .trim()
    .split(/\s+/)
    .slice(3, 5);
  const summaryOf = (name: string) => row(page, name).getByTestId("dictionary-summary");
  // The console line is run after the script, and the summaries are asked again after it.
  await expect(summaryOf("wage")).toHaveText(`mean ${mean} sd ${sd}`);
  // The panel's unit and time, by their role.
  expect((await cells(page, "worker"))[5]).toContain("panel unit");
  expect((await cells(page, "year"))[5]).toContain("panel time");
  expect((await cells(page, "educ"))[5]).not.toContain("panel");
  // A labelled variable: its codes and labels, and its shares as the engine's tabulate gives them.
  const female = await cells(page, "female");
  expect(female.slice(2, 5)).toEqual(["Int, labels", "0 male, 1 female", "none"]);
  await expect(summaryOf("female")).toHaveText("male 51.7%, female 48.3%, no NA");
  expect(await printedFor(page, "wages.tabulate(female)")).toMatch(
    /male\s+8,047\s+51\.7\s+female\s+7,524\s+48\.3/,
  );
  await expect(summaryOf("union")).toHaveText("no 67.8%, yes 32.2%, no NA");
  // A category: its levels counted and its largest level.
  const industry = await cells(page, "industry");
  expect(industry.slice(2, 4)).toEqual(["Category", "12 levels"]);
  await expect(summaryOf("industry")).toHaveText("largest Retail 15.7%");
  // A sketch of each distribution.
  await expect(row(page, "wage").locator("svg.sketch rect").first()).toBeAttached();
});

test("Find narrows the dictionary over names and labels, and each chip keeps its kind", async ({
  page,
  press,
}) => {
  test.setTimeout(90_000);
  await scratch(page, press);
  await run(page, press);
  await toVariables(page, press);
  const rows = pane(page).getByTestId("dictionary-row");
  const find = pane(page).getByRole("searchbox", { name: "Find a variable or a label" });
  // "hour" finds hours by its name and wage by its label, "Hourly wage".
  await find.fill("hour");
  await expect(rows).toHaveCount(2);
  await expect(row(page, "hours")).toHaveCount(1);
  await expect(row(page, "wage").locator("mark")).toHaveText("Hour");
  await find.fill("calendar");
  await expect(rows).toHaveCount(1);
  await expect(row(page, "year")).toHaveCount(1);
  await find.fill("nothing so named");
  await expect(rows).toHaveCount(0);
  await expect(pane(page).getByText("No variable is named or labelled so.")).toBeVisible();
  await find.fill("");
  const chips = pane(page).getByRole("group", { name: "Which variables" }).getByRole("button");
  await expect(chips).toHaveText([
    /^All\s*13$/,
    /^Numbers\s*10$/,
    /^Labelled\s*2$/,
    /^Categories\s*1$/,
    /^With missing\s*5$/,
  ]);
  const names = async () =>
    rows.evaluateAll((all) => all.map((one) => one.getAttribute("data-name")));
  await press(chips.nth(2));
  expect(await names()).toEqual(["union", "female"]);
  await press(chips.nth(3));
  expect(await names()).toEqual(["industry"]);
  await press(chips.nth(4));
  expect(await names()).toEqual(["wage", "exper", "hours", "lwage", "exper2"]);
  await press(chips.nth(1));
  await expect(rows).toHaveCount(10);
  expect(await names()).not.toContain("female");
  // A chip and Find together.
  await find.fill("exper");
  await expect(rows).toHaveCount(2);
  await press(chips.nth(0));
  await expect(chips.nth(0)).toHaveAttribute("aria-pressed", "true");
  await find.fill("");
  await expect(rows).toHaveCount(13);
});

test("the card, the same in both tabs: its facts, distribution, numbers, five examples, missing values, and the statements that made the frame and read the variable", async ({
  page,
  press,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await scratch(page, press);
  await run(page, press);
  await toVariables(page, press);
  const card = page.getByTestId("variable-card");
  await press(row(page, "wage").getByRole("button").first());
  await expect(card.getByRole("heading", { name: "wage", exact: true })).toBeVisible();
  await expect(card.getByTestId("variable-asking")).toHaveCount(0);
  await expect(card.getByTestId("variable-label")).toHaveText("Hourly wage");
  await expect(card.getByTestId("variable-facts")).toContainText(/Unit\s*USD per hour/);
  await expect(card.getByTestId("variable-shape")).toBeVisible();
  // The five examples: the first five distinct values that are not missing, then ….
  await expect(card.getByTestId("variable-examples")).toHaveText(
    "18.08, 17.28, 20.93, 15.68, 26.39, …",
  );
  await expect(card.getByTestId("variable-missing")).toHaveText(
    "188 of 15,571 values are missing, 1.2 %: read as NA.",
  );
  // The statement that made the frame, and those that read the variable after it, by line.
  const script = card.getByTestId("variable-script");
  await expect(script).toContainText(/^Made by line 5 let wages = dataset\(wages\)/);
  await expect(script.getByRole("button", { name: /^line \d+$/ }).first()).toHaveText("line 5");
  // lwage is read by the models; wage itself by no statement after line 5.
  await expect(script).toContainText("Not read by the script after that.");
  await press(row(page, "lwage").getByRole("button").first());
  await expect(card.getByRole("heading", { name: "lwage", exact: true })).toBeVisible();
  await expect(script).toContainText(/Read by line 10 wages\.summary/);
  await expect(script).toContainText(/line 14 let m1 = wages\.reg/);
  // A line pressed goes to it in Script.
  await press(script.getByRole("button", { name: "line 14" }));
  await expect(page.locator(".cm-activeLine")).toContainText("let m1 = wages.reg");
  // A labelled variable: its value labels with counts and shares, and its shares line.
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  );
  await press(row(page, "female").getByRole("button").first());
  await expect(card.getByTestId("variable-shares")).toHaveText("male 51.7%, female 48.3%, no NA");
  await expect(card.getByRole("heading", { name: "Value labels" })).toBeVisible();
  await expect(card.getByTestId("variable-examples")).toHaveText("male, female");
  // **Show in Grid**: the grid, and the same card at its right.
  const shown = async () =>
    (await card.innerText()).replace(/Show in (Grid|Variables) ›/, "").replace(/\s+/g, " ");
  const inVariables = await shown();
  await press(card.getByRole("button", { name: "Show in Grid ›" }));
  await expect(grid(page)).toBeVisible();
  await expect(card.getByRole("heading", { name: "female", exact: true })).toBeVisible();
  await expect(card.getByTestId("variable-shares")).toBeVisible();
  expect(await shown()).toBe(inVariables);
  // And back, by **Show in Variables**.
  await press(card.getByRole("button", { name: "Show in Variables ›" }));
  await expect(pane(page).getByTestId("dictionary")).toBeVisible();
  await expect(row(page, "female")).toHaveClass(/sel/);
});
