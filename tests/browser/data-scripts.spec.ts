// Data: the values (release 0.4, step 7; open decision #266, the rows "Data" and "A column's
// head pressed"; #298, point 6). Each head holds the name, the type in words and, only when
// some values are missing, their count in amber; a head pressed opens the variable's card at
// the right; **Columns ▾** chooses the columns shown; the line under the grid counts the rows
// and gives the statement that keeps them; and the menu of frames holds every script's latest
// run, grouped by script with its time, an edited script's hatched.
//
// The project is the tests' own, with the scripts a first visitor meets: `main.zeff` makes `wages` of 15,571 rows
// and 13 variables, and `plots.zeff` a `wages` of its own, of 18,201 rows and 12.
import type { Locator, Page } from "@playwright/test";
import { countAsked, editor, expect, scriptText, test, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;
const CLOCK = String.raw`\d{1,2}:\d{2}`;
const BEGINS = {
  "main.zeff": /^\/\/ Returns to schooling/,
  "plots.zeff": /^\/\/ Plots in Zeff/,
};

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

async function open(page: Page, name: keyof typeof BEGINS): Promise<void> {
  await page.keyboard.press("ControlOrMeta+1");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill(name);
  await page.keyboard.press("Enter");
  await expect.poll(() => scriptText(page)).toMatch(BEGINS[name]);
}

const bar = (page: Page) => page.getByRole("toolbar", { name: "Data: its panes and its controls" });
const framesButton = (page: Page) => bar(page).locator('button[aria-haspopup="menu"]');
const framesMenu = (page: Page) =>
  page.getByRole("menu", { name: "Frames of each script's latest run" });
const grid = (page: Page) => page.getByRole("grid");
const head = (page: Page, name: string) =>
  grid(page).getByRole("columnheader", { name, exact: true });

async function toData(page: Page, press: Press): Promise<void> {
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  );
  await expect(grid(page).getByTestId("data-row").first()).toBeVisible({ timeout: 20_000 });
}

test("each head holds the variable's name, its kind where it is not a number's, and its missing values in amber only where there are some; a number's type and the label on hover", async ({
  page,
  press,
}) => {
  test.setTimeout(90_000);
  await scratch(page, press);
  await run(page, press);
  await toData(page, press);
  await expect(page.getByTestId("frame-header")).toHaveText("wages");
  await expect(page.getByTestId("frame-line")).toHaveText(/^made by main\.zeff, line \d+$/);
  const words = async (name: string) =>
    (await head(page, name).getByRole("button").first().innerText()).replace(/\s+/g, " ").trim();
  // As the engine counts them: wage misses 188 values, exper 17, hours 30; educ none.
  // A number's type is in the head's tooltip (release 0.4.1, step 3; open decision #425,
  // point 6); the kinds a reader needs to read the cells stay under the name.
  expect(await words("wage")).toBe("wage 188 NA");
  expect(await words("exper")).toBe("exper 17 NA");
  expect(await words("hours")).toBe("hours 30 NA");
  expect(await words("educ")).toBe("educ");
  const title = (name: string) => head(page, name).getByRole("button").first();
  await expect(title("wage")).toHaveAttribute("title", /^decimal, /);
  await expect(title("exper")).toHaveAttribute("title", /^whole number, /);
  await expect(title("hours")).toHaveAttribute("title", /^decimal, /);
  await expect(title("educ")).toHaveAttribute("title", /^whole number, /);
  await expect(title("female")).not.toHaveAttribute("title", /^(whole number|decimal|labelled), /);
  expect(await words("female")).toBe("female labelled");
  expect(await words("industry")).toBe("industry category");
  await expect(head(page, "educ").getByTestId("head-missing")).toHaveCount(0);
  const amber = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--warning)";
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  });
  await expect(head(page, "wage").getByTestId("head-missing")).toHaveCSS("color", amber);
  // No histogram and no summary line.
  await expect(grid(page).getByTestId("spark")).toHaveCount(0);
  await expect(page.getByTestId("column-summary")).toHaveCount(0);
  // The label on hover: the head's title is the variable's label where it has one.
  const label = await head(page, "wage").getByRole("button").first().getAttribute("title");
  expect(label).not.toBe("");
  expect(label).not.toMatch(/press for its card/);
  // The line under the grid.
  await expect(page.getByTestId("data-foot")).toHaveText(
    /^15,571 rows × 13 variables, panel worker × year\s*13 of 13 columns shown\s*made by main\.zeff, line \d+\s*Press a column's head for its card$/,
  );
});

