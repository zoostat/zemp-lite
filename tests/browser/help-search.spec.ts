// Search as one types, in Help's search field (release 0.2.3, step 7; open decision #211,
// part 4): from the second letter a panel opens under the field, with every match, each
// saying what it is and why it matched; the arrows move through it, Enter opens the one
// marked, Escape closes it, and `/` puts the cursor in the field. Nothing found is a sentence
// and the nearest names. No request leaves the page. From release 0.5, step 14 (#387, point
// 2) the kinds stand over the list with their counts, the first match is marked from the
// start, a preview of the one marked stands at the right, and ⌘Enter copies its example. The field stands under the title on the
// front of Help and at the right end of the row on a page (release 0.5, step 12; open
// decision #387; from 0.3.1 to 0.4.1 it stood in the Topics pane at the left, #245).
import type { Locator, Page } from "@playwright/test";
import { expect, faintText, smallestText, test, useExample, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";

async function scratch(page: Page, press: (target: Locator) => Promise<void>) {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Help" }),
  );
  await expect(page.getByTestId("help-reference")).toBeVisible();
}

const bar = (page: Page) => page.getByRole("toolbar", { name: "Help: its panes and its controls" });
const field = (page: Page) => index(page).getByRole("combobox", { name: /^Search Help/ });
/** The Help place, which holds the field and what it finds. */
const index = (page: Page) => page.getByTestId("help");
const list = (page: Page) => index(page).getByRole("listbox", { name: "What was found" });
const options = (page: Page) => list(page).getByRole("option");
/** The preview at the right of the list, and the kinds over it. */
const preview = (page: Page) => index(page).getByTestId("found-preview");
const kinds = (page: Page) => index(page).getByRole("group", { name: "Kinds of result" });
const kind = (page: Page, words: string) =>
  kinds(page).getByRole("button", { name: new RegExp(`^${words} \\d+$`) });
const title = (page: Page) => page.getByTestId("help-title");
const shown = (page: Page) => page.getByTestId("help-page");
const back = (page: Page) => bar(page).getByRole("button", { name: "Back" });

/** An option as it reads: its name, its kind and the rest, with one space between the parts. */
const reads = async (option: Locator) => (await option.innerText()).replace(/\s+/g, " ").trim();

