// The Settings place (release 0.4, step 15; open decision #300, points 1 and 3 to 9): the gear
// at the foot of the side menu, ⌘, and ⌘K, each setting found by its name; each control, kept
// in this browser after a reload; the theme as the computer, following the computer's setting;
// a quick control and its setting together; and the theme's word, Dark, by the keyboard and
// in a screen reader's words, in a project, on the projects screen and on the front page.
import type { Locator, Page } from "@playwright/test";
import { SHOWN } from "./release-host";
import { cursorTo, editor, expect, scriptText, test, write, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

const place = (page: Page) => page.getByRole("region", { name: "Settings", exact: true });
const gear = (page: Page) =>
  page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Settings" });
const themeSwitch = (page: Page) => page.getByRole("switch", { name: "Dark theme" });
const shownTheme = (page: Page) => page.evaluate(() => document.documentElement.dataset["theme"]);

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/**
 * The page loaded again, and the project opened where the browser kept it; a test browser that
 * keeps no project (WebKit here) shows the projects screen, and the tests' own project is opened
 * afresh: the settings are the browser's, not the project's.
 */
async function reload(page: Page, press: Press): Promise<void> {
  await page.reload();
  const scratchRow = page.getByRole("button", { name: /^New project/ });
  const status = page.getByRole("status").filter({ hasText: READY });
  await expect(scratchRow.or(status).first()).toBeVisible();
  if (await scratchRow.isVisible()) await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

async function palette(page: Page, typed: string): Promise<void> {
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill(typed);
  await page.keyboard.press("Enter");
}

test("the gear, ⌘, and ⌘K open Settings, and ⌘K finds each setting by its name", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(gear(page));
  await expect(place(page)).toBeVisible();
  await expect(gear(page)).toHaveAttribute("aria-current", "page");
  await expect(place(page)).toContainText(
    "Kept in this browser on this computer, for every project. Nothing here changes a script or a result.",
  );
  for (const group of ["Appearance", "Editing", "Keys", "This browser", "About"]) {
    await expect(place(page).getByRole("heading", { name: group, exact: true })).toBeVisible();
  }
  // ⌘1 goes back to the script; ⌘, comes back.
  await page.keyboard.press("ControlOrMeta+1");
  await expect(place(page)).toHaveCount(0);
  await expect(gear(page)).not.toHaveAttribute("aria-current", "page");
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+,");
  await expect(place(page)).toBeVisible();
  // A setting by its name: its row in view, its control given the keyboard.
  await page.keyboard.press("ControlOrMeta+1");
  await palette(page, "Settings: show suggestions");
  await expect(place(page).getByRole("radio", { name: "As I type" })).toBeFocused();
  await palette(page, "Settings: usage of a call");
  await expect(place(page).getByRole("radio", { name: "A card in the margin" })).toBeFocused();
  await palette(page, "Settings: the run key");
  await expect(
    place(page).getByRole("switch", { name: "The run key on the cursor's line" }),
  ).toBeFocused();
  await expect(
    place(page).getByRole("switch", { name: "The run key on the cursor's line" }),
  ).toBeInViewport();
  // The groups at the left bring each into view.
  await press(place(page).getByRole("link", { name: "About" }));
  await expect(place(page).getByTestId("settings-footer")).toBeInViewport();
  await expect(place(page).getByRole("link", { name: "About" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

test("the theme light, dark or as the computer, the switch in the top bar with it, kept after a reload", async ({
  page,
  press,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await scratch(page, press);
  await press(gear(page));
  const radio = (name: string) => place(page).getByRole("radio", { name, exact: true });
  await expect(radio("As the computer")).toBeChecked();
  await expect(themeSwitch(page)).toHaveAttribute("aria-checked", "false");
  // As the computer, the computer's setting changed: the window follows it.
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => shownTheme(page)).toBe("dark");
  await expect(themeSwitch(page)).toHaveAttribute("aria-checked", "true");
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => shownTheme(page)).toBe("light");
  // Dark chosen: the computer's setting no longer moves it.
  await press(radio("Dark"));
  await expect.poll(() => shownTheme(page)).toBe("dark");
  await expect(themeSwitch(page)).toHaveAttribute("aria-checked", "true");
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => shownTheme(page)).toBe("dark");
  // The switch, by the keyboard: light, and Settings says so.
  await themeSwitch(page).focus();
  await page.keyboard.press("Space");
  await expect.poll(() => shownTheme(page)).toBe("light");
  await expect(radio("Light")).toBeChecked();
  await expect(themeSwitch(page)).toHaveAttribute(
    "title",
    "The light theme is on. Press for the dark theme",
  );
  // Kept after a reload, under the key the website uses.
  await reload(page, press);
  await expect.poll(() => shownTheme(page)).toBe("light");
  expect(await page.evaluate(() => localStorage.getItem("zeff-theme"))).toBe("light");
  // As the computer again: the key taken away.
  await press(gear(page));
  await press(radio("As the computer"));
  expect(await page.evaluate(() => localStorage.getItem("zeff-theme"))).toBeNull();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => shownTheme(page)).toBe("dark");
});

test("the code's size in Settings and in Script's row change together", async ({ page, press }) => {
  await scratch(page, press);
  const sizes = page.getByRole("group", { name: "Code text size" });
  await expect(sizes).toContainText("14");
  await press(gear(page));
  await press(place(page).getByRole("button", { name: "Larger code text" }));
  await expect(place(page).getByTestId("settings-code-size")).toHaveText("15");
  // The sample of code is at the size chosen.
  await expect
    .poll(() =>
      place(page)
        .getByTestId("settings-sample")
        .locator("ol")
        .evaluate((list) => getComputedStyle(list).fontSize),
    )
    .toBe("15px");
  await page.keyboard.press("ControlOrMeta+1");
  await expect(sizes).toContainText("15");
  await press(sizes.getByRole("button", { name: "Smaller code text" }));
  await press(sizes.getByRole("button", { name: "Smaller code text" }));
  await press(gear(page));
  await expect(place(page).getByTestId("settings-code-size")).toHaveText("13");
  await reload(page, press);
  await expect(sizes).toContainText("13");
});

test("the interface's text size: menus, rows, labels and Help grow, the code keeps its own size, and it is kept", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const bodySize = () => page.evaluate(() => getComputedStyle(document.body).fontSize);
  const footSize = () =>
    page.getByTestId("foot-run").evaluate((foot) => getComputedStyle(foot).fontSize);
  const codeSize = () =>
    page.locator(".cm-content").evaluate((code) => getComputedStyle(code).fontSize);
  expect(await bodySize()).toBe("13.5px");
  const foot = await footSize();
  const code = await codeSize();
  await press(gear(page));
  const radio = (name: string) => place(page).getByRole("radio", { name, exact: true });
  await expect(radio("Standard")).toBeChecked();
  await press(radio("Large"));
  await expect.poll(bodySize).toBe("15px");
  await press(radio("Larger"));
  await expect.poll(bodySize).toBe("16.5px");
  await page.keyboard.press("ControlOrMeta+1");
  expect(parseFloat(await footSize())).toBeCloseTo(parseFloat(foot) * (16.5 / 13.5), 1);
  expect(await codeSize()).toBe(code);
  await reload(page, press);
  expect(await bodySize()).toBe("16.5px");
  expect(await page.evaluate(() => localStorage.getItem("zemp-text-size"))).toBe("larger");
  // Back to the standard size, found by its name in ⌘K.
  await palette(page, "Settings: interface text size");
  await expect(radio("Larger")).toBeFocused();
  await press(radio("Standard"));
  await expect.poll(bodySize).toBe("13.5px");
});

test("brackets, after ⌘↵, completion and the run key: each control does what it says, and is kept", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(page, "let a = 1\nlet b = 2\nprint(a + b)\n");
  await press(gear(page));
  // Brackets: off here, and ⌘K's command says so.
  const brackets = place(page).getByRole("switch", { name: "Close brackets and quotes" });
  await expect(brackets).toHaveAttribute("aria-checked", "true");
  await press(brackets);
  await expect(brackets).toHaveAttribute("aria-checked", "false");
  // After ⌘↵: stay; a call's usage: the strip; suggestions: only on ⌃Space; the run key: not
  // shown.
  await press(place(page).getByText("Stay", { exact: true }));
  await press(place(page).getByText("A strip at the foot", { exact: true }));
  await press(place(page).getByText("Only on ⌃Space", { exact: true }));
  const runKey = place(page).getByRole("switch", { name: "The run key on the cursor's line" });
  await press(runKey);
  await expect(runKey).toHaveAttribute("aria-checked", "false");
  // (The key is named as the computer names it: ⌘K on a Mac, Ctrl K elsewhere.)
  await expect(place(page)).toContainText(
    /Either way, (⌘K|Ctrl K) has the other: Run the statement and move on\./,
  );

  await page.keyboard.press("ControlOrMeta+1");
  await expect(editor(page)).toBeVisible();
  // No run key on the cursor's line.
  await cursorTo(page, 1);
  await expect(page.locator(".cm-zemp-runkey")).toHaveCount(0);
  // ⌘↵ runs the statement and the cursor stays on it.
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("1");
  // Two letters open no list; a dot does; ⌃Space does.
  await cursorTo(page, 4);
  await page.keyboard.type("pr");
  await page.waitForTimeout(400);
  await expect(page.locator(".cm-tooltip-autocomplete")).toHaveCount(0);
  await page.keyboard.press("Control+Space");
  await expect(page.locator(".cm-tooltip-autocomplete")).toBeVisible();
  await page.keyboard.press("Escape");
  // A bracket typed is not closed. The call's usage is the strip, and no card.
  await page.keyboard.type("int(");
  await expect(page.getByTestId("usage")).toContainText("print(");
  await expect(page.getByTestId("call-card")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect.poll(() => scriptText(page)).toBe("let a = 1\nlet b = 2\nprint(a + b)\nprint(");
  // ⌘K has the other way of ⌘↵, and the brackets' command says off.
  await page.keyboard.press("ControlOrMeta+k");
  const field = page.getByRole("combobox", { name: "Type a command" });
  await field.fill("run the statement and");
  await expect(page.getByRole("option", { name: /Run the statement and move on/ })).toBeVisible();
  await field.fill("close brackets");
  await expect(
    page.getByRole("option", { name: /Close brackets and quotes as typed/ }),
  ).toContainText("now off");
  await page.keyboard.press("Escape");

  // Kept after a reload, each under its own name.
  await reload(page, press);
  expect(
    await page.evaluate(() =>
      [
        "zemp-close-brackets",
        "zemp-after-run",
        "zemp-call-usage",
        "zemp-completion",
        "zemp-run-key",
      ].map((key) => localStorage.getItem(key)),
    ),
  ).toEqual(["off", "stay", "strip", "on-key", "off"]);
  await press(gear(page));
  await expect(place(page).getByRole("radio", { name: "Stay", exact: true })).toBeChecked();
  await expect(place(page).getByRole("radio", { name: "A strip at the foot" })).toBeChecked();
  await expect(place(page).getByRole("radio", { name: "Only on ⌃Space" })).toBeChecked();
  await expect(
    place(page).getByRole("switch", { name: "Close brackets and quotes" }),
  ).toHaveAttribute("aria-checked", "false");
});

test("Keys, This browser and About say what is true of this build, and Export all projects saves each project", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(gear(page));
  await expect(
    place(page)
      .getByRole("definition")
      .filter({ hasText: /^Settings$/ }),
  ).toBeVisible();
  await expect(place(page).getByTestId("settings-projects")).toHaveText("1");
  await expect(place(page).getByTestId("settings-kept")).toContainText(
    /The browser has agreed to keep them|The browser has not agreed|Not kept: this browser gives/,
  );
  await expect(place(page).getByTestId("settings-version")).toHaveText(SHOWN);
  await expect(place(page)).toContainText("Zeff 0.11.0, which this release runs");
  await expect(place(page)).toContainText("Apache 2.0");
  await expect(
    place(page).getByRole("link", { name: "What is counted, and what never is ›" }),
  ).toHaveAttribute("href", "/counted.html");
  await expect(place(page).getByTestId("settings-footer")).toContainText(
    "Where these settings are kept. In this browser, on this computer, and nowhere else",
  );
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    press(place(page).getByRole("button", { name: "Export all projects" })),
  ]);
  expect(download.suggestedFilename()).toBe("Sandbox.zip");
  await expect(place(page).getByText("1 project exported: Sandbox.zip")).toBeVisible();
  // The keys link to the page of Help, and the footer to where the work is kept.
  await press(
    place(page).getByRole("button", { name: "Every key, in Help: Keyboard shortcuts ›" }),
  );
  await expect(page.getByRole("heading", { name: "Keyboard shortcuts", level: 3 })).toBeVisible();
});

