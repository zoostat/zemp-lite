// The name (release 0.2.4, step 5; open decision #220, item 5; release 0.4.1, step 4, open
// decision #425, point 4): on every screen Zemp Lite's name is the two words, with no badge,
// never parted at the end of a line, and read, found and copied as "Zemp Lite".
import type { Page } from "@playwright/test";
import { expect, faintText, test } from "./support";

const READY = "engine Zeff 0.10.0 ready";

/**
 * What a screen shows of the name: how many times it is drawn; the words a reader of the
 * drawn name is given, each of which must be "Zemp Lite"; whether any of them has a badge,
 * a ground, a border or parts of its own; and whether its two words may be parted.
 */
async function nameOn(page: Page) {
  return page.evaluate(() => {
    const drawn = [...document.querySelectorAll(".zl")].filter(
      (one) => one.getClientRects().length > 0,
    );
    const dressed = drawn.filter((one) => {
      const style = getComputedStyle(one);
      return (
        one.children.length > 0 ||
        style.backgroundColor !== "rgba(0, 0, 0, 0)" ||
        parseFloat(style.borderTopWidth) > 0 ||
        style.textTransform !== "none"
      );
    });
    return {
      drawn: drawn.length,
      read: [...new Set(drawn.map((one) => one.textContent))],
      dressed: dressed.length,
      badges: document.querySelectorAll("[data-name-badge], .zl .lite").length,
      parted: drawn.filter((one) => getComputedStyle(one).whiteSpace !== "nowrap").length,
      lines: drawn.filter((one) => one.getClientRects().length > 1).length,
    };
  });
}

/** A screen shows the name at least once, as the two words and nothing more. */
async function drawnOn(page: Page, what: string): Promise<void> {
  const found = await nameOn(page);
  expect(found.drawn, `${what}: the name drawn`).toBeGreaterThan(0);
  expect(found.read, `${what}: what the name is read as`).toEqual(["Zemp Lite"]);
  expect(found.badges, `${what}: a badge`).toBe(0);
  expect(found.dressed, `${what}: a name with a ground, a border or parts`).toBe(0);
  expect(found.parted, `${what}: a name that may be parted`).toBe(0);
  expect(found.lines, `${what}: a name on two lines`).toBe(0);
}

test("the page of what is counted draws the name, and the tab's title writes it", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Zemp Lite");
  await page.goto("/counted.html");
  await drawnOn(page, "what is counted");
  await expect(page).toHaveTitle("What is counted · Zemp Lite");
  await expect(page.getByRole("link", { name: "Back to Zemp Lite" })).toBeVisible();
});

test.describe("a first visit", () => {
  test.use({ firstVisit: true });

  test("the Start screen draws the name wherever it shows it, and its button says Start alone", async ({
    page,
  }) => {
    await page.goto("/");
    const open = page.getByRole("button", { name: "Start", exact: true });
    await expect(open).toBeEnabled({ timeout: 30_000 });
    await drawnOn(page, "the Start screen");
    const found = await nameOn(page);
    // In its bar and in its foot, with the version (until release 0.3.1 in its heading and in
    // its sentence: the heading is now the headline, open decision #245); the button, **Start**
    // from 0.2.5 (open decision #225, item 5), no longer carries it.
    expect(found.drawn).toBeGreaterThanOrEqual(2);
    await expect(open).toHaveText("Start");
    expect(await faintText(page.getByTestId("start"))).toEqual([]);
  });
});

for (const theme of ["light", "dark"] as const) {
  test(`the welcome screen, a project and Help draw the name wherever they show it (${theme})`, async ({
    page,
    press,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("button", { name: /^Scratch project/ })).toBeVisible();
    await drawnOn(page, "the welcome screen");
    expect(await faintText(page.locator("body"))).toEqual([]);

    // (The Scratch project itself, by its button: the test goes on to addresses of Help, which
    // open the Scratch project until release 0.4.1, step 20b.)
    await press(page.getByRole("button", { name: /^Scratch project/ }));
    await expect(page.getByRole("status")).toHaveText(READY);
    // (Until release 0.3.1 a project drew the name in the line a narrow window was shown; that
    // line is gone, open decision #243, and a project shows the mark alone.)

    // Help: Home, with Zemp Lite's panel and the topic Using Zemp Lite; Topics; On this page.
    await press(
      page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Help" }),
    );
    await expect(page.getByTestId("help-counts")).toBeVisible();
    await drawnOn(page, "Home of Help");
    expect((await nameOn(page)).drawn).toBeGreaterThanOrEqual(5);
    expect(await faintText(page.getByTestId("help"))).toEqual([]);

    // The list of the app's pages, whose title and trail name it; and a page that speaks of it.
    await page.goto("/#/help/using");
    await expect(page.getByTestId("help-title")).toHaveText("Using Zemp Lite");
    await drawnOn(page, "the list of the pages of Using Zemp Lite");
    await page.goto("/#/help/using/getting-started");
    await expect(page.getByTestId("help-title")).toHaveText("Getting started");
    await drawnOn(page, "a page of Using Zemp Lite");
    expect(await faintText(page.getByTestId("help"))).toEqual([]);

    // ⌘K: a command and its hint that name the app.
    await page.keyboard.press("ControlOrMeta+k");
    const palette = page.getByRole("dialog", { name: "Commands" });
    await palette.getByRole("combobox").fill("help home");
    await expect(palette.getByRole("option").first()).toContainText("Zemp Lite");
    await drawnOn(page, "the commands");
    expect(await faintText(palette)).toEqual([]);
  });
}
