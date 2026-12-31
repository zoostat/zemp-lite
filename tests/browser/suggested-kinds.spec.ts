// Suggested kinds (release 0.4, step 10; open decision #305). A plain file carries no labels,
// value labels or categories. The suggestions are the engine's own table, `suggest_kinds`
// (release 0.5, step 23): yes / no, a category, a code, the unit and the time of a panel,
// dates written as text. A suggestion is shown with what was seen
// and the statement that would make it so; Accept writes the statement as an edit is written
// (step 9), and Not now hides the suggestion for the project. Nothing changes unseen.
//
// The frame is the mockup's: the wages panel that ships with Zeff, saved as a CSV and read
// back, 18,412 rows and 11 variables with nothing but their names and values.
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

const PLAIN = [
  'dataset(wages).save("output/wages_plain.csv")',
  'let w = import("output/wages_plain.csv")',
].join("\n");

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

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) => page.getByRole("toolbar", { name: "Data: its panes and its controls" });
const grid = (page: Page) => page.getByRole("grid");
const pane = (page: Page) => page.getByRole("region", { name: "Variables" });
const rows = (page: Page) => pane(page).getByTestId("dictionary-row");
const row = (page: Page, name: string) =>
  pane(page).locator(`[data-testid="dictionary-row"][data-name="${name}"]`);
const kind = (page: Page, name: string) => row(page, name).getByTestId("dictionary-suggested");
const band = (page: Page) => pane(page).getByTestId("suggestions-band");
const chip = (page: Page) =>
  pane(page)
    .getByRole("group", { name: "Which variables" })
    .getByRole("button", { name: /^Suggestions/ });
const card = (page: Page) => page.getByTestId("variable-card");
const box = (page: Page) => card(page).getByTestId("variable-suggested");
const statement = (page: Page) => box(page).getByTestId("suggested-statement");

async function toVariables(page: Page, press: Press, count: number): Promise<void> {
  await press(places(page).getByRole("button", { name: "Data" }));
  if (!(await pane(page).isVisible())) {
    await expect(grid(page).getByTestId("data-row").first()).toBeVisible({ timeout: 20_000 });
    await frameShown(page);
    await press(bar(page).getByRole("button", { name: "Variables", exact: true }));
  }
  await expect(rows(page)).toHaveCount(count, { timeout: 20_000 });
}

/** Open a variable's card in Variables, where it is not open: its name pressed again closes it. */
async function open(page: Page, press: Press, name: string): Promise<void> {
  if (!(await card(page).getByRole("heading", { name, exact: true }).isVisible())) {
    await press(row(page, name).getByRole("button", { name, exact: true }));
  }
  await expect(card(page).getByRole("heading", { name, exact: true })).toBeVisible();
}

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

/** The whole text of the script: the window is made as tall as the script with its outputs. */
async function whole(page: Page): Promise<string> {
  await wholeScript(page);
  return scriptText(page);
}

