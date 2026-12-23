// Where the controls sit (release 0.3.2, step 8; open decision #263). The top bar is the same
// in every place: the mark, Projects ▾, the project and its file, the field of commands, Dark.
// The size of code text, Check and Run are in the rows of the places that edit code: Script's
// row ends with Fold all, Unfold all, a thin rule, the export, the size, Check and Run; Paper's
// with the size and Run. Data, Plots and Help have none of the three; ⌘⇧↵ runs the script
// from any place.
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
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

test("the top bar is the same in every place, and the code's size, Check and Run stand only in Script's row and Paper's", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // (The project's name is a button from release 0.4.1, step 6: it opens all its files.)
  const bar = ["Projects ▾", "Scratch", "Commands", "Dark theme"];
  // Script: the two panes' words; then Fold all, Unfold all, the export, the size, Check, Run.
  expect(await controls(top(page))).toEqual(bar);
  expect(await controls(row(page, "Script"))).toEqual([
    "Outline",
    "Notes",
    "Fold all",
    "Unfold all",
    "Export ▾",
    ...MOVED,
  ]);
  // A thin rule stands between the two that change the view and what follows them.
  const [unfold, rule, exporting] = await Promise.all([
    row(page, "Script").getByRole("button", { name: "Unfold all", exact: true }).boundingBox(),
    row(page, "Script").locator(".rule").last().boundingBox(),
    row(page, "Script").getByRole("button", { name: "Export ▾", exact: true }).boundingBox(),
  ]);
  expect(rule!.width).toBe(1);
  expect(rule!.x).toBeGreaterThan(unfold!.x + unfold!.width - 1);
  expect(rule!.x).toBeLessThan(exporting!.x);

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

  // Paper: its row as it was, and at its right end the size and Run; no Check.
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect(row(page, "Paper")).toBeVisible();
  expect(await controls(top(page))).toEqual(bar);
  const paper = await controls(row(page, "Paper"));
  expect(paper.slice(-3)).toEqual(["Smaller code text", "Larger code text", "Run"]);
  expect(paper).not.toContain("Check");
  const lefts = await row(page, "Paper")
    .locator("button")
    .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().left));
  expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
  const whole = (await row(page, "Paper").boundingBox())!;
  const run = (await row(page, "Paper")
    .getByRole("button", { name: "Run", exact: true })
    .boundingBox())!;
  expect(whole.x + whole.width - (run.x + run.width)).toBeLessThan(16);
  expect(whole.height).toBe(36);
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
      new RegExp(`^Run ${number} · \\d+:\\d\\d · 9 statements in `),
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
  await expect(ran).toHaveText("Running · statement 2 of 2");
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

test("the code's size is changed from Script's row and from Paper's, and is the same size in both", async ({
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
  await press(row(page, "Paper").getByRole("button", { name: /^New paper/ }));
  const named = page.getByRole("textbox", { name: "The new paper's name" });
  await expect(named).toBeFocused();
  await named.press("Enter");
  await expect(page.getByRole("textbox", { name: "The paper's source" })).toBeVisible();
  await expect(size("Paper")).toContainText("15");
  expect(await code()).toBe("15px");
  await press(size("Paper").getByRole("button", { name: "Smaller code text" }));
  await press(size("Paper").getByRole("button", { name: "Smaller code text" }));
  await expect(size("Paper")).toContainText("13");
  expect(await code()).toBe("13px");
  // (What Run runs from Paper's row, the scripts that write the paper's tables and figures,
  // is held by `paper-run.spec.ts`, whose Run is this one.)
  await expect(row(page, "Paper").getByRole("button", { name: "Run", exact: true })).toBeEnabled();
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
  await row(page, "Script").getByRole("button", { name: "Outline", exact: true }).focus();
  const met = [await focused()];
  // Unfold all is not a stop before a run (there is nothing to unfold), nor the size's ends.
  for (let step = 0; step < 7; step += 1) {
    await page.keyboard.press(tab);
    met.push(await focused());
  }
  expect(met).toEqual([
    "Outline",
    "Notes",
    "Fold all",
    "Export ▾",
    "Smaller code text",
    "Larger code text",
    "Check",
    "Run",
  ]);
  // From Run the key goes on into the place, to the script.
  await page.keyboard.press(tab);
  await expect(page.getByRole("textbox", { name: "The script", exact: true })).toBeFocused();
});
