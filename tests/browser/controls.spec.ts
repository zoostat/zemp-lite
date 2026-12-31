// Where the controls sit (release 0.3.2, step 8; open decision #263). The top bar is the same
// in every place: the mark, Projects ▾, the project and its file, the field of commands, the
// switch of the theme.
// The size of code text, Check and Run are in the rows of the places that edit code: Script's
// row ends with Fold all, Unfold all, a thin rule, the export, the size, Check and Run. Data,
// Plots and Help have none of the three; ⌘⇧↵ runs the script from any place. Paper had the
// size and Run at the end of a row of its own until release 0.4.1, step 14 (open decision
// #403, points 5 and 6): it has no such row now, no Run, and the size in **View ▾**.
import type { Locator, Page } from "@playwright/test";
import { beginPaper, expect, paperBar, paperMenu, test, ownProject, OWN } from "./support";

// The Outline button is off as Zemp Lite starts (release 0.4.1, step 15; open decision #403,
// point 8). These tests press it, as a reader who has switched it on in Settings → Bars.
test.use({ outlineButtons: true });

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

const top = (page: Page) => page.locator("header.top");
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const row = (page: Page, place: string) =>
  page.getByRole("toolbar", { name: `${place}: its panes and its controls` });

/** The names of the buttons and switches inside something, in the order they stand. */
const controls = (within: Locator): Promise<string[]> =>
  within
    .locator("button")
    .evaluateAll((buttons) =>
      buttons.map((button) =>
        (button.getAttribute("aria-label") ?? button.textContent ?? "").trim(),
      ),
    );

const MOVED = ["Smaller code text", "Larger code text", "Check", "Run"];

test("the top bar is the same in every place, and Check and Run stand only in Script's row; Paper has the code's size in View and no Run", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // (The project's name is a button from release 0.4.1, step 6: it opens all its files.)
  const bar = ["Projects ▾", OWN, "Commands", "Dark theme"];
  // Script (release 0.5, step 9; open decision #476, point 2): the project's scripts and
  // Outline; then the export and the size; Fold all, Unfold all, Margin and Help; Check and Run.
  expect(await controls(top(page))).toEqual(bar);
  expect(await controls(row(page, "Script"))).toEqual([
    "Open script ▾",
    "Outline",
    "Export ▾",
    "Smaller code text",
    "Larger code text",
    "Fold all",
    "Unfold all",
    "Margin",
    "Help",
    "Check",
    "Run",
  ]);
  // A thin rule stands between the three that change the view and what follows them.
  const [margin, rule, check] = await Promise.all([
    row(page, "Script").getByRole("button", { name: "Margin", exact: true }).boundingBox(),
    row(page, "Script").locator(".rule").last().boundingBox(),
    row(page, "Script").getByRole("button", { name: "Check", exact: true }).boundingBox(),
  ]);
  expect(rule!.width).toBe(1);
  expect(rule!.x).toBeGreaterThan(margin!.x + margin!.width - 1);
  expect(rule!.x).toBeLessThan(check!.x);

  // Data, Plots and Help: the same top bar, and none of the three in the place's row.
  for (const place of ["Data", "Plots", "Help"]) {
    await press(places(page).getByRole("button", { name: place }));
    await expect(row(page, place)).toBeVisible();
    expect(await controls(top(page)), place).toEqual(bar);
    const there = await controls(row(page, place));
    for (const name of MOVED) expect(there, `${place}: ${name}`).not.toContain(name);
    await expect(page.getByRole("button", { name: "Run", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Check", exact: true })).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Code text size" })).toHaveCount(0);
  }

  // Paper: the same top bar and no row of its own. With no paper open it has no bar at all;
  // with one, the bar over the source: the two menus, Outline, Insert, Find and Show in page,
  // and neither Run nor Check.
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect(page.getByRole("region", { name: "No paper is open" })).toBeVisible();
  expect(await controls(top(page))).toEqual(bar);
  await expect(paperBar(page)).toHaveCount(0);
  await beginPaper(page, press);
  await page.getByRole("textbox", { name: "The new paper's name" }).press("Enter");
  await expect(page.getByRole("textbox", { name: "The paper's source" })).toBeVisible();
  expect(await controls(top(page))).toEqual(bar);
  expect(await controls(paperBar(page))).toEqual([
    "Paper ▾",
    "View ▾",
    "Outline",
    "Insert ▾",
    "Find",
    "Show in page",
  ]);
  const lefts = await paperBar(page)
    .locator("button")
    .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().left));
  expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
  const paper = page.locator('.frame[data-place="Paper"]');
  await expect(paper.getByRole("button", { name: "Run", exact: true })).toHaveCount(0);
  await expect(paper.getByRole("button", { name: "Check", exact: true })).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Code text size" })).toHaveCount(0);
});