test("the five suggestions of the mockup: a panel, two yes / no, a category and a code, each with what was seen and its statement; a measurement is given none", async ({
  page,
  press,
}) => {
  test.setTimeout(180_000);
  await scratch(page, press);
  await write(page, PLAIN);
  await run(page, press);
  await toVariables(page, press, 11);

  // The band over the table, the column Suggested and the filter Suggestions 5.
  await expect(band(page)).toHaveText(
    "suggested Some variables here carry no labels, value labels or categories. From their values alone, Zemp Lite makes 5 suggestions. Nothing changes until you accept one, which writes its statement into the script for you to see.",
    { timeout: 30_000 },
  );
  await expect(
    pane(page).getByTestId("dictionary").getByRole("columnheader", { name: "Suggested" }),
  ).toBeVisible();
  const suggested: Record<string, string> = {
    worker: "panel unit",
    year: "panel time",
    wage: "—",
    educ: "—",
    exper: "—",
    age: "—",
    hours: "—",
    union: "yes / no",
    female: "yes / no",
    industry: "category",
    firm: "a code",
  };
  for (const [name, said] of Object.entries(suggested)) {
    await expect(kind(page, name), name).toHaveText(said);
  }
  await expect(chip(page)).toHaveText("Suggestions 5");
  await press(chip(page));
  await expect(rows(page)).toHaveCount(6);
  await press(pane(page).getByRole("button", { name: /^All 11/ }));
  await expect(rows(page)).toHaveCount(11);

  // A code is summed up by its distinct values, never its mean; a measurement by its mean.
  await expect(row(page, "firm").getByTestId("dictionary-summary")).toHaveText("distinct 397");
  await expect(row(page, "worker").getByTestId("dictionary-summary")).toHaveText("distinct 3,911");
  await expect(row(page, "educ").getByTestId("dictionary-summary")).toHaveText(/^mean 13\.49/);

  // The table is the one the reader's own statement prints.
  const own = await printedFor(page, "w.suggest_kinds()");
  for (const [name, said] of Object.entries(suggested)) {
    const has = said === "—" ? "" : `${name} .*${said.replace("/", "\\/")}`;
    if (has !== "") expect(own, name).toMatch(new RegExp(has));
  }
  expect(own).toContain("Not suggested, read as measurements: wage, educ, exper, age, hours.");
  expect(await printedFor(page, "w.distinct([worker, year]).n_rows()")).toBe("18412");
  expect(await printedFor(page, "w.select([firm]).distinct([firm]).n_rows()")).toBe("397");
  await expect(kind(page, "firm")).toHaveText("a code", { timeout: 30_000 });

  // yes / no: the reason, the statement with no and yes standing in, Accept and Not now.
  await open(page, press, "female");
  await expect(box(page)).toContainText(
    "Looks like yes / no. Seen in it: 2 values, 0 and 1. Nothing says what 1 means: no and yes stand in, for you to change before the statement is written.",
  );
  await expect(statement(page)).toHaveText('let w = w.label(female, [0 => "no", 1 => "yes"])');
  await expect(box(page).getByRole("button")).toHaveText(["Accept", "Not now"]);
  await expect(box(page).getByTestId("suggested-where")).toHaveText(
    "Added after line 2 of main.zeff, where w is made. Nothing changes until the script runs.",
  );

  // A panel, of two variables: the same suggestion on the card of each.
  await open(page, press, "worker");
  await expect(box(page)).toContainText(
    "Looks like a panel: worker and year. Seen in worker: 3,911 values. Seen in year: 12 values, 2010 to 2021. The two together pick out every row once.",
  );
  await expect(statement(page)).toHaveText("let w = w.panel(unit: worker, time: year)");
  // Its unit names something: the card leaves out its mean, and says why.
  const numbers = card(page).getByTestId("variable-statistics");
  await expect(numbers).toContainText("distinct values");
  await expect(numbers.getByRole("rowheader", { name: "mean" })).toHaveCount(0);
  await expect(numbers.getByRole("rowheader", { name: "sd" })).toHaveCount(0);
  await expect(card(page).getByTestId("variable-code")).toHaveText(
    "Its mean is not shown: a number that names something has no mean worth reading.",
  );
  await open(page, press, "year");
  await expect(statement(page)).toHaveText("let w = w.panel(unit: worker, time: year)");
  await expect(card(page).getByTestId("variable-statistics")).toContainText("mean");

  // A category.
  await open(page, press, "industry");
  await expect(box(page)).toContainText("Looks like a category. Seen in it: 12 values of text.");
  await expect(statement(page)).toHaveText("let w = w.add(industry = category(industry))");

  // A code: no statement and nothing to accept; its card without its mean.
  await open(page, press, "firm");
  await expect(box(page)).toContainText(
    "Looks like a code. Seen in it: 397 values, 1 to 397 with no gap. It is a number that names something. Its mean has no meaning, and is not shown. Where a model needs it, write category(firm).",
  );
  await expect(statement(page)).toHaveCount(0);
  await expect(box(page).getByRole("button")).toHaveText(["Not now"]);
  await expect(
    card(page).getByTestId("variable-statistics").getByRole("rowheader", { name: "mean" }),
  ).toHaveCount(0);

  // A measurement is given none, and its card says why.
  await open(page, press, "educ");
  await expect(box(page)).toHaveCount(0);
  await expect(card(page).getByTestId("variable-unsuggested")).toHaveText(
    "No suggestion. It is read as a measurement, and is left as a number. If its values are codes, make it a category yourself, in the script: category(educ).",
  );
  await expect(
    card(page).getByTestId("variable-statistics").getByRole("rowheader", { name: "mean" }),
  ).toHaveCount(1);
  await open(page, press, "wage");
  await expect(card(page).getByTestId("variable-unsuggested")).toHaveText(
    /^No suggestion\. It is read as a measurement/,
  );
});

