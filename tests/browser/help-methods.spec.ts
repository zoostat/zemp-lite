// The methods and the language in the Help place (release 0.4, step 4; open decision #211,
// stage 2 and item 8; the row of 0.2.3, "the methods and the language joining as panels
// when the engine brings them"). The front of Help lists the 17 topics of the 98 methods, each
// with its count and a page of its own, and names **The language** with its 18 pages (from
// release 0.5, step 12; until then Home had a panel for each); a method's page is the engine's, set from its parts, its example on a shipped dataset run in the page
// and showing the engine's print; a page of the language likewise; both found by the search.
import type { Locator, Page } from "@playwright/test";
import { cursorTo, expect, test, useExample, write, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
const shown = (page: Page) => page.getByTestId("help-page");
const title = (page: Page) => page.getByTestId("help-title");
/** A topic of the methods, on the front of Help. */
const topic = (page: Page, name: string) =>
  page.getByTestId("help-topics").getByRole("button", { name, exact: true });
/** A row of the front's reference. */
const reference = (page: Page, name: string) =>
  page.getByTestId("help-reference").getByRole("button", { name, exact: true });
const onThisPage = (page: Page) => page.getByRole("navigation", { name: "On this page" });
const trail = (page: Page) => page.getByRole("navigation", { name: "Where this page stands" });
/** The Help place, which holds the search field and what it finds. */
const index = (page: Page) => page.getByTestId("help");
const field = (page: Page) => index(page).getByRole("combobox", { name: /^Search Help/ });
const options = (page: Page) =>
  index(page).getByRole("listbox", { name: "What was found" }).getByRole("option");
const examples = (page: Page) => shown(page).getByTestId("example");
const status = (example: Locator) => example.getByTestId("example-status");
const output = (example: Locator) => example.getByTestId("example-output");
/** An option as it reads: its kind, its name and the rest, with one space between the parts. */
const reads = async (option: Locator) => (await option.innerText()).replace(/\s+/g, " ").trim();

/** Help, on Home, in the tests' own project. */
async function openHelp(page: Page, press: (target: Locator) => Promise<void>) {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Help" }),
  );
  await expect(page.getByTestId("help-reference")).toBeVisible();
}

test("the front lists the methods by topic and names the language, each with its count, and each list opens", async ({
  page,
  press,
}) => {
  await openHelp(page, press);
  // The 17 topics, with the 98 methods among them.
  const counts = await page.getByTestId("help-topics").locator(".count").allInnerTexts();
  expect(counts).toHaveLength(17);
  expect(counts.reduce((sum, one) => sum + Number(one), 0)).toBe(98);
  await expect(page.getByTestId("help-topics").getByRole("button").nth(3)).toHaveText(
    "Causal graphs",
  );
  await expect(
    page.getByTestId("help-reference").locator('[data-reference="language"]'),
  ).toHaveText(/^The language\s*18 pages$/);
  // The front is a page of lists: it has no sections to list at its right.
  await expect(onThisPage(page)).toHaveCount(0);

  // A topic's page leads, by its trail, to the methods by topic, each topic a heading in
  // the engine's order.
  await press(topic(page, "Causal graphs"));
  await expect(title(page)).toHaveText("Causal graphs");
  await expect(shown(page).locator("tbody tr")).toHaveCount(7);
  await press(trail(page).getByRole("button", { name: "Methods" }));
  await expect(title(page)).toHaveText("Methods");
  await expect(shown(page).getByRole("list", { name: "Facts of Methods" })).toHaveText(
    /98 methods in 17 topics\s*Zeff 0\.11\.0/,
  );
  const topics = shown(page).getByRole("heading", { level: 4 });
  await expect(topics).toHaveCount(17);
  await expect(topics.first()).toHaveText("Linear regression");
  await expect(topics.nth(3)).toHaveText("Causal graphs");
  await expect(shown(page).getByRole("button", { name: /^Open the page/ })).toHaveCount(0);
  await expect(shown(page).locator("tbody tr")).toHaveCount(98);

  // The language, from the front again.
  await press(
    page
      .getByRole("toolbar", { name: "Help: its panes and its controls" })
      .getByRole("button", { name: "Home" }),
  );
  await press(reference(page, "The language"));
  await expect(title(page)).toHaveText("The language");
  await expect(shown(page).locator("tbody tr")).toHaveCount(18);
  // A title that sets code apart has it in the code's type, without its backticks.
  const loops = shown(page).getByRole("button", { name: "for loops" });
  await expect(loops).toHaveText("for loops");
  await expect(loops.locator("code")).toHaveText("for");
});

