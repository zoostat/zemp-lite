// An address that opens a page of Help (release 0.2.4, step 3; at the root from 0.2.5, open
// decision #225, item 1). Help needs no project (release 0.4.1, step 20b; open decision #433,
// as amended, point 3): with no project open such an address opens the page in the window
// that has none, and makes nothing; given while a project is open, it opens the page in that
// project, which stays open. Until that step it opened the Scratch project, whatever was open.
import type { Page } from "@playwright/test";
import { OWN, expect, ownProject, test } from "./support";

const READY = "engine Zeff 0.11.0 ready";
const bar = (page: Page) => page.getByRole("toolbar", { name: "Help: its panes and its controls" });
const title = (page: Page) => page.getByTestId("help-title");
const shown = (page: Page) => page.getByTestId("help-page");
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });

/** The app shows Help with no project open, at the address given. */
async function inHelp(page: Page, address: RegExp): Promise<void> {
  await expect(page).toHaveURL(address);
  await expect(places(page).getByRole("button", { name: "Help" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByTestId("no-project-foot")).toContainText("No project open");
}

test("the address of Help alone opens Home, with no project", async ({ page }) => {
  await page.goto("/#/help");
  await inHelp(page, /\/#\/help$/);
  await expect(page.getByTestId("help-reference")).toBeVisible();
  await expect(bar(page).getByRole("button", { name: "Home" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // It is the first page of this visit's reading: there is nowhere to go back to in Help.
  await expect(bar(page).getByRole("button", { name: "Back" })).toBeDisabled();
});

test("an address opens a page of Using Zemp Lite, a function's, a package's and a code's", async ({
  page,
}) => {
  await page.goto("/#/help/using/finding-help");
  await inHelp(page, /\/#\/help\/using\/finding-help$/);
  await expect(title(page)).toHaveText("Finding help");
  await expect(shown(page).getByRole("heading", { level: 3 })).toHaveText("Finding help");

  await page.goto("/#/help/name/reg");
  await inHelp(page, /\/#\/help\/name\/reg$/);
  await expect(title(page)).toHaveText("reg");
  await expect(shown(page)).toContainText("Linear regression by least squares");
  // The page before it is a step back in Help, as in a project.
  await expect(bar(page).getByRole("button", { name: "Back" })).toBeEnabled();

  await page.goto("/#/help/package/regress");
  await inHelp(page, /\/#\/help\/package\/regress$/);
  await expect(title(page)).toHaveText("regress");
  await expect(shown(page).getByRole("button", { name: "reg", exact: true })).toBeVisible();

  await page.goto("/#/help/code/Z0101");
  await inHelp(page, /\/#\/help\/code\/Z0101$/);
  await expect(title(page)).toHaveText("Z0101");
  await expect(shown(page)).toContainText("no such name");

  await page.goto("/#/help/codes/Z01xx");
  await inHelp(page, /\/#\/help\/codes\/Z01xx$/);
  await expect(shown(page).getByRole("button", { name: "Z0101", exact: true })).toBeVisible();
});

test("an address opens one function of a name with two, and the bare name its chooser", async ({
  page,
}) => {
  await page.goto("/#/help/name/histogram/plot/Frame");
  await inHelp(page, /\/#\/help\/name\/histogram\/plot\/Frame$/);
  await expect(title(page)).toHaveText("of a frame");
  await expect(shown(page)).toContainText("A histogram of a variable of a frame");
  await page.goto("/#/help/name/histogram");
  await inHelp(page, /\/#\/help\/name\/histogram$/);
  await expect(shown(page)).toContainText("histogram is two functions.");
});

test("an address that names no page opens Home and becomes Home's, and a name the engine has not is answered by the engine", async ({
  page,
}) => {
  await page.goto("/#/help/using/no-such-page");
  await inHelp(page, /\/#\/help$/);
  await expect(page.getByTestId("help-reference")).toBeVisible();
  await page.goto("/#/help/name/nonesuch");
  await inHelp(page, /\/#\/help\/name\/nonesuch$/);
  await expect(shown(page)).toContainText("no function or package is called");
});

test("the address follows the page shown, and a reload comes back to it", async ({
  page,
  press,
}) => {
  await page.goto("/#/help/name/reg");
  await expect(title(page)).toHaveText("reg");
  // A page opened from the page shown: the address is that page's.
  await press(shown(page).getByRole("button", { name: "summary", exact: true }).first());
  await expect(title(page)).toHaveText("summary");
  await expect(page).toHaveURL(/\/#\/help\/name\/summary$/);
  await page.reload();
  await expect(title(page)).toHaveText("summary");
  await expect(page).toHaveURL(/\/#\/help\/name\/summary$/);
  // Help's own Back and Home move the address with them.
  await page.goto("/#/help/name/reg");
  await expect(title(page)).toHaveText("reg");
  await press(bar(page).getByRole("button", { name: "Back" }));
  await expect(title(page)).toHaveText("summary");
  await expect(page).toHaveURL(/\/#\/help\/name\/summary$/);
  await press(bar(page).getByRole("button", { name: "Home" }));
  await expect(page.getByTestId("help-reference")).toBeVisible();
  await expect(page).toHaveURL(/\/#\/help$/);
});

test("an address of Help given while a project of the reader's own is open opens the page in that project", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await page.evaluate(() => {
    window.location.hash = "#/help/using/getting-started";
  });
  // The page asked for, in the project that was open: its name in the bar, its address in
  // the window, its places in the side menu. (Until step 20b this opened the Scratch project
  // on its script.)
  await expect(title(page)).toHaveText("Getting started");
  await expect(page).toHaveURL(/\/#\/p\/sandbox$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OWN);
  await expect(places(page).getByRole("button", { name: "Help" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByTestId("no-project-foot")).toHaveCount(0);
  // The script is a click away, and Help returns to the page.
  await press(places(page).getByRole("button", { name: "Script" }));
  await expect(page.getByRole("textbox", { name: "The script", exact: true })).toBeVisible();
  await press(places(page).getByRole("button", { name: "Help" }));
  await expect(title(page)).toHaveText("Getting started");
  // A second address, of another page, in the same project.
  await page.evaluate(() => {
    window.location.hash = "#/help/name/reg";
  });
  await expect(title(page)).toHaveText("reg");
  await expect(page).toHaveURL(/\/#\/p\/sandbox$/);
  // No project was made for it: the reader's own is the only one.
  await press(places(page).getByRole("button", { name: "All projects" }));
  await expect(page.getByTestId("project-count")).toHaveText(
    "1 project. Press its row to open it.",
  );
});

test.describe("a first visit", () => {
  test.use({ firstVisit: true });

  test("an address of Help waits for the engine to be started, then opens its page, and makes no project", async ({
    page,
    press,
  }) => {
    await page.goto("/#/help/using/getting-started");
    const open = page.getByRole("button", { name: "Start", exact: true });
    await expect(open).toBeEnabled({ timeout: 30_000 });
    await open.click();
    await inHelp(page, /\/#\/help\/using\/getting-started$/);
    await expect(title(page)).toHaveText("Getting started");
    // The browser holds no project after it: the screen of projects says so.
    await press(places(page).getByRole("button", { name: "All projects" }));
    await expect(page.getByTestId("project-count")).toContainText("None yet.");
  });
});