test("the field suggests from the second letter: what each match is, its one line, and why it matched", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await expect(field(page)).toHaveAttribute("placeholder", "Search: a name, a word, R or Stata");
  await expect(field(page)).toHaveAttribute("aria-expanded", "false");
  // One letter opens nothing; the second does.
  await field(page).pressSequentially("l");
  await expect(list(page)).toBeHidden();
  await field(page).pressSequentially("m");
  await expect(field(page)).toHaveAttribute("aria-expanded", "true");
  // `reg`, whose first R name it is, before `summary` of a result, `anova` and `posthoc`,
  // whose pages write theirs in R with `lm` too (`posthoc` from Zeff 0.9.0, `summary` of a
  // result from 0.10.0).
  await expect(options(page)).toHaveCount(4);
  expect(await reads(options(page).first())).toBe(
    "reg function Linear regression by least squares, with fixed effects matched R lm()",
  );
  expect(await reads(options(page).nth(1))).toBe(
    "summary of a result function The printed summary of a result as a table matched R lm()",
  );
  expect(await reads(options(page).nth(2))).toMatch(/^anova function .* matched R lm\(\)$/);
  expect(await reads(options(page).nth(3))).toMatch(/^posthoc function .* matched R lm\(\)$/);
  // The first is marked from the start, the field says which is marked, and Enter opens it.
  await expect(options(page).first()).toHaveAttribute("aria-selected", "true");
  await expect(field(page)).toHaveAttribute("aria-activedescendant", "help-found-0");
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("reg");
  // The page went into the history; the field is empty and the list gone.
  await expect(back(page)).toHaveAttribute("title", "Back: Home");
  await expect(field(page)).toHaveValue("");
  await expect(list(page)).toBeHidden();
  await expect(field(page)).toHaveAttribute("aria-expanded", "false");

  // A Stata name; the list is refreshed at each key, and the mouse opens a match too.
  await field(page).pressSequentially("tte");
  await expect(options(page).first()).toContainText("t_test");
  await field(page).pressSequentially("st");
  await expect(options(page)).toHaveCount(1);
  expect(await reads(options(page).first())).toBe(
    "t_test function t-tests for one mean, two groups or paired measurements matched Stata ttest",
  );
  await press(options(page).first());
  await expect(title(page)).toHaveText("t_test");
  await expect(back(page)).toHaveAttribute("title", "Back: reg");

  // A code begun: the codes, each with its title.
  await field(page).fill("W02");
  expect(await options(page).count()).toBeGreaterThan(8);
  expect(await reads(options(page).first())).toBe(
    "W0201 message missing values skipped by a statistic",
  );
  // A slip of one key, from the fourth letter.
  await field(page).fill("regg");
  expect(await reads(options(page).first())).toMatch(/^reg function Linear regression/);
  // A word of a one line: the word that matched is marked in it.
  await field(page).fill("kolmo");
  expect(await reads(options(page).first())).toBe(
    "ks_test function Kolmogorov–Smirnov test of a variable against a distribution",
  );
  await expect(options(page).first().locator("b")).toHaveText("Kolmogorov");
  // A name with two functions lists the two apart, each saying which it is
  // (#215); a package, a dataset and the functions of a name.
  await field(page).fill("summary");
  expect(await reads(options(page).nth(0))).toMatch(/^summary of a frame function Table of N/);
  expect(await reads(options(page).nth(1))).toMatch(
    /^summary of a result function The printed summary/,
  );
  await field(page).fill("plot");
  // The three functions of `plot` in the engine's order, those of the package `plot` before
  // the one of `identify` (Zeff 0.10.0), and then the package of the name.
  expect(await reads(options(page).nth(0))).toMatch(/^plot of a frame function /);
  expect(await reads(options(page).nth(1))).toMatch(/^plot of a result function /);
  expect(await reads(options(page).nth(2))).toBe(
    "plot of a causal graph function A causal graph drawn as a figure",
  );
  expect(await reads(options(page).nth(3))).toBe("plot package 36 functions");
  await field(page).fill("wages");
  expect(await reads(options(page).first())).toMatch(/^wages dataset Synthetic hourly wages/);
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("wages");
});

test("typed before the engine has given its index, the list waits for it and never says nothing was found", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  // Whether the sentence of nothing found was ever on the page, from before Help is opened.
  await page.evaluate(() => {
    const seen = { nothing: false };
    (window as unknown as { seen: typeof seen }).seen = seen;
    new MutationObserver(() => {
      if (document.querySelector(".found .nothing") !== null) seen.nothing = true;
    }).observe(document.body, { childList: true, subtree: true });
  });
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Help" }),
  );
  // At once, with no wait for Home to be drawn.
  await field(page).fill("ttest");
  await expect(options(page)).toHaveCount(1);
  await expect(options(page).first()).toContainText("t_test");
  expect(
    await page.evaluate(() => (window as unknown as { seen: { nothing: boolean } }).seen),
  ).toEqual({
    nothing: false,
  });
});

test("nothing found is a sentence and the nearest names, never an empty list", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await field(page).fill("xtreg");
  const said = index(page).getByRole("status");
  await expect(said).toHaveText(
    "Nothing here is called or described by “xtreg”. The nearest names:",
  );
  await expect(options(page)).toHaveCount(2);
  expect(await reads(options(page).nth(0))).toMatch(/^ivreg function /);
  expect(await reads(options(page).nth(1))).toMatch(/^reg function /);
  // A nearest name is marked, previewed and opened as a match is, and there are no kinds.
  await expect(preview(page).getByTestId("preview-name")).toHaveText("ivreg");
  await expect(kinds(page)).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await expect(preview(page).getByTestId("preview-name")).toHaveText("reg");
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("reg");
  // Where no name is near, the sentence says what can be typed, and there is nothing to mark.
  await field(page).fill("qqqqqqqq");
  await expect(said).toHaveText(
    "Nothing here is called or described by “qqqqqqqq”. Try a function's name, a word of what it does, an R or a Stata name, or a code.",
  );
  await expect(options(page)).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await expect(field(page)).not.toHaveAttribute("aria-activedescendant", /./);
});

