// Zemp Lite's own words in the house style, screen by screen (release 0.4.1, step 4; open
// decisions #386, point 2, and #425, point 4). No pill label, no small capitals above a
// heading, no coloured bar down a box's side, no badge, watermark or dots; a key sign only in
// a menu or a tooltip, never inside a button or a field; a greyed control says why in its
// tooltip; the theme is the word Dark; alpha is said once, after the version. The sentences
// themselves are held to the style by a unit test (`src/using/app-words.node.test.ts`); this
// file holds what only a drawn screen can show.
import type { Page } from "@playwright/test";
import { SCREENS, SIZE, places, scratch } from "./screens";
import { expect, test } from "./support";

/** What is found on the screen as it stands that the plain style does not have. Runs in the page. */
const READ = () => {
  const wrong: string[] = [];
  const seen = (one: Element) => {
    const box = one.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return false;
    const style = getComputedStyle(one);
    return style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity) > 0;
  };
  const words = (one: Element) => (one.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
  /** The element's own words: those of its text nodes, not of what it holds. */
  const own = (one: Element) =>
    [...one.childNodes]
      .filter((node) => node.nodeType === 3)
      .map((node) => node.nodeValue ?? "")
      .join("")
      .trim();
  const clear = (colour: string) => colour === "transparent" || /,\s*0\)$/.test(colour);
  const px = (value: string) => Number.parseFloat(value) || 0;
  const KEYS = /[⌘⇧⌥⌃↵]/;

  // Nothing of what was taken away.
  for (const [what, selector] of [
    ["the watermark", ".watermark"],
    ["the Lite badge", "[data-name-badge]"],
    ["the alpha strip", '[data-testid="alpha"]'],
    ["a note's dot", '[data-testid="note-dot"]'],
  ] as const) {
    if (document.querySelector(selector) !== null) wrong.push(`${what} is on the screen`);
  }

  for (const one of document.querySelectorAll("body *")) {
    // The editor's own gutter keeps its sign of a line with an error; the pictures of a plot
    // and of a paper's page are not the app's words.
    if (
      !seen(one) ||
      one.closest("svg, .cm-content, .cm-gutters, pre, [data-testid='page-sheet']") !== null
    ) {
      continue;
    }
    const style = getComputedStyle(one);
    const text = own(one);
    const control = one.closest(
      "button, a, input, select, textarea, [data-kind], [role='switch'], [role='option']",
    );
    // Small capitals above a heading.
    if (text !== "" && style.textTransform === "uppercase" && /\p{Ll}/u.test(text)) {
      wrong.push(`small capitals: ${words(one)}`);
    }
    // A coloured bar down a box's side: a left border thicker than the top one.
    if (px(style.borderLeftWidth) >= 2 && px(style.borderLeftWidth) > px(style.borderTopWidth)) {
      wrong.push(`a bar down the side of: ${words(one)}`);
    }
    // A pill, a chip or a badge: a few words of a label, not a control, on a ground or in a
    // box of its own with a round corner.
    const boxed = !clear(style.backgroundColor) || px(style.borderTopWidth) > 0;
    const round = px(style.borderTopLeftRadius) >= 8 || style.borderTopLeftRadius.endsWith("%");
    if (control === null && one.tagName !== "KBD" && text !== "" && boxed && round) {
      wrong.push(`a pill: ${words(one)}`);
    }
    // A dot: a small round mark with no words.
    const box = one.getBoundingClientRect();
    if (
      control === null &&
      one.childNodes.length === 0 &&
      box.width <= 12 &&
      box.height <= 12 &&
      style.borderTopLeftRadius === "50%" &&
      !clear(style.backgroundColor)
    ) {
      wrong.push(`a dot before: ${words(one.parentElement ?? one)}`);
    }
  }

  // A key sign inside a button or a field. A menu's choice has its key at its right, and a
  // tooltip may name one: both are where key signs belong.
  for (const one of document.querySelectorAll("button, a[href], [role='button']")) {
    // The run key in the script's gutter is the key itself, drawn quiet: the audit kept it.
    if (
      !seen(one) ||
      one.closest(
        "[data-menu], [role='menu'], [role='listbox'], [role='tooltip'], .cm-gutters, [data-testid='run-key']",
      )
    ) {
      continue;
    }
    // A tooltip drawn inside its button (the side menu's) is a tooltip still.
    const face = one.cloneNode(true) as Element;
    for (const tip of face.querySelectorAll("[role='tooltip']")) tip.remove();
    if (face.querySelector("kbd") !== null || KEYS.test(face.textContent ?? "")) {
      wrong.push(
        `a key sign inside the button: ${words(face) || one.getAttribute("aria-label") || one.className}`,
      );
    }
  }
  for (const one of document.querySelectorAll("input, textarea")) {
    if (!seen(one)) continue;
    const field = one.closest("label, div") ?? one;
    if (KEYS.test(one.getAttribute("placeholder") ?? "") || field.querySelector(":scope > kbd")) {
      wrong.push(`a key sign inside the field: ${one.getAttribute("aria-label") ?? ""}`);
    }
  }

  // A greyed control says why.
  for (const one of document.querySelectorAll(
    "button:disabled, input:disabled, select:disabled, textarea:disabled, [aria-disabled='true']",
  )) {
    if (!seen(one)) continue;
    const why = (one.getAttribute("title") ?? "").trim();
    if (why.split(/\s+/).length < 3) {
      wrong.push(
        `a greyed control that does not say why: ${words(one) || one.getAttribute("aria-label")}`,
      );
    }
  }
  return [...new Set(wrong)];
};