test("Accept writes the statement as an edit is written, for yes / no after its two words; Not now hides a suggestion for the project; and nothing changes until the script runs", async ({
  page,
  press,
}) => {
  test.setTimeout(240_000);
  await scratch(page, press);
  await write(page, PLAIN);
  await run(page, press);
  await toVariables(page, press, 11);
  await expect(chip(page)).toHaveText("Suggestions 5", { timeout: 30_000 });
  const ran = await runs(page);

  // A category: Accept writes its statement after the statement that makes the frame.
  await open(page, press, "industry");
  await press(box(page).getByRole("button", { name: "Accept" }));
  await expect(editor(page)).toBeVisible();
  const category = "let w = w.add(industry = category(industry))";
  await expect
    .poll(async () => (await whole(page)).split("\n"))
    .toEqual([...PLAIN.split("\n"), category]);
  expect(await runs(page)).toBe(ran);
  // An ordinary edit: undo takes it back, and it is written again.
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => whole(page)).toBe(PLAIN);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect.poll(async () => (await whole(page)).split("\n")[2]).toBe(category);

  // Nothing has changed until the script runs: the suggestion stands.
  await toVariables(page, press, 11);
  await expect(kind(page, "industry")).toHaveText("category", { timeout: 30_000 });

  // yes / no: Accept asks the two words first, with no and yes standing in.
  await open(page, press, "female");
  await press(box(page).getByRole("button", { name: "Accept" }));
  const zero = box(page).getByRole("textbox", { name: "What 0 means" });
  const one = box(page).getByRole("textbox", { name: "What 1 means" });
  await expect(zero).toHaveValue("no");
  await expect(one).toHaveValue("yes");
  await expect(box(page).getByRole("button")).toHaveText(["Write into the script", "Not now"]);
  await zero.fill("");
  await expect(box(page).getByRole("button", { name: "Write into the script" })).toBeDisabled();
  await zero.fill("man");
  await one.fill("woman");
  const labelled = 'let w = w.label(female, [0 => "man", 1 => "woman"])';
  await expect(statement(page)).toHaveText(labelled);
  // The category's statement is the last that makes the frame now: this one follows it.
  await expect(box(page).getByTestId("suggested-where")).toHaveText(
    "Added after line 3 of main.zeff, where w is made. Nothing changes until the script runs.",
  );
  await press(box(page).getByRole("button", { name: "Write into the script" }));
  await expect(editor(page)).toBeVisible();
  await expect.poll(async () => (await whole(page)).split("\n")[3]).toBe(labelled);

  // A panel, accepted from the card of its time.
  await toVariables(page, press, 11);
  await open(page, press, "year");
  await press(box(page).getByRole("button", { name: "Accept" }));
  const panel = "let w = w.panel(unit: worker, time: year)";
  await expect.poll(async () => (await whole(page)).split("\n")[4]).toBe(panel);

  // Not now: the suggestion is hidden, and the script is as it was.
  await toVariables(page, press, 11);
  await expect(kind(page, "union")).toHaveText("yes / no", { timeout: 30_000 });
  await open(page, press, "union");
  await press(box(page).getByRole("button", { name: "Not now" }));
  await expect(box(page)).toHaveCount(0);
  await expect(kind(page, "union")).toHaveText("—");
  await expect(chip(page)).toHaveText("Suggestions 4");
  // Its card says nothing in a suggestion's place: it was put off, not read as a measurement.
  await expect(card(page).getByTestId("variable-unsuggested")).toHaveCount(0);

  // The script runs: what was accepted is so, and is suggested no more.
  await press(places(page).getByRole("button", { name: "Script" }));
  expect((await whole(page)).split("\n")).toEqual([
    ...PLAIN.split("\n"),
    category,
    labelled,
    panel,
  ]);
  await run(page, press);
  await toVariables(page, press, 11);
  await expect(band(page)).toContainText("Zemp Lite makes one suggestion.", { timeout: 30_000 });
  await expect(chip(page)).toHaveText("Suggestions 1");
  const cells = async (name: string) =>
    (await row(page, name).getByRole("cell").allInnerTexts()).map((text) =>
      text.replace(/\s+/g, " ").trim(),
    );
  expect((await cells("female")).slice(2, 4)).toEqual(["Int, labels", "0 man, 1 woman"]);
  expect((await cells("industry")).slice(2, 4)).toEqual(["Category", "12 levels"]);
  expect((await cells("worker"))[5]).toContain("panel unit");
  expect((await cells("year"))[5]).toContain("panel time");
  for (const name of ["worker", "year", "female", "industry", "union"]) {
    await expect(kind(page, name), name).toHaveText("—");
  }
  await expect(kind(page, "firm")).toHaveText("a code");

  // The last suggestion put off: the band, the column and the filter go.
  await open(page, press, "firm");
  await press(box(page).getByRole("button", { name: "Not now" }));
  await expect(band(page)).toHaveCount(0);
  await expect(chip(page)).toHaveCount(0);
  await expect(
    pane(page).getByTestId("dictionary").getByRole("columnheader", { name: "Suggested" }),
  ).toHaveCount(0);
  // Its mean is shown again: it is no longer taken for a code.
  await expect(row(page, "firm").getByTestId("dictionary-summary")).toHaveText(/^mean 192\.122/);
});

