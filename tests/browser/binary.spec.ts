// The methods Zeff 0.9.0 brought, through the screens (release 0.3, step 5; open decision
// #112): a logistic regression with `glm`, its odds ratios, a marginal effect, the
// classification table and the ROC curve of `curve`. The app builds nothing for them: the
// engine gives each its print, its type, its page and its plot, and what is held here is that
// the app shows them as it shows every other function's. What the page prints for the script
// is held to the released `zeff run` in `output.spec.ts`, and Zeff's own sample project of
// binary outcomes in `samples.spec.ts`.
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { cursorTo, editor, expect, test, wholeScript, write, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
const SCRIPT = readFileSync(new URL("../scripts/binary.zeff", import.meta.url), "utf8");
type Press = (target: Locator) => Promise<void>;

const note = (page: Page, line: number) =>
  page.locator(`[data-testid="note"][data-line="${line}"]`);
const block = (page: Page, line: number) =>
  page.locator(`[data-testid="block"][data-line="${line}"]`);
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const shown = (page: Page) => page.getByTestId("help-page");
const title = (page: Page) => page.getByTestId("help-title");

async function scratch(page: Page, press: Press) {
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1280, height: 3200 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, SCRIPT);
  await expect(page.getByTestId("shown-file")).toContainText("saved");
}

/** The colour a word of the code is drawn in. */
async function drawn(page: Page, word: string) {
  const span = editor(page)
    .locator("span", { hasText: new RegExp(`^${word}$`) })
    .first();
  return span.evaluate((node) => getComputedStyle(node).color);
}

test("a binary model runs as any other: each statement with its note and its print, and the separated fit under its line", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("ended with exit code 1");
  await wholeScript(page);
  // The notes: the name each statement binds and the type the engine names; a statement that
  // prints is named by the first line of its print.
  await expect(note(page, 2)).toHaveText(/^lg\s*GlmFit, N 18,390\s*›?$/);
  await expect(note(page, 3)).toContainText("glm");
  await expect(note(page, 3)).toContainText("union ~ educ + exper + female");
  await expect(note(page, 5)).toContainText("margins");
  await expect(note(page, 7)).toHaveText(/^roc\s*TestResult, N 18,390\s*›?$/);
  // The odds ratios, the marginal effect and the classification table, as the engine prints them.
  await expect(block(page, 4)).toContainText("odds ratio");
  await expect(block(page, 4)).toContainText("exp of the coefficients");
  await expect(block(page, 5)).toContainText("average marginal effects");
  await expect(block(page, 5)).toContainText("on the scale of the probability");
  await expect(block(page, 6)).toContainText("sensitivity");
  await expect(block(page, 6)).toContainText("specificity");
  // The fit that cannot be made: its line red with the engine's error (release 0.4, step 13),
  // opened by Show error, and nothing after it run.
  await expect(block(page, 10)).toHaveCount(0);
  await expect(page.locator(".cm-line.cm-zemp-error-line")).toHaveCount(1);
  await press(page.locator('[data-testid="show-error"][data-line="10"]'));
  const failed = page.locator('[data-testid="error-block"][data-line="10"]');
  const error = failed.getByTestId("error-message");
  await expect(error).toContainText("error[Z0803]");
  await expect(error).toContainText("dose perfectly predicts cured (separation)");
  await expect(error).toContainText("estimates diverge. Maximum likelihood does not exist");
  await expect(failed.getByTestId("error-help")).toContainText("drop or combine the predictor");
  await expect(block(page, 11)).toHaveCount(0);
  await expect(note(page, 11)).toContainText("not run");
  // The code's page in Help, which leads back to the line.
  await press(failed.getByRole("link", { name: "Page of Z0803" }));
  await expect(page.getByTestId("help-title")).toHaveText("Z0803");
  await expect(page.getByTestId("help-came").locator(".from")).toHaveText(
    /^Opened from (your script|[\w-]+\.zeff), line 10: \S/,
  );
  await expect(page.getByTestId("help-yours").locator("pre")).toContainText(
    "error[Z0803]: glm: `dose` perfectly predicts `cured` (separation)",
  );
});

