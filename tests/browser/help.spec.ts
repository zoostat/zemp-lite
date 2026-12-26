// Help (open decisions #74, #203 and #211; release 0.2.1, steps 8 and 10b; release 0.2.3): a
// place of its own, with the engine's page in the middle, set in type, and at its right the
// page's sections (**On this page**; at its left as **Outline**, until 0.2.3); opened by F1 on
// a name, by Explain in what a run said, by a name or a code in the page itself, and by its
// own field; and `:help` in the console line. Every word of every page is the engine's.
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { cursorTo, expect, test, write, useExample, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
const file = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

async function scratch(page: Page, press: (target: ReturnType<Page["locator"]>) => Promise<void>) {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
}

/** Put the cursor at a column of a line of the script (both counted from 1). */
async function cursorAt(page: Page, line: number, column: number) {
  await cursorTo(page, line);
  for (let at = 1; at < column; at++) await page.keyboard.press("ArrowRight");
}

/**
 * The words of a page, in order, without what the type takes the place of: the backticks of
 * code and the asterisks of a title, the print's marks; the dash of the first line, the dots
 * between the facts (and the one after a name that says which function of the name it is,
 * which the page sets against the name) and the hyphen of a list's item; the full stop,
 * comma, colon or bracket at a word's edge, which a label or a list of links does without;
 * and the capitals of a heading, which is set in sentence case.
 */
const wordsOf = (text: string) =>
  text
    .replaceAll("`", "")
    .split(/\s+/)
    .map((word) => word.replace(/^[.,:;()*·]+|[.,:;()*·]+$/g, "").toLowerCase())
    .filter((word) => word !== "" && !/^[—·-]$/.test(word));

/** The print's mark of a description shared with other functions, at a line's right edge. */
const SHARED = /\s{2,}\(shared\)$/gm;

/** The words of a page as the engine prints it, and how many descriptions it marks as shared. */
const printed = (text: string) => ({
  words: wordsOf(text.replace(SHARED, "")),
  shared: (text.match(SHARED) ?? []).length,
});

/**
 * The words the Help place shows, as a reader sees them, and how many descriptions it marks
 * as shared: the mark stands by the argument's name, where the print has it at the line's end.
 */
const shown = async (page: Page) => {
  // The examples of the page are run as it opens (release 0.3, step 9): the words read are
  // those that stand once each shows what this engine gave, which are the print's own.
  await expect(
    page.getByTestId("example-status").filter({ hasText: /^(waiting to run|running…)$/ }),
  ).toHaveCount(0);
  return page.getByTestId("help-page").evaluate((node) => {
    const marks = [...node.querySelectorAll<HTMLElement>(".shared")];
    // The buttons under an example and the line beside them (`.own`) are the app's, and not
    // among the print's words. What a title says of which function of its name the page is
    // of ("· of a frame", #215) is the engine's from Zeff 0.10.0, in the print's first line.
    const which = [...node.querySelectorAll<HTMLElement>(".own")];
    for (const mark of [...marks, ...which]) mark.style.display = "none";
    const text = (node as HTMLElement).innerText;
    for (const mark of [...marks, ...which]) mark.style.display = "";
    return { text, shared: marks.length };
  });
};

/** Hold the page shown to a page as the engine prints it: the same words, in the same order. */
async function holdsPrint(page: Page, print: string) {
  const seen = await shown(page);
  expect({ words: wordsOf(seen.text), shared: seen.shared }).toEqual(printed(print));
}

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) => page.getByRole("toolbar", { name: "Help: its panes and its controls" });
const topics = (page: Page) =>
  page
    .getByRole("complementary", { name: "Help: the left pane" })
    .getByRole("region", { name: "Topics" });
/** The pane at the right, On this page (it held the related functions until 0.2.3). */
const onThisPage = (page: Page) => page.getByRole("navigation", { name: "On this page" });
/** The sections of the page open, in that pane (in the Outline pane at the left, until 0.2.3). */
const outline = (page: Page) => onThisPage(page).getByRole("list");

