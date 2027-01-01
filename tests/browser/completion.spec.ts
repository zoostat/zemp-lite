// The list of completions: when it opens, what it offers, and in what order (release 0.3.2,
// step 6; open decision #262; release 0.5, step 38; open decision #404). It opens after one
// letter of a name, at once after a dot and after an argument that has a fixed list of values,
// and on ⌃Space; never by itself after a bracket, a comma or a space. At the start of a statement the
// script's own names come first, then `dataset`, `import` and `frame`, then the rest; after
// `x.` only what may follow a value of the type of `x`, the methods the script already calls
// first; inside a call the frame's variables, then the call's argument names; for a fixed
// list its values. Names beginning with what was typed come before names whose words begin
// so (`ft` finds `fisher_test`), then names used recently, then A to Z. Every name is the
// engine's own, asked of it in the browser.
import type { Locator, Page } from "@playwright/test";
import { editor, expect, scriptText, test, write, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

const list = (page: Page) => page.locator(".cm-tooltip-autocomplete");
const names = (page: Page) => list(page).locator(".cm-completionLabel");

/** The names the list shows, once it is open. */
async function shown(page: Page): Promise<string[]> {
  await expect(list(page)).toBeVisible();
  return names(page).allTextContents();
}

/** The list is not open, and does not open in the time it takes to. */
async function closed(page: Page): Promise<void> {
  await page.waitForTimeout(700);
  await expect(list(page)).toHaveCount(0);
}

/** The cursor on a new, empty line at the end of the script. */
async function newLine(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.press("Enter");
}

/** The line the cursor is on, emptied. */
async function emptyLine(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  // (A letter first, so that there is something on the line to take away: Backspace on an
  // empty line would take the line itself.)
  await page.keyboard.type("x");
  await page.keyboard.press("End");
  await page.keyboard.press("Shift+Home");
  await page.keyboard.press("Backspace");
}

/**
 * Return, pressed as a person presses it: the list takes no key in its first moments, so that
 * a key meant for the script is not taken by a list that has just opened.
 */
async function take(page: Page): Promise<void> {
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
}

const lastLine = async (page: Page): Promise<string> => {
  const lines = (await scriptText(page)).split("\n");
  return lines[lines.length - 1] ?? "";
};

const sorted = (all: string[]): string[] => [...all].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

/** A script of the reader's own: two names bound, and `reg` and `report` called. */
const OWN =
  "let recent = dataset(wages).where(year >= 2019)\nlet m = recent.reg(wage ~ educ)\nreport([m])";

test("the list opens after one letter of a name, and finds a name by its words' first letters", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(page, OWN);
  await newLine(page);
  // One letter: every name that begins so, or has a word that does, those first.
  await page.keyboard.type("f");
  expect(await shown(page)).toContain("fisher_test");
  // A second narrows it: every name that begins so, and no other.
  await page.keyboard.type("i");
  const found = await shown(page);
  expect(found.length).toBeGreaterThan(3);
  expect(found).toContain("fisher_test");
  expect(found).toContain("filter");
  for (const name of found) expect(name.startsWith("fi"), name).toBe(true);
  expect(found).toEqual(sorted(found));
  // A third letter narrows it, with no list between the two.
  await page.keyboard.type("s");
  await expect(names(page).first()).toHaveText("fisher_test");
  // Deleted back to nothing, the list goes, as it would not have opened.
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(list(page)).toBeVisible();
  await page.keyboard.press("Backspace");
  await closed(page);
  // `ft` begins no name: it finds `fisher_test` by its two words.
  await emptyLine(page);
  await page.keyboard.type("ft");
  await expect(names(page)).toHaveText(["fisher_test"]);
  // A number being written, a name being made, and a word that names nothing open nothing.
  await emptyLine(page);
  await page.keyboard.type("let r");
  await closed(page);
  await emptyLine(page);
  await page.keyboard.type("let ok = true");
  await closed(page);
  await emptyLine(page);
  await page.keyboard.type("1234");
  await closed(page);
});