test("the arrows move through the list, Enter opens the marked or the name as typed, Escape closes, and / goes to the field", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await field(page).fill("test");
  // (51 until the engine's help file has come, whose pages give two more by names of R.)
  await expect(options(page)).toHaveCount(53);
  const last = 52;
  const marked = () => list(page).locator('[aria-selected="true"]');
  await expect(marked()).toHaveCount(1);
  await expect(field(page)).toHaveAttribute("aria-activedescendant", "help-found-0");
  // Down through the list to its last, where it stays, each brought into view; then up to the
  // first, where it stays too.
  for (let at = 0; at < 2; at++) await page.keyboard.press("ArrowDown");
  await expect(marked()).toHaveCount(1);
  await expect(field(page)).toHaveAttribute("aria-activedescendant", "help-found-2");
  for (let at = 0; at < last; at++) await page.keyboard.press("ArrowDown");
  await expect(field(page)).toHaveAttribute("aria-activedescendant", `help-found-${last}`);
  await expect(options(page).nth(last)).toBeInViewport({ ratio: 1 });
  for (let at = 0; at <= last; at++) await page.keyboard.press("ArrowUp");
  await expect(field(page)).toHaveAttribute("aria-activedescendant", "help-found-0");
  await expect(options(page).first()).toBeInViewport({ ratio: 1 });
  // The cursor stays in the field throughout, and what was typed is as it was.
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue("test");
  // A key typed marks the first again.
  await page.keyboard.press("ArrowDown");
  await field(page).pressSequentially("_");
  await expect(field(page)).toHaveAttribute("aria-activedescendant", "help-found-0");
  await expect(field(page)).toHaveValue("test_");

  // Escape closes the list and keeps what was typed; a key opens it again.
  await field(page).fill("summ");
  await expect(list(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list(page)).toBeHidden();
  await expect(field(page)).toHaveValue("summ");
  await expect(page.getByTestId("help")).toBeVisible();
  await field(page).pressSequentially("a");
  await expect(list(page)).toBeVisible();
  // With none moved to, Enter opens the page of the name as typed, as the field always did.
  await field(page).fill("summary");
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("summary");
  await field(page).fill("w0201");
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("W0201");
  await field(page).fill("nosuchname");
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("nosuchname");
  await expect(page.getByTestId("help-page")).toContainText("no function or package is called");

  // The pointer marks what it rests on, and leaving the field closes the list.
  await field(page).fill("test");
  await options(page).nth(3).hover();
  await expect(options(page).nth(3)).toHaveAttribute("aria-selected", "true");
  // (A press on the page, beside the pane that holds the list.)
  await page
    .getByTestId("help")
    .locator(".page")
    .click({ position: { x: 6, y: 300 } });
  await expect(list(page)).toBeHidden();
  await expect(field(page)).not.toBeFocused();

  // `/` puts the cursor in the field, and is not typed into it; typed in the field it is a letter.
  await page.keyboard.press("/");
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue("test");
  await field(page).fill("");
  await field(page).pressSequentially("a/b");
  await expect(field(page)).toHaveValue("a/b");
  // From a button of the place too.
  await field(page).fill("");
  await bar(page).getByRole("button", { name: "Home" }).focus();
  await page.keyboard.press("/");
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue("");
});