// The row Space used keeps its place (release 0.5, step 14a; the owner's ruling of 27 December
// 2026). It came a moment after the place was drawn, and moved everything under it down.

/** Have the browser answer for its space as a test says: when told to, with nothing, or never. */
async function spaceAnswered(page: Page, how: "when told" | "nothing" | "never"): Promise<void> {
  await page.addInitScript((kind) => {
    let tell: (answer: StorageEstimate) => void = () => {};
    const told = new Promise<StorageEstimate>((done) => (tell = done));
    (window as unknown as { tellSpace: typeof tell }).tellSpace = tell;
    // On the class: set on `navigator.storage` itself, WebKit loses it now and then.
    StorageManager.prototype.estimate = () => (kind === "nothing" ? Promise.resolve({}) : told);
  }, how);
}
const space = (page: Page) => place(page).getByTestId("settings-space");
/** Where every row, heading and button of This browser and About stands, and the foot. */
const standing = (page: Page) =>
  place(page).evaluate((node) =>
    [
      ...node.querySelectorAll(
        ":is([data-setting='browser'], [data-setting='browser'] ~ .group) :is(h3, h4, dt, dd, button, a), [data-testid='settings-footer']",
      ),
    ].map((one) => {
      const { top, height } = one.getBoundingClientRect();
      return `${one.tagName} ${one.getAttribute("data-testid") ?? one.textContent?.trim().slice(0, 30)}: ${top}, ${height}`;
    }),
  );