test("a head pressed chooses the column and opens the variable's card at the right; Columns ▾ chooses the columns shown", async ({
  page,
  press,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await scratch(page, press);
  await run(page, press);
  await toData(page, press);
  const card = page.getByTestId("variable-card");
  await expect(card).toHaveCount(0);
  await press(head(page, "wage").getByRole("button").first());
  await expect(card.getByRole("heading", { name: "wage", exact: true })).toBeVisible();
  await expect(card.getByTestId("variable-statistics")).toContainText("mean");
  const [table, beside] = [(await grid(page).boundingBox())!, (await card.boundingBox())!];
  expect(beside.x).toBeGreaterThanOrEqual(table.x + table.width - 1);
  await expect(page.getByTestId("data-foot")).not.toContainText("Press a column's head");
  // Columns ▾: every variable with its type in words; one unticked leaves the grid.
  const columns = page.getByTestId("columns-button");
  await expect(columns).toHaveText("Columns ▾");
  await press(columns);
  const list = page.getByRole("dialog", { name: "Columns shown" });
  await expect(list.getByRole("checkbox")).toHaveCount(13);
  await expect(
    list.getByRole("listitem").filter({ has: page.locator(".mono", { hasText: /^female$/ }) }),
  ).toContainText("labelled");
  await list.getByRole("checkbox", { name: "Show hours in the grid" }).uncheck();
  await expect(head(page, "hours")).toHaveCount(0);
  await expect(columns).toHaveAccessibleName("Columns, 12 of 13 shown");
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  await expect(page.getByTestId("data-foot")).toContainText("12 of 13 columns");
});

test("the menu of frames holds every script's latest run, grouped by script with its time; the two wages are two frames, and the other script's is made again to be shown", async ({
  page,
  press,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  const asked = await countAsked(page);
  await scratch(page, press);
  await open(page, "plots.zeff");
  await run(page, press);
  await open(page, "main.zeff");
  await run(page, press);
  expect(await asked("run")).toBe(2);
  await toData(page, press);
  // The frame shown is the page's script's: main.zeff's wages.
  await expect(page.getByTestId("frame-size")).toContainText("15,571 rows × 13 variables");
  await expect(page.getByTestId("frame-line")).toHaveText(/^made by main\.zeff, line \d+$/);
  await press(framesButton(page));
  const menu = framesMenu(page);
  const groups = menu.getByTestId("menu-group");
  await expect(groups).toHaveCount(2);
  // In the order of the project's files, each headed by its script and the time of its run.
  await expect(groups.nth(0)).toHaveAttribute(
    "aria-label",
    new RegExp(`^main\\.zeff, run at ${CLOCK}$`),
  );
  await expect(groups.nth(1)).toHaveAttribute(
    "aria-label",
    new RegExp(`^plots\\.zeff, run at ${CLOCK}$`),
  );
  await expect(groups.nth(0).getByRole("menuitem").first()).toHaveAccessibleName(
    /^wages, 15,571 × 13, line \d+$/,
  );
  await expect(groups.nth(1).getByRole("menuitem").first()).toHaveAccessibleName(
    /^wages, 18,201 × 12, line \d+$/,
  );
  // At the menu's head, how many frames there are and of how many scripts, as the bar counts.
  const count = await menu.getByRole("menuitem").count();
  await expect(menu).toContainText(`${count} frames from 2 scripts`);
  await expect(page.getByTestId("frame-count")).toHaveText(`${count} frames`);
  await expect(groups.nth(1).getByRole("menuitem", { name: /^firms, / })).toHaveCount(1);
  // plots.zeff's wages: the worker holds main.zeff's frames, so plots.zeff is run once more,
  // aside, and its wages shown; the window's count of runs does not move.
  await press(groups.nth(1).getByRole("menuitem").first());
  await expect(page.getByTestId("frame-size")).toContainText("18,201 rows × 12 variables", {
    timeout: 45_000,
  });
  await expect(page.getByTestId("frame-line")).toHaveText(/^made by plots\.zeff, line \d+$/);
  await expect(page.getByTestId("frame-header")).toHaveText("wages");
  await expect(grid(page).getByTestId("data-row").first()).toBeVisible();
  await expect(head(page, "wage").getByRole("button").first()).toHaveText(/^wage$/);
  await expect(head(page, "wage").getByRole("button").first()).toHaveAttribute(
    "title",
    /^decimal, /,
  );
  await expect(head(page, "exper").getByRole("button").first()).toHaveText(/^exper\s*22 NA$/);
  expect(await runs(page)).toBe(2);
  expect(await asked("run")).toBe(3);
  // Another of plots.zeff's frames needs no run more.
  await press(framesButton(page));
  await press(framesMenu(page).getByRole("menuitem", { name: /^firms, / }));
  await expect(page.getByTestId("frame-header")).toHaveText("firms");
  await expect(grid(page).getByTestId("data-row").first()).toBeVisible();
  expect(await asked("run")).toBe(3);
  // Back to main.zeff's wages: made again in its turn.
  await press(framesButton(page));
  await press(framesMenu(page).getByTestId("menu-group").nth(0).getByRole("menuitem").first());
  await expect(page.getByTestId("frame-size")).toContainText("15,571 rows × 13 variables", {
    timeout: 45_000,
  });
  await expect(head(page, "wage").getByRole("button").first()).toHaveText(/^wage\s*188 NA$/);
  // The side menu counts the frames of both scripts.
  await expect(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  ).toContainText(/\d+ frames of 2 scripts/);
});

test("Keep rows where keeps the rows; the line under the grid counts them and gives the statement that keeps them", async ({
  page,
  press,
}) => {
  test.setTimeout(90_000);
  await scratch(page, press);
  await run(page, press);
  await toData(page, press);
  const condition = bar(page).getByRole("textbox", { name: "Keep rows where" });
  await condition.fill("is_missing(wage)");
  await press(bar(page).getByRole("button", { name: "Keep", exact: true }));
  const foot = page.getByTestId("data-foot");
  await expect(page.getByTestId("kept-count")).toHaveText("188 of 15,571 rows");
  await expect(foot).toContainText("188 of 15,571 rows kept");
  await expect(page.getByTestId("kept-by")).toHaveText("wages.where(is_missing(wage))");
  await expect(foot).not.toContainText("Press a column's head");
  // The same line under the list of the Variables tab.
  await press(bar(page).getByRole("button", { name: "Variables", exact: true }));
  await expect(page.getByTestId("kept-by")).toHaveText("wages.where(is_missing(wage))");
  await press(bar(page).getByRole("button", { name: "Grid", exact: true }));
  // Cleared, the line counts the frame's rows again.
  await press(bar(page).getByRole("button", { name: "Clear", exact: true }));
  await expect(page.getByTestId("kept-count")).toHaveCount(0);
  await expect(foot).toHaveText(
    /^15,571 rows × 13 variables, panel worker × year\s*13 of 13 columns shown/,
  );
});

test("a script edited since its run has its group of frames hatched and marked edited", async ({
  page,
  press,
}) => {
  test.setTimeout(150_000);
  await scratch(page, press);
  await open(page, "plots.zeff");
  await run(page, press);
  await open(page, "main.zeff");
  await run(page, press);
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("\n// a note added after the run");
  await toData(page, press);
  await press(framesButton(page));
  const groups = framesMenu(page).getByTestId("menu-group");
  await expect(groups.nth(0)).toHaveAttribute(
    "aria-label",
    new RegExp(`^main\\.zeff, run at ${CLOCK}, edited since its run$`),
  );
  await expect(groups.nth(0).locator(".ghead")).toHaveClass(/stale/);
  await expect(groups.nth(0).locator(".ghead")).toHaveText(
    new RegExp(`^main\\.zeff, run at ${CLOCK}\\s*\\(edited\\)$`),
  );
  await expect(groups.nth(1).locator(".ghead")).not.toHaveClass(/stale/);
  // The frames of the edited script are still listed and shown.
  await expect(groups.nth(0).getByRole("menuitem").first()).toHaveAccessibleName(
    /^wages, 15,571 × 13/,
  );
});

test("the script and the line at the grid's foot are a link: it opens that script at that line, by a press and by the keyboard", async ({
  page,
  press,
}) => {
  // Release 0.5, step 10 (open decision #476, point 3).
  test.setTimeout(150_000);
  await scratch(page, press);
  await open(page, "plots.zeff");
  await run(page, press);
  await open(page, "main.zeff");
  await run(page, press);
  const at = page.locator(".cm-lineNumbers .cm-activeLineGutter");
  const shown = page.getByRole("toolbar", { name: "Script: its panes and its controls" });
  for (const [script, way] of [
    ["plots.zeff", "press"],
    ["main.zeff", "keyboard"],
  ] as const) {
    // The first frame of that script's last run, while the other script is the one open.
    await toData(page, press);
    await press(framesButton(page));
    const listed = framesMenu(page).getByRole("group", { name: new RegExp(`^${script}`) });
    await press(listed.getByRole("menuitem").first());
    const link = page.getByTestId("frame-line").getByRole("button");
    await expect(link).toHaveText(new RegExp(`^${script.replace(".", "\\.")}, line \\d+$`));
    const line = /line (\d+)$/.exec((await link.textContent()) ?? "")![1]!;
    if (way === "press") await press(link);
    else {
      await link.focus();
      await page.keyboard.press("Enter");
    }
    await expect(shown.getByTestId("shown-file")).toContainText(script);
    await expect(at).toHaveText(line);
    await expect(editor(page)).toBeFocused();
  }
});