test.describe("in a browser saving data", () => {
  // In a browser saving data: the app then fetches nothing of its own accord once it has
  // started (the Paper module is fetched ahead otherwise, release 0.4, step 19, held in
  // `paper-ahead.spec.ts`), so that whatever this test hears asked is its own subject's.
  // And with no keeper: it passes on what the page asks for, and WebKit then tells of the one
  // fetch twice, as the page's and as the keeper's. What is counted here is what the app asks.
  test.use({ saveData: true, serviceWorkers: "block" });

  test("no request leaves the page while one types and opens what was found", async ({
    page,
    press,
  }) => {
    await scratch(page, press);
    // (The keeper's own script, which the app asks for once when it has started and come to
    // rest, release 0.4, step 18, is no part of a search, and may fall here.)
    const asked: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname !== "/sw.js") asked.push(request.url());
    });
    for (const word of ["regression", "lm", "W02", "xtreg", "sumnary"]) {
      await field(page).fill("");
      await field(page).pressSequentially(word);
      await expect(list(page)).toBeVisible();
    }
    // Typing asked nothing of any server: what is found is found in the page.
    expect(asked).toEqual([]);
    // (`sumnary` is a slip of `summary`, and the first found is marked.)
    await page.keyboard.press("Enter");
    // The first found is one of the two functions `summary` names: its own page.
    await expect(title(page)).toHaveText("of a frame");
    // Opening it asks for nothing but the engine's own two files of this address, which a
    // browser saving data fetches when they are first wanted (release 0.5, step 4): the help
    // pages for the rest of a function's page, the sample datasets for the page's examples,
    // each once at most.
    const ofTheEngine = /\/assets\/zeff-(help|data)-0\.11\.0-[0-9a-f]{16}\.(txt|bin)$/;
    expect(asked.filter((url) => !ofTheEngine.test(url))).toEqual([]);
    expect(asked).toEqual([...new Set(asked)]);
  });
});

for (const theme of ["light", "dark"] as const) {
  test(`the list opens under the field and inside the window, is read as a combobox's, and keeps to the sizes and the contrast, in the ${theme} theme`, async ({
    page,
    press,
  }) => {
    await page.setViewportSize({ width: 1200, height: 700 });
    await scratch(page, press);
    if (theme === "dark") await press(page.getByRole("switch", { name: "Dark" }));
    const inside = async () => {
      // The list and its field, measured at one moment.
      const at = await index(page).evaluate((node) => {
        const box = node.querySelector(".found")!.getBoundingClientRect();
        const under = node.querySelector("input")!.getBoundingClientRect();
        return {
          left: box.left,
          right: box.right,
          top: box.top,
          bottom: box.bottom,
          place: node.getBoundingClientRect().bottom,
          wide: box.width,
          field: under.bottom,
          window: innerWidth,
          sideways: document.documentElement.scrollWidth - innerWidth,
        };
      });
      // Under the field, inside the window, wide enough to read, and nothing pushed sideways.
      expect(at.left).toBeGreaterThanOrEqual(0);
      expect(at.right).toBeLessThanOrEqual(at.window);
      expect(at.top).toBeGreaterThanOrEqual(at.field - 1);
      expect(at.bottom).toBeLessThanOrEqual(at.place);
      expect(at.wide).toBeGreaterThanOrEqual(300);
      expect(at.sideways).toBe(0);
    };
    // Many matches, the longest lines there are; then the same in a narrower window.
    await field(page).fill("test");
    await expect(preview(page).getByTestId("preview-example")).toBeVisible();
    await inside();
    // Read as a combobox with its list: the field names the list it controls and has a popup's
    // manners; each match is an option with its words.
    await expect(field(page)).toHaveAttribute("aria-controls", "help-found");
    await expect(field(page)).toHaveAttribute("aria-autocomplete", "list");
    await expect(list(page)).toHaveAttribute("id", "help-found");
    await expect(field(page)).toHaveAccessibleName(
      "Search Help: a function, a package, a dataset, a code, or an R or Stata name",
    );
    await page.keyboard.press("ArrowDown");
    expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(index(page).locator(".found"))).toEqual([]);
    await field(page).fill("lm");
    await expect(options(page)).toHaveCount(4);
    expect(await faintText(index(page).locator(".found"))).toEqual([]);
    await page.keyboard.press("ArrowDown");
    expect(await faintText(index(page).locator(".found"))).toEqual([]);
    await field(page).fill("xtreg");
    await expect(index(page).getByRole("status")).toBeVisible();
    expect(await faintText(index(page).locator(".found"))).toEqual([]);
    // The field's own words, where nothing is typed, and the front under it.
    await field(page).fill("");
    expect(await faintText(index(page))).toEqual([]);

    await page.setViewportSize({ width: 1000, height: 700 });
    await field(page).fill("test");
    await expect(preview(page).getByTestId("preview-example")).toBeVisible();
    await inside();
    // The list is closed once the field is left, and the front is as it was.
    await page.keyboard.press("Escape");
    await expect(list(page)).toBeHidden();
    await expect(page.getByTestId("help-start")).toBeVisible();
    // On a page the field ends the row, and its list opens under it there, inside the window.
    await field(page).fill("reg");
    await field(page).press("Enter");
    await expect(title(page)).toHaveText("reg");
    for (const width of [1200, 1000]) {
      await page.setViewportSize({ width, height: 700 });
      await field(page).fill("test");
      await expect(preview(page).getByTestId("preview-example")).toBeVisible();
      await inside();
      expect(await faintText(index(page).locator(".found"))).toEqual([]);
      await page.keyboard.press("Escape");
      const fits = await bar(page).evaluate((node) => node.scrollWidth <= node.clientWidth);
      expect(fits).toBe(true);
    }
  });
}

