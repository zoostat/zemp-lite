// Zemp Lite on a shared computer (release 0.4, step 17; open decision #304). Zemp Lite has no
// accounts: its projects belong to the browser, not to a person. The projects screen says so
// in a second note under the note on where the work is kept, with **Finish on a shared
// computer** and **How to keep work apart ›**; a private window's second note says it is the
// safest way. **Finish on a shared computer**, also in ⌘K, opens a band above the table and
// gives each row a box: the student ticks their own, saves them as zips, and only then removes
// them, with a box to put the settings back. Nothing is removed that was not saved in the same
// pass, and a project not ticked is never touched.
import type { Download, Page } from "@playwright/test";
import { expect, projectsOf, test } from "./support";

type Press = (target: ReturnType<Page["locator"]>) => Promise<void>;

const band = (page: Page) => page.getByRole("region", { name: "Finish on a shared computer" });
const note = (page: Page) => page.getByTestId("shared-note");
const rows = (page: Page) => projectsOf(page).locator("tbody tr.project");
const tickOf = (page: Page, name: string) =>
  projectsOf(page).getByRole("checkbox", { name: `Tick ${name}`, exact: true });

/** Make a project by its entry and come back to the projects screen. */
async function made(page: Page, press: Press, name: string): Promise<void> {
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill(name);
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await press(page.getByRole("button", { name: "All projects" }));
  await expect(page.getByRole("button", { name: `Actions for ${name}` })).toBeVisible();
}

/** Open the band from ⌘K in a project: the project is closed, and the band is open. */
async function finishFromPalette(page: Page, press: Press, name: string): Promise<void> {
  await press(projectsOf(page).getByRole("button", { name: `Open ${name}`, exact: true }));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("finish on a shared");
  await page.keyboard.press("Enter");
  await expect(band(page)).toBeVisible();
}

/**
 * The name a download is given. The app gives a project's zip the project's name, a space in
 * it kept (the band's list of the zips, which the first test reads, says the name as the app
 * gave it); WebKit on Linux hands the name on with each space as an underscore, which is that
 * browser's doing, so here an underscore is read as the space it stands for.
 */
const named = (download: Download) => download.suggestedFilename().replace(/_/g, " ");
const bodySize = (page: Page) => page.evaluate(() => getComputedStyle(document.body).fontSize);
const kept = (page: Page, key: string) => page.evaluate((name) => localStorage.getItem(name), key);

test("three projects, two ticked: saved as zips, only then removed, the third untouched, and the settings put back", async ({
  page,
  press,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  // The last student chose the dark theme and the largest interface text.
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem("zeff-theme", "dark");
    localStorage.setItem("zemp-text-size", "larger");
  });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await bodySize(page)).toBe("16.5px");
  for (const name of ["Week 3", "Homework 2", "Group project"]) await made(page, press, name);
  const downloads: Download[] = [];
  page.on("download", (download) => downloads.push(download));

  // ⌘K in a project closes it and opens the band: a box on each row, none ticked.
  await finishFromPalette(page, press, "Group project");
  await expect(
    band(page).getByRole("heading", { name: "Finish on a shared computer" }),
  ).toBeFocused();
  await expect(projectsOf(page).getByRole("table").getByRole("checkbox")).toHaveCount(3);
  const remove = band(page).getByRole("button", { name: /^Remove/ });
  await expect(remove).toBeDisabled();

  // Two ticked: Remove is not offered before they are saved.
  await press(tickOf(page, "Week 3"));
  await press(tickOf(page, "Homework 2"));
  await expect(band(page)).toContainText("2 ticked: Homework 2 and Week 3.");
  await expect(remove).toHaveText("Remove 2 projects");
  await expect(remove).toBeDisabled();
  await press(band(page).getByRole("button", { name: "Save 2 projects" }));
  await expect(band(page).getByTestId("finish-zips")).toHaveText(/Homework 2\.zip\s*Week 3\.zip/);
  await expect.poll(() => downloads.length).toBe(2);
  expect(downloads.map(named).sort()).toEqual(["Homework 2.zip", "Week 3.zip"]);
  await expect(remove).toBeEnabled();

  // A third ticked after the others were saved withholds Remove until it is saved too.
  await press(tickOf(page, "Group project"));
  await expect(remove).toBeDisabled();
  await expect(band(page).getByRole("button", { name: "Save 1 project" })).toBeVisible();
  await press(tickOf(page, "Group project"));
  await expect(remove).toBeEnabled();

  // The settings' box, and Remove: the two are gone, the third is as it was.
  await press(
    band(page).getByRole("checkbox", { name: "Also put the settings back to the usual ones" }),
  );
  await press(remove);
  await expect(band(page).getByTestId("finish-done")).toHaveText(
    "Nothing of yours is left in this browser. You can close the tab. Next time, open your zip with Open project, here or on any computer.",
  );
  await expect(band(page).getByTestId("finish-removed")).toHaveText(
    "Removed: Homework 2 and Week 3",
  );
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("Group project");
  expect(downloads).toHaveLength(2);
  // The settings are the usual ones, and the browser keeps none.
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await bodySize(page)).toBe("13.5px");
  expect(await kept(page, "zeff-theme")).toBeNull();
  expect(await kept(page, "zemp-text-size")).toBeNull();
  // The project left opens, with its script.
  await press(projectsOf(page).getByRole("button", { name: "Open Group project", exact: true }));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Group project");
});