for (const [name, bring] of Object.entries(SCREENS)) {
  test(`${name}: no pill, small capitals, side bar, badge or dot; no key sign in a control; every greyed control says why`, async ({
    page,
    press,
    browserName,
  }) => {
    test.skip(
      browserName === "webkit" && name === "finishing on a shared computer",
      "a private window is not offered the band",
    );
    test.slow();
    await page.setViewportSize(SIZE);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await bring(page, press);
    await page.mouse.move(0, 0);
    expect(await page.evaluate(READ)).toEqual([]);
  });
}

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset["theme"]);

test("the theme is the word Dark, a view that is on when the dark theme is; the keyboard turns it, and a screen reader is told a switch", async ({
  page,
  press,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await scratch(page, press);
  const dark = page.getByRole("banner").getByRole("switch", { name: "Dark theme" });
  // The word, as a view; no sun, no moon, no knob.
  await expect(dark).toHaveText("Dark");
  await expect(dark).toHaveAttribute("data-kind", "view");
  await expect(dark.locator("svg, .knob")).toHaveCount(0);
  // What a screen reader is told: a switch named for what it turns on, and that it is off.
  await expect(dark).toHaveAccessibleName("Dark theme");
  await expect(dark).toHaveAttribute("aria-checked", "false");
  await expect(dark).toHaveAttribute("title", "The light theme is on. Press for the dark theme");
  expect(await theme(page)).toBe("light");
  const line = () => dark.evaluate((one) => getComputedStyle(one).boxShadow);
  expect(await line()).toBe("none");
  // By the keyboard: Space turns it on, and it says so; the line of a chosen view is under it.
  await dark.focus();
  await page.keyboard.press("Space");
  await expect(dark).toHaveAttribute("aria-checked", "true");
  expect(await theme(page)).toBe("dark");
  await expect(dark).toHaveAttribute("title", "The dark theme is on. Press for the light theme");
  await expect(dark).toBeFocused();
  await page.mouse.move(0, 0);
  await dark.blur();
  expect(await line()).toMatch(/0px -2px 0px 0px inset$/);
  // Return turns it off again.
  await dark.focus();
  await page.keyboard.press("Enter");
  await expect(dark).toHaveAttribute("aria-checked", "false");
  expect(await theme(page)).toBe("light");
  // The same word on the projects screen.
  await press(places(page).getByRole("button", { name: "All projects" }));
  const front = page.getByRole("switch", { name: "Dark theme" });
  await expect(front).toHaveText("Dark");
  await press(front);
  expect(await theme(page)).toBe("dark");
  await press(front);
});

test("alpha is said after the version and nowhere else; the name is Zemp Lite in words, with no badge", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your projects" })).toBeVisible();
  const version = page.getByTestId("version");
  await expect(version).toHaveText(/^\d+\.\d+(\.\d+)?(-dev)? alpha$/);
  // It follows the version wherever the version is written (#425, point 4): beside the name in
  // the top bar, and at the foot, which names the version from release 0.5 (#456, point 1). No
  // strip under the bar says it, and nothing says it without the version before it.
  const said = await page.evaluate(() => {
    const words = document.body.innerText;
    return {
      all: (words.match(/\balpha\b/gi) ?? []).length,
      afterTheVersion: (words.match(/\d+\.\d+(\.\d+)?(-dev)? alpha\b/g) ?? []).length,
    };
  });
  expect(said).toEqual({ all: 2, afterTheVersion: 2 });
  await expect(page.getByTestId("foot-engine")).toContainText(/^Zemp Lite \S+ alpha · /);
  // The name: two plain words in the bar's heading, in the heading's own face and colour.
  const name = page.getByRole("banner").locator("[data-name]");
  await expect(name).toHaveText("Zemp Lite");
  await expect(name.locator("*")).toHaveCount(0);
});

