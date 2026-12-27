// Edits in Variables, written as statements (release 0.4, step 9; open decision #266, the
// row Edits in Variables). A variable's name, its label, its value labels, its type and a
// category's levels are edited in its row or its card; each edit is shown first as the
// statement it writes, with Add to script, Copy and Cancel; Add to script writes it after the
// statement that made the frame, as an ordinary edit undone by ⌘Z; and nothing changes until
// the script runs.
//
// The project is the tests' own, with the scripts a first visitor meets: `main.zeff` makes `wages` by the
// statement of lines 5 to 7, and reads it from line 10 on.
import type { Locator, Page } from "@playwright/test";
import {
  editor,
  expect,
  scriptText,
  test,
  wholeScript,
  write,
  frameShown,
  ownProject,
} from "./support";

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
  // "Run 2 · …", or after an edit "Edited since run 2 · …".
  return Number(/\b[Rr]un (\d+)/.exec(said)?.[1] ?? 0);
}

async function run(page: Page, press: Press): Promise<void> {
  const before = await runs(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveText(new RegExp(`^\\s*Run ${before + 1}\\b`), {
    timeout: 45_000,
  });
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 45_000 });
}

// Copying asks the browser for the clipboard; Chromium under test grants it only when told.
test.beforeEach(async ({ context, browserName }) => {
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  }
});

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) => page.getByRole("toolbar", { name: "Data: its panes and its controls" });
const grid = (page: Page) => page.getByRole("grid");
const pane = (page: Page) => page.getByRole("region", { name: "Variables" });
const row = (page: Page, name: string) =>
  pane(page).locator(`[data-testid="dictionary-row"][data-name="${name}"]`);
const cells = async (page: Page, name: string) =>
  (await row(page, name).getByRole("cell").allInnerTexts()).map((one) =>
    // The label and its unit are two boxes that touch, which the reading parts with a space.
    one.replace(/\s+/g, " ").replaceAll(" , ", ", ").trim(),
  );
const card = (page: Page) => page.getByTestId("variable-card");
const form = (page: Page) => card(page).getByTestId("variable-edit");
const statement = (page: Page) => form(page).getByTestId("edit-statement");
const where = (page: Page) => form(page).getByTestId("edit-where");
const button = (page: Page, name: string) => form(page).getByRole("button", { name, exact: true });
/** The whole text of the script: the window is made as tall as the script with its outputs. */
async function whole(page: Page): Promise<string> {
  await wholeScript(page);
  return scriptText(page);
}

async function toVariables(page: Page, press: Press, count = 13): Promise<void> {
  await press(places(page).getByRole("button", { name: "Data" }));
  if (!(await pane(page).isVisible())) {
    await expect(grid(page).getByTestId("data-row").first()).toBeVisible({ timeout: 20_000 });
    await frameShown(page);
    await press(bar(page).getByRole("button", { name: "Variables", exact: true }));
  }
  await expect(pane(page).getByTestId("dictionary-row")).toHaveCount(count, { timeout: 20_000 });
}

/** Open a variable's card in Variables, where it is not open: its name pressed again closes it. */
async function open(page: Page, press: Press, name: string): Promise<void> {
  if (!(await card(page).getByRole("heading", { name, exact: true }).isVisible())) {
    await press(row(page, name).getByRole("button", { name, exact: true }));
  }
  await expect(card(page).getByRole("heading", { name, exact: true })).toBeVisible();
}

/** Open a variable's card in Variables, and begin one of its edits from the card. */
async function begin(page: Page, press: Press, name: string, of: string): Promise<void> {
  await open(page, press, name);
  await press(card(page).getByRole("button", { name: `Edit the ${of} of ${name}`, exact: true }));
  await expect(form(page)).toBeVisible();
}

/** Add to script: the script is shown, with the statement on the line said. */
async function add(page: Page, press: Press, line: number, written: string): Promise<void> {
  await press(button(page, "Add to script"));
  await expect(editor(page)).toBeVisible();
  await expect.poll(async () => (await whole(page)).split("\n")[line - 1]).toBe(written);
}

