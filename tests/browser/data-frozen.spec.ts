// Frozen columns in the Data grid, chosen by the reader (open decision #390; release 0.4, step
// 27b). Until a choice is made the frame's first column is frozen with the row numbers, and a
// panel's unit and time instead. Any column is frozen or set free by the menu of its head, by
// its pin in Columns ▾, and from ⌘K; frozen columns gather at the left in the frame's order,
// take at most half the grid's width, and are kept for each frame of the project.
import type { Locator, Page } from "@playwright/test";
import { expect, test, write } from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

// A panel (`wages`, worker × year) and a frame that is none (`staff`).
const SCRIPT = `let wages = dataset(wages)
let staff = dataset(staff)
`;

async function ran(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, SCRIPT);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  );
  await expect(page.getByTestId("frame-line")).toBeVisible();
}

const grid = (page: Page) => page.getByRole("grid");
const head = (page: Page, name: string) =>
  grid(page).getByRole("columnheader", { name, exact: true });
/** The names of the frozen columns, in the order they are drawn. */
const frozen = (page: Page) =>
  grid(page)
    .locator('[role="columnheader"][data-frozen]')
    .evaluateAll((all) => all.map((one) => one.getAttribute("aria-label")));
/** The names of the column heads, in the order they are drawn. */
const heads = (page: Page) =>
  grid(page)
    .locator('[role="columnheader"][aria-label]')
    .evaluateAll((all) => all.map((one) => one.getAttribute("aria-label")));
const framesButton = (page: Page) =>
  page
    .getByRole("toolbar", { name: "Data: its panes and its controls" })
    .locator('button[aria-haspopup="menu"]');
async function chooseFrame(page: Page, press: Press, frame: string): Promise<void> {
  await press(framesButton(page));
  await press(
    page
      .getByRole("menu", { name: "Frames of each script's latest run" })
      .getByRole("menuitem", { name: new RegExp(`^${frame} · `) }),
  );
  await expect(framesButton(page)).toHaveText(`${frame} ▾`);
}
/** The menu of a column's head, opened by the right button (or, where the mouse is not
 *  delivered where it is aimed, by the event the right button sends). */
async function headMenu(page: Page, name: string, mouseWorks: boolean): Promise<Locator> {
  const button = head(page, name).locator("button.pick");
  if (mouseWorks) await button.click({ button: "right" });
  else await button.dispatchEvent("contextmenu", { button: 2 });
  const menu = page.getByRole("menu", { name: `The column ${name}` });
  await expect(menu).toBeVisible();
  return menu;
}

test("until the reader chooses, a panel freezes its unit and time and another frame its first column", async ({
  page,
  press,
}) => {
  await ran(page, press);
  await expect(page.getByTestId("frame-header")).toContainText("panel worker × year");
  await expect.poll(() => frozen(page)).toEqual(["worker", "year"]);
  // Each stands after the row numbers and the frozen one before it, the line after the last.
  const numbers = await grid(page).locator('[role="columnheader"]').first().boundingBox();
  const worker = await head(page, "worker").boundingBox();
  const year = await head(page, "year").boundingBox();
  expect(worker!.x).toBeCloseTo(numbers!.x + numbers!.width, 0);
  expect(year!.x).toBeCloseTo(worker!.x + worker!.width, 0);
  await expect(head(page, "year")).toHaveClass(/frozen-last/);
  await expect(head(page, "worker")).not.toHaveClass(/frozen-last/);
  await chooseFrame(page, press, "staff");
  await expect(page.getByTestId("frame-header")).not.toContainText("panel");
  await expect.poll(async () => (await heads(page))[0]).not.toBe("worker");
  const first = (await heads(page))[0];
  await expect.poll(() => frozen(page)).toEqual([first]);
});

