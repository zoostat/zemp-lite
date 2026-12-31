// The import preview (the Zemp Specification, section 8, "Importing data"; release 0.5, step
// 19; open decision #394, point 2, its data half): a delimited data file is read by the
// engine apart from the runs of the page, with the choices of its reader; the statement is
// shown as it will be written, and is written into the script at the cursor only on OK, as
// one step of undo. Open on the file in the window of all the files opens the preview, and
// so does a data file added. Cancel writes nothing.
import type { Locator, Page } from "@playwright/test";
import {
  cursorTo,
  editor,
  expect,
  faintText,
  filesWindow,
  openFiles,
  ownProject,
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
const rows = (page: Page) => page.getByTestId("import-rows");
const name = (page: Page) => page.getByTestId("import-name");
const ok = (page: Page) => page.getByTestId("import-ok");
const run = (page: Page) => page.getByRole("button", { name: "Run", exact: true });

const PAY = "Region Name;wage\nnorth;23.5\nsouth;NA\nnorth;31.25\n";
const SCRIPT = "let a = 1\n\nlet b = 2\n";

/** The names at the head of the rows, and the cells under them, row by row. */
async function shown(page: Page): Promise<{ names: string[]; cells: string[][] }> {
  const names = await rows(page).locator("th .name").allTextContents();
  const cells = await rows(page)
    .locator("tbody tr")
    .evaluateAll((all) =>
      all.map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent ?? "")),
    );
  return { names, cells };
}

/** The tests' own project with a short script, the cursor on a line of it, and the files window open. */
async function opened(page: Page, press: Press, text = SCRIPT, line = 2): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, text);
  await expect.poll(() => scriptText(page)).toBe(text.replace(/\n$/, "\n"));
  await cursorTo(page, line);
  await openFiles(page, press);
}

/** Add a data file by the window's own chooser. */
async function add(page: Page, file: string, text: string): Promise<void> {
  await filesWindow(page)
    .getByLabel("Data files to add")
    .setInputFiles({ name: file, mimeType: "text/csv", buffer: Buffer.from(text) });
}

