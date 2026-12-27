// Help and Settings with no project open (release 0.4.1, step 20b; open decision #433, as
// amended, point 3). Both were places inside a project. Now each opens from the screen of
// projects and at an address of its own, in a window that has no project: the top bar
// without one, a side menu of Help, Settings and All projects, and a foot that says so.
// Opening them makes nothing in the browser. (The addresses of Help are held in
// `help-address.spec.ts`.)
import type { Page } from "@playwright/test";
import { OWN, expect, ownProject, test } from "./support";

const READY = "engine Zeff 0.11.0 ready";
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const foot = (page: Page) => page.getByTestId("no-project-foot");
const title = (page: Page) => page.getByTestId("help-title");
const marked = (page: Page, name: string) =>
  expect(places(page).getByRole("button", { name, exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
/** The names of the controls of the side menu, in their order. */
const entries = (page: Page) =>
  places(page)
    .getByRole("button")
    .evaluateAll((all) => all.map((one) => one.getAttribute("aria-label")));

test("Help opens from the screen of projects with no project: its bar, its side menu and its foot have none", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("project-count")).toContainText("None yet.");
  await press(
    page
      .getByRole("navigation", { name: "Help and Settings" })
      .getByRole("link", { name: "Help", exact: true }),
  );
  await expect(page).toHaveURL(/\/#\/help$/);
  await expect(page.getByTestId("help-reference")).toBeVisible();
  // The place is the window's heading, where a project's name stands in a project.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Help");
  // The places of a project's work are not there.
  expect(await entries(page)).toEqual(["Help", "Settings", "All projects"]);
  await marked(page, "Help");
  await expect(foot(page)).toContainText("No project open");
  await expect(foot(page)).toContainText("Zeff 0.11.0");
  // Zemp Lite's version beside the engine's, here as at every foot (#456, point 1).
  await expect(foot(page).getByTestId("foot-engine")).toHaveText(
    /^Zemp Lite \S+ alpha, engine Zeff 0\.11\.0, in this browser$/,
  );
  // The engine is started for the pages, and says so once.
  await expect(page.getByRole("status")).toHaveText(READY);
  // Projects ▾ has what is done with no project.
  await press(page.getByRole("button", { name: "Projects ▾" }));
  await expect(page.getByRole("menuitem")).toHaveText([
    "New project",
    "Example projects",
    "All projects",
  ]);
  await page.keyboard.press("Escape");
  // The browser's Back leaves for the screen the reader came from.
  await page.goBack();
  await expect(page.getByTestId("project-count")).toContainText("None yet.");
  await expect(foot(page)).toHaveCount(0);
});

test("Settings opens from the screen of projects with no project, and a problem is not reported from there", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await press(
    page
      .getByRole("navigation", { name: "Help and Settings" })
      .getByRole("link", { name: "Settings", exact: true }),
  );
  await expect(page).toHaveURL(/\/#\/settings$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings");
  await expect(page.getByRole("heading", { name: "Settings", level: 2 })).toBeVisible();
  expect(await entries(page)).toEqual(["Help", "Settings", "All projects"]);
  await marked(page, "Settings");
  await expect(foot(page)).toContainText("No project open");
  // This browser holds no project, and opening Settings made none.
  await expect(page.getByTestId("settings-projects")).toHaveText("none yet");
  // A report is built of a project's script: the button says why it is off.
  const report = page.getByRole("button", { name: "Report a problem", exact: true });
  await expect(report).toBeDisabled();
  await expect(report).toHaveAttribute(
    "title",
    "A report is built of a project's script and its last run. Open a project first",
  );
  // A setting changed here is the browser's, as in a project: it stands on the next screen.
  await press(page.getByRole("radio", { name: "Dark", exact: true }));
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await press(places(page).getByRole("button", { name: "All projects" }));
  await expect(page.getByTestId("project-count")).toContainText("None yet.");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the side menu goes between Help and Settings, the address with it, and a reload comes back", async ({
  page,
  press,
}) => {
  await page.goto("/#/settings");
  await marked(page, "Settings");
  await press(places(page).getByRole("button", { name: "Help", exact: true }));
  await expect(page.getByTestId("help-reference")).toBeVisible();
  await expect(page).toHaveURL(/\/#\/help$/);
  await marked(page, "Help");
  await press(places(page).getByRole("button", { name: "Settings", exact: true }));
  await expect(page).toHaveURL(/\/#\/settings$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Settings", level: 2 })).toBeVisible();
  await marked(page, "Settings");
  // An address given in the window, of the other place.
  await page.evaluate(() => {
    window.location.hash = "#/help/name/reg";
  });
  await expect(title(page)).toHaveText("reg");
  await marked(page, "Help");
  // The link of Settings' foot opens a page of Help, here as in a project.
  await page.evaluate(() => {
    window.location.hash = "#/settings";
  });
  await marked(page, "Settings");
  // Settings' row **Space used** comes after the place is drawn and moves the foot's link
  // down. A press made as it moved was lost, in WebKit on GitHub's machine (27 December 2026,
  // release 0.5, step 13a). So the link is pressed until the page it leads to has opened.
  const link = page
    .getByTestId("settings-footer")
    .getByRole("button", { name: /Where the work is kept/ });
  await expect(async () => {
    if (await link.isVisible()) await press(link);
    await expect(title(page)).toHaveText("Where the work is kept", { timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/#\/help\/using\/where-the-work-is-kept$/);
});

test("the keys and the commands with no project: Help, Settings, and the ways to a project", async ({
  page,
  press,
}) => {
  await page.goto("/#/help");
  await expect(page.getByTestId("help-reference")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+,");
  await marked(page, "Settings");
  await page.keyboard.press("ControlOrMeta+5");
  await marked(page, "Help");
  // ⌘K lists nothing of a project: no script to run, no file to open.
  await page.keyboard.press("ControlOrMeta+k");
  const box = page.getByRole("combobox", { name: "Type a command" });
  await expect(box).toBeVisible();
  const listed = page.getByRole("dialog", { name: "Commands" }).getByRole("option");
  // The two places, what Help does, the theme, each of the thirteen settings by its name,
  // the page of keys, and the three ways to a project.
  // (One fewer than until release 0.5, step 12: Help has no pane to hide.)
  await expect(listed).toHaveCount(22);
  const names = await listed.allTextContents();
  expect(
    names.filter((name) =>
      /^\s*(Run|Stop|Check|Open file|File|Export|Report|Format|Console|History|Output|Paper|Script|Data|Plots|Place: (Script|Data|Plots|Paper)|Project:)/.test(
        name,
      ),
    ),
  ).toEqual([]);
  await box.fill("place");
  await expect(listed).toHaveText([/^Place: Help/]);
  await box.fill("settings: keys");
  await page.keyboard.press("Enter");
  await marked(page, "Settings");
  await expect(page.getByRole("heading", { name: "Keys", level: 3 })).toBeInViewport();
  // The field of the top bar opens the same list. A new project is named on the screen of
  // projects.
  await press(page.getByRole("button", { name: "Commands", exact: true }));
  await box.fill("new project");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/#\/new$/);
  await expect(page.getByLabel("The name of the new project")).toBeFocused();
  await expect(foot(page)).toHaveCount(0);
});

test("Projects ▾ with no project open goes to a new project's name and to the example projects", async ({
  page,
  press,
}) => {
  await page.goto("/#/settings");
  await press(page.getByRole("button", { name: "Projects ▾" }));
  await press(page.getByRole("menuitem", { name: "Example projects", exact: true }));
  await expect(page).toHaveURL(/\/#\/examples$/);
  await expect(page.getByRole("heading", { name: "Example projects", level: 2 })).toBeVisible();
  await page.goBack();
  await marked(page, "Settings");
  await press(page.getByRole("button", { name: "Projects ▾" }));
  await press(page.getByRole("menuitem", { name: "New project", exact: true }));
  await expect(page.getByLabel("The name of the new project")).toBeFocused();
});

test("a project opened after Help with no project starts the engine afresh and runs", async ({
  page,
  press,
}) => {
  await page.goto("/#/help/name/mean");
  await expect(title(page)).toHaveText("mean");
  await press(places(page).getByRole("button", { name: "All projects" }));
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OWN);
  expect(await entries(page)).toEqual([
    "Script",
    "Data",
    "Plots",
    "Paper",
    "Help",
    "Settings",
    "All projects",
  ]);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 60_000 });
  // And back: Help of the project is the project's, not the window with none.
  await press(places(page).getByRole("button", { name: "Help", exact: true }));
  await expect(foot(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/#\/p\/sandbox$/);
});

test("an address of Settings given while a project is open opens Settings in that project", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await page.evaluate(() => {
    window.location.hash = "#/settings";
  });
  await marked(page, "Settings");
  await expect(page).toHaveURL(/\/#\/p\/sandbox$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(OWN);
  await expect(foot(page)).toHaveCount(0);
  // In a project a problem is reported from Settings, as before.
  await expect(page.getByRole("button", { name: "Report a problem", exact: true })).toBeEnabled();
  await expect(page.getByTestId("settings-projects")).toHaveText("1");
});