// The script's lines, with the empty one its last line break leaves.
const MAIN_LINES = 24;

test("a label edited in the card: its statement shown first, added after the statement that makes the frame, and the change seen in both tabs once the script runs", async ({
  page,
  press,
}) => {
  test.setTimeout(150_000);
  await scratch(page, press);
  await run(page, press);
  const before = await whole(page);
  expect(before.split("\n")).toHaveLength(MAIN_LINES);
  await toVariables(page, press);
  // The card of a number: its name, its label and its type may be edited; it has no value
  // labels and no levels.
  await open(page, press, "wage");
  const offered = card(page).getByTestId("variable-edits").getByRole("button");
  await expect(offered).toHaveText(["Name", "Label", "Type"]);
  await begin(page, press, "wage", "label");
  await expect(row(page, "wage").getByTestId("row-editing")).toHaveText("editing");
  // The field holds the label as it is: nothing is written for no change.
  const field = form(page).getByRole("textbox", { name: "Label" });
  await expect(field).toHaveValue("Hourly wage");
  await expect(field).toBeFocused();
  await expect(form(page).getByTestId("edit-unwritten")).toHaveText("That is its label now.");
  await expect(button(page, "Add to script")).toBeDisabled();
  await expect(button(page, "Copy")).toBeDisabled();
  // The statement it writes, shown first; and where it will go.
  await field.fill("Hourly wage, US dollars");
  const written = 'let wages = wages.label(wage, "Hourly wage, US dollars")';
  await expect(statement(page)).toHaveText(written);
  await expect(where(page)).toHaveText(
    "Added after line 7 of main.zeff, where wages is made. Nothing changes until the script runs.",
  );
  // Copy puts the statement on the clipboard, and writes nothing.
  await press(button(page, "Copy"));
  await expect(form(page).getByRole("status")).toHaveText("Copied");
  await expect(page.getByTestId("data-copied")).toHaveText(`copied ${written}`);
  // Nothing has changed: the frame is as the run made it.
  expect((await cells(page, "wage"))[1]).toBe("wage editing Hourly wage, USD per hour");
  const ran = await runs(page);
  await add(page, press, 8, written);
  // An ordinary edit of the script: the lines before and after are as they were, and no run.
  const after = (await whole(page)).split("\n");
  expect(after).toHaveLength(MAIN_LINES + 1);
  expect([...after.slice(0, 7), ...after.slice(8)].join("\n")).toBe(before);
  expect(await runs(page)).toBe(ran);
  // The script runs: the change is seen in Variables,
  await run(page, press);
  await toVariables(page, press);
  await expect(row(page, "wage").getByRole("cell").nth(1)).toHaveText(
    /Hourly wage, US dollars\s*,\s*USD per hour/,
  );
  await expect(card(page).getByTestId("variable-label")).toHaveText("Hourly wage, US dollars");
  await expect(form(page)).toHaveCount(0);
  // and in Data, where the card is the same card: an edit begun there is the same edit, and
  // it is kept from one tab to the other.
  await press(card(page).getByRole("button", { name: "Show in Grid ›" }));
  await expect(grid(page).getByTestId("data-row").first()).toBeVisible({ timeout: 20_000 });
  await expect(card(page).getByTestId("variable-label")).toHaveText("Hourly wage, US dollars");
  await expect(card(page).getByTestId("variable-edits").getByRole("button")).toHaveText([
    "Name",
    "Label",
    "Type",
  ]);
  await press(card(page).getByRole("button", { name: "Edit the name of wage", exact: true }));
  await form(page).getByRole("textbox", { name: "New name" }).fill("hourly");
  await expect(statement(page)).toHaveText("let wages = wages.rename(hourly = wage)");
  // The label's statement is the last that makes the frame now, on line 8; no line after it
  // names `wage`.
  await expect(where(page)).toHaveText(
    "Added after line 8 of main.zeff, where wages is made. Nothing changes until the script runs.",
  );
  await press(card(page).getByRole("button", { name: "Show in Variables ›" }));
  await expect(row(page, "wage").getByTestId("row-editing")).toHaveText("editing");
  await expect(statement(page)).toHaveText("let wages = wages.rename(hourly = wage)");
  await press(button(page, "Cancel"));
  await expect(form(page)).toHaveCount(0);
});