test("a method opens as the engine gives it, its example run in the page with the engine's print", async ({
  page,
  press,
}) => {
  await openHelp(page, press);
  await press(topic(page, "Causal graphs"));
  await press(shown(page).getByRole("button", { name: "Adjustment sets", exact: true }));
  await expect(title(page)).toHaveText("Adjustment sets");
  await expect(trail(page).getByRole("button")).toHaveText(["Methods", "Causal graphs"]);
  const head = shown(page).getByRole("heading", { level: 3 });
  await expect(head).toHaveText("Adjustment sets");
  await expect(shown(page)).toContainText(
    "The variables to hold fixed so that a regression estimates a causal effect, read from the graph.",
  );
  await expect(shown(page).getByRole("list", { name: "Facts of Adjustment sets" })).toHaveText(
    "method, Causal graphs",
  );
  await expect(onThisPage(page).getByRole("list").getByRole("button")).toHaveText([
    "Call",
    "What it is",
    "Example",
    "What it uses",
    "From R and Stata",
  ]);
  await expect(shown(page).getByRole("region", { name: "Call" }).locator("pre")).toHaveText(
    "g.adjustment_sets(exposure:, outcome:)",
  );

  // The example ran as the page opened: on its graph, the set the engine found.
  const example = examples(page).first();
  await expect(example).toHaveAttribute("data-phase", "ran", { timeout: 20_000 });
  await expect(status(example)).toHaveCount(0);
  await expect(output(example)).toHaveText("[{ age }]");

  // What it uses: each function opens its page; R's and Stata's forms in a table.
  const uses = shown(page).getByRole("region", { name: "What it uses" });
  await expect(uses.getByRole("button")).toHaveText(["adjustment_sets", "dag"]);
  await expect(uses).toContainText("type:");
  await expect(
    shown(page).getByRole("region", { name: "From R and Stata" }).locator("tbody td"),
  ).toHaveText([
    "g.adjustment_sets(exposure: x, outcome: y)",
    'dagitty::adjustmentSets(g, exposure = "x", outcome = "y")',
    "no command",
  ]);

  // Its neighbours are a step of the trail away: the methods of its topic (they stood beside
  // the page, in the Topics pane, until release 0.5, step 12).
  await press(trail(page).getByRole("button", { name: "Causal graphs" }));
  await expect(title(page)).toHaveText("Causal graphs");
  await expect(shown(page).locator("tbody tr")).toHaveCount(7);
  await expect(
    shown(page).getByRole("button", { name: "Adjustment sets", exact: true }),
  ).toBeVisible();
  await press(page.getByRole("button", { name: "Back" }));
  await expect(title(page)).toHaveText("Adjustment sets");

  // A function it uses opens the function's page; Back returns to the method.
  await press(uses.getByRole("button", { name: "adjustment_sets" }));
  await expect(title(page)).toHaveText("adjustment_sets");
  await press(page.getByRole("button", { name: "Back" }));
  await expect(title(page)).toHaveText("Adjustment sets");

  // A method whose page names others: each opens its page.
  await page.goto("/#/help/methods/Reading%20values%20from%20a%20fit");
  await expect(title(page)).toHaveText("Reading values from a fit");
  const also = shown(page).getByRole("region", { name: "See also" });
  await expect(also.getByRole("button")).toHaveText([
    "Ordinary least squares",
    "Wald tests of restrictions",
    "Named values for a paper",
  ]);
  await press(also.getByRole("button", { name: "Ordinary least squares" }));
  await expect(title(page)).toHaveText("Ordinary least squares");
});

test("a page of the language opens as the engine gives it, and ⇧F1 on a word of the language opens it", async ({
  page,
  press,
}) => {
  await openHelp(page, press);
  // ⇧F1 on `for` in the script: the page of the language on loops, not the engine's plain print.
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Script" }),
  );
  await write(page, "for k in 1..3 {\n    print(k)\n}\n");
  await cursorTo(page, 1);
  await page.keyboard.press("Shift+F1");
  await expect(title(page)).toHaveText("for loops");
  await expect(shown(page).getByRole("heading", { level: 3 })).toHaveText("for loops");
  await page.goto("/#/help/language/Missing%20values");
  await expect(title(page)).toHaveText("Missing values");
  await expect(trail(page).getByRole("button")).toHaveText(["The language"]);
  await expect(shown(page).getByRole("list", { name: "Facts of Missing values" })).toHaveText(
    "the language",
  );
  await expect(onThisPage(page).getByRole("list").getByRole("button")).toHaveText([
    "What it is",
    "Example",
    "Rules worth knowing",
    "From R and Stata",
    "Functions",
  ]);
  const example = examples(page).first();
  await expect(example).toHaveAttribute("data-phase", "ran", { timeout: 20_000 });
  await expect(status(example)).toHaveCount(0);
  await expect(output(example)).not.toHaveText("");
  // Every page of the language is a step of the trail away (they stood beside the page, in
  // the Topics pane, until release 0.5, step 12).
  await press(trail(page).getByRole("button", { name: "The language" }));
  await expect(shown(page).locator("tbody tr")).toHaveCount(18);
  await press(shown(page).getByRole("button", { name: "Missing values" }));
  await expect(title(page)).toHaveText("Missing values");
  // A function the page names opens its page.
  const functions = shown(page).getByRole("region", { name: "Functions" });
  await press(functions.getByRole("button").first());
  await expect(title(page)).not.toHaveText("Missing values");
});

test("the search finds a method by the words of its title and its line, and a page of the language by its words", async ({
  page,
  press,
}) => {
  await openHelp(page, press);
  await field(page).fill("causal");
  await expect(options(page).first()).toBeVisible();
  const read = await Promise.all((await options(page).all()).slice(0, 3).map(reads));
  expect(read).toEqual([
    expect.stringMatching(/^Drawing a causal graph method /),
    expect.stringMatching(/^Writing a causal graph method /),
    expect.stringMatching(/^Adjustment sets method .*causal effect/),
  ]);
  // Return opens the first, a method's page.
  await field(page).press("Enter");
  await expect(title(page)).toHaveText("Drawing a causal graph");
  // A word of the language no function has: its page.
  await field(page).fill("while");
  await expect(options(page).first()).toHaveText(/^\s*Repeating to convergence\s*language/);
  await field(page).press("Enter");
  await expect(title(page)).toHaveText("Repeating to convergence");
  await expect(shown(page).getByRole("heading", { level: 3 })).toHaveText(
    "Repeating to convergence",
  );
});
