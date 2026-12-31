// Saving from the plot viewer (release 0.5, step 18; open decision #350, point 5): Save
// writes the figure as shown and shows the statement that makes the same file. A zoom is
// written as the limits of the axes and a hidden group as rows left out; a plot of a model has
// no rows to leave out, and says so; a graph moved by hand is saved as its script places it.
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { expect, ownProject, scriptText, test, write } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

const SCRIPT = `let wages = dataset(wages).drop_missing(wage).add(lwage = log(wage))
let y2019 = wages.where(year == 2019)
let cloud = y2019.scatter(educ, lwage)
let yearly = wages.aggregate(mean_lwage = mean(lwage), by: [year, female])
let course = yearly.line(year, mean_lwage, color: female)
let short = y2019.reg(lwage ~ educ)
let long = y2019.reg(lwage ~ educ + exper)
let terms = coef_plot([short, long])
let g = dag { ability -> training -> productivity; ability -> productivity }
let drawn = g.plot(exposure: training, outcome: productivity)
`.replace("; ", "\n");

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const foot = (page: Page) => page.getByTestId("foot-run");

async function drawn(page: Page, press: Press, script = SCRIPT): Promise<Locator> {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, script);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
  await press(places(page).getByRole("button", { name: "Plots" }));
  const plots = page.getByTestId("plots");
  await expect(plots.locator(".stage img").first()).toBeVisible();
  return plots;
}
/** Show a plot by the name its statement binds; its layer, once the scene has come. */
async function show(plots: Locator, press: Press, name: string): Promise<Locator> {
  await press(plots.getByRole("button", { name: `Show the plot ${name}`, exact: true }));
  const layer = plots.locator(".stage").getByTestId("inspect");
  await layer.focus();
  await expect(layer).not.toHaveAttribute("data-marks", "", { timeout: 15_000 });
  return layer;
}
/** The statement Save shows, once it is of the figure shown. */
async function statement(plots: Locator): Promise<string> {
  await expect(plots.getByTestId("export-statement")).toHaveAttribute("data-ready", "");
  return (await plots.getByTestId("export-statement").textContent())!;
}
async function save(page: Page, plots: Locator, press: Press): Promise<string> {
  const download = page.waitForEvent("download");
  await press(plots.getByRole("button", { name: "Save", exact: true }));
  return readFileSync(await (await download).path(), "utf8");
}
/** Whether a note of the pane stands whole within it, wrapped and not cut at its edge. */
const fits = (note: Locator) =>
  note.evaluate((one) => {
    const pane = one.closest(".side")!.getBoundingClientRect();
    const words = document.createRange();
    words.selectNodeContents(one);
    return words.getBoundingClientRect().right <= pane.right;
  });
/** The figure on the stage, as the SVG the engine wrote. */
const stageSvg = async (plots: Locator) =>
  decodeURIComponent(
    (await plots.locator(".stage img").first().getAttribute("src"))!.replace(/^[^,]*,/, ""),
  );

test("Save after a zoom writes the figure as shown, and the statement that makes it", async ({
  page,
  press,
}) => {
  test.setTimeout(90_000);
  const plots = await drawn(page, press);
  const layer = await show(plots, press, "cloud");
  expect(await statement(plots)).toMatch(
    /^cloud\.theme\(screen\)\.export\("output\/cloud\.svg", size: \[[\d.]+, [\d.]+\]\)$/,
  );
  await layer.press("+");
  await layer.press("+");
  await expect(layer).not.toHaveAttribute("data-view", "{}");
  await expect(layer).toHaveAttribute("data-stale", "false");
  const view = JSON.parse((await layer.getAttribute("data-view"))!) as {
    x: number[];
    y: number[];
  };
  const limits = (of: number[]) => `\\[${of.join(", ").replaceAll(".", "\\.")}\\]`;
  await expect(plots.getByTestId("export-statement")).toHaveText(
    new RegExp(
      `^cloud\\s+\\.scale_x\\(limits: ${limits(view.x)}\\)\\s+\\.scale_y\\(limits: ${limits(view.y)}\\)\\s+\\.theme\\(screen\\)\\s+\\.export\\("output/cloud\\.svg", size: \\[[\\d.]+, [\\d.]+\\]\\)$`,
    ),
  );
  await expect(plots.locator(".side")).toContainText(
    "The statement that saves the figure as shown:",
  );
  // The file is the figure on the stage, byte for byte.
  await statement(plots);
  expect(await save(page, plots, press)).toBe(await stageSvg(plots));
  // At the size of a page the figure shown is under the view too, and so is the file.
  await press(plots.getByRole("button", { name: "One column", exact: true }));
  const column = plots.locator('.stage img[data-size="336x249"]');
  await expect(column).toHaveAttribute("data-view", JSON.stringify(view));
  await expect(plots.getByTestId("export-statement")).toContainText("size: one_column");
  await statement(plots);
  expect(await save(page, plots, press)).toBe(await stageSvg(plots));
  // Reset is there at that size as well, and the statement is the plot's own again.
  await press(plots.locator(".stage").getByRole("button", { name: "Reset", exact: true }));
  await expect(plots.getByTestId("export-statement")).toHaveText(
    'cloud.theme(screen).export("output/cloud.svg", size: one_column)',
  );
  // The script was not touched, and the run shown is the first.
  await expect(foot(page)).toHaveText(/^Run 1 /);
  await press(places(page).getByRole("button", { name: "Script" }));
  await expect.poll(() => scriptText(page)).toBe(SCRIPT);
});