test("F1 on a function's name opens the Help place at its page, every word the engine's", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(page, "let w = dataset(wages)\nw.summary([wage])\n");
  await expect(page.getByTestId("help")).toHaveCount(0);
  await cursorAt(page, 2, 4);
  await page.keyboard.press("F1");
  const help = page.getByTestId("help");
  await expect(help).toBeVisible();
  // Help is a place, the one shown now; the script's place is a press of the top bar away.
  await expect(places(page).getByRole("button", { name: "Help" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // `summary` names two functions (#215): the call is on a frame, so the page is that one's,
  // as the engine's hover has it, and its title says so.
  await expect(help.getByTestId("help-title")).toHaveText("of a frame");
  const shownPage = page.getByTestId("help-page");
  await expect(shownPage.getByRole("heading", { level: 3 })).toHaveText(/^summary\s*· of a frame$/);
  // The page is the engine's, word for word and in its order, however the place sets it:
  // what the released `zeff help summary of a frame` prints (Zeff 0.11.0), whole, its first
  // line saying which of the two it is.
  const print = file("tests/scripts/help-summary-of-a-frame.txt");
  expect(print.split("\n")[0]).toMatch(/^summary of a frame: Table of N, missing, mean, /);
  await holdsPrint(page, print);
  await expect(shownPage.getByRole("heading", { level: 3 })).toHaveCount(1);
  await expect(shownPage.getByRole("heading", { level: 4, name: "Usage" })).toHaveCount(1);
  await press(places(page).getByRole("button", { name: "Script" }));
  await expect(help).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "The script", exact: true })).toBeVisible();
  // Back in Help, the page is still the one that was open.
  await press(places(page).getByRole("button", { name: "Help" }));
  await expect(help.getByTestId("help-title")).toHaveText("of a frame");
});

test("the Help place has the page's outline at its left, each section gone to and marked", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Help" }));
  // With no page asked for, Help is on Home, the landing page, whose parts are its panels:
  // the pane at the right lists them; the Topics pane holds the packages and the codes
  // (`help-home.spec.ts`, `help-topics.spec.ts`).
  await expect(page.getByTestId("help-page").getByRole("heading", { level: 3 })).toHaveText("Help");
  await expect(outline(page).getByRole("button")).toHaveText([
    "Zeff",
    "Zemp Lite",
    "Methods",
    "The language",
    "Packages",
    "Errors and warnings",
    "Using Zemp Lite",
  ]);
  // Topics' sections are closed when Help is first opened (#220, item 8); unfolded, Packages
  // lists the packages.
  await press(
    topics(page)
      .getByRole("heading", { level: 3 })
      .getByRole("button", { name: /Packages/ }),
  );
  await expect(
    topics(page).getByRole("list", { name: "Packages" }).getByRole("button").first(),
  ).toHaveText(/^core\s*75$/);
  const field = page.getByRole("combobox", { name: /^Search Help/ });
  await field.fill("summary");
  await field.press("Enter");
  await expect(page.getByTestId("help-title")).toHaveText("summary");
  // `summary` is a function of a frame and of a result (#215): the bare name is the chooser
  // of the two, which has no sections; each has a page of its own, with its own sections alone.
  await expect(onThisPage(page)).toHaveCount(0);
  await press(page.getByTestId("help-page").getByRole("button", { name: "summary · of a frame" }));
  await expect(page.getByTestId("help-title")).toHaveText("of a frame");
  const entries = outline(page).getByRole("button");
  // The page of a frame's `summary` is in the fuller form from Zeff 0.9.0.
  await expect(entries).toHaveText([
    "In brief",
    "Usage",
    "Description",
    "Arguments",
    "Value",
    "Missing values",
    "Details",
    "Warnings and notes",
    "A common mistake",
    "Coming from R or Stata",
    "Related tasks",
    "Accuracy",
    "References",
    "See also",
    "Examples",
  ]);
  // A section gone to stands at the top of the page's own pane, and is the one marked. (A
  // part of the page is known by the line it begins at in the engine's print, counted from 0.)
  const examples = entries.nth(14);
  await press(examples);
  await expect(examples).toHaveAttribute("aria-current", "location");
  const begins = file("tests/scripts/help-summary-of-a-frame.txt").split("\n").indexOf("EXAMPLES");
  expect(begins).toBeGreaterThan(0);
  await expect
    .poll(async () => {
      const pane = (await page.getByTestId("help").locator(".page").boundingBox())!;
      const part = (await page
        .getByTestId("help-page")
        .locator(`[data-line="${begins}"]`)
        .boundingBox())!;
      return Math.round(part.y - pane.y);
    })
    .toBeLessThan(30);
  await expect(outline(page).locator('[aria-current="location"]')).toHaveCount(1);
  // The list is a part of the page from 0.2.4 (open decision #220, item 7): it has no link in
  // the bar, no pane and no × of its own, and is always there beside the page's text.
  await expect(bar(page).getByRole("button", { name: "On this page", exact: true })).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "Help: the right pane" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Close On this page" })).toHaveCount(0);
  await expect(onThisPage(page)).toBeVisible();
  // Topics, at the left, is as it was, and holds none of the page's sections.
  await expect(topics(page)).toBeVisible();
  await expect(topics(page).getByRole("navigation", { name: "On this page" })).toHaveCount(0);
});

