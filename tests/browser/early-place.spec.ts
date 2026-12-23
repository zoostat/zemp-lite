// A place pressed while a project's kept view is still being read (release 0.4, step 28).
// The engine starts beside the reading of the project, so the status line can say that the
// engine is ready, and the places be there to press, before the view the project keeps has
// been read. On a slow machine (seen once, on GitHub) the reading then ended after a press on
// **Paper** and took the reader back to the Script place; and a view written in that moment
// would have replaced the one the project keeps. Held here with the reading of the project
// held up by the test: the place pressed stands, and nothing is written over the kept view.
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support";

// The Outline button is off as Zemp Lite starts (release 0.4.1, step 15; open decision #403,
// point 8). These tests press it, as a reader who has switched it on in Settings → Bars.
test.use({ outlineButtons: true });

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const paperPlace = (page: Page) => page.locator('.frame[data-place="Paper"]');
const outline = (page: Page) =>
  page
    .getByRole("toolbar", { name: "Script: its panes and its controls" })
    .getByRole("button", { name: "Outline", exact: true });

/** The Scratch project's view file as the page's private file system has it; "" where none. */
const keptView = (page: Page) =>
  page.evaluate(async () => {
    try {
      let folder = await navigator.storage.getDirectory();
      for (const name of ["projects", "scratch", ".zemp"]) {
        folder = await folder.getDirectoryHandle(name);
      }
      return await (await (await folder.getFileHandle("views.json")).getFile()).text();
    } catch {
      return "";
    }
  });

const consoleLine = (page: Page) => page.getByRole("textbox", { name: /^Console:/ });

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

test("a place pressed before the project's kept view is read stands, and the kept view is not replaced", async ({
  page,
  press,
  browserName,
}) => {
  // In Chromium alone. The test holds up the page's private file system, and WebKit's, with
  // several kept profiles at work at once, is not to be counted on for that: in about one run
  // of four here it gave the page no private file system, or read a file just written as
  // gone, and the test failed for that and not for the place. What is tested is the app's own
  // state, the same in both engines, and `startedAt` has its unit tests.
  test.skip(browserName !== "chromium", "WebKit's kept profiles cannot be held up dependably");
  // The reading of the project is held up, until the test lets it go, where it first asks
  // for the project's folder of the app's own files: there the view file is, and nothing of
  // it has been read.
  await page.addInitScript(() => {
    const held = window as unknown as { asked?: boolean; go?: () => void };
    const wait = new Promise<void>((done) => (held.go = done));
    const find = FileSystemDirectoryHandle.prototype.getDirectoryHandle;
    FileSystemDirectoryHandle.prototype.getDirectoryHandle = async function (
      this: FileSystemDirectoryHandle,
      name: string,
      options?: FileSystemGetDirectoryOptions,
    ) {
      if (name === ".zemp" && held.asked !== true) {
        held.asked = true;
        await wait;
      }
      return find.call(this, name, options);
    };
  });
  await scratch(page, press);
  // The engine is ready, and the project's reading stands there: Paper is pressed, and shown.
  await page.waitForFunction(() => (window as unknown as { asked?: boolean }).asked === true);
  await expect(consoleLine(page)).toBeDisabled();
  const before = await keptView(page);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect(paperPlace(page)).toBeVisible();
  // Nothing is written over the view the project keeps: a view changed is written a fifth of
  // a second later, and half a second on the file is as it was.
  await page.waitForTimeout(500);
  expect(await keptView(page)).toBe(before);
  // The reading goes on, and the project is open: the console line can be typed in.
  await page.evaluate(() => (window as unknown as { go: () => void }).go());
  await expect(consoleLine(page)).toBeEnabled();
  // Paper is still the place shown, and the Script place is there to turn to.
  await expect(paperPlace(page)).toBeVisible();
  await press(places(page).getByRole("button", { name: "Script" }));
  await expect(outline(page)).toBeVisible();
});