test("Run and the search field hold no key sign: each key is in its tooltip", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const run = page.getByRole("button", { name: "Run", exact: true });
  await expect(run).toHaveText("Run");
  await expect(run).toHaveAttribute("title", /^Run the script · (⌘⇧↵|Ctrl ⇧ ↵)$/);
  const search = page.getByRole("banner").getByRole("button", { name: "Commands" });
  await expect(search).toHaveText("Search or run a command");
  await expect(search).toHaveAttribute("title", /^Every command of the window · (⌘K|Ctrl K)$/);
  // The key still opens it.
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("dialog", { name: "Commands" })).toBeVisible();
  await page.keyboard.press("Escape");
  // The console's field, and Help's.
  const consoleField = page.getByLabel(/^Console: a statement/);
  await expect(consoleField).toHaveAttribute("title", /⌃` puts the cursor here$/);
  await press(places(page).getByRole("button", { name: "Help" }));
  const help = page.getByRole("combobox", { name: /^Search Help/ });
  await expect(help).toHaveAttribute("title", /\/ puts the cursor here$/);
  await expect(page.locator("kbd:visible")).toHaveCount(0);
});

test("a greyed control says why in its tooltip, and its usual words when it is not greyed", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // Before a run no statement has an output: Unfold all is greyed, and says so.
  const unfold = page.getByRole("button", { name: "Unfold all", exact: true });
  await expect(unfold).toBeDisabled();
  await expect(unfold).toHaveAttribute("title", "Nothing to unfold: no statement has an output");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(unfold).toBeEnabled();
  await expect(unfold).toHaveAttribute("title", "Unfold every output under its statement");
  // The smallest and the largest size of code text.
  const smaller = page.getByRole("button", { name: "Smaller code text" });
  const larger = page.getByRole("button", { name: "Larger code text" });
  await expect(smaller).toBeEnabled();
  for (let at = 0; at < 12 && (await smaller.isEnabled()); at += 1) await press(smaller);
  await expect(smaller).toBeDisabled();
  await expect(smaller).toHaveAttribute("title", "This is the smallest size");
  await expect(larger).toBeEnabled();
  await expect(larger).not.toHaveAttribute("title", "This is the largest size");
  for (let at = 0; at < 12 && (await larger.isEnabled()); at += 1) await press(larger);
  await expect(larger).toBeDisabled();
  await expect(larger).toHaveAttribute("title", "This is the largest size");
  await expect(smaller).not.toHaveAttribute("title", "This is the smallest size");
});