test("Return with no match moved to opens what was typed where that is a name, and otherwise the first match", async ({
  page,
  press,
}) => {
  // Release 0.2.4, step 13. Until 0.2.4, Return with no match marked always opened the page of
  // what was typed: for a name known from R or Stata that was the engine's sentence that it has
  // no such name, though the list under the field showed the function it had found.
  await scratch(page, press);
  const typed = async (text: string) => {
    await field(page).fill(text);
    await expect(options(page).first()).toBeVisible();
    await field(page).press("Enter");
  };
  // A name of R: the function it finds.
  await typed("lm");
  await expect(title(page)).toHaveText("reg");
  await expect(shown(page)).toContainText("Linear regression by least squares");
  // A name of Stata.
  await typed("ttest");
  await expect(title(page)).toHaveText("t_test");
  // A slip of one key in a name: the name meant.
  await typed("regg");
  await expect(title(page)).toHaveText("reg");
  // What was typed is a name: its own page, though other names begin with it. `plot` is a
  // package and two functions; `histogram` is two functions, and opens their chooser.
  await typed("histogram");
  await expect(title(page)).toHaveText("histogram");
  await expect(shown(page)).toContainText("histogram is two functions.");
  await typed("reg");
  await expect(title(page)).toHaveText("reg");
  // Nothing found: the engine's own sentence, as before.
  await field(page).fill("zzqqzz");
  await field(page).press("Enter");
  await expect(shown(page)).toContainText("no function or package is called");
});

test("a name the engine suggests in its sentence is a link to that name's page", async ({
  page,
}) => {
  // Release 0.2.4, step 13: the sentence said "did you mean" a name, and the name was not a link.
  await page.goto("/#/help/name/lm");
  await expect(shown(page)).toContainText("no function or package is called");
  await expect(shown(page)).toContainText("Did you mean");
  const meant = shown(page).getByRole("button", { name: "lp", exact: true });
  await expect(meant).toHaveAttribute("title", "Open the page of lp");
  // The name that was not found is said, not offered.
  await expect(shown(page).getByRole("button", { name: "lm", exact: true })).toHaveCount(0);
  await meant.click();
  await expect(title(page)).toHaveText("lp");
  await expect(shown(page)).not.toContainText("no function or package is called");
  // From the keyboard too.
  await page.goto("/#/help/name/regg");
  const other = shown(page).getByRole("button", { name: "reg", exact: true });
  await other.focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("reg");
});