test("a name, value labels, a type and a category's levels: each written by its own statement, one after the other, and seen once the script runs", async ({
  page,
  press,
}) => {
  test.setTimeout(240_000);
  await scratch(page, press);
  await run(page, press);
  await toVariables(page, press);

  // A name: rename, the new name on the left. No later statement names `firm`.
  await begin(page, press, "firm", "name");
  const name = form(page).getByRole("textbox", { name: "New name" });
  await expect(name).toHaveValue("firm");
  await name.fill("wage");
  await expect(form(page).getByTestId("edit-unwritten")).toHaveText(
    "The frame already has a variable named wage.",
  );
  await name.fill("2nd");
  await expect(form(page).getByTestId("edit-unwritten")).toHaveText(/^A name is letters/);
  await name.fill("employer");
  const renamed = "let wages = wages.rename(employer = firm)";
  await expect(statement(page)).toHaveText(renamed);
  await add(page, press, 8, renamed);

  // Value labels: label, with a mapping of every code. Begun from the row's values.
  await toVariables(page, press);
  await press(row(page, "female").getByRole("button", { name: "Edit the value labels of female" }));
  await expect(card(page).getByRole("heading", { name: "female", exact: true })).toBeVisible();
  await expect(form(page).getByRole("textbox", { name: "Label of 0" })).toHaveValue("male");
  await expect(form(page).getByRole("textbox", { name: "Label of 1" })).toHaveValue("female");
  await expect(form(page).getByTestId("edit-unwritten")).toHaveText("Those are its labels now.");
  await form(page).getByRole("textbox", { name: "Label of 0" }).fill("man");
  await form(page).getByRole("textbox", { name: "Label of 1" }).fill("");
  await expect(form(page).getByTestId("edit-unwritten")).toHaveText("Give every value its label.");
  await form(page).getByRole("textbox", { name: "Label of 1" }).fill("woman");
  const labelled = 'let wages = wages.label(female, [0 => "man", 1 => "woman"])';
  await expect(statement(page)).toHaveText(labelled);
  // The edit before it is the last statement that makes the frame now: this one goes after it.
  await expect(where(page)).toHaveText(/^Added after line 8 of main\.zeff, where wages is made\./);
  await add(page, press, 9, labelled);

  // A type: add, with to; only the types the language converts to are offered, and the label
  // is written after it, since add makes the variable anew. Begun from the row's type.
  await toVariables(page, press);
  await press(row(page, "educ").getByRole("button", { name: "Edit the type of educ" }));
  const type = form(page).getByRole("combobox", { name: "New type" });
  await expect(type.getByRole("option")).toHaveText(["Float", "Bool", "Str"]);
  await type.selectOption("Str");
  await expect(statement(page)).toHaveText(
    'let wages = wages.add(educ = educ.to(Str)).label(educ, "Years of schooling")',
  );
  await type.selectOption("Float");
  const typed = 'let wages = wages.add(educ = educ.to(Float)).label(educ, "Years of schooling")';
  await expect(statement(page)).toHaveText(typed);
  await expect(where(page)).toHaveText(
    "Added after line 9 of main.zeff, where wages is made. Nothing changes until the script runs. add makes the variable anew: its unit (years) is not kept.",
  );
  await add(page, press, 10, typed);

  // A category's levels: category, with levels: in their new order.
  await toVariables(page, press);
  await begin(page, press, "industry", "levels");
  const levels = form(page).getByRole("listitem");
  await expect(levels).toHaveCount(12);
  const first = ((await levels.nth(0).locator("span").textContent()) ?? "").trim();
  const second = ((await levels.nth(1).locator("span").textContent()) ?? "").trim();
  await expect(form(page).getByTestId("edit-unwritten")).toHaveText("That is their order now.");
  await expect(form(page).getByRole("button", { name: `Move ${first} up` })).toBeDisabled();
  await press(form(page).getByRole("button", { name: `Move ${second} up` }));
  await expect(levels.nth(0).locator("span")).toHaveText(second);
  await expect(levels.nth(1).locator("span")).toHaveText(first);
  const order = (await levels.locator("span").allTextContents()).map((one) => one.trim());
  const levelled = `let wages = wages.add(industry = category(industry, levels: [${order
    .map((one) => `"${one}"`)
    .join(", ")}])).label(industry, "Industry")`;
  await expect(statement(page)).toHaveText(levelled);
  // Ordered is written where it is asked, and taken away again.
  await form(page).getByRole("checkbox", { name: "Ordered" }).check();
  await expect(statement(page)).toContainText("], ordered: true)).label(industry");
  await form(page).getByRole("checkbox", { name: "Ordered" }).uncheck();
  await expect(statement(page)).toHaveText(levelled);
  await add(page, press, 11, levelled);

  // Nothing has changed until the script runs: the frame is as it was made.
  await toVariables(page, press);
  await expect(row(page, "firm")).toHaveCount(1);
  await expect(row(page, "employer")).toHaveCount(0);
  expect((await cells(page, "female"))[3]).toBe("0 male, 1 female");
  expect((await cells(page, "educ"))[2]).toBe("Int");

  // The script runs: every change is seen in Variables,
  await press(places(page).getByRole("button", { name: "Script" }));
  await run(page, press);
  await toVariables(page, press);
  await expect(row(page, "firm")).toHaveCount(0);
  expect((await cells(page, "employer"))[1]).toBe("employer Firm identifier");
  expect((await cells(page, "female")).slice(2, 4)).toEqual(["Int, labels", "0 man, 1 woman"]);
  await expect(row(page, "female").getByTestId("dictionary-summary")).toHaveText(
    "man 51.7%, woman 48.3%, no NA",
    { timeout: 20_000 },
  );
  const educ = await cells(page, "educ");
  expect(educ[1]).toBe("educ Years of schooling");
  expect(educ[2]).toBe("Float");
  expect((await cells(page, "industry")).slice(1, 4)).toEqual([
    "industry Industry",
    "Category",
    "12 levels",
  ]);
  // the levels in their new order, in the card's table of them,
  await open(page, press, "industry");
  const listed = card(page).getByTestId("variable-values").locator("tbody tr");
  await expect(listed.nth(0).getByRole("rowheader")).toHaveText(second);
  await expect(listed.nth(1).getByRole("rowheader")).toHaveText(first);
  // and in Data: the grid's heads and its cells.
  await press(bar(page).getByRole("button", { name: "Grid", exact: true }));
  await expect(grid(page).getByTestId("data-row").first()).toBeVisible({ timeout: 20_000 });
  const heads = (await grid(page).getByRole("columnheader").allInnerTexts()).map((one) =>
    one.replace(/\s+/g, " ").trim(),
  );
  expect(heads.some((one) => one.startsWith("employer"))).toBe(true);
  expect(heads.some((one) => one.startsWith("firm"))).toBe(false);
  // The new type of `educ`, said where a number's type is said: in its head's tooltip.
  await expect(
    grid(page).getByRole("columnheader", { name: "educ", exact: true }).getByRole("button").first(),
  ).toHaveAttribute("title", /^decimal, /);
  await expect(grid(page).getByTestId("data-row").first()).toContainText("man");
});

