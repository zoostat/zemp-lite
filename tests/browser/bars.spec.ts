// Settings → Bars, Outline off, and the page of keys (release 0.4.1, step 15; open decision
// #403, points 8 to 10). A group **Bars** between Editing and Keys: for Script and for Paper
// the bar as it will look and a switch for each button, the bar itself changing as one
// switches. A button switched off leaves its bar and nothing else: its key answers and what it
// did is in ⌘K. **Outline** is off in both bars as Zemp Lite starts. **Put back the buttons
// Zemp Lite starts with** undoes every change. The page Keyboard shortcuts says that a button
// switched off keeps its key, and is listed under Start here and in ⌘K.
import type { Locator, Page } from "@playwright/test";
import { expect, paperBar, scriptText, test, ownPaper, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const settings = (page: Page) => page.getByRole("region", { name: "Settings", exact: true });
const scriptBar = (page: Page) =>
  page.getByRole("toolbar", { name: "Script: its panes and its controls" });
const group = (page: Page, bar: "Script" | "Paper") =>
  settings(page).getByRole("group", { name: `${bar}'s bar`, exact: true });
const drawn = (page: Page, bar: "script" | "paper") => page.getByTestId(`bar-drawn-${bar}`);
const putBack = (page: Page) =>
  settings(page).getByRole("button", { name: "Put back the buttons Zemp Lite starts with" });
const kept = (page: Page) => page.evaluate(() => localStorage.getItem("zemp-bars"));

/** The names of the buttons of a bar, in the order they stand. */
const buttons = (bar: Locator): Promise<string[]> =>
  bar
    .locator("button")
    .evaluateAll((all) =>
      all.map((one) => (one.getAttribute("aria-label") ?? one.textContent ?? "").trim()),
    );

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** Settings, at its group Bars. */
async function toBars(page: Page, press: Press): Promise<void> {
  await press(page.getByRole("button", { name: "Settings", exact: true }));
  await press(
    page.getByRole("navigation", { name: "Groups of settings" }).getByRole("link", {
      name: "Bars",
      exact: true,
    }),
  );
  await expect(settings(page).getByRole("heading", { name: "Bars", level: 3 })).toBeVisible();
}

async function toPlace(page: Page, press: Press, place: "Script" | "Paper"): Promise<void> {
  await press(places(page).getByRole("button", { name: place, exact: true }));
  await expect(page.locator(`.frame[data-place="${place}"]`)).toBeVisible();
}

/** A command of ⌘K, by its name as typed, run. */
async function command(page: Page, typed: string, named: RegExp): Promise<void> {
  await page.keyboard.press("ControlOrMeta+k");
  const box = page.getByRole("combobox", { name: "Type a command" });
  await box.fill(typed);
  await expect(page.getByRole("option").first()).toHaveText(named);
  await box.press("Enter");
  await expect(page.getByRole("dialog", { name: "Commands" })).toHaveCount(0);
}

// The buttons of each bar as their switches name them, and as the bar itself names them.
const SCRIPT: [string | RegExp, string[]][] = [
  ["Open script ▾", ["Open script ▾"]],
  ["Outline", ["Outline"]],
  ["Export ▾", ["Export ▾"]],
  [/^A− \d+ A\+$/, ["Smaller code text", "Larger code text"]],
  ["Fold all", ["Fold all"]],
  ["Unfold all", ["Unfold all"]],
  ["Margin", ["Margin"]],
  ["Help", ["Help"]],
  ["Check", ["Check"]],
  ["Run", ["Run"]],
];
const PAPER: [string, string][] = [
  ["Paper ▾", "Paper ▾"],
  ["View ▾", "View ▾"],
  ["Outline", "Outline"],
  ["Insert ▾", "Insert ▾"],
  ["Find", "Find"],
  ["Show in page", "Show in page"],
];
const SCRIPT_STARTS = [
  "Open script ▾",
  "Export ▾",
  "Smaller code text",
  "Larger code text",
  "Fold all",
  "Unfold all",
  "Margin",
  "Help",
  "Check",
  "Run",
];
const PAPER_STARTS = ["Paper ▾", "View ▾", "Insert ▾", "Find", "Show in page"];

test("as Zemp Lite starts neither bar has an Outline button; Bars stands between Editing and Keys and draws both bars with a switch for each button", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  expect(await buttons(scriptBar(page))).toEqual(SCRIPT_STARTS);
  expect(await kept(page)).toBeNull();
  await toBars(page, press);
  await expect(
    page.getByRole("navigation", { name: "Groups of settings" }).getByRole("link"),
  ).toHaveText(["Appearance", "Editing", "Bars", "Keys", "This browser", "About"]);
  await expect(settings(page).getByRole("heading", { level: 3 })).toHaveText([
    "Appearance",
    "Editing",
    "Bars",
    "Keys",
    "This browser",
    "About",
  ]);
  // Each bar as it will look, in words for a screen reader and as a drawing for the eye.
  await expect(drawn(page, "script")).toHaveAttribute(
    "aria-label",
    "Script's bar as it will look: Open script ▾, Export ▾, A− 14 A+, Fold all, Unfold all, Margin, Help, Check, Run",
  );
  await expect(drawn(page, "paper")).toHaveAttribute(
    "aria-label",
    "Paper's bar as it will look: Paper ▾, View ▾, Insert ▾, Find, Show in page",
  );
  await expect(drawn(page, "script").locator(".word")).toHaveText([
    "Open script ▾",
    "Export ▾",
    "A− 14 A+",
    "Fold all",
    "Unfold all",
    "Margin",
    "Help",
    "Check",
    "Run",
  ]);
  // A switch for each button, in the bar's order: every one on but Outline.
  const states = (bar: "Script" | "Paper") =>
    group(page, bar)
      .getByRole("switch")
      .evaluateAll((all) =>
        all.map(
          (one) =>
            `${document.getElementById(one.getAttribute("aria-labelledby") ?? "")?.textContent?.trim() ?? ""}: ${one.getAttribute("aria-checked") ?? ""}`,
        ),
      );
  expect(await states("Script")).toEqual([
    "Open script ▾: true",
    "Outline: false",
    "Export ▾: true",
    "A− 14 A+: true",
    "Fold all: true",
    "Unfold all: true",
    "Margin: true",
    "Help: true",
    "Check: true",
    "Run: true",
  ]);
  expect(await states("Paper")).toEqual([
    "Paper ▾: true",
    "View ▾: true",
    "Outline: false",
    "Insert ▾: true",
    "Find: true",
    "Show in page: true",
  ]);
  // Nothing has been changed, so there is nothing to put back, and the button says so.
  await expect(putBack(page)).toBeDisabled();
  await expect(putBack(page)).toHaveAttribute(
    "title",
    "The bars are as Zemp Lite starts with them",
  );
  // The group is found by its name in ⌘K.
  await toPlace(page, press, "Script");
  await command(page, "settings bars", /^Settings: Bars/);
  await expect(settings(page).getByRole("heading", { name: "Bars", level: 3 })).toBeInViewport();
});