test("Space used stands from the first drawing, and nothing under it moves when the figure comes", async ({
  page,
}) => {
  await spaceAnswered(page, "when told");
  await page.goto("/#/settings");
  await expect(space(page)).toHaveText("being measured");
  await expect(place(page).getByTestId("settings-projects")).not.toHaveText("");
  // The keeper's own row changes its words as the app is kept, which is no part of this: once
  // it has come to rest, only the figure is still to come.
  await expect(place(page).getByTestId("settings-app")).not.toHaveAttribute(
    "data-kept",
    "keeping",
    {
      timeout: 20_000,
    },
  );
  const before = await standing(page);
  expect(before.length).toBeGreaterThan(12);
  await page.evaluate(() =>
    (window as unknown as { tellSpace: (answer: StorageEstimate) => void }).tellSpace({
      usage: 900_000_000,
      quota: 2_000_000_000,
    }),
  );
  await expect(space(page)).toHaveText(
    /^\d+\.\d MB, \d+ per cent of what this browser allows the site$/,
  );
  expect(await standing(page)).toEqual(before);
});

test("where the browser gives no figure, or never answers, Space used says that it does not say", async ({
  page,
  context,
}) => {
  await spaceAnswered(page, "nothing");
  await page.goto("/#/settings");
  await expect(space(page)).toHaveText("this browser does not say");
  // One that never answers: the row does not stay on the words it began with, and a figure
  // that comes after all is given.
  const other = await context.newPage();
  await spaceAnswered(other, "never");
  await other.goto("/#/settings");
  await expect(space(other)).toHaveText("being measured");
  await expect(space(other)).toHaveText("this browser does not say", { timeout: 15_000 });
  await other.evaluate(() =>
    (window as unknown as { tellSpace: (answer: StorageEstimate) => void }).tellSpace({
      usage: 900_000_000,
    }),
  );
  await expect(space(other)).toHaveText(/^\d+\.\d MB$/);
});
