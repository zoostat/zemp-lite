// Plots drawn in the theme `screen` (release 0.4, step 5; open decision #349, points 4 and 5):
// every plot whose script names no theme is shown in `screen`, light or dark as the app is,
// and laid out again at once when the switch turns, with nothing run; a plot whose script
// names a theme is shown in it, on white; Save offers the look on the screen first, with
// `journal` beside it, and its statement names the theme.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { countAsked, cursorTo, expect, scriptText, test, useExample, write } from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

/** The grounds of the two forms of `screen`, as a page computes them, and the theme's one blue in each. */
const LIGHT = { ground: "rgb(255, 255, 255)", fill: "#FFFFFF", blue: "#0072B2" };
const DARK = { ground: "rgb(21, 23, 29)", fill: "#15171D", blue: "#56B4E9" };

/** The SHA-256 of a file the released command line wrote in the theme `screen`, by its name. */
const digestOf = (name: string) =>
  readFileSync(new URL("../scripts/figures/screen-figures.sha256", import.meta.url), "utf8")
    .split("\n")
    .map((line) => line.split(/\s+/))
    .find(([, file]) => file === name)?.[0];

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

async function run(page: Page, press: Press): Promise<void> {
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
}

async function toPlots(page: Page, press: Press): Promise<Locator> {
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Plots" }),
  );
  const plots = page.getByTestId("plots");
  await expect(plots.locator(".stage img")).toBeVisible();
  return plots;
}

/** A figure as the page shows it: the SVG, its own ground, the ground of its place, and its sizes. */
async function read(figure: Locator) {
  const image = figure.locator("img");
  await expect(image).toBeVisible();
  return image.evaluate((node) => {
    const img = node as HTMLImageElement;
    const svg = decodeURIComponent(img.src.slice(img.src.indexOf(",") + 1));
    const size = /<svg[^>]*\swidth="([\d.]+)pt"\sheight="([\d.]+)pt"/.exec(svg);
    return {
      svg,
      fill: /<g id="background">\s*<rect[^>]*\sfill="(#[0-9A-F]{6})"/.exec(svg)?.[1] ?? "",
      place: getComputedStyle(img.parentElement as HTMLElement).backgroundColor,
      shown: img.width,
      own: size === null ? 0 : (Number(size[1]) * 96) / 72,
    };
  });
}

/** The figure in `within` once it is in the form asked for, at its own size. */
async function inForm(within: Locator, form: typeof LIGHT) {
  const figure = within.getByTestId("figure").first();
  await expect.poll(async () => (await read(figure)).fill, { timeout: 15_000 }).toBe(form.fill);
  await expect.poll(async () => (await read(figure)).place).toBe(form.ground);
  const now = await read(figure);
  expect(Math.abs(now.own - now.shown)).toBeLessThan(1);
  return now;
}

test("the plots of the Scratch project's first script are shown in `screen`, and the switch turns them with nothing run", async ({
  page,
  press,
}) => {
  const asked = await countAsked(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await scratch(page, press);
  await run(page, press);
  const plots = await toPlots(page, press);
  const stage = plots.locator(".stage");
  // In the light theme: the theme `screen` in its light form, on white, its marks in its blue.
  const light = await inForm(stage, LIGHT);
  expect(light.svg).toContain(LIGHT.blue);
  expect(light.svg).not.toContain(DARK.blue);
  await expect(plots.getByTestId("plot-theme")).toHaveText(
    "screen, the viewer's: the script names none",
  );
  // The strip's small pictures are in it too.
  const thumbs = plots.locator("ul.strip .one");
  await expect(thumbs).toHaveCount(2);
  for (const at of [0, 1]) await inForm(thumbs.nth(at), LIGHT);
  const runs = await asked("run");
  const laid = await asked("plotSvg");
  expect(runs).toBe(1);

  // The switch turned with the plot shown: each figure is laid out again by the engine, in
  // the dark form on its ground, and no run is made.
  await press(page.getByRole("switch", { name: "Dark" }));
  const dark = await inForm(stage, DARK);
  expect(dark.svg).toContain(DARK.blue);
  expect(dark.svg).not.toContain(LIGHT.blue);
  expect(dark.shown).toBe(light.shown);
  for (const at of [0, 1]) await inForm(thumbs.nth(at), DARK);
  await expect(page.getByTestId("draw-time")).toHaveText(/^laid out by the engine in \d/);
  expect(await asked("run")).toBe(runs);
  expect(await asked("plotSvg")).toBeGreaterThan(laid);
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run 1 · /);

  // Under their statements in Script, in the dark form too.
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Script" }),
  );
  await press(page.getByRole("button", { name: "Unfold all", exact: true }));
  await inForm(page.locator('[data-testid="figure"][data-line="11"]').locator(".."), DARK);

  // And back: the light form again, the figure it was, still with one run made.
  await press(page.getByRole("switch", { name: "Dark" }));
  await inForm(page.locator('[data-testid="figure"][data-line="11"]').locator(".."), LIGHT);
  await toPlots(page, press);
  expect((await inForm(stage, LIGHT)).svg).toBe(light.svg);
  expect(await asked("run")).toBe(runs);
});