test("at the start of a statement the script's own names come first, then dataset, import and frame, then the rest", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(page, OWN);
  await newLine(page);
  // `re`: the binding, the two functions the script calls, the others from A to Z, and last
  // the template found by its word.
  await page.keyboard.type("re");
  const found = await shown(page);
  expect(found.slice(0, 3)).toEqual(["recent", "reg", "report"]);
  expect(found[found.length - 1]).toBe("regression table");
  const others = found.slice(3, -1);
  expect(others.length).toBeGreaterThan(3);
  expect(others).toEqual(sorted(others));
  for (const name of others) expect(name.startsWith("re"), name).toBe(true);
  expect(others).toContain("recode");
  // ⌃Space on an empty line: everything that may begin a statement, in that order.
  await emptyLine(page);
  await closed(page);
  await page.keyboard.press("Control+Space");
  const all = await shown(page);
  expect(all.slice(0, 5)).toEqual(["m", "recent", "dataset", "import", "frame"]);
  // Then the functions the script calls, and the rest.
  expect(all.slice(5, 8)).toEqual(["reg", "report", "where"]);
  // One letter: `dataset` before the other functions that begin so.
  await emptyLine(page);
  await page.keyboard.type("d");
  const begun = await shown(page);
  expect(begun[0]).toBe("dataset");
  for (const name of begun.filter((one) => !one.includes(" "))) {
    expect(name.startsWith("d"), name).toBe(true);
  }
});

test("after a frame's name and a dot only a frame's methods are offered, in the tests' own project and in a new one", async ({
  page,
  press,
}) => {
  // The owner's case (open decision #262): in the tests' own project `wages.s` offered `scale`,
  // `scale_x` and `scale_y`, which are methods of a plot.
  await scratch(page, press);
  const OF_A_PLOT = ["scale", "scale_x", "scale_y", "step", "theme", "facet"];
  await newLine(page);
  // At once after the dot: the methods the script already calls, then the rest from A to Z.
  await page.keyboard.type("wages.");
  const methods = await shown(page);
  const called = ["add", "histogram", "plot", "reg", "scatter", "summary", "where"];
  expect(methods.slice(0, called.length)).toEqual(called);
  const rest = methods.slice(called.length);
  expect(rest).toEqual(sorted(rest));
  for (const name of OF_A_PLOT) expect(methods, name).not.toContain(name);
  // After `s`: those that begin so, the two the script calls first.
  await page.keyboard.type("s");
  await expect(names(page)).toHaveText([
    "scatter",
    "summary",
    "sample",
    "save",
    "sd",
    "select",
    "shapiro_test",
    "skewness",
    "sort",
    "suggest_kinds",
    "sum",
  ]);
  // On the script's first line, above the statement that binds `wages`, where the engine
  // cannot say what `wages` is: the same methods, read where the script has bound it.
  await emptyLine(page);
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("1");
  await page.keyboard.type("wages.s");
  const above = await shown(page);
  expect(sorted(above)).toEqual(
    sorted([
      "scatter",
      "summary",
      "sample",
      "save",
      "sd",
      "select",
      "shapiro_test",
      "skewness",
      "sort",
      "suggest_kinds",
      "sum",
    ]),
  );
  // A name of another type is offered that type's methods: a fitted model's, and a plot's.
  await emptyLine(page);
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("m1.");
  const ofAFit = await shown(page);
  expect(ofAFit).toContain("coef");
  expect(ofAFit).toContain("residuals");
  expect(ofAFit).not.toContain("where");
  await emptyLine(page);
  await page.keyboard.type("shape.sc");
  await expect(names(page)).toHaveText(["scale", "scale_x", "scale_y"]);

  // A new project, and a frame bound by another name.
  await page.keyboard.press("Escape");
  await page.goto("/");
  await press(page.getByRole("button", { name: /^New project/ }));
  await page.getByLabel("The name of the new project").fill("Completion");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, "let d = dataset(wages)");
  await newLine(page);
  await page.keyboard.type("d.s");
  // Nothing is called in this script: from A to Z.
  await expect(names(page)).toHaveText([
    "sample",
    "save",
    "scatter",
    "sd",
    "select",
    "shapiro_test",
    "skewness",
    "sort",
    "suggest_kinds",
    "sum",
    "summary",
  ]);
});

