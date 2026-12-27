// The page "Coming from R or Stata" under Help's Start here (release 0.4, step 24; open
// decision #247, K1): made by the build from the pages of the engine the release carries, one
// table for each package, each row as its function's page gives it, the call in Zeff opening
// that page; and an R name of a row finds that function in Help's search. The tables against
// every page of the engine are held in `src/help/coming.node.test.ts`.
import type { Locator, Page } from "@playwright/test";
import { expect, test, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";

type Press = (target: Locator) => Promise<void>;

/** The Help place, which holds the search field and what it finds. */
const index = (page: Page) => page.getByTestId("help");
/** Start here, on the front of Help (in the Topics pane until release 0.5, step 12). */
const start = (page: Page) => page.getByTestId("help-start").getByRole("button");
const shown = (page: Page) => page.getByTestId("help-page");
const title = (page: Page) => page.getByTestId("help-title");
const bar = (page: Page) => page.getByRole("toolbar", { name: "Help: its panes and its controls" });
const field = (page: Page) => index(page).getByRole("combobox", { name: /^Search Help/ });
const options = (page: Page) =>
  index(page).getByRole("listbox", { name: "What was found" }).getByRole("option");
const table = (page: Page, pkg: string) =>
  shown(page).getByRole("group", { name: `The functions of ${pkg}` });
/** The words of each cell of a table's rows, row by row. */
const cells = (rows: Locator) =>
  rows.evaluateAll((every) =>
    every.map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent?.trim())),
  );

/** The tests' own project, in Help, on Home. */
async function help(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Help" }),
  );
  await expect(page.getByTestId("help-reference")).toBeVisible();
}

test("the page stands under Start here: a table for each package, its rows as the functions' pages give them", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const fetched: string[] = [];
  page.on("request", (request) => {
    if (/\/assets\/coming-from-r-or-stata-[^/]+\.js$/.test(request.url())) fetched.push("page");
  });
  await help(page, press);
  await press(start(page).filter({ hasText: "Coming from R or Stata" }));
  await expect(title(page)).toHaveText("Coming from R or Stata");
  await expect(shown(page).getByRole("heading", { level: 3 })).toHaveText("Coming from R or Stata");
  await expect(shown(page).locator(".lead")).toHaveText(
    "Every function of Zeff beside what one writes for it in R and in Stata, as its own page gives it under From R and Stata. Press a call in Zeff to open the function's page.",
  );
  await expect(
    shown(page).getByRole("list", { name: "Facts of Coming from R or Stata" }),
  ).toHaveText(["Zeff 0.11.0", "714 rows", "286 functions", "14 packages"].join(""), {
    useInnerText: false,
  });
  // A table for each package, in the order the engine lists them, each headed Zeff, R, Stata.
  const packages = [
    "core",
    "time",
    "text",
    "data",
    "dist",
    "results",
    "stats",
    "plot",
    "datasets",
    "publish",
    "regress",
    "glm",
    "measure",
    "identify",
  ];
  await expect(shown(page).getByRole("heading", { level: 4 })).toHaveText(packages);
  await expect(
    page.getByRole("navigation", { name: "On this page" }).getByRole("button"),
  ).toHaveText(packages);
  await expect(table(page, "regress").getByRole("columnheader")).toHaveText(["Zeff", "R", "Stata"]);
  // `reg`'s rows, as its page gives them under From R and Stata.
  expect(
    (await cells(table(page, "regress").locator('tr[data-function="reg"]'))).slice(0, 3),
  ).toEqual([
    ["d.reg(y ~ x)", "lm(y ~ x, data = d)", "regress y x"],
    [
      "d.reg(y ~ x, se: robust)",
      'lm(y ~ x, data = d), then sandwich::vcovHC(m, type = "HC1")',
      "regress y x, vce(robust)",
    ],
    [
      "d.reg(y ~ x, cluster: g)",
      "fixest::feols(y ~ x, data = d, cluster = ~g)",
      "regress y x, vce(cluster g)",
    ],
  ]);
  // Every row is a function's: 714 in all, a call in Zeff that opens its page in each.
  await expect(shown(page).locator("tbody tr")).toHaveCount(714);
  await expect(shown(page).locator("tbody tr td:first-child button")).toHaveCount(714);
  // Its file was fetched once, when it was opened. (Until release 0.5, step 12, Start here
  // stood beside the page in the Topics pane and marked it as the page open.)
  expect(fetched).toEqual(["page"]);
  // On this page goes to a package's table.
  await press(
    page.getByRole("navigation", { name: "On this page" }).getByRole("button", { name: "glm" }),
  );
  await expect(
    page.getByRole("navigation", { name: "On this page" }).getByRole("button", { name: "glm" }),
  ).toHaveAttribute("aria-current", "location");
});