test("a CSV added is previewed, its choices change what is read and written, and OK writes the statement at the cursor, which runs and is undone in one step", async ({
  page,
  press,
}) => {
  test.slow();
  await page.setViewportSize({ width: 1280, height: 900 });
  await opened(page, press);
  // A data file added opens the preview: the file as it stands, read by the engine.
  await add(page, "pay.csv", PAY);
  await expect(preview(page)).toBeVisible();
  await expect(preview(page)).toHaveAccessibleName("Import pay.csv");
  await expect(statement(page)).toHaveText('let pay = import("data/pay.csv")');
  await expect(page.getByTestId("import-facts")).toHaveText(
    "data/pay.csv, 49 B. Read in this browser, and nothing is sent. Shown are all 3 rows.",
  );
  expect(await shown(page)).toEqual({
    names: ["Region Name", "wage"],
    cells: [
      ["north", "23.5"],
      ["south", "NA"],
      ["north", "31.25"],
    ],
  });
  // Each column's type under its name, and how many of its values are missing.
  await expect(rows(page).locator("th .type")).toHaveText(["Str", "Float, 1 NA"]);
  await expect(rows(page).locator("td.na")).toHaveText(["NA"]);
  // What the reader says of the file, in the engine's words.
  await expect(said(page)).toContainText(
    "data/pay.csv read as text delimited by `;`: 3 rows × 2 variables, types guessed.",
  );
  await expect(said(page)).toContainText("delimiter `;` detected from the first line");
  await expect(said(page)).not.toContainText("(line 1)");

  // Cancel writes nothing, and the reader is back in the window of the files.
  await press(page.getByTestId("import-cancel"));
  await expect(preview(page)).toHaveCount(0);
  await expect(filesWindow(page)).toBeVisible();
  expect(await scriptText(page)).toBe(SCRIPT);

  // Open on the file in the window of all the files opens the preview again.
  await press(filesWindow(page).getByRole("button", { name: /^pay\.csv/ }));
  await expect(preview(page)).toBeVisible();
  await expect(rows(page).locator("th .name")).toHaveText(["Region Name", "wage"]);

  // A choice changed: the names made snake_case, as the statement then says and reads.
  await page.getByTestId("import-names").selectOption("snake");
  await expect(statement(page)).toHaveText('let pay = import("data/pay.csv", names: snake)');
  await expect(rows(page).locator("th .name")).toHaveText(["region_name", "wage"]);
  await expect(said(page)).toContainText(
    "`names: snake` renamed 1 column: `Region Name` to `region_name`",
  );
  // The first row is no row of names: it is a row of the data, and the columns are numbered.
  await page.getByTestId("import-header").uncheck();
  await expect(statement(page)).toHaveText(
    'let pay = import("data/pay.csv", header: false, names: snake)',
  );
  await expect(rows(page).locator("th .name")).toHaveText(["v1", "v2"]);
  await expect(rows(page).locator("tbody tr")).toHaveCount(4);
  await page.getByTestId("import-header").check();
  await expect(rows(page).locator("th .name")).toHaveText(["region_name", "wage"]);
  // A separator that is not the file's reads it as one column, and the engine says so.
  await page.getByTestId("import-separator").selectOption("comma");
  await expect(statement(page)).toHaveText(
    'let pay = import("data/pay.csv", delim: ",", names: snake)',
  );
  await expect(rows(page).locator("th .name")).toHaveText(["region_name_wage"]);
  await page.getByTestId("import-separator").selectOption("other");
  await page.getByTestId("import-other").fill(";");
  await expect(statement(page)).toHaveText(
    'let pay = import("data/pay.csv", delim: ";", names: snake)',
  );
  await expect(rows(page).locator("th .name")).toHaveText(["region_name", "wage"]);
  await page.getByTestId("import-separator").selectOption("found");
  await expect(statement(page)).toHaveText('let pay = import("data/pay.csv", names: snake)');

  // The name: one the language keeps is refused in the engine's sentence, one that is no
  // name by its form in the app's, and OK waits for a name that can be written.
  await name(page).fill("log");
  await expect(page.getByTestId("import-name-problem")).toHaveText(
    "`log` is a name of `core` and cannot be rebound",
  );
  await expect(ok(page)).toBeDisabled();
  await expect(ok(page)).toHaveAttribute("title", "The name cannot be written, as said under it");
  await name(page).fill("north pay");
  await expect(page.getByTestId("import-name-problem")).toHaveText(
    "A name is letters, digits and _, and does not begin with a digit.",
  );
  await name(page).fill("wages");
  await expect(name(page)).toHaveAttribute("data-judged", "yes");
  await expect(page.getByTestId("import-name-problem")).toHaveCount(0);
  await expect(statement(page)).toHaveText('let wages = import("data/pay.csv", names: snake)');

  // OK writes the statement on the cursor's line, which was blank, and shows the script.
  await press(ok(page));
  await expect(preview(page)).toHaveCount(0);
  await expect(filesWindow(page)).toHaveCount(0);
  const written = 'let a = 1\nlet wages = import("data/pay.csv", names: snake)\nlet b = 2\n';
  await expect.poll(() => scriptText(page)).toBe(written);
  await expect(editor(page)).toBeFocused();
  // Nothing has run: the file is read when the script runs, as the preview read it.
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(run(page));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 60_000 });
  await expect(page.getByTestId("said").first()).toContainText(
    "data/pay.csv read as text delimited by `;`: 3 rows × 2 variables, types guessed.",
  );
  // One step of undo takes the statement back, whole.
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(SCRIPT);
});

test("a file the reader cannot read is said in the engine's words, Escape writes nothing, and a statement of several lines is not parted", async ({
  page,
  press,
}) => {
  test.slow();
  await page.setViewportSize({ width: 1280, height: 900 });
  const chain = "let a = dataset(wages)\n  .where(year == 2010)\n  .head(3)\nlet b = 2\n";
  // The cursor stands inside the statement of three lines.
  await opened(page, press, chain, 2);
  await add(page, "empty.csv", "");
  await expect(preview(page)).toBeVisible();
  await expect(said(page).locator(".error")).toContainText("Z0605");
  await expect(said(page).locator(".error .help")).toContainText("header: false");
  await expect(rows(page)).toHaveCount(0);
  await expect(statement(page)).toHaveText('let empty = import("data/empty.csv")');
  // Escape is Cancel.
  await page.keyboard.press("Escape");
  await expect(preview(page)).toHaveCount(0);
  await expect(filesWindow(page)).toBeVisible();
  expect(await scriptText(page)).toBe(chain);

  // A file whose name is a word the language keeps is offered a name that can be written.
  await add(page, "model.csv", "id,wage\n1,10\n2,12\n");
  await expect(preview(page)).toBeVisible();
  await expect(name(page)).toHaveValue("model_data");
  await expect(name(page)).toHaveAttribute("data-judged", "yes");
  await expect(statement(page)).toHaveText('let model_data = import("data/model.csv")');
  await expect(rows(page).locator("th .name")).toHaveText(["id", "wage"]);
  await expect(ok(page)).toBeEnabled();
  // Return in the name's field is OK: the statement is written under the statement the
  // cursor stands in, never inside it.
  await name(page).press("Enter");
  await expect(preview(page)).toHaveCount(0);
  await expect
    .poll(() => scriptText(page))
    .toBe(
      'let a = dataset(wages)\n  .where(year == 2010)\n  .head(3)\nlet model_data = import("data/model.csv")\nlet b = 2\n',
    );
  await press(run(page));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 60_000 });
});