test("Cancel and Escape write nothing, ⌘Z takes back what Add to script wrote, and a new name is told of the lines that still say the old one", async ({
  page,
  press,
}) => {
  test.setTimeout(150_000);
  await scratch(page, press);
  await run(page, press);
  const before = await whole(page);
  await toVariables(page, press);

  // Begun from the row's label: the card opens with the edit in it. Cancel ends it.
  await press(row(page, "educ").getByRole("button", { name: "Edit the label of educ" }));
  await expect(card(page).getByRole("heading", { name: "educ", exact: true })).toBeVisible();
  await form(page).getByRole("textbox", { name: "Label" }).fill("Schooling");
  await expect(statement(page)).toHaveText('let wages = wages.label(educ, "Schooling")');
  await press(button(page, "Cancel"));
  await expect(form(page)).toHaveCount(0);
  await expect(row(page, "educ").getByTestId("row-editing")).toHaveCount(0);
  await expect(card(page).getByTestId("variable-edits")).toBeVisible();

  // A new name: the lines after it that still say the old one are named. Escape ends it.
  await begin(page, press, "educ", "name");
  await form(page).getByRole("textbox", { name: "New name" }).fill("schooling");
  await expect(statement(page)).toHaveText("let wages = wages.rename(schooling = educ)");
  await expect(where(page)).toHaveText(
    "Added after line 7 of main.zeff, where wages is made. Nothing changes until the script runs. Lines 10, 14, 15, 17 and 23 after it name educ: change the name there too.",
  );
  await form(page).getByRole("textbox", { name: "New name" }).press("Escape");
  await expect(form(page)).toHaveCount(0);

  // Another variable chosen ends an edit, with nothing written.
  await begin(page, press, "educ", "label");
  await press(row(page, "age").getByRole("button", { name: "age", exact: true }));
  await expect(card(page).getByRole("heading", { name: "age", exact: true })).toBeVisible();
  await expect(form(page)).toHaveCount(0);

  // The script is as it was.
  await press(places(page).getByRole("button", { name: "Script" }));
  expect(await whole(page)).toBe(before);

  // Add to script is an ordinary edit: ⌘Z takes it back.
  await toVariables(page, press);
  await begin(page, press, "age", "label");
  await form(page).getByRole("textbox", { name: "Label" }).fill("Age at the interview");
  const written = 'let wages = wages.label(age, "Age at the interview")';
  await add(page, press, 8, written);
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => whole(page)).toBe(before);
});