test("without the settings' box the settings stay, and the closing line says so", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("zemp-text-size", "large"));
  await page.reload();
  await made(page, press, "Homework 2");
  await finishFromPalette(page, press, "Homework 2");
  // A press on a row ticks it while the band is open, and opens nothing.
  await press(rows(page).first().getByRole("cell").nth(2));
  await expect(tickOf(page, "Homework 2")).toBeChecked();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    press(band(page).getByRole("button", { name: "Save 1 project" })),
  ]);
  expect(named(download)).toBe("Homework 2.zip");
  await press(band(page).getByRole("button", { name: "Remove 1 project" }));
  await expect(band(page).getByTestId("finish-done")).toContainText(
    "Nothing of yours is left in this browser but the settings.",
  );
  expect(await kept(page, "zemp-text-size")).toBe("large");
  expect(await bodySize(page)).toBe("15px");
  // Close takes the band and the boxes away.
  await press(band(page).getByRole("button", { name: "Close" }));
  await expect(band(page)).toHaveCount(0);
  await expect(projectsOf(page).getByRole("table").getByRole("checkbox")).toHaveCount(0);
});

test("the second note: a shared computer's, with its two links, and a private window's", async ({
  page,
  press,
  browserName,
}) => {
  // The WebKit these tests drive gives a page no private storage, as a private window does;
  // Chromium is given none here the same way.
  if (browserName !== "webkit") {
    await page.goto("/");
    await expect(note(page)).toContainText(
      "A shared computer? Projects belong to this browser, not to a person: anyone who uses it sees them.",
    );
    await expect(note(page).getByRole("button")).toHaveText(["Finish on a shared computer"]);
    await expect(
      note(page).getByRole("link", { name: "How to keep work apart ›" }),
    ).toHaveAttribute("href", /where-the-work-is-kept/);
    await press(note(page).getByRole("button", { name: "Finish on a shared computer" }));
    await expect(band(page)).toBeVisible();
    await expect(band(page)).toContainText("This browser keeps no project.");
    await page.addInitScript(() => {
      Object.getPrototypeOf(navigator.storage).getDirectory = () =>
        Promise.reject(new Error("no private storage"));
    });
  }
  await page.goto("/");
  await expect(page.getByTestId("kept")).toContainText("Not kept.");
  await expect(note(page)).toHaveText(
    "On a shared computer a private window is the safest way: nothing is left behind. Export your project before you close the tab, and open its zip next time with Open project.",
  );
  await expect(note(page).getByRole("button")).toHaveCount(0);
});
