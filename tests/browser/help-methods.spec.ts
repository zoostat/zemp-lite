// The methods and the language in the Help place (release 0.4, step 4; open decision #211,
// stage 2 and item 8; the row of 0.2.3, "the methods and the language joining as panels
// when the engine brings them"). Home opens its topics with **Methods** (98 methods in 17
// topics) and **The language** (18 pages), each with its count and a sentence; a method's
// page is the engine's, set from its parts, its example on a shipped dataset run in the page
// and showing the engine's print; a page of the language likewise; both found by the search.
import type { Locator, Page } from "@playwright/test";
import { cursorTo, expect, test, useExample, write, ownProject } from "./support";

const READY = "engine Zeff 0.10.0 ready";
const shown = (page: Page) => page.getByTestId("help-page");
const title = (page: Page) => page.getByTestId("help-title");
const panel = (page: Page, name: string) => shown(page).getByRole("region", { name, exact: true });
const opener = (page: Page, name: string) =>
  panel(page, name).getByRole("heading").getByRole("button");
const onThisPage = (page: Page) => page.getByRole("navigation", { name: "On this page" });
const trail = (page: Page) => page.getByRole("navigation", { name: "Where this page stands" });
const index = (page: Page) => page.locator('[data-pane="topics"]');
const field = (page: Page) => index(page).getByRole("combobox", { name: /^Search Help/ });
const options = (page: Page) =>
  index(page).getByRole("listbox", { name: "What was found" }).getByRole("option");
const examples = (page: Page) => shown(page).getByTestId("example");
const status = (example: Locator) => example.getByTestId("example-status");
const output = (example: Locator) => example.getByTestId("example-output");
const RAN = /^run by the engine in [\d.]+ m?s$/;
/** An option as it reads: its kind, its name and the rest, with one space between the parts. */
const reads = async (option: Locator) => (await option.innerText()).replace(/\s+/g, " ").trim();

/**
 * Help, on Home. With `scratch`, in the Scratch project itself, by its button, for the two
 * tests that go on to an address of Help: such an address opens the Scratch project, until
 * release 0.4.1, step 20b, and shows its page where that project is the one open.
 */
async function openHelp(page: Page, press: (target: Locator) => Promise<void>, scratch = false) {
  await page.goto("/");
  if (scratch) await press(page.getByRole("button", { name: /^Scratch project/ }));
  else await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Help" }),
  );
  await expect(page.getByTestId("help-counts")).toBeVisible();
}