test("a row's call opens its function's page, the one of a name that has two by what it is called on, and Back returns", async ({
  page,
  press,
}) => {
  // Its address opens it, as any page of Help's, with no project open (release 0.4.1, step
  // 20b), and stays its own.
  await page.goto("/#/help/coming-from-r-or-stata");
  await expect(page).toHaveURL(/\/#\/help\/coming-from-r-or-stata$/);
  await expect(title(page)).toHaveText("Coming from R or Stata");
  await press(shown(page).getByRole("button", { name: "d.reg(y ~ x): open the page of reg" }));
  await expect(title(page)).toHaveText("reg");
  await expect(shown(page)).toContainText("Linear regression by least squares, with fixed effects");
  await press(bar(page).getByRole("button", { name: "Back" }));
  await expect(title(page)).toHaveText("Coming from R or Stata");
  // `summary` is two functions: the row of a result's opens that one, not the chooser.
  const row = shown(page).getByRole("button", {
    name: "m.summary(): open the page of summary of a result",
  });
  await expect(row).toHaveAttribute("title", "Open the page of summary of a result");
  await press(row);
  await expect(page.getByRole("navigation", { name: "Where this page stands" })).toHaveText(
    /Functions\s*›\s*results\s*›\s*summary\s*›\s*of a result/,
  );
  // The address is that one function's: its name, its package and what it is called on.
  await expect(page).toHaveURL(/\/#\/help\/name\/summary\/results\/[^/]+$/);
  await expect(bar(page).getByRole("button", { name: "Back" })).toHaveAttribute(
    "title",
    "Back: Coming from R or Stata",
  );
});

test("an R name and a Stata name of a row find that row's function in Help's search, and the page is found by its title", async ({
  page,
  press,
}) => {
  await help(page, press);
  // `prop.table` is written in a row of `tabulate` alone: the search finds `tabulate` by it.
  await field(page).fill("prop.table");
  const tabulate = options(page).filter({ hasText: /^\s*tabulate\s+function\b/ });
  await expect(tabulate).toHaveCount(1);
  await expect(tabulate).toContainText("matched R prop.table");
  await press(tabulate);
  await expect(title(page)).toHaveText("tabulate");
  // `areg` is the Stata of a row of `reg`'s, and finds it.
  await field(page).fill("areg");
  const reg = options(page).filter({ hasText: /^\s*reg\s+function\b/ });
  await expect(reg).toHaveCount(1);
  await expect(reg).toContainText("matched Stata areg");
  // The page itself, by the words of its title.
  await field(page).fill("coming from r");
  const found = options(page).filter({ hasText: "Coming from R or Stata" });
  await expect(found).toHaveCount(1);
  await press(found);
  await expect(title(page)).toHaveText("Coming from R or Stata");
});

for (const theme of ["light", "dark"] as const) {
  test(`at 1,024 by 768, in the ${theme} theme, the page holds its tables inside its own column, and its text is no smaller than 12.5 pixels`, async ({
    page,
    press,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await help(page, press);
    if (theme === "dark") await press(page.getByRole("switch", { name: "Dark" }));
    await press(start(page).filter({ hasText: "Coming from R or Stata" }));
    await expect(title(page)).toHaveText("Coming from R or Stata");
    // The window never scrolls sideways: a wide table scrolls inside its own box.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      1024,
    );
    const boxes = await shown(page)
      .locator(".scroll")
      .evaluateAll((every) => every.map((box) => box.getBoundingClientRect().right));
    const column = await shown(page).evaluate((article) => article.getBoundingClientRect().right);
    for (const right of boxes) expect(right).toBeLessThanOrEqual(column + 1);
    const smallest = await shown(page).evaluate((article) =>
      Math.min(
        ...[...article.querySelectorAll("code, th, h4, .facts li, .lead")].map((one) =>
          parseFloat(getComputedStyle(one).fontSize),
        ),
      ),
    );
    expect(smallest).toBeGreaterThanOrEqual(12.5);
  });
}