test("the field stands under the title on the front and ends the row on a page, where it stays while the page is read", async ({
  page,
  press,
}) => {
  // Release 0.5, step 12 (open decision #387). From 0.3.1 to 0.4.1 the field stood at the top
  // of the index at the left (#245), and until 0.3.1 at the right end of the place's bar.
  await page.setViewportSize({ width: 1280, height: 600 });
  await scratch(page, press);
  await expect(bar(page).getByRole("combobox")).toHaveCount(0);
  await expect(field(page)).toBeVisible();
  await expect(field(page)).toHaveAttribute(
    "title",
    /an R or a Stata name, or a code\. \/ puts the cursor here$/,
  );
  // On the front: above every list.
  const top = async (of: Locator) => (await of.boundingBox())!.y;
  expect(await top(field(page))).toBeLessThan(await top(page.getByTestId("help-start")));
  // On a page: in the row, and still there with the page moved to its end.
  await field(page).fill("reg");
  await field(page).press("Enter");
  await expect(title(page)).toHaveText("reg");
  await expect(bar(page).getByRole("combobox")).toHaveCount(1);
  const before = await top(field(page));
  const pane = page.getByTestId("help").locator(".page");
  await pane.evaluate((node) => (node.scrollTop = node.scrollHeight));
  expect(await pane.evaluate((node) => node.scrollTop)).toBeGreaterThan(500);
  await expect(field(page)).toBeInViewport();
  expect(await top(field(page))).toBe(before);
  // And it answers there as it did: a name typed and found, from the end of the long page.
  await field(page).fill("ttest");
  await expect(options(page)).toHaveCount(1);
  await expect(options(page).first()).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("t_test");
});

test("/ and Help: search put the cursor in the field, on the front, on a page and from another place", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await bar(page).getByRole("button", { name: "Home" }).focus();
  await page.keyboard.press("/");
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue("");
  // On a page, where the field is in the row.
  await field(page).fill("reg");
  await field(page).press("Enter");
  await expect(title(page)).toHaveText("reg");
  await bar(page).getByRole("button", { name: "Home" }).focus();
  await page.keyboard.press("/");
  await expect(bar(page).getByRole("combobox")).toBeFocused();
  await expect(field(page)).toHaveValue("");
  // From ⌘K too, and from another place.
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Script" }),
  );
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("help search");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("help")).toBeVisible();
  await expect(field(page)).toBeFocused();
});