test("each switch of Script's bar takes its button out of the bar and puts it back, and the drawing follows", async ({
  page,
  press,
}) => {
  test.slow();
  await scratch(page, press);
  for (const [name, inBar] of SCRIPT) {
    await toBars(page, press);
    const one = group(page, "Script").getByRole("switch", { name, exact: true });
    const started = (await one.getAttribute("aria-checked")) === "true";
    const words = ((await drawn(page, "script").locator(".word").allTextContents()) ?? []).map(
      (word) => word.trim(),
    );
    await press(one);
    await expect(one).toHaveAttribute("aria-checked", String(!started));
    // The drawing changes as one switches: the button's words come, or go.
    const now = (await drawn(page, "script").locator(".word").allTextContents()).map((word) =>
      word.trim(),
    );
    expect(now.length, String(name)).toBe(words.length + (started ? -1 : 1));
    // And so does the bar over the script.
    await toPlace(page, press, "Script");
    const there = await buttons(scriptBar(page));
    for (const button of inBar) {
      if (started) expect(there, button).not.toContain(button);
      else expect(there, button).toContain(button);
    }
    expect(there.length).toBe(SCRIPT_STARTS.length + (started ? -inBar.length : inBar.length));
    // Switched back, the bar is as Zemp Lite starts.
    await toBars(page, press);
    await press(one);
    await expect(one).toHaveAttribute("aria-checked", String(started));
    await toPlace(page, press, "Script");
    expect(await buttons(scriptBar(page))).toEqual(SCRIPT_STARTS);
    expect(await kept(page)).toBeNull();
  }
});