test("where it goes: after the last statement that makes the frame, with the statements that read it before told; and nowhere when no statement makes it", async ({
  page,
  press,
}) => {
  test.setTimeout(150_000);
  await scratch(page, press);
  await write(
    page,
    [
      "let wages = dataset(wages)",
      "wages.summary([wage])",
      "let wages = wages.where(year >= 2015)",
      "wages.summary([educ])",
      "let recent = wages",
    ].join("\n"),
  );
  await run(page, press);
  await toVariables(page, press, 11);
  await begin(page, press, "educ", "label");
  await form(page).getByRole("textbox", { name: "Label" }).fill("Schooling");
  await expect(where(page)).toHaveText(
    "Added after line 3 of main.zeff, where wages is made. Nothing changes until the script runs. One statement above it reads wages as it was, and does not see the change.",
  );
  const written = 'let wages = wages.label(educ, "Schooling")';
  await add(page, press, 4, written);
  expect((await whole(page)).split("\n")).toEqual([
    "let wages = dataset(wages)",
    "wages.summary([wage])",
    "let wages = wages.where(year >= 2015)",
    written,
    "wages.summary([educ])",
    "let recent = wages",
  ]);
  // The script as it now stands is what is read: with the statements that make the frame
  // taken out of it, the statement can be copied and is not added.
  await write(page, "print(1)");
  await toVariables(page, press, 11);
  await begin(page, press, "educ", "label");
  await form(page).getByRole("textbox", { name: "Label" }).fill("Schooling");
  await expect(statement(page)).toHaveText(written);
  await expect(where(page)).toHaveText(
    "No statement of main.zeff makes wages: copy the statement, and put it where it belongs.",
  );
  await expect(button(page, "Add to script")).toBeDisabled();
  await expect(button(page, "Copy")).toBeEnabled();
});
