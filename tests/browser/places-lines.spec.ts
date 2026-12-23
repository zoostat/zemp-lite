// The places' colours, only as lines, and tables as wide as their contents (release 0.4.1,
// step 3; open decision #425, points 5 and 6). Script is brown, Data teal, Plots cobalt, Paper
// plum, Help and Settings grey: along the top of the place's row, under the chosen view and at
// the side menu's edge, and nowhere as the colour of words. Data's views are Grid and
// Variables. A column of the grid is as wide as its name and its widest value, a number's type
// is said in the head's tooltip, and the grid and the dictionary end where their columns end.
import type { Locator, Page } from "@playwright/test";
import { expect, test, frameShown } from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

/** Each place's colour, light and dark, as the audit's working copy has them. */
const COLOURS = {
  Script: ["rgb(168, 82, 12)", "rgb(244, 183, 126)"],
  Data: ["rgb(15, 123, 138)", "rgb(111, 211, 220)"],
  Plots: ["rgb(36, 72, 168)", "rgb(157, 178, 255)"],
  Paper: ["rgb(163, 54, 124)", "rgb(242, 154, 196)"],
  Help: ["rgb(100, 105, 120)", "rgb(144, 149, 163)"],
  Settings: ["rgb(100, 105, 120)", "rgb(144, 149, 163)"],
} as const;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const row = (page: Page, place: string) =>
  page.getByRole("toolbar", { name: `${place}: its panes and its controls` });

async function ran(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
}

const shadow = (target: Locator) => target.evaluate((one) => getComputedStyle(one).boxShadow);

for (const [at, theme] of (["light", "dark"] as const).entries()) {
  test(`each place has its colour as a line along its row, under its chosen view and at the side menu's edge, in the ${theme} theme`, async ({
    page,
    press,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ colorScheme: theme });
    await ran(page, press);
    for (const [place, colours] of Object.entries(COLOURS)) {
      const colour = colours[at] as string;
      const inMenu =
        place === "Settings"
          ? page.getByRole("button", { name: "Settings", exact: true })
          : places(page).getByRole("button", { name: place, exact: true });
      await press(inMenu);
      await expect(inMenu).toHaveAttribute("aria-current", "page");
      // At the side menu's edge: the place's sign is in its colour, and so is the line beside it.
      expect(await inMenu.evaluate((one) => getComputedStyle(one).color), place).toBe(colour);
      expect(
        await inMenu.evaluate((one) => getComputedStyle(one, "::before").backgroundColor),
        place,
      ).toBe(colour);
      // Paper has no row of its own (release 0.4.1, step 14; open decision #403, point 5):
      // its line is along the top of what it shows.
      if (place === "Paper") {
        const shows = page.locator('.frame[data-place="Paper"] .columns');
        await expect(shows).toBeVisible();
        expect(
          await shows.evaluate((one) => {
            const style = getComputedStyle(one);
            return `${style.borderTopColor} ${style.borderTopWidth} ${style.borderTopStyle}`;
          }),
          place,
        ).toBe(`${colour} 2px solid`);
        continue;
      }
      // Along the top of the place's row: a line of 2 px, inside the row.
      const top = place === "Settings" ? page.locator("header.head") : row(page, place);
      await expect(top).toBeVisible();
      expect(await shadow(top), place).toBe(`${colour} 0px 2px 0px 0px inset`);
      // Under the chosen view, where the row has one.
      const chosen = top.locator('[data-kind="view"][aria-pressed="true"]').first();
      if ((await chosen.count()) > 0) {
        expect(await shadow(chosen), place).toBe(`${colour} 0px -2px 0px 0px inset`);
        // The words themselves are ink, never the place's colour.
        expect(await chosen.evaluate((one) => getComputedStyle(one).color), place).not.toBe(colour);
      }
    }
    // Outside a project there is no place: the projects screen keeps the accent.
    await press(places(page).getByRole("button", { name: "All projects" }));
    await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();
    const [pc, accent] = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      return [root.getPropertyValue("--pc").trim(), root.getPropertyValue("--accent").trim()];
    });
    expect(pc).toBe(accent);
  });
}