test("the related functions are the links of the page's own See also, and there is no pane of them", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Help" }));
  const field = page.getByRole("combobox", { name: /^Search Help/ });
  await field.fill("summary");
  await field.press("Enter");
  await expect(page.getByTestId("help-title")).toHaveText("summary");
  // No pane and no link of the bar is called Related functions, and no command of ⌘K.
  await expect(page.getByText("Related functions")).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("related");
  await expect(page.getByRole("dialog", { name: "Commands" }).getByRole("option")).toHaveCount(0);
  await page.keyboard.press("Escape");
  // Those the page names under See also are links of the page, in its order: `summary` is two
  // functions, and each of its two pages has its own.
  const also = page
    .getByTestId("help-page")
    .getByRole("region", { name: "See also" })
    .getByRole("button");
  const chosen = (which: string) =>
    page.getByTestId("help-page").getByRole("button", { name: `summary · ${which}` });
  await press(chosen("of a frame"));
  await expect(also).toHaveText(["mean", "sd", "describe"]);
  await press(bar(page).getByRole("button", { name: "Back" }));
  await press(chosen("of a result"));
  await expect(also).toHaveText(["estimates", "export", "reg"]);
  // One opened: its page, its own sections at the right and its own See also.
  await press(also.nth(2));
  await expect(page.getByTestId("help-title")).toHaveText("reg");
  await expect(page.getByTestId("help-page").getByRole("heading", { level: 3 })).toHaveText("reg");
  await expect(page.getByTestId("help-page")).toContainText(
    "Linear regression by least squares, with fixed effects",
  );
  await expect(outline(page).getByRole("button").first()).toHaveText("In brief");
  await expect(outline(page).getByRole("button").nth(1)).toHaveText("Usage");
  // A name the engine has no page for shows what the engine says, and has no sections.
  await field.fill("nosuch");
  await field.press("Enter");
  await expect(page.getByTestId("help-title")).toHaveText("nosuch");
  await expect(page.getByTestId("help-page")).toContainText("nosuch");
  await expect(onThisPage(page)).toHaveCount(0);
});