test("Save after a group is hidden leaves its rows out and keeps the axes and the colours; with every group hidden there is nothing to save", async ({
  page,
  press,
}) => {
  test.setTimeout(90_000);
  const plots = await drawn(page, press);
  const layer = await show(plots, press, "course");
  const key = (name: string) => layer.getByRole("button", { name: new RegExp(`\\b${name}\\b`) });
  await press(key("male").first());
  await expect(layer).toHaveAttribute("data-view", /"hidden"/);
  const said = plots.getByTestId("save-groups");
  await expect(said).toContainText("The rows of a hidden group are left out of the file.");
  expect(await fits(said)).toBe(true);
  const shown = await statement(plots);
  expect(shown).toMatch(
    /^yearly\.where\(female == 1\)\.line\(year, mean_lwage, color: female\)\n {4}\.scale_x\(limits: \[2009\.45, 2021\.55\]\)\n {4}\.scale_y\(limits: \[[\d.]+, [\d.]+\]\)\n {4}\.scale\(color: \["#[0-9A-F]{6}"\]\)\n {4}\.theme\(screen\)\n {4}\.export\("output\/course\.svg", size: \[[\d.]+, [\d.]+\]\)$/,
  );
  // The line that stays has in the file the colour it has on the stage.
  const colour = /\.scale\(color: \["(#[0-9A-F]{6})"\]\)/.exec(shown)![1]!;
  const file = await save(page, plots, press);
  expect(await stageSvg(plots)).toContain(`stroke="${colour}"`);
  expect(file).toContain(`stroke="${colour}"`);
  await expect(page.getByRole("alert")).toHaveCount(0);

  // Every group hidden: no statement, and Save says why it cannot be pressed.
  await press(key("female").first());
  await expect(said).toHaveText("Every group is hidden. Show one to save the figure.");
  await expect(plots.getByTestId("export-statement")).toHaveCount(0);
  const button = plots.getByRole("button", { name: "Save", exact: true });
  await expect(button).toBeDisabled();
  await expect(button).toHaveAttribute(
    "title",
    "Every group is hidden. Show one to save the figure",
  );
  // Shown again, the plot is saved by its name as before.
  await press(key("female").first());
  await press(key("male").first());
  await expect(said).toHaveCount(0);
  expect(await statement(plots)).toMatch(/^course\.theme\(screen\)\.export\(/);
});

test("a plot of models has no rows to leave out, and a graph moved by hand is saved as its script places it: Save says so", async ({
  page,
  press,
}) => {
  test.setTimeout(90_000);
  const plots = await drawn(page, press);
  const layer = await show(plots, press, "terms");
  await press(layer.getByRole("button", { name: /\bshort\b/ }).first());
  await expect(plots.getByTestId("save-groups")).toHaveText(
    /^The file has the hidden groups too: this plot has no rows of a frame that the\s+statement could leave out\.$/,
  );
  expect(await fits(plots.getByTestId("save-groups"))).toBe(true);
  expect(await statement(plots)).toMatch(/^terms\.theme\(screen\)\.export\(/);

  await press(plots.getByRole("button", { name: "Show the plot drawn", exact: true }));
  const graph = plots.locator(".stage").getByTestId("graph");
  await graph.focus();
  await expect(graph).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  const plain = await stageSvg(plots);
  await graph.press("ArrowRight");
  await graph.press("Shift+ArrowRight");
  await expect(graph).toHaveAttribute("data-moved", "true");
  await expect(plots.getByTestId("save-moved")).toContainText(
    "The file has the variables where the script has them.",
  );
  expect(await fits(plots.getByTestId("save-moved"))).toBe(true);
  const shown = await statement(plots);
  expect(shown).toMatch(/^drawn\.theme\(screen\)\.export\(/);
  expect(await stageSvg(plots)).not.toBe(plain);
  const file = await save(page, plots, press);
  await press(plots.locator(".stage").getByRole("button", { name: "Reset", exact: true }));
  await expect(plots.getByTestId("save-moved")).toHaveCount(0);
  expect(await save(page, plots, press)).toBe(file);
});