test("inside a call the frame's variables come first, then the argument names; after `se:` the values the engine has", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await newLine(page);
  // Inside the brackets nothing opens by itself; on ⌃Space, the variables in the frame's
  // order, then the arguments, and nothing else.
  await page.keyboard.type("wages.reg(");
  await closed(page);
  await page.keyboard.press("Control+Space");
  await expect(names(page)).toHaveText([
    "worker",
    "year",
    "wage",
    "educ",
    "exper",
    "age",
    "hours",
    "union",
    "female",
    "industry",
    "firm",
    "lwage",
    "exper2",
    "formula",
    "fe",
    "se",
    "cluster",
    "weights",
    "weight_type",
    "level",
  ]);
  // On in the formula it waits for a letter, then finds the variables.
  await page.keyboard.type("lwage ~ ");
  await closed(page);
  await page.keyboard.type("e");
  expect((await shown(page)).slice(0, 2)).toEqual(["educ", "exper"]);
  await page.keyboard.type("d");
  await expect(names(page).first()).toHaveText("educ");
  await page.keyboard.press("Escape");
  // After the comma and the space nothing opens by itself; on ⌃Space, the variables and the
  // arguments not yet given.
  await page.keyboard.type("uc, ");
  await closed(page);
  await page.keyboard.press("Control+Space");
  const next = await shown(page);
  expect(next.slice(0, 2)).toEqual(["worker", "year"]);
  expect(next).toContain("se");
  expect(next).not.toContain("formula");
  // After `se:` the four kinds of standard error of this engine, and no other.
  await page.keyboard.type("se:");
  await expect(names(page)).toHaveText(["classical", "robust", "hc2", "hc3"]);
  await page.keyboard.type(" ");
  await expect(names(page)).toHaveText(["classical", "robust", "hc2", "hc3"]);
  await page.keyboard.type("r");
  await expect(names(page)).toHaveText(["robust"]);
  await take(page);
  await expect.poll(() => lastLine(page)).toBe("wages.reg(lwage ~ educ, se: robust)");
  // Inside `dataset(` the datasets shipped with the engine.
  await emptyLine(page);
  await page.keyboard.type("dataset(");
  await closed(page);
  await page.keyboard.press("Control+Space");
  await expect(names(page)).toHaveText(["engagement", "firms", "sleep", "staff", "wages"]);
});

test.describe("in a browser saving data", () => {
  // In a browser saving data: the app then fetches nothing of its own accord once it has
  // started (the Paper module is fetched ahead otherwise, release 0.4, step 19, held in
  // `paper-ahead.spec.ts`), so that whatever this test hears asked is its own subject's.
  test.use({ saveData: true });

  test("a name taken replaces the whole word, comes first the next time, and nothing is asked outside the page", async ({
    page,
    press,
  }) => {
    await scratch(page, press);
    await newLine(page);
    // From here on, nothing is fetched: the names are the engine's, which is in the browser.
    // (The keeper's own script, which the app asks for once when it has started and come to
    // rest, release 0.4, step 18, is no part of completing a name, and may fall here.)
    const fetched: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname !== "/sw.js") fetched.push(request.url());
    });
    // Asked for in the middle of a word, the list is of the place; the name taken replaces
    // the word whole, with its letters after the cursor.
    await page.keyboard.type("wages.xx");
    await page.keyboard.press("Escape");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Control+Space");
    await expect(names(page).first()).toHaveText("add");
    await page.keyboard.type("sk");
    // (`suggest_kinds`, a method from Zeff 0.11.0, is found by the first letters of its words.)
    await expect(names(page)).toHaveText(["skewness", "suggest_kinds"]);
    await take(page);
    await expect.poll(() => lastLine(page)).toBe("wages.skewness()");
    await expect(list(page)).toHaveCount(0);
    // Taken once, it comes before the methods the script calls and the others.
    await emptyLine(page);
    await page.keyboard.type("wages.s");
    await expect(names(page).first()).toHaveText("skewness");
    expect((await shown(page)).slice(1, 3)).toEqual(["scatter", "summary"]);
    // The arrows move the mark, and Return takes the row that is marked.
    await page.keyboard.type("a");
    await expect(names(page)).toHaveText(["sample", "save"]);
    // (The arrow is pressed as a person presses it, a moment after the list is drawn, and the
    // mark is seen on the second row before Return is pressed: on GitHub's WebKit the arrow
    // pressed at once fell in the list's first moments, in which it takes no key.)
    await page.waitForTimeout(200);
    await page.keyboard.press("ArrowDown");
    await expect(list(page).getByRole("option").nth(1)).toHaveAttribute("aria-selected", "true");
    await take(page);
    await expect.poll(() => lastLine(page)).toBe("wages.save()");
    expect(fetched).toEqual([]);
  });
});