test("a code's explained page opens in the Help place from what the run said, and from the field", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  // (What the run said is opened from ⌘K, from release 0.3.2.)
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("what the run said");
  await page.keyboard.press("Enter");
  await press(
    page.getByTestId("run-said").locator("li.warning").getByRole("button", { name: "Explain" }),
  );
  const help = page.getByTestId("help");
  await expect(help.getByTestId("help-title")).toHaveText("W0201");
  // From what the run said too, the page leads back to the statement the warning stood under.
  await expect(help.getByTestId("help-raised")).toHaveText(
    /^Back to line \d+ of main\.zeff, where the run said W0201\.$/,
  );
  await holdsPrint(page, file("tests/scripts/explain-W0201.txt"));
  await expect(outline(page).getByRole("button")).toHaveText([
    "Meaning",
    "Common causes",
    "Example",
    "Fix",
  ]);
  // A code typed in the field opens its page too.
  const field = page.getByRole("combobox", { name: /^Search Help/ });
  await field.fill("summary");
  await field.press("Enter");
  await expect(help.getByTestId("help-title")).toHaveText("summary");
  await field.fill("W0201");
  await field.press("Enter");
  await expect(help.getByTestId("help-title")).toHaveText("W0201");
  await expect(help.getByTestId("help-page")).toContainText(
    "missing values skipped by a statistic",
  );
});

test("a page of every kind of part is set in type, and every word of it is the engine's", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Help" }));
  const field = page.getByRole("combobox", { name: /^Search Help/ });
  await field.fill("add");
  await field.press("Enter");
  await expect(page.getByTestId("help-title")).toHaveText("add");
  const formatted = page.getByTestId("help-page");
  await holdsPrint(page, file("tests/scripts/help-add.txt"));
  // The name is the title, what it does stands under it, and its facts are a list of labels.
  await expect(formatted.getByRole("heading", { level: 3 })).toHaveText("add");
  await expect(
    formatted.getByRole("list", { name: "Facts of add" }).getByRole("listitem"),
  ).toHaveText(["data", "tier 1", "since 0.2.0", "1.0", "exact"]);
  // Headings are headings, in sentence case, a name in one keeping its capitals.
  await expect(formatted.getByRole("heading", { level: 4 })).toHaveText([
    "In brief",
    "Usage",
    "Description",
    "Arguments",
    "Value",
    "Missing values",
    "Details",
    "Warnings and notes",
    "A common mistake",
    "Coming from R or Stata",
    "Related tasks",
    "Accuracy",
    "See also",
    "Examples",
  ]);
  await expect(formatted.getByRole("heading", { level: 5 })).toHaveText([
    "What a definition may contain",
    "Replacing a variable",
  ]);
  // An argument with its type and whether its description is shared; the codes in a table,
  // each by its kind; R and Stata in a table of three columns; a list in the prose.
  const by = formatted.locator("dl.arguments dt").nth(1);
  await expect(by.locator("code")).toHaveText(["by:", "Vars"]);
  await expect(by).toContainText("shared");
  const codes = formatted.locator("table.codes");
  await expect(codes.locator("th")).toHaveText([
    "Note",
    "Note",
    "W0102",
    "Z0101",
    "Z0217",
    "Z0219",
    "Z0401",
  ]);
  // Two notes from Zeff 0.9.0: the second, of `len` of a text variable, names `n_chars`.
  await expect(codes.locator(".badge.note")).toHaveCount(2);
  await expect(codes.locator("button.badge.warning")).toHaveCount(1);
  await expect(codes.locator("button.badge.error")).toHaveCount(4);
  await expect(formatted.getByRole("columnheader")).toHaveText(["Zeff", "R", "Stata"]);
  await expect(formatted.locator("table.compare tbody tr")).toHaveCount(3);
  await expect(formatted.locator("ul.list").first().getByRole("listitem")).toHaveCount(3);
  // The usage and what an example typed are code in the editor's colours; what an example
  // printed is as printed, in a block that scrolls and is reached by the Tab key, by its name.
  // An example is a group of its own, with its statements, its buttons and what it printed
  // (release 0.3, step 9).
  await expect(formatted.locator("pre.usage").getByTestId("code").locator(".function")).toHaveText(
    "add",
  );
  const one = formatted
    .getByRole("group", { name: "Example", exact: true })
    .filter({ hasText: "let wages = dataset(wages)" })
    .first();
  await expect(one.locator(".prompt").first()).toHaveText("> ");
  await expect(one.getByTestId("code").first()).toHaveText("let wages = dataset(wages)");
  const printedBlock = one.getByRole("group", { name: "What the example printed" }).first();
  expect(await printedBlock.evaluate((node) => getComputedStyle(node).whiteSpace)).toBe("pre");
  await expect(printedBlock).toHaveAttribute("tabindex", "0");
  // Every link of the page has a name.
  const unnamed = await formatted
    .getByRole("button")
    .evaluateAll((all) => all.filter((one) => (one.textContent ?? "").trim() === "").length);
  expect(unnamed).toBe(0);
});