test("a run asked for in the instant the run before has ended follows it, and is not passed over", async ({
  page,
  press,
}) => {
  // Release 0.5, step 28, seen on GitHub at step 27. A run that has ended in the engine
  // still keeps its files and its record for a moment, and the foot says it has ended from
  // the first of that moment. The keys pressed then ran nothing. Here they are pressed by
  // the page itself, at the very change of the foot, which no press from outside can time.
  await scratch(page, press);
  const ran = page.getByTestId("foot-run");
  await expect(ran).toHaveText("Not run yet");
  await page.evaluate(() => {
    const watch = new MutationObserver(() => {
      const foot = document.querySelector('[data-testid="foot-run"]');
      if (!/^\s*Run 1 at /.test(foot?.textContent ?? "")) return;
      watch.disconnect();
      document.body.dataset.pressedAsItEnded = "yes";
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          ctrlKey: true,
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    watch.observe(document.body, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("ControlOrMeta+Shift+Enter");
  await expect(ran).toHaveText(/^Run 2 at \d+:\d\d, 9 statements in /);
  await expect(page.getByRole("status")).toHaveText("done");
  // The keys were pressed, by the page, as the first run ended.
  await expect(page.locator("body")).toHaveAttribute("data-pressed-as-it-ended", "yes");
});

test("⌘⇧↵ runs the script from Data, from Plots and from Help, and a run is stopped from ⌘K where there is no Run", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const ran = page.getByTestId("foot-run");
  await expect(ran).toHaveText("Not run yet");
  let number = 0;
  for (const place of ["Data", "Plots", "Help"]) {
    await press(places(page).getByRole("button", { name: place }));
    await expect(row(page, place)).toBeVisible();
    // With the keyboard on no control of the place, the keys are the window's.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("ControlOrMeta+Shift+Enter");
    number += 1;
    await expect(ran, place).toHaveText(
      new RegExp(`^Run ${number} at \\d+:\\d\\d, 9 statements in `),
    );
    await expect(page.getByRole("status")).toHaveText("done");
    // The place is still the one shown: the run does not take the reader to Script.
    await expect(row(page, place)).toBeVisible();
  }
  // The commands say the keys, and stop a run from a place that has no Run to read Stop.
  await press(places(page).getByRole("button", { name: "Script" }));
  const editor = page.getByRole("textbox", { name: "The script", exact: true });
  await editor.focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(
    'print("started")\nfor i in 1..2000000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\n',
  );
  await press(places(page).getByRole("button", { name: "Data" }));
  await expect(row(page, "Data")).toBeVisible();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("ControlOrMeta+Shift+Enter");
  await expect(ran).toHaveText("Running, statement 2 of 2");
  await page.keyboard.press("ControlOrMeta+k");
  const box = page.getByRole("combobox", { name: "Type a command" });
  await box.fill("stop the run");
  await expect(page.getByRole("option").first()).toContainText("Stop the run");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("foot-run")).not.toHaveAttribute("data-state", "running", {
    timeout: 20_000,
  });
  await expect(ran).toContainText("cancelled after");
  // With nothing running there is no such command; Run's keys are said beside Run the script.
  await page.keyboard.press("ControlOrMeta+k");
  await box.fill("stop the run");
  await expect(page.getByRole("option").filter({ hasText: "Stop the run" })).toHaveCount(0);
  await box.fill("run the script");
  await expect(page.getByRole("option").first()).toContainText("⌘⇧↵");
});

test("the code's size is changed from Script's row and from Paper's View, and is the same size in both", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const size = (place: string) => row(page, place).getByRole("group", { name: "Code text size" });
  const code = () =>
    page
      .locator(".cm-content")
      .first()
      .evaluate((content) => getComputedStyle(content).fontSize);
  await expect(size("Script")).toHaveText(/A−\s*14\s*A\+/);
  expect(await code()).toBe("14px");
  await press(size("Script").getByRole("button", { name: "Larger code text" }));
  await expect(size("Script")).toContainText("15");
  expect(await code()).toBe("15px");
  // In Paper the same size stands, and is changed there too.
  await press(places(page).getByRole("button", { name: "Paper" }));
  // A new paper, made by the keyboard in its field: its source is code, at the code's size.
  await beginPaper(page, press);
  const named = page.getByRole("textbox", { name: "The new paper's name" });
  await expect(named).toBeFocused();
  await named.press("Enter");
  await expect(page.getByRole("textbox", { name: "The paper's source" })).toBeVisible();
  expect(await code()).toBe("15px");
  // In View ▾, a step at each press, the menu staying open.
  const inPaper = page
    .getByRole("menu", { name: "View", exact: true })
    .getByRole("group", { name: "Text size" });
  await press(paperMenu(page, "View"));
  await expect(inPaper).toContainText("15");
  await press(inPaper.getByRole("menuitem", { name: "Smaller code text" }));
  await press(inPaper.getByRole("menuitem", { name: "Smaller code text" }));
  await expect(inPaper).toContainText("13");
  expect(await code()).toBe("13px");
  await page.keyboard.press("Escape");
  // (What ⌘⇧↵ runs from Paper, the scripts that write the paper's tables and figures, is
  // held by `paper-run.spec.ts`.)
  // Back in Script, the size is Paper's last.
  await press(places(page).getByRole("button", { name: "Script" }));
  await expect(size("Script")).toContainText("13");
  expect(await code()).toBe("13px");
});

test("the Tab key goes through Script's row in the order it is read, and on into the place", async ({
  page,
  press,
  browserName,
}) => {
  await scratch(page, press);
  // (WebKit, as a Mac has it, stops at buttons only with the Option key held.)
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  const focused = () =>
    page.evaluate(() => {
      const at = document.activeElement;
      return (at?.getAttribute("aria-label") ?? at?.textContent ?? "").trim();
    });
  await row(page, "Script").getByRole("button", { name: "Open script ▾", exact: true }).focus();
  const met = [await focused()];
  // Unfold all is not a stop before a run (there is nothing to unfold), nor the size's ends.
  for (let step = 0; step < 9; step += 1) {
    await page.keyboard.press(tab);
    met.push(await focused());
  }
  expect(met).toEqual([
    "Open script ▾",
    "Outline",
    "Export ▾",
    "Smaller code text",
    "Larger code text",
    "Fold all",
    "Margin",
    "Help",
    "Check",
    "Run",
  ]);
  // From Run the key goes on into the place, to the script.
  await page.keyboard.press(tab);
  await expect(page.getByRole("textbox", { name: "The script", exact: true })).toBeFocused();
});