test("Data's views are Grid and Variables; a column is as wide as its name and its widest value, and a number's type is in the head's tooltip", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ran(page, press);
  await press(places(page).getByRole("button", { name: "Data", exact: true }));
  const shows = page.getByRole("group", { name: "What the place shows" });
  await expect(shows.getByRole("button")).toHaveText(["Grid", "Variables"]);
  await expect(shows.getByRole("button", { name: "Grid" })).toHaveAttribute("aria-pressed", "true");
  const grid = page.getByRole("grid");
  await expect(grid).toBeVisible();
  const head = (name: string) => grid.getByRole("columnheader", { name, exact: true });
  // `age` holds whole numbers of two figures: its column is its name's width, with the room
  // the sort button and the padding take, and no longer the width of the words "whole number".
  await expect(head("age")).toBeVisible();
  expect((await head("age").boundingBox())!.width).toBe(3 * 8 + 52);
  await expect(head("age")).not.toContainText("whole number");
  await expect(head("age").getByRole("button").first()).toHaveAttribute(
    "title",
    /^whole number · /,
  );
  await expect(head("wage")).not.toContainText("decimal");
  await expect(head("wage").getByRole("button").first()).toHaveAttribute("title", /^decimal · /);
  // The count of missing values stays under the name, and a kind that is not a number's stays.
  await expect(head("wage").getByTestId("head-missing")).toHaveText("188 NA");
  await expect(head("union")).toContainText("labelled");
  await expect(head("industry")).toContainText("category");
  // The grid ends where its columns end: the sheet is the sum of its columns, and the last
  // column closes it with a hairline.
  const ends = await grid.evaluate((one) => {
    const sheet = one.querySelector(".sheet") as HTMLElement;
    const cells = [...sheet.querySelectorAll(".row.head > .cell")] as HTMLElement[];
    const last = cells.at(-1) as HTMLElement;
    return {
      sheet: sheet.getBoundingClientRect().width,
      columns: cells.reduce((sum, cell) => sum + cell.getBoundingClientRect().width, 0),
      line: getComputedStyle(last).boxShadow,
    };
  });
  expect(Math.abs(ends.sheet - ends.columns)).toBeLessThanOrEqual(1);
  expect(ends.line).toMatch(/-1px 0px 0px 0px inset$/);
});

test("a frame wider than the window scrolls under its frozen columns, as at 0.4, and ends with its last column", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await ran(page, press);
  await press(places(page).getByRole("button", { name: "Data", exact: true }));
  const grid = page.getByRole("grid");
  await expect(grid).toBeVisible();
  const head = (name: string) => grid.getByRole("columnheader", { name, exact: true });
  // `wages` is a panel: its unit and its time are frozen until the reader chooses.
  await expect(head("worker")).toHaveAttribute("data-frozen", "");
  await expect(head("year")).toHaveAttribute("data-frozen", "");
  const before = [(await head("worker").boundingBox())!.x, (await head("year").boundingBox())!.x];
  const wider = await grid.evaluate((one) => one.scrollWidth > one.clientWidth);
  expect(wider).toBe(true);
  await grid.evaluate((one) => one.scrollTo({ left: one.scrollWidth }));
  await expect.poll(() => grid.evaluate((one) => one.scrollLeft)).toBeGreaterThan(0);
  // The frozen columns have not moved; the columns between have gone under them.
  expect((await head("worker").boundingBox())!.x).toBeCloseTo(before[0]!, 0);
  expect((await head("year").boundingBox())!.x).toBeCloseTo(before[1]!, 0);
  // Scrolled to its end, the grid's last column ends at the grid's own edge.
  const end = await grid.evaluate((one) => {
    const cells = [...one.querySelectorAll(".row.head > .cell")] as HTMLElement[];
    const last = cells.at(-1) as HTMLElement;
    return [last.getBoundingClientRect().right, one.getBoundingClientRect().left + one.clientWidth];
  });
  expect(Math.abs(end[0]! - end[1]!)).toBeLessThanOrEqual(1);
});

test("the dictionary of Variables and a table of Help end where their columns end, and are not stretched to the pane", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await ran(page, press);
  await press(places(page).getByRole("button", { name: "Data", exact: true }));
  // (The row at rest first: on GitHub's machine, at step 4, the press was lost in WebKit.)
  await frameShown(page);
  await press(page.getByRole("button", { name: "Variables", exact: true }).first());
  const dictionary = page.getByTestId("dictionary");
  await expect(dictionary).toBeVisible();
  const [table, pane] = await dictionary.evaluate((one) => [
    one.getBoundingClientRect().width,
    (one.parentElement as HTMLElement).clientWidth,
  ]);
  expect(table!).toBeLessThan(pane! - 40);
  // Help: the tables of Coming from R or Stata, one for each package.
  await press(places(page).getByRole("button", { name: "Help", exact: true }));
  await expect(page.getByTestId("help-counts")).toBeVisible();
  await press(
    page
      .getByRole("list", { name: "Start here" })
      .getByRole("button")
      .filter({ hasText: "Coming from R or Stata" }),
  );
  await expect(page.getByTestId("help-title")).toHaveText("Coming from R or Stata");
  const tables = page.getByTestId("help-page").locator("table");
  await expect(tables.first()).toBeVisible();
  expect(await tables.count()).toBeGreaterThanOrEqual(14);
  for (const one of await tables.all()) {
    const stretched = await one.evaluate((table) => {
      const now = table.getBoundingClientRect().width;
      const style = (table as HTMLElement).style;
      const before = style.width;
      style.width = "max-content";
      const natural = table.getBoundingClientRect().width;
      style.width = before;
      return now > natural + 1;
    });
    expect(stretched).toBe(false);
  }
});