test("a function named in a page, a name under See also and a code each open their own page", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Help" }));
  const field = page.getByRole("combobox", { name: /^Search Help/ });
  const title = page.getByTestId("help-title");
  const formatted = page.getByTestId("help-page");
  const open = async (name: string) => {
    await field.fill(name);
    await field.press("Enter");
    await expect(title).toHaveText(name);
  };
  await open("reg");
  // A function the prose names as a call.
  await press(formatted.getByRole("button", { name: "base()", exact: true }).first());
  await expect(title).toHaveText("base");
  await expect(formatted.getByRole("heading", { level: 3 })).toHaveText("base");
  // A code the prose names, and a code of the warnings and notes.
  await open("reg");
  await press(formatted.locator("p").getByRole("button", { name: "W1001", exact: true }).first());
  await expect(title).toHaveText("W1001");
  await expect(formatted.getByRole("heading", { level: 3 })).toHaveText("W1001");
  await open("reg");
  await press(formatted.locator("table.codes").getByRole("button", { name: "Z0802", exact: true }));
  await expect(title).toHaveText("Z0802");
  // A name a result answers to, under VALUE, and a name under SEE ALSO.
  await open("reg");
  await press(
    formatted.locator(".answers").getByRole("button", { name: "coef_plot", exact: true }),
  );
  await expect(title).toHaveText("coef_plot");
  await open("reg");
  const also = formatted.locator("section", {
    has: page.getByRole("heading", { name: "See also" }),
  });
  await press(also.getByRole("button", { name: "interact", exact: true }));
  await expect(title).toHaveText("interact");
  // Each reference stands on its own, whole, as the engine prints it from a line of its own
  // (Zeff 0.10.0, which marks no title in it: none is set apart).
  await open("reg");
  await expect(formatted.locator("ul.references li")).toHaveCount(5);
  await expect(formatted.locator("ul.references li").first()).toHaveText(
    "Davidson, R. and MacKinnon, J. G. (2004), Econometric Theory and Methods, Oxford University Press, chapters 2 and 3.",
  );
  await expect(formatted.locator("ul.references li").nth(3)).toHaveText(
    "Correia, S. (2016), Linear models with high-dimensional fixed effects: an efficient and feasible estimator, Working paper, Duke University.",
  );
  await expect(formatted.locator("ul.references em")).toHaveCount(0);
});