test("Home opens its topics with the methods and the language, each with its count and a sentence", async ({
  page,
  press,
}) => {
  await openHelp(page, press);
  await expect(opener(page, "Methods 98")).toHaveText(/^Methods\s*98\s*$/);
  await expect(panel(page, "Methods 98")).toContainText(
    "Each method in a few sentences: the call that runs it, an example on a built-in dataset run in the page, the functions and options it uses, and how R and Stata write the same.",
  );
  await expect(panel(page, "Methods 98")).toContainText("98 methods in 17 topics");
  await expect(opener(page, "The language 18")).toHaveText(/^The language\s*18\s*$/);
  await expect(panel(page, "The language 18")).toContainText("18 pages");
  await expect(onThisPage(page).getByRole("list").getByRole("button")).toHaveText([
    "Zeff",
    "Zemp Lite",
    "Methods",
    "The language",
    "Packages",
    "Errors and warnings",
    "Using Zemp Lite",
  ]);

  // The methods' panel opens the methods by topic, each topic a heading in the engine's order.
  await press(opener(page, "Methods 98"));
  await expect(title(page)).toHaveText("Methods");
  await expect(shown(page).getByRole("list", { name: "Facts of Methods" })).toHaveText(
    /98 methods in 17 topics\s*Zeff 0\.10\.0/,
  );
  const topics = shown(page).getByRole("heading", { level: 4 });
  await expect(topics).toHaveCount(17);
  await expect(topics.first()).toHaveText("Linear regression");
  await expect(topics.nth(3)).toHaveText("Causal graphs");
  await expect(shown(page).getByRole("button", { name: /^Open the page/ })).toHaveCount(0);
  await expect(shown(page).locator("tbody tr")).toHaveCount(98);

  // The language's panel, from Home again.
  await press(
    page
      .getByRole("toolbar", { name: "Help: its panes and its controls" })
      .getByRole("button", { name: "Home" }),
  );
  await press(opener(page, "The language 18"));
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
  await openHelp(page, press, true);
  await press(opener(page, "Methods 98"));
  await press(shown(page).getByRole("button", { name: "Adjustment sets", exact: true }));
  await expect(title(page)).toHaveText("Adjustment sets");
  await expect(trail(page).getByRole("button")).toHaveText(["Methods"]);
  const head = shown(page).getByRole("heading", { level: 3 });
  await expect(head).toHaveText("Adjustment sets");
  await expect(shown(page)).toContainText(
    "The variables to hold fixed so that a regression estimates a causal effect, read from the graph.",
  );
  await expect(shown(page).getByRole("list", { name: "Facts of Adjustment sets" })).toHaveText(
    "method · Causal graphs",
  );
  await expect(onThisPage(page).getByRole("list").getByRole("button")).toHaveText([
    "Call",
    "What it is",
    "Example",
    "What it uses",
    "Coming from R or Stata",
  ]);
  await expect(shown(page).getByRole("region", { name: "Call" }).locator("pre")).toHaveText(
    "g.adjustment_sets(exposure:, outcome:)",
  );

  // The example ran as the page opened: on its graph, the set the engine found.
  const example = examples(page).first();
  await expect(status(example)).toHaveText(RAN, { timeout: 20_000 });
  await expect(output(example)).toHaveText("{ age }");

  // What it uses: each function opens its page; R's and Stata's forms in a table.
  const uses = shown(page).getByRole("region", { name: "What it uses" });
  await expect(uses.getByRole("button")).toHaveText(["adjustment_sets", "dag"]);
  await expect(uses).toContainText("type:");
  await expect(
    shown(page).getByRole("region", { name: "Coming from R or Stata" }).locator("tbody td"),
  ).toHaveText([
    "g.adjustment_sets(exposure: x, outcome: y)",
    'dagitty::adjustmentSets(g, exposure = "x", outcome = "y")',
    "no command",
  ]);

  // Beside it, the methods of its topic, the open one marked.
  const beside = index(page).getByRole("list", { name: "The pages of Causal graphs" });
  await expect(beside.getByRole("button")).toHaveCount(7);
  await expect(beside.getByRole("button", { name: "Adjustment sets" })).toHaveAttribute(
    "aria-current",
    "page",
  );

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

test("a page of the language opens as the engine gives it, and F1 on a word of the language opens it", async ({
  page,
  press,
}) => {
  await openHelp(page, press, true);
  // F1 on `for` in the script: the page of the language on loops, not the engine's plain print.
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Script" }),
  );
  await write(page, "for k in 1..3 {\n    print(k)\n}\n");
  await cursorTo(page, 1);
  await page.keyboard.press("F1");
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
    "Coming from R or Stata",
    "Functions",
  ]);
  const example = examples(page).first();
  await expect(status(example)).toHaveText(RAN, { timeout: 20_000 });
  await expect(output(example)).not.toHaveText("");
  // Beside it, every page of the language, the open one marked.
  const beside = index(page).getByRole("list", { name: "The pages of The language" });
  await expect(beside.getByRole("button")).toHaveCount(18);
  await expect(beside.getByRole("button", { name: "Missing values" })).toHaveAttribute(
    "aria-current",
    "page",
  );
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
    expect.stringMatching(/^method Drawing a causal graph /),
    expect.stringMatching(/^method Writing a causal graph /),
    expect.stringMatching(/^method Adjustment sets .*causal effect/),
  ]);
  // Return opens the first, a method's page.
  await field(page).press("Enter");
  await expect(title(page)).toHaveText("Drawing a causal graph");
  // A word of the language no function has: its page.
  await field(page).fill("while");
  await expect(options(page).first()).toHaveText(/^\s*language\s*Repeating to convergence/);
  await field(page).press("Enter");
  await expect(title(page)).toHaveText("Repeating to convergence");
  await expect(shown(page).getByRole("heading", { level: 3 })).toHaveText(
    "Repeating to convergence",
  );
});