test.describe("with the sample paper", () => {
  test.use({ samplePaper: true });

  test("each switch of Paper's bar takes its button out of the bar and puts it back, and the drawing follows", async ({
    page,
    press,
  }) => {
    test.slow();
    await scratch(page, press);
    await ownPaper(page, press);
    await toPlace(page, press, "Paper");
    await expect(page.getByRole("textbox", { name: "The paper's source" })).toBeVisible({
      timeout: 60_000,
    });
    expect(await buttons(paperBar(page))).toEqual(PAPER_STARTS);
    for (const [name, inBar] of PAPER) {
      await toBars(page, press);
      const one = group(page, "Paper").getByRole("switch", { name, exact: true });
      const started = (await one.getAttribute("aria-checked")) === "true";
      await press(one);
      await expect(one).toHaveAttribute("aria-checked", String(!started));
      const words = (await drawn(page, "paper").locator(".word").allTextContents()).map((word) =>
        word.trim(),
      );
      if (started) expect(words, name).not.toContain(inBar);
      else expect(words, name).toContain(inBar);
      await toPlace(page, press, "Paper");
      const there = await buttons(paperBar(page));
      if (started) expect(there, name).not.toContain(inBar);
      else expect(there, name).toContain(inBar);
      expect(there.length).toBe(PAPER_STARTS.length + (started ? -1 : 1));
      await toBars(page, press);
      await press(one);
      await toPlace(page, press, "Paper");
      expect(await buttons(paperBar(page))).toEqual(PAPER_STARTS);
    }
    // Every button of the bar switched off: the bar stands, empty, and the paper is as it was.
    await toBars(page, press);
    for (const [name] of PAPER) {
      const one = group(page, "Paper").getByRole("switch", { name, exact: true });
      if ((await one.getAttribute("aria-checked")) === "true") await press(one);
    }
    await expect(drawn(page, "paper")).toHaveAttribute(
      "aria-label",
      "Paper's bar as it will look: no button",
    );
    await expect(drawn(page, "paper")).toHaveText("No button is shown over a paper's source.");
    await toPlace(page, press, "Paper");
    await expect(paperBar(page)).toBeVisible();
    expect(await buttons(paperBar(page))).toEqual([]);
    await expect(page.getByRole("textbox", { name: "The paper's source" })).toBeVisible();
  });

  test("a key answers with its button switched off, and what the button did is in ⌘K", async ({
    page,
    press,
  }) => {
    test.slow();
    await scratch(page, press);
    // Script: Run, Check, Fold all, Unfold all, Margin, Help and Open script off.
    await toBars(page, press);
    for (const name of [
      "Run",
      "Check",
      "Fold all",
      "Unfold all",
      "Margin",
      "Help",
      "Open script ▾",
    ]) {
      await press(group(page, "Script").getByRole("switch", { name, exact: true }));
    }
    await toPlace(page, press, "Script");
    expect(await buttons(scriptBar(page))).toEqual([
      "Export ▾",
      "Smaller code text",
      "Larger code text",
    ]);
    // ⌘⇧↵ runs the script as before; Check is a line of ⌘K.
    await page.locator(".cm-content").first().focus();
    await page.keyboard.press("ControlOrMeta+Shift+Enter");
    await expect(page.getByRole("status")).toHaveText("done", { timeout: 60_000 });
    await command(page, "check the script", /^Check the script/);
    await expect(page.getByTestId("foot-run")).toHaveText(/^Checked, /, { timeout: 30_000 });
    // Fold all and Unfold all, from ⌘K. The run left every output open under its statement,
    // and a check that finds nothing leaves them so: they close, open again, and close. The
    // script is not run a second time here: after a check the status already says "done", so
    // that word cannot be waited for, and the end of a run, which unfolds every output, could
    // come after Fold all (release 0.4.1, step 17b).
    const outputs = page.locator(".cm-zemp-output");
    await expect.poll(() => outputs.count()).toBeGreaterThan(0);
    await command(page, "fold all", /^Script: fold all outputs/);
    await expect(outputs).toHaveCount(0);
    await command(page, "unfold all", /^Script: unfold all outputs/);
    await expect.poll(() => outputs.count()).toBeGreaterThan(0);
    await command(page, "fold all", /^Script: fold all outputs/);
    await expect(outputs).toHaveCount(0);
    // The panes by their own lines: Margin hidden and shown, Outline shown.
    await command(page, "script hide margin", /^Script: hide Margin/);
    await command(page, "script show margin", /^Script: show Margin/);
    // Help beside the script, by its line and by F1 (release 0.5, step 13).
    const beside = page.getByTestId("help-beside");
    await command(page, "script show help", /^Script: show Help/);
    await expect(beside).toBeVisible();
    await command(page, "script hide help", /^Script: hide Help/);
    await expect(beside).toHaveCount(0);
    await page.locator(".cm-content").first().focus();
    await page.keyboard.press("F1");
    await expect(beside).toBeVisible();
    await page.keyboard.press("F1");
    await expect(beside).toHaveCount(0);
    await command(page, "script show outline", /^Script: show Outline/);
    await expect(
      page
        .getByRole("complementary", { name: "Script: the left pane" })
        .getByRole("region", { name: "Outline" }),
    ).toBeVisible();
    // The script is as it was: nothing of all this wrote into it.
    expect(await scriptText(page)).toMatch(/wages/);

    // Paper: every button off.
    await toBars(page, press);
    for (const [name] of PAPER) {
      const one = group(page, "Paper").getByRole("switch", { name, exact: true });
      if ((await one.getAttribute("aria-checked")) === "true") await press(one);
    }
    await ownPaper(page, press);
    await toPlace(page, press, "Paper");
    const source = page.getByRole("textbox", { name: "The paper's source" });
    await expect(source).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId("paper-typst")).toHaveText(/set in [\d,]+ ms$/, {
      timeout: 60_000,
    });
    expect(await buttons(paperBar(page))).toEqual([]);
    const region = page.getByRole("region", { name: "The paper's source" });
    // Find: by its key, and by its line.
    await source.focus();
    await page.keyboard.press("ControlOrMeta+f");
    await expect(region.getByRole("textbox", { name: "Find" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(region.getByRole("textbox", { name: "Find" })).toHaveCount(0);
    await command(page, "paper find", /^Paper: find in the source/);
    await expect(region.getByRole("textbox", { name: "Find" })).toBeVisible();
    await page.keyboard.press("Escape");
    // Show in page: by its key, the place on the page marked a moment.
    await source.focus();
    await page.keyboard.press("ControlOrMeta+j");
    await expect(page.getByTestId("paper-shown")).toHaveCount(1);
    // Paper ▾: its files, from ⌘K.
    await command(page, "paper open settings", /^Paper: open the settings/);
    await expect(page.getByRole("textbox", { name: "The paper's settings" })).toBeVisible();
    await command(page, "paper open writing", /^Paper: open the writing/);
    await expect(source).toBeVisible();
    // View ▾: Wrap long lines, and the Outline pane.
    await expect(region.locator(".cm-content")).toHaveClass(/cm-lineWrapping/);
    await command(page, "paper wrap", /^Paper: wrap long lines\s*now on/);
    await expect(region.locator(".cm-content")).not.toHaveClass(/cm-lineWrapping/);
    await command(page, "paper wrap", /^Paper: wrap long lines\s*now off/);
    await command(page, "paper show outline", /^Paper: show Outline/);
    await expect(
      page
        .getByRole("complementary", { name: "Paper: the left pane" })
        .getByRole("region", { name: "Outline" }),
    ).toBeVisible();
    // Insert ▾: a heading written where the cursor is.
    await source.focus();
    await page.keyboard.press("ControlOrMeta+End");
    await command(page, "paper insert heading", /^Paper: insert heading/);
    await expect(source.locator(".cm-line").filter({ hasText: /^= Heading$/ })).toHaveCount(1);
  });
});

test("with its button off the Outline pane opens from ⌘K, and closes by its own ×", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const pane = page
    .getByRole("complementary", { name: "Script: the left pane" })
    .getByRole("region", { name: "Outline" });
  await expect(pane).toHaveCount(0);
  await command(page, "script show outline", /^Script: show Outline/);
  await expect(pane).toBeVisible();
  // The pane lists the script's sections as before, and the bar has no button for it.
  await expect(pane.getByRole("button", { name: /Describe/ }).first()).toBeVisible();
  expect(await buttons(scriptBar(page))).toEqual(SCRIPT_STARTS);
  await press(pane.getByRole("button", { name: "Close Outline", exact: true }));
  await expect(pane).toHaveCount(0);
  // And in Paper it is also a line of View ▾ (step 14), with no button in the bar.
  expect(await kept(page)).toBeNull();
});

test("the switches are kept in this browser, and Put back the buttons Zemp Lite starts with undoes every change", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await toBars(page, press);
  await press(group(page, "Script").getByRole("switch", { name: "Outline", exact: true }));
  await press(group(page, "Script").getByRole("switch", { name: "Run", exact: true }));
  await press(group(page, "Paper").getByRole("switch", { name: "Find", exact: true }));
  expect(JSON.parse((await kept(page)) ?? "null")).toEqual({
    script: { outline: true, run: false },
    paper: { find: false },
  });
  await expect(putBack(page)).toBeEnabled();
  // The page loaded again: the bars are as they were left, in Settings and over the script.
  // (A browser that keeps projects opens the project again; one that does not, as a private
  // window, shows the screen of projects.)
  await page.reload();
  const scratchRow = page.getByRole("button", { name: /^New project/ });
  const ready = page.getByRole("status").filter({ hasText: READY });
  await expect(scratchRow.or(ready).first()).toBeVisible();
  if (await scratchRow.isVisible()) await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  expect(await buttons(scriptBar(page))).toEqual([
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
  ]);
  await toBars(page, press);
  await expect(drawn(page, "script")).toHaveAttribute(
    "aria-label",
    "Script's bar as it will look: Open script ▾, Outline, Export ▾, A− 14 A+, Fold all, Unfold all, Margin, Help, Check",
  );
  await expect(drawn(page, "paper")).toHaveAttribute(
    "aria-label",
    "Paper's bar as it will look: Paper ▾, View ▾, Insert ▾, Show in page",
  );
  // Put back: every button but Outline, in both bars, and nothing kept of them.
  await press(putBack(page));
  await expect(putBack(page)).toBeDisabled();
  expect(await kept(page)).toBeNull();
  await expect(
    group(page, "Script").getByRole("switch", { name: "Outline", exact: true }),
  ).toHaveAttribute("aria-checked", "false");
  await expect(
    group(page, "Script").getByRole("switch", { name: "Run", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(
    group(page, "Paper").getByRole("switch", { name: "Find", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await toPlace(page, press, "Script");
  expect(await buttons(scriptBar(page))).toEqual(SCRIPT_STARTS);
});

test("Keyboard shortcuts is listed under Start here and in ⌘K, and says that a button switched off keeps its key", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Help", exact: true }));
  await expect(page.getByTestId("help-reference")).toBeVisible();
  // (On the front of Help, from release 0.5, step 12; in the Topics pane until then.)
  const start = page.getByTestId("help-start").getByRole("button");
  await expect(start).toHaveText([
    "Getting started",
    "Coming from R or Stata",
    "The language in eighteen pages",
    "Keyboard shortcuts",
  ]);
  await press(start.filter({ hasText: "Keyboard shortcuts" }));
  const shown = page.getByTestId("help-page");
  await expect(shown.getByRole("heading", { name: "Keyboard shortcuts", level: 3 })).toBeVisible();
  await expect(shown).toContainText(
    "A key answers whether or not its button is in the bar. Settings, under Bars, can switch a button of the bar over a script or over a paper off: its key still works, and what it did stays in the list of commands.",
  );
  // ⌘O and the press on the project's name are there (release 0.4.1, step 6).
  await expect(shown).toContainText("open the window of all the project's files");
  await expect(shown).toContainText("A press on the project's name, in the bar at the top");
  // From ⌘K, by its name, from another place.
  await toPlace(page, press, "Script");
  await command(page, "keyboard shortcuts", /^Keyboard shortcuts\s*every key, in Help/);
  await expect(shown.getByRole("heading", { name: "Keyboard shortcuts", level: 3 })).toBeVisible();
});