test("the 21 plots of the Scratch project's showcase: twenty in `screen` in both themes, and the one that names `journal` on white", async ({
  page,
  press,
}) => {
  // 35 statements and 21 figures, laid out twice: given the time.
  test.setTimeout(120_000);
  const asked = await countAsked(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await scratch(page, press);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("plots.zeff");
  await page.keyboard.press("Enter");
  await expect.poll(() => scriptText(page)).toMatch(/^\/\/ Plots in Zeff, from one line/);
  await run(page, press);
  const plots = await toPlots(page, press);
  const thumbs = plots.locator("ul.strip .one");
  await expect(thumbs).toHaveCount(21);
  /**
   * Each plot of the strip, in its order, shown large: the ground its figure paints itself
   * on, and the theme the panel names. (A small picture of the strip is no measure of all of
   * them: the engine rightly refuses a plot of many panels a page as small as a thumbnail's.)
   */
  const each = async (form: typeof LIGHT) => {
    const found: { fill: string; theme: string }[] = [];
    for (let at = 0; at < 21; at += 1) {
      await press(thumbs.nth(at).getByRole("button", { name: /^Show the plot/ }));
      await expect(thumbs.nth(at).locator("button.thumb")).toHaveAttribute("aria-current", "true");
      const figure = plots.locator(".stage").getByTestId("figure");
      // Its figure, once it is the one for the form the app is in or for its own theme.
      await expect
        .poll(
          async () => {
            const theme = (await plots.getByTestId("plot-theme").textContent()) ?? "";
            const fill = (await read(figure)).fill;
            return theme.startsWith("screen") ? fill === form.fill : fill !== "";
          },
          { timeout: 20_000 },
        )
        .toBe(true);
      found.push({
        fill: (await read(figure)).fill,
        theme: ((await plots.getByTestId("plot-theme").textContent()) ?? "").trim(),
      });
    }
    return found;
  };
  // One plot of the showcase is given a theme by its script, `.theme(name: journal)`: it is
  // shown in it, on white, in both themes; the other twenty are in `screen` and turn.
  const viewers = "screen, the viewer's: the script names none";
  const light = await each(LIGHT);
  expect(light.map((one) => one.fill)).toEqual(Array(21).fill(LIGHT.fill));
  expect(light.filter((one) => one.theme === viewers)).toHaveLength(20);
  const journalAt = light.findIndex((one) => one.theme === "journal, named in the script");
  expect(journalAt).toBeGreaterThanOrEqual(0);
  const runs = await asked("run");
  await press(page.getByRole("switch", { name: "Dark" }));
  const dark = await each(DARK);
  expect(dark.map((one) => one.theme)).toEqual(light.map((one) => one.theme));
  expect(dark.map((one) => one.fill)).toEqual(
    light.map((_, at) => (at === journalAt ? LIGHT.fill : DARK.fill)),
  );
  expect(await asked("run")).toBe(runs);
  // That plot, shown: its theme is the script's, its place white, and Save offers no other.
  await press(thumbs.nth(journalAt).getByRole("button", { name: /^Show the plot/ }));
  await inForm(plots.locator(".stage"), LIGHT);
  await expect(plots.getByTestId("plot-theme")).toHaveText("journal, named in the script");
  await expect(plots.getByRole("combobox", { name: "In the theme" })).toHaveCount(0);
  // The statement that saves it gives it no theme but the script's own.
  await expect(plots.getByTestId("export-statement")).not.toContainText("theme(screen)");
  await expect(plots.getByTestId("export-statement")).toContainText(".theme(name: journal)");
});

test("a script naming a theme is shown in it in both themes, and one naming the dark form of `screen` is dark in both", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await scratch(page, press);
  await write(
    page,
    [
      "let w = dataset(wages).where(year == 2010)",
      "let print_it = w.scatter(educ, log(wage)).theme(journal)",
      "let talk = w.scatter(educ, log(wage)).theme(slide)",
      "let night = w.scatter(educ, log(wage)).theme(screen, mode: dark)",
      "let plain = w.scatter(educ, log(wage))",
      "",
    ].join("\n"),
  );
  await run(page, press);
  const plots = await toPlots(page, press);
  const stage = plots.locator(".stage");
  const show = (name: string) =>
    press(plots.locator("ul.strip").getByRole("button", { name: `Show the plot ${name}` }));
  const facts = plots.getByTestId("plot-theme");
  const look = plots.getByRole("combobox", { name: "In the theme" });
  const statement = plots.getByTestId("export-statement");
  for (const dark of [false, true]) {
    if (dark) await press(page.getByRole("switch", { name: "Dark" }));
    // `journal` and `slide`, named in the script: on white whichever theme the app is in,
    // saved as the script has them, with no other look offered.
    await show("print_it");
    const journal = await inForm(stage, LIGHT);
    expect(journal.svg).not.toContain(LIGHT.blue);
    await expect(facts).toHaveText("journal, named in the script");
    await expect(look).toHaveCount(0);
    await expect(statement).toHaveText(/^print_it\.export\("output\/print_it\.svg", size: /);
    await show("talk");
    expect((await inForm(stage, LIGHT)).svg).not.toBe(journal.svg);
    await expect(facts).toHaveText("slide, named in the script");
    await expect(look).toHaveCount(0);
    // The dark form of `screen`, named in the script: dark in the light theme too.
    await show("night");
    expect((await inForm(stage, DARK)).svg).toContain(DARK.blue);
    await expect(facts).toHaveText("screen, named in the script");
    await expect(look).toHaveCount(0);
    await expect(statement).toHaveText(/^night\.export\("output\/night\.svg", size: /);
    // And the plot the script gives no theme: the viewer's `screen`, in the app's form.
    await show("plain");
    await inForm(stage, dark ? DARK : LIGHT);
    await expect(facts).toHaveText("screen, the viewer's: the script names none");
    await expect(look).toHaveValue("screen");
  }
});

test("in the dark theme Save writes the light form of `screen`, as its statement says, and `journal` beside it", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await scratch(page, press);
  await useExample(page);
  await press(page.getByRole("switch", { name: "Dark" }));
  await run(page, press);
  const plots = await toPlots(page, press);
  await inForm(plots.locator(".stage"), DARK);
  await press(
    plots.getByRole("group", { name: "Size" }).getByRole("button", { name: "One column" }),
  );
  await inForm(plots.locator(".stage"), DARK);
  const look = plots.getByRole("combobox", { name: "In the theme" });
  await expect(look).toHaveValue("screen");
  await expect(plots.getByTestId("save-form")).toHaveText(
    "A file is written in the light form of screen.",
  );
  await expect(plots.getByTestId("export-statement")).toHaveText(
    'schooling.theme(screen).export("output/schooling.svg", size: one_column)',
  );
  const save = async () => {
    const download = page.waitForEvent("download");
    await press(plots.getByRole("button", { name: "Save" }));
    return readFileSync(await (await download).path());
  };
  // The file is the one the released command line writes for that statement: light.
  const saved = await save();
  expect(createHash("sha256").update(saved).digest("hex")).toBe(
    digestOf("screen-schooling-one-column.svg"),
  );
  expect(saved.toString("utf8")).toMatch(/<g id="background">\n<rect [^>]*fill="#FFFFFF"/);
  // After the save the plot on the screen is still the dark form.
  await inForm(plots.locator(".stage"), DARK);
  await look.selectOption("journal");
  await expect(plots.getByTestId("save-form")).toHaveCount(0);
  await expect(plots.getByTestId("export-statement")).toHaveText(
    'schooling.export("output/schooling.svg", size: one_column)',
  );
  expect(
    (await save()).equals(
      readFileSync(new URL("../scripts/figures/schooling-one-column.svg", import.meta.url)),
    ),
  ).toBe(true);
  // Nothing of it is written into the script, whose own `export` would be as it always was.
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("after a statement run alone the figures are in `screen` still, drawn by one run of the script", async ({
  page,
  press,
}) => {
  const asked = await countAsked(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await scratch(page, press);
  await useExample(page);
  await run(page, press);
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run 1 · /);
  const ran = await asked("run");
  // The statement of line 17 alone: the page then shows results of two runs of the engine's.
  await cursorTo(page, 17);
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run 2 · /);
  await expect(page.getByRole("status")).toHaveText("done");
  // One run of the script, made by the interface for the figures under the Script place's
  // statements, brings the engine its plots. (Waited for, so that the test reads the same on
  // a quick machine and a slow one: whichever place asks first has its figures drawn by that
  // run, and until release 0.4, step 18, this test held that Plots, opened at once, was first.)
  await expect.poll(() => asked("run")).toBe(ran + 2);
  const plots = await toPlots(page, press);
  const light = await inForm(plots.locator(".stage"), LIGHT);
  expect(light.svg).toContain(LIGHT.blue);
  // Plots' own figure is laid out by the engine from what that run left; the switch needs none.
  await expect(page.getByTestId("draw-time")).toHaveText(/^laid out by the engine in \d/);
  expect(await asked("run")).toBe(ran + 2);
  await press(page.getByRole("switch", { name: "Dark" }));
  expect((await inForm(plots.locator(".stage"), DARK)).svg).toContain(DARK.blue);
  expect(await asked("run")).toBe(ran + 2);
});

test("at 1,024 by 768 the plot, its facts and Save with its theme are whole, in both themes", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await scratch(page, press);
  await run(page, press);
  const plots = await toPlots(page, press);
  for (const form of [LIGHT, DARK]) {
    if (form === DARK) await press(page.getByRole("switch", { name: "Dark" }));
    const shown = await inForm(plots.locator(".stage"), form);
    expect(shown.shown).toBeGreaterThan(500);
    // Nothing of the page is wider than the window, and the panel's parts are inside it.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    const panel = plots.getByRole("complementary", { name: "The plot" });
    for (const part of [
      panel.getByTestId("plot-theme"),
      panel.getByRole("combobox", { name: "Save as" }),
      panel.getByRole("button", { name: "Save" }),
      panel.getByRole("combobox", { name: "In the theme" }),
      panel.getByTestId("export-statement"),
      panel.getByRole("button", { name: "Copy as Zeff" }),
    ]) {
      await expect(part).toBeVisible();
      const box = (await part.boundingBox())!;
      const within = (await panel.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(within.x);
      expect(box.x + box.width).toBeLessThanOrEqual(within.x + within.width + 0.5);
      expect(box.y + box.height).toBeLessThanOrEqual(768);
    }
    // The statement names the theme, and wraps inside the panel.
    await expect(panel.getByTestId("export-statement")).toHaveText(
      /^shape\.theme\(screen\)\.export\("output\/shape\.svg", size: \[[\d.]+, [\d.]+\]\)$/,
    );
  }
});