test("the ROC curve is drawn under its statement and stands in the Plots place, in both themes of the app", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("ended with exit code 1");
  await wholeScript(page);
  // Under its statement, by the engine, from the plot its run kept: the fit that fails
  // further down the script takes no figure with it (release 0.3, step 7b).
  const figure = page.locator('[data-testid="figure"][data-line="8"] img');
  await expect(figure).toBeVisible({ timeout: 30_000 });
  expect(await figure.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
  await press(places(page).getByRole("button", { name: "Plots" }));
  const list = page.getByRole("list", { name: "Plots of each script's latest run" });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  const large = page.getByTestId("plots").locator(".stage img");
  await expect(large).toBeVisible({ timeout: 30_000 });
  const light = await large.getAttribute("src");
  expect(light).toMatch(/^data:image\/svg\+xml/);
  // Its script names no theme, so it is drawn in `screen`: on white in the light theme, and
  // in the dark theme laid out again on the dark ground, with nothing run (open decision
  // #349, point 4). Until release 0.5, step 16, this test read the figure before the dark one
  // had come, and said that it stayed light.
  const ground = async () =>
    /<g id="background">\s*<rect[^>]*fill="(#[0-9A-Fa-f]{6})"/.exec(
      decodeURIComponent((await large.getAttribute("src")) ?? ""),
    )?.[1];
  expect(await ground()).toBe("#FFFFFF");
  const run = await page.getByTestId("foot-run").textContent();
  await press(page.getByRole("switch", { name: "Dark" }));
  await expect.poll(ground).toBe("#15171D");
  await expect(large).toBeVisible();
  expect(await page.getByTestId("foot-run").textContent()).toBe(run);
});

test("the new names are the engine's in the editor: coloured, completed, their usage shown, and ⇧F1 opens the page", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // Coloured as functions, as `reg` is (teal, open decision #244), in both themes.
  for (const name of ["glm", "margins", "confusion", "curve"]) {
    expect(await drawn(page, name), name).toBe("rgb(15, 123, 138)");
  }
  await press(page.getByRole("switch", { name: "Dark" }));
  expect(await drawn(page, "glm")).toBe("rgb(111, 211, 220)");
  await press(page.getByRole("switch", { name: "Dark" }));
  // Completed after a dot, from the language server.
  await write(page, "let wages = dataset(wages)\nwages.gl");
  const offers = page.locator(".cm-tooltip-autocomplete");
  await expect(offers).toBeVisible();
  await press(offers.getByRole("option", { name: /^glm/ }).first());
  // The name comes with its brackets, and the usage with them (release 0.3.2, step 7).
  await expect
    .poll(() => editor(page).locator(".cm-line").nth(1).textContent())
    .toBe("wages.glm()");
  const usage = page.getByTestId("call-card");
  await expect(usage).toBeVisible();
  await expect(page.getByTestId("card-name")).toHaveText("glm");
  await expect(usage).toContainText("family");
  await page.keyboard.press("Escape");
  // ⇧F1 on the name opens its page in Help.
  await write(page, SCRIPT);
  await cursorTo(page, 2);
  await editor(page).locator(".cm-line").nth(1).getByText("glm", { exact: true }).click();
  await page.keyboard.press("Shift+F1");
  await expect(title(page)).toHaveText("glm");
  await expect(shown(page)).toContainText("logistic and probit regression of a binary outcome");
});

test("Help holds the package glm and the pages of the new functions, found by their names in R and Stata", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Help" }));
  const field = page.getByRole("combobox", { name: /^Search Help/ });
  const options = page.getByRole("listbox", { name: "What was found" }).getByRole("option");
  // Stata's `logit`: Zeff's own `logit` first, the method Logit model (from release 0.4,
  // whose title begins with the word) and `inv_logit`, then `glm`, which is Stata's, and
  // `summary` of a result, whose page of Zeff 0.10.0 reads a `logit` of Stata too.
  await field.fill("logit");
  await expect(options).toHaveCount(5);
  await expect(options.nth(1)).toContainText("Logit model");
  await expect(options.nth(3)).toContainText("glm");
  await expect(options.nth(3)).toContainText("Stata logit");
  await expect(options.nth(4)).toContainText("summary");
  await expect(options.nth(4)).toContainText("of a result");
  await expect(options.nth(4)).toContainText("Stata logit");
  await press(options.nth(3));
  await expect(title(page)).toHaveText("glm");
  // The page is read whole: its sections, and the table of R and Stata.
  const sections = page
    .getByRole("navigation", { name: "On this page" })
    .getByRole("list")
    .getByRole("button");
  for (const name of ["Usage", "Options", "From R and Stata", "More examples"]) {
    await expect(sections.filter({ hasText: new RegExp(`^${name}$`) })).toHaveCount(1);
  }
  await expect(shown(page).getByRole("columnheader")).toHaveText(["Zeff", "R", "Stata"]);
  // R's name for the ROC curve, and the marginal effects by their own name.
  await field.fill("lroc");
  await expect(options.first()).toContainText("curve");
  await field.fill("margins");
  await press(options.first());
  await expect(title(page)).toHaveText("margins");
  await expect(shown(page)).toContainText("Marginal effects and adjusted predictions");
  // The package's page lists its four functions (`calibration` came with Zeff 0.10.0).
  await field.fill("confusion");
  await press(options.first());
  await expect(title(page)).toHaveText("confusion");
  await press(
    page
      .getByRole("navigation", { name: "Where this page stands" })
      .getByRole("button", { name: "glm", exact: true }),
  );
  await expect(title(page)).toHaveText("glm");
  await expect(shown(page).getByRole("row")).toHaveCount(4);
  await expect(shown(page)).toContainText("4 functions in Zeff 0.11.0");
});