test("the file's own text is still read in Script, by Open as text, and the palette opens the preview", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await opened(page, press);
  await add(page, "pay.csv", PAY);
  await expect(preview(page)).toBeVisible();
  await press(preview(page).getByRole("button", { name: "Open as text" }));
  await expect(preview(page)).toHaveCount(0);
  await expect(page.getByTestId("shown-file")).toHaveText("pay.csv read only");
  // From ⌘K, by its path, the file opens as Open opens it: in the preview.
  await page.keyboard.press("ControlOrMeta+k");
  const box = page.getByRole("combobox", { name: "Type a command" });
  await box.fill("open file pay.csv");
  await page.keyboard.press("Enter");
  await expect(preview(page)).toBeVisible();
  await expect(statement(page)).toHaveText('let pay = import("data/pay.csv")');
  await press(page.getByTestId("import-cancel"));
  await expect(preview(page)).toHaveCount(0);
  // The text file is still the one shown: Cancel left the page as it was.
  await expect(page.getByTestId("shown-file")).toHaveText("pay.csv read only");
});

for (const size of [
  { width: 1180, height: 640 },
  { width: 1024, height: 768 },
]) {
  test(`the preview is whole at ${size.width} by ${size.height}: its rows scroll inside it, and OK and Cancel are in the window`, async ({
    page,
    press,
  }) => {
    await page.setViewportSize(size);
    await opened(page, press);
    // A wide file of many rows: thirty columns, forty rows.
    const head = Array.from({ length: 30 }, (_, at) => `variable_${at + 1}`).join(",");
    const row = Array.from({ length: 30 }, (_, at) => `${at + 1}.5`).join(",");
    await add(page, "wide.csv", `${head}\n${Array.from({ length: 40 }, () => row).join("\n")}\n`);
    await expect(preview(page)).toBeVisible();
    await expect(rows(page).locator("tbody tr")).toHaveCount(8);
    await expect(page.getByTestId("import-facts")).toContainText(
      "Shown are the first 8 of 40 rows.",
    );
    const inside = await preview(page).evaluate((dialog) => {
      const box = dialog.getBoundingClientRect();
      const within = (one: Element) => {
        const at = one.getBoundingClientRect();
        return (
          at.left >= box.left && at.right <= box.right && at.top >= 0 && at.bottom <= innerHeight
        );
      };
      const grid = dialog.querySelector('[data-testid="import-rows"]')!;
      return {
        whole:
          box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight,
        buttons: [...dialog.querySelectorAll("footer button")].every(within),
        grid: within(grid),
        scrolls: grid.scrollWidth > grid.clientWidth,
        pageWide: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    expect(inside).toEqual({
      whole: true,
      buttons: true,
      grid: true,
      scrolls: true,
      pageWide: true,
    });
    expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(preview(page))).toEqual([]);
    // Every control of the window says what kind it is, and a greyed one says why.
    const controls = await preview(page)
      .locator("button, select, input:not([type=checkbox])")
      .evaluateAll((all) =>
        all.map((one) => ({
          kind: one.getAttribute("data-kind"),
          why: (one as HTMLButtonElement).disabled ? (one.getAttribute("title") ?? "") : "open",
        })),
      );
    expect(controls.filter((one) => one.kind === null)).toEqual([]);
    expect(controls.filter((one) => one.why.split(" ").length < 3 && one.why !== "open")).toEqual(
      [],
    );
  });
}