test("a frame whose variables carry labels is given no suggestion: no band, no column and no filter; a number made in the script is read as a measurement", async ({
  page,
  press,
}) => {
  test.setTimeout(120_000);
  await scratch(page, press);
  await run(page, press);
  await toVariables(page, press, 13);
  // The summaries have come: the engine has answered what it was asked after the script.
  await expect(row(page, "lwage").getByTestId("dictionary-summary")).toHaveText(/^mean /, {
    timeout: 30_000,
  });
  await open(page, press, "lwage");
  // `lwage` is made by the script and carries no label: it is read as a measurement.
  await expect(card(page).getByTestId("variable-unsuggested")).toHaveText(
    /^No suggestion\. It is read as a measurement/,
    { timeout: 30_000 },
  );
  await expect(band(page)).toHaveCount(0);
  await expect(chip(page)).toHaveCount(0);
  await expect(
    pane(page).getByTestId("dictionary").getByRole("columnheader", { name: "Suggested" }),
  ).toHaveCount(0);
  await expect(pane(page).getByTestId("dictionary-suggested")).toHaveCount(0);
  // A variable that carries a label, value labels or a category is not second-guessed:
  // `worker`, a code by its values, keeps its mean, and no card speaks of a suggestion.
  for (const name of ["worker", "female", "industry", "wage"]) {
    await open(page, press, name);
    await expect(card(page).getByTestId("variable-facts")).toBeVisible();
    await expect(box(page)).toHaveCount(0);
    await expect(card(page).getByTestId("variable-unsuggested")).toHaveCount(0);
  }
  await expect(row(page, "worker").getByTestId("dictionary-summary")).toHaveText(/^mean /);
});

test("a frame wider than a closing line names: every suggestion has its row, and the card of a variable the engine only counted says why it has none", async ({
  page,
  press,
}) => {
  test.setTimeout(120_000);
  await scratch(page, press);
  // Thirty measurements and one yes / no: the engine names twenty of the thirty.
  const made = Array.from({ length: 30 }, (_, at) => `m${at} = wage * ${at + 2}`).join(", ");
  await write(page, `${PLAIN}\nlet w = w.select([wage, union]).add(${made})`);
  await run(page, press);
  await toVariables(page, press, 32);
  await expect(chip(page)).toHaveText("Suggestions 1", { timeout: 30_000 });
  await expect(kind(page, "union")).toHaveText("yes / no");
  for (const name of ["m3", "m29"]) {
    await open(page, press, name);
    await expect(card(page).getByTestId("variable-unsuggested")).toHaveText(
      `No suggestion. It is read as a measurement, and is left as a number. If its values are codes, make it a category yourself, in the script: category(${name}).`,
      { timeout: 30_000 },
    );
  }
});