test("the menu of a column's head freezes it and sets it free; a click on the head still opens its card", async ({
  page,
  press,
  mouseWorks,
}) => {
  // A window the frame is wider than: from release 0.4.1, step 3, a column is as wide as its
  // name and its values, and the thirteen of `wages` fit a wider window with nothing to scroll.
  await page.setViewportSize({ width: 1024, height: 768 });
  await ran(page, press);
  // A click opens the card, and no menu (#266).
  await press(head(page, "educ").locator("button.pick"));
  await expect(page.getByTestId("variable-card")).toBeVisible();
  await expect(page.getByRole("menu", { name: "The column educ" })).toHaveCount(0);
  await press(page.getByRole("button", { name: "Close the card" }));
  // Frozen: drawn after the unit and the time, as the frame orders them.
  let menu = await headMenu(page, "educ", mouseWorks);
  await expect(menu.getByRole("menuitem")).toHaveText(["Freeze this column"]);
  await expect(menu.getByRole("menuitem")).toBeFocused();
  await press(menu.getByRole("menuitem"));
  await expect(menu).toHaveCount(0);
  await expect.poll(() => frozen(page)).toEqual(["worker", "year", "educ"]);
  await expect
    .poll(async () => (await heads(page)).slice(0, 3))
    .toEqual(["worker", "year", "educ"]);
  // It stays at the left when the grid is scrolled to its right end.
  const before = (await head(page, "educ").boundingBox())!.x;
  await grid(page).evaluate((node) => (node.scrollLeft = node.scrollWidth));
  await expect.poll(() => grid(page).evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
  expect((await head(page, "educ").boundingBox())!.x).toBeCloseTo(before, 0);
  await grid(page).evaluate((node) => (node.scrollLeft = 0));
  // Escape closes the menu with nothing changed.
  menu = await headMenu(page, "educ", mouseWorks);
  await expect(menu.getByRole("menuitem")).toHaveText(["Unfreeze"]);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect.poll(() => frozen(page)).toEqual(["worker", "year", "educ"]);
  // Set free: back in its place among the rest. The usual ones can be set free too.
  menu = await headMenu(page, "educ", mouseWorks);
  await press(menu.getByRole("menuitem", { name: "Unfreeze" }));
  menu = await headMenu(page, "worker", mouseWorks);
  await press(menu.getByRole("menuitem", { name: "Unfreeze" }));
  await expect.poll(() => frozen(page)).toEqual(["year"]);
  await expect.poll(async () => (await heads(page))[0]).toBe("year");
});

test("a pin beside each variable in Columns ▾ freezes it, and ⌘K's Freeze columns opens the list and Unfreeze all brings the usual ones back", async ({
  page,
  press,
}) => {
  await ran(page, press);
  await press(page.getByTestId("columns-button"));
  const list = page.getByRole("dialog", { name: "Columns shown" });
  const pin = (name: string) => list.getByRole("button", { name: `Freeze ${name}`, exact: true });
  await expect(list.getByRole("button", { name: /^Freeze / })).toHaveCount(11);
  await expect(pin("worker")).toHaveAttribute("aria-pressed", "true");
  await expect(pin("year")).toHaveAttribute("aria-pressed", "true");
  await expect(pin("wage")).toHaveAttribute("aria-pressed", "false");
  await press(pin("wage"));
  await expect(pin("wage")).toHaveAttribute("aria-pressed", "true");
  await press(pin("year"));
  await expect(pin("year")).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => frozen(page)).toEqual(["worker", "wage"]);
  // By the keyboard, the focus staying on the pin.
  await pin("educ").focus();
  await page.keyboard.press("Enter");
  await expect(pin("educ")).toHaveAttribute("aria-pressed", "true");
  await expect(pin("educ")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  // ⌘K, from another place: Data opens, and Columns ▾ with it.
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Script" }),
  );
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("freeze columns");
  await page.keyboard.press("Enter");
  await expect(list).toBeVisible();
  await expect(pin("educ")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("unfreeze all");
  await page.keyboard.press("Enter");
  await expect.poll(() => frozen(page)).toEqual(["worker", "year"]);
});

test("frozen columns take at most half the grid's width, and the place says which are not frozen", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await ran(page, press);
  await press(page.getByTestId("columns-button"));
  const list = page.getByRole("dialog", { name: "Columns shown" });
  for (const name of ["wage", "educ", "exper", "hours", "female", "union", "firm"]) {
    await press(list.getByRole("button", { name: `Freeze ${name}`, exact: true }));
  }
  await page.keyboard.press("Escape");
  const note = page.getByTestId("frozen-said");
  await expect(note).toHaveText(
    / not frozen\. Frozen columns take at most half the grid's width\.$/,
  );
  // What is frozen fits in half the grid with the row numbers.
  const box = (await grid(page).boundingBox())!;
  const last = (await head(page, (await frozen(page)).at(-1)!).boundingBox())!;
  expect(last.x + last.width - box.x).toBeLessThanOrEqual(box.width / 2 + 1);
  // Set free again, the note goes.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("unfreeze all");
  await page.keyboard.press("Enter");
  await expect(note).toHaveCount(0);
});

test("the choice is kept for each frame of the project, across a reload and by Show in Grid", async ({
  page,
  press,
  mouseWorks,
}) => {
  await ran(page, press);
  const menu = await headMenu(page, "educ", mouseWorks);
  await press(menu.getByRole("menuitem", { name: "Freeze this column" }));
  await expect.poll(() => frozen(page)).toEqual(["worker", "year", "educ"]);
  // Another frame keeps its own.
  await chooseFrame(page, press, "staff");
  await expect.poll(async () => (await frozen(page)).length).toBe(1);
  await chooseFrame(page, press, "wages");
  await expect.poll(() => frozen(page)).toEqual(["worker", "year", "educ"]);
  // The app opened again: the project has the view it had, and the frames come with a run.
  await expect(page.getByText("saving")).toHaveCount(0);
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  );
  await expect(page.getByTestId("frame-line")).toBeVisible();
  await expect.poll(() => frozen(page)).toEqual(["worker", "year", "educ"]);
  // Show in Grid, from a card of Variables, comes back to the same grid.
  const bar = page.getByRole("toolbar", { name: "Data: its panes and its controls" });
  await press(bar.getByRole("button", { name: "Variables", exact: true }));
  await press(
    page.locator('[data-testid="dictionary-row"][data-name="wage"]').getByRole("button").first(),
  );
  await press(page.getByRole("button", { name: "Show in Grid ›" }));
  await expect(grid(page)).toBeVisible();
  // With the card open the grid is narrower: what no longer fits in half of it is named.
  await expect(page.getByTestId("variable-card")).toBeVisible();
  await expect
    .poll(async () => {
      const shown = await frozen(page);
      const said = await page.getByTestId("frozen-said").allTextContents();
      return shown.includes("educ") || said.some((one) => one.startsWith("educ is not frozen"));
    })
    .toBe(true);
  await press(page.getByRole("button", { name: "Close the card" }));
  await expect.poll(() => frozen(page)).toEqual(["worker", "year", "educ"]);
  await expect(page.getByTestId("frozen-said")).toHaveCount(0);
});