test("the kinds stand over the list with their counts, and each narrows the list to its own", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await field(page).fill("test");
  await expect(options(page)).toHaveCount(53);
  const counts = async () =>
    (await kinds(page).getByRole("button").allInnerTexts()).map((one) => {
      const [, words, count] = /^(.*?)\s*(\d+)$/.exec(one.replace(/\s+/g, " ").trim())!;
      return { words: words!, count: Number(count) };
    });
  // As words with their counts; those of the kinds add up to that of all, which is the list's.
  const [all, ...each] = await counts();
  expect([all!.words, ...each.map((one) => one.words)]).toEqual([
    "All",
    "Functions",
    "Methods",
    "Messages",
    "Language",
  ]);
  expect(each.reduce((sum, one) => sum + one.count, 0)).toBe(all!.count);
  await expect(options(page)).toHaveCount(all!.count);
  await expect(index(page).getByTestId("found-many")).toHaveText(`${all!.count} for test`);
  await expect(kind(page, "All")).toHaveAttribute("aria-pressed", "true");
  // Each narrows the list to its own; the cursor stays in the field, the first is marked.
  const said = {
    Functions: "function",
    Methods: "method",
    Messages: "message",
    Language: "language",
  };
  for (const { words, count } of each) {
    await press(kind(page, words));
    await expect(kind(page, words)).toHaveAttribute("aria-pressed", "true");
    await expect(options(page)).toHaveCount(count);
    const read = await Promise.all((await options(page).all()).map(reads));
    const word = said[words as keyof typeof said];
    expect(read.filter((one) => !one.includes(` ${word} `))).toEqual([]);
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveAttribute("aria-activedescendant", "help-found-0");
  }
  // The kind holds while something of it is found, and gives way to all where nothing is.
  await press(kind(page, "Messages"));
  await field(page).fill("missing");
  await expect(kind(page, "Messages")).toHaveAttribute("aria-pressed", "true");
  await field(page).fill("lm");
  await expect(kind(page, "All")).toHaveAttribute("aria-pressed", "true");
  await expect(kind(page, "Messages")).toBeDisabled();
  await expect(kind(page, "Messages")).toHaveAttribute("title", "Nothing of this kind was found");
  await expect(options(page)).toHaveCount(4);
  // The app's own pages have a word of their own where one of them is found.
  await expect(kind(page, "Using Zemp Lite")).toHaveCount(0);
  await field(page).fill("finding help");
  await press(kind(page, "Using Zemp Lite"));
  expect(await reads(options(page).first())).toMatch(/^Finding help page Search by a name/);
  // From the keyboard: the kinds follow the field, and Escape there closes the panel and
  // gives the cursor back.
  await field(page).fill("test");
  await kind(page, "Methods").focus();
  await page.keyboard.press("Enter");
  await expect(kind(page, "Methods")).toHaveAttribute("aria-pressed", "true");
  await expect(field(page)).toBeFocused();
  await kind(page, "All").focus();
  await page.keyboard.press("Escape");
  await expect(list(page)).toBeHidden();
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue("test");
  // A press on the field opens the panel again. Return opens what is marked in the list as it
  // is narrowed, though what was typed is also the name of two functions.
  await press(field(page));
  await expect(list(page)).toBeVisible();
  await press(kind(page, "Methods"));
  await field(page).fill("histogram");
  await expect(preview(page).getByTestId("preview-name")).toHaveText("Histograms and densities");
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("Histograms and densities");
});

test("a message is found by its code, and the preview gives its meaning, its fix and its example", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await field(page).fill("W0201");
  await expect(options(page)).toHaveCount(1);
  await expect(preview(page).getByTestId("preview-name")).toHaveText("W0201");
  await expect(preview(page).getByTestId("preview-what")).toHaveText("A warning");
  await expect(preview(page).getByTestId("preview-does")).toHaveText(
    "missing values skipped by a statistic",
  );
  await expect(preview(page).getByRole("heading", { level: 5 })).toHaveText([
    "Meaning",
    "Fix",
    "Example",
  ]);
  await expect(preview(page).getByTestId("preview-example")).toHaveText("wages.mean(hours)");
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("W0201");
});

test("the preview follows the match marked, and shows the functions of one name side by side until one is chosen", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const name = preview(page).getByTestId("preview-name");
  const example = preview(page).getByTestId("preview-example");
  // A function: its one line, its usage and its first example, with no control among them.
  await field(page).fill("lm");
  await expect(name).toHaveText("reg");
  await expect(preview(page).getByTestId("preview-what")).toHaveText(
    "A function of the package regress",
  );
  await expect(preview(page).getByTestId("preview-usage")).toContainText("data.reg(formula");
  await expect(example).toContainText("wages.reg(log(wage)");
  await expect(preview(page).getByRole("button")).toHaveCount(0);
  // By the arrows, and by the pointer.
  await page.keyboard.press("ArrowDown");
  await expect(name).toHaveText("summary");
  await options(page).nth(2).hover();
  await expect(name).toHaveText("anova");
  await expect(example).toContainText("anova(");
  // A method: its call in the list, its topic and its example in the preview.
  await field(page).fill("logit");
  expect(await reads(options(page).nth(1))).toBe("Logit model method glm(y ~ x, family: binomial)");
  await page.keyboard.press("ArrowDown");
  await expect(name).toHaveText("Logit model");
  await expect(preview(page).getByTestId("preview-what")).toHaveText(/^A method, of the topic /);
  await expect(example).toBeVisible();
  // A name of two functions: both, and none is marked; ↓ chooses the first, ↑ goes back.
  await field(page).fill("histogram");
  await expect(preview(page)).toHaveAttribute("data-shows", "several");
  await expect(preview(page).getByRole("heading", { level: 5 })).toHaveText([
    "of a plot",
    "of a frame",
  ]);
  await expect(field(page)).not.toHaveAttribute("aria-activedescendant", /./);
  await page.keyboard.press("ArrowDown");
  await expect(preview(page).getByRole("heading", { level: 4 })).toHaveText("histogram of a frame");
  await expect(field(page)).toHaveAttribute("aria-activedescendant", "help-found-0");
  await page.keyboard.press("ArrowUp");
  await expect(preview(page)).toHaveAttribute("data-shows", "several");
});

