// The import preview of JSON, fixed-width and packed files (release 0.5, step 22): the fields
// of a fixed-width text marked on its first lines, reached by **Import** for a `.txt`; one
// file of a zip archive chosen; the records of a JSON file where they lie in an object. The
// files are the engine's own (`tests/data-files`).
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
const heads = (page: Page) => page.getByTestId("import-rows").locator("th .name");
const run = (page: Page) => page.getByRole("button", { name: "Run", exact: true });
const kept = (file: string) => readFileSync(new URL(`../data-files/${file}`, import.meta.url));

async function opened(page: Page, press: Press): Promise<void> {
  await page.setViewportSize({ width: 1180, height: 640 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, "let a = 1\n\nprint(a)\n");
  await cursorTo(page, 2);
}

async function add(page: Page, press: Press, name: string, buffer: Buffer): Promise<void> {
  await openFiles(page, press);
  await filesWindow(page)
    .getByLabel("Data files to add")
    .setInputFiles({ name, mimeType: "application/octet-stream", buffer });
}

/** Press in the lines of a fixed-width text, between its characters `at` and the next. */
async function mark(page: Page, at: number): Promise<void> {
  const ruler = await page.getByTestId("import-lines").locator(".ruler span").boundingBox();
  const count = (await page.getByTestId("import-lines").locator(".ruler span").innerText()).length;
  await page.mouse.click(ruler!.x + (ruler!.width / count) * at, ruler!.y + ruler!.height * 2);
}

test("a fixed-width .txt reaches the preview by Import, its fields are marked on its lines, and the statement reads them", async ({
  page,
  press,
}) => {
  test.slow();
  await opened(page, press);
  await add(page, press, "people.txt", kept("people.fwf"));
  // A plain text is added as before, with no preview; Import is in its menu.
  await expect(page.getByRole("button", { name: "Actions for data/people.txt" })).toBeVisible();
  await expect(preview(page)).toHaveCount(0);
  await press(page.getByRole("button", { name: "Actions for data/people.txt" }));
  await press(page.getByRole("menuitem", { name: "Import", exact: true }));
  await expect(preview(page)).toHaveAccessibleName("Import people.txt");
  await page.getByTestId("import-layout").selectOption("fixed");
  const lines = page.getByTestId("import-lines");
  await expect(lines.locator("pre")).toHaveCount(7);
  await expect(page.getByTestId("import-ok")).toBeDisabled();
  await expect(page.getByTestId("import-ok")).toHaveAttribute(
    "title",
    "Say first where the fields lie",
  );
  // Three presses mark four fields; one more in the same place takes the last back.
  const fields = page.getByTestId("import-fields-at");
  await mark(page, 5);
  await mark(page, 8);
  await mark(page, 20);
  const longest = Math.max(
    ...kept("people.fwf")
      .toString()
      .split("\n")
      .map((line) => line.length),
  );
  await expect(fields).toHaveValue(`5, 3, 12, ${longest - 20}`);
  await mark(page, 20);
  await expect(fields).toHaveValue(`5, 3, ${longest - 8}`);
  // The same is typed: the wage passed over, and the names given.
  await fields.fill("5, 3, 12, -9, 11");
  await page.getByTestId("import-field-names").fill("id, age, town, day");
  await expect(statement(page)).toHaveText(
    'let people = import("data/people.txt", widths: [5, 3, 12, -9, 11], names: ["id", "age", "town", "day"])',
  );
  await expect(heads(page)).toHaveText(["id", "age", "town", "day"]);
  await expect(lines.locator("pre").nth(1).locator(".field")).toHaveCount(4);
  expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
  expect(await faintText(preview(page))).toEqual([]);
  await expect(page.getByTestId("import-ok")).toBeInViewport({ ratio: 1 });
  // The other way of giving them says the same fields.
  await page.getByTestId("import-fields-by").selectOption("positions");
  await expect(fields).toHaveValue("1-5, 6-8, 9-20, 30-40");
  await expect(statement(page)).toHaveText(
    'let people = import("data/people.txt", positions: [[1, 5], [6, 8], [9, 20], [30, 40]], names: ["id", "age", "town", "day"])',
  );
  await expect(heads(page)).toHaveText(["id", "age", "town", "day"]);
  await press(page.getByTestId("import-ok"));
  await expect(preview(page)).toHaveCount(0);
  await write(page, `${(await scriptText(page)).split("\n")[1]}\nprint(people.variables())\n`);
  await press(run(page));
  await expect.poll(() => printed(page)).toBe('["id", "age", "town", "day"]\n');
});

test("one file of a zip archive is chosen, each read by its own kind, and the statement names it", async ({
  page,
  press,
}) => {
  test.slow();
  await opened(page, press);
  await add(page, press, "several.zip", kept("several.zip"));
  await expect(preview(page)).toHaveAccessibleName("Import several.zip");
  const member = page.getByTestId("import-member");
  await expect(member.locator("option")).toHaveText([
    "firms.csv",
    "people.csv",
    "scores.json",
    "notes.txt",
  ]);
  await expect(statement(page)).toHaveText(
    'let firms = import("data/several.zip", file: "firms.csv")',
  );
  await expect(page.getByTestId("import-rows")).toBeVisible();
  await expect(page.getByTestId("import-said").locator(".error")).toHaveCount(0);
  await expect(page.getByTestId("import-separator")).toBeVisible();
  await member.selectOption("scores.json");
  await expect(statement(page)).toHaveText(
    'let scores = import("data/several.zip", file: "scores.json")',
  );
  await expect(heads(page)).toHaveCount(2);
  await expect(page.getByTestId("import-separator")).toHaveCount(0);
  await press(page.getByTestId("import-ok"));
  await press(run(page));
  await expect(page.getByRole("status")).toHaveText("done");
});

test("a JSON file whose records lie in an object is read where they lie, and a packed file as the one inside", async ({
  page,
  press,
}) => {
  test.slow();
  await opened(page, press);
  await add(page, press, "api.json", kept("path.json"));
  await expect(page.getByTestId("import-records")).toHaveValue("data.items");
  await expect(statement(page)).toHaveText(
    'let api = import("data/api.json", records: "data.items")',
  );
  await expect(heads(page).first()).toHaveText("k");
  await expect(page.getByTestId("import-said").locator(".error")).toHaveCount(0);
  await press(page.getByTestId("import-cancel"));
  await add(page, press, "people.csv.gz", kept("people.csv.gz"));
  await expect(statement(page)).toHaveText('let people = import("data/people.csv.gz")');
  await expect(heads(page)).toHaveText(["id", "name", "wage", "start"]);
});