test("a help page stays inside its place and never under 12.5 pixels, at every code size", async ({
  page,
  press,
}) => {
  // The narrowest window, with both panes open, as Help opens.
  await page.setViewportSize({ width: 1200, height: 800 });
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Help" }));
  await expect(topics(page)).toBeVisible();
  await expect(onThisPage(page)).toBeVisible();
  const field = page.getByRole("combobox", { name: /^Search Help/ });
  const sizes = async () =>
    page.getByTestId("help").evaluate((help) => {
      const pane = help.querySelector(".page") as HTMLElement;
      let least = Infinity;
      for (const node of pane.querySelectorAll("*")) {
        // A block of code is at the code's size, which is the reader's to choose: the app's
        // own type, and the code set within it, is what is held.
        if (node.closest("pre") !== null) continue;
        if (node.textContent?.trim() && node.children.length === 0) {
          least = Math.min(least, parseFloat(getComputedStyle(node).fontSize));
        }
      }
      return { least, sideways: pane.scrollWidth - pane.clientWidth };
    });
  for (const name of ["reg", "add", "plot"]) {
    await field.fill(name);
    await field.press("Enter");
    await expect(page.getByTestId("help-title")).toHaveText(name);
    // The page is read down, never sideways: a long line of an example scrolls in its block.
    const usual = await sizes();
    expect(usual.sideways, name).toBe(0);
    expect(usual.least, name).toBeGreaterThanOrEqual(12.5);
  }
  // `plot` names two functions: the chooser was measured, and now the page of the first.
  await press(
    page.getByTestId("help-page").getByRole("button", { name: "plot · of a frame", exact: true }),
  );
  await expect(page.getByTestId("help-title")).toHaveText("of a frame");
  const one = await sizes();
  expect(one.sideways).toBe(0);
  expect(one.least).toBeGreaterThanOrEqual(12.5);
  // `plot` has an example 500 characters wide: its block scrolls, the page does not.
  const wide = page
    .getByTestId("help-page")
    .getByRole("group", { name: "What the example printed" })
    .last();
  expect(await wide.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeGreaterThan(0);
  // At the smallest code size and at the largest.
  // (Help has no control of the code's size, from release 0.3.2; the commands of ⌘K change
  // it from any place. Eight sizes there are: seven steps reach either end from any of them.)
  const resize = async (which: "smaller" | "larger") => {
    for (let step = 0; step < 7; step += 1) {
      await page.keyboard.press("ControlOrMeta+k");
      await page.getByRole("combobox", { name: "Type a command" }).fill(`Code text: ${which}`);
      await expect(page.getByRole("option").first()).toContainText(`Code text: ${which}`);
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog", { name: "Commands" })).toHaveCount(0);
    }
  };
  await resize("smaller");
  expect(await page.evaluate(() => localStorage.getItem("zemp-code-size"))).toBe("12");
  const small = await sizes();
  expect(small.least).toBeGreaterThanOrEqual(12.5);
  expect(small.sideways).toBe(0);
  await resize("larger");
  expect(await page.evaluate(() => localStorage.getItem("zemp-code-size"))).toBe("22");
  expect((await sizes()).sideways).toBe(0);
});

test("a package's page is set from the engine's list, and a line the reader does not know is shown as printed", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Help" }));
  const field = page.getByRole("combobox", { name: /^Search Help/ });
  // A package's page: its functions with their one lines, the engine's words in its order
  // (`help-trail.spec.ts` holds every row to what `zeff help regress` prints).
  await field.fill("regress");
  await field.press("Enter");
  await expect(page.getByTestId("help-title")).toHaveText("regress");
  const formatted = page.getByTestId("help-page");
  await expect(formatted.getByRole("heading", { level: 3 })).toHaveText("regress");
  await expect(formatted).toContainText("package · tier 2");
  await expect(formatted).toContainText("11 functions in Zeff 0.11.0");
  await expect(formatted.getByRole("row").first()).toHaveText(
    /^reg\s*Linear regression by least squares, with fixed effects$/,
  );
  // A function that arrives with a later release has a line, and no page: the line is shown.
  await field.fill("a_learning");
  await field.press("Enter");
  await expect(page.getByTestId("help-title")).toHaveText("a_learning");
  await expect(page.getByTestId("help-page")).toContainText(
    "arrives with a release after 1.0, in the decide package",
  );
});

test(":help in the console line prints a function's page, as zeff repl does", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const line = page.getByRole("textbox", { name: /Console/ });
  await line.fill(":help summary");
  await line.press("Enter");
  await expect(page.getByTestId("console-printed").last()).toHaveText(
    file("tests/scripts/help-summary.txt").trimEnd(),
  );
});