test("⌘Return copies the example of the match marked, and says so", async ({
  page,
  press,
  context,
  browserName,
}) => {
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  }
  await scratch(page, press);
  const said = index(page).getByTestId("found-said");
  await field(page).fill("logit");
  for (let at = 0; at < 3; at++) await page.keyboard.press("ArrowDown");
  await expect(preview(page).getByTestId("preview-example")).toContainText("wages.glm(");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(said).toHaveText("Copied the example of glm.");
  // The panel stays, and what was copied is the statements and not what they print.
  await expect(list(page)).toBeVisible();
  if (browserName === "chromium") {
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "let wages = dataset(wages)\nwages.glm(union ~ educ + exper + female, family: binomial)",
    );
  }
  // What was said goes with the match it was said of.
  await page.keyboard.press("ArrowUp");
  await expect(said).toHaveText("");
  // What has no example to copy says so: a page of the app, and a name of two functions.
  await field(page).fill("finding help");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(said).toHaveText("Finding help has no example to copy.");
  await field(page).fill("histogram");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(said).toHaveText(
    "histogram is several functions: choose one with ↓ to copy its example.",
  );
});

test("a pointer at rest where the panel opens chooses nothing: Return opens the first match", async ({
  page,
  press,
}) => {
  // Found by GitHub's check of 30 December 2026, in WebKit: a browser tells what newly lies
  // under a pointer at rest of a move that was none, the row there was taken as chosen, and
  // `reg` with Return opened another page.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    addEventListener(
      "pointermove",
      (event) => ((window as unknown as { zempLast: PointerEvent }).zempLast = event),
      true,
    );
    // GitHub's WebKit gives every move one and the same place on the screen, so nothing may
    // be read from that place: here no browser gives one (its checks of 31 December 2026).
    for (const of of ["screenX", "screenY"])
      Object.defineProperty(MouseEvent.prototype, of, { get: () => 0 });
  });
  await scratch(page, press);
  await field(page).fill("reg");
  await field(page).press("Enter");
  await expect(title(page)).toHaveText("reg");
  // The pointer is moved to where the fourth match will be, and rests there.
  await field(page).fill("test");
  const fourth = (await options(page).nth(3).boundingBox())!;
  await field(page).press("Escape");
  await field(page).fill("");
  const at = { x: fourth.x + fourth.width / 2, y: fourth.y + fourth.height / 2 };
  await page.mouse.move(at.x - 40, at.y);
  await page.mouse.move(at.x, at.y);
  await field(page).pressSequentially("test");
  await expect(options(page).nth(3)).toBeVisible();
  // The browser's own word of a move, where it gives one, has the time to come; and one is
  // given here for certain, at the place the pointer already has.
  await page.waitForTimeout(400);
  await options(page)
    .nth(3)
    .evaluate((row) => {
      const { clientX, clientY } = (window as unknown as { zempLast: PointerEvent }).zempLast;
      row.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX, clientY }));
    });
  await expect(field(page)).toHaveAttribute("aria-activedescendant", "help-found-0");
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("test");
  // A pointer that does move chooses, as before.
  await field(page).fill("test");
  await page.mouse.move(at.x + 6, at.y + 2);
  await expect(options(page).nth(3)).toHaveAttribute("aria-selected", "true");
});
