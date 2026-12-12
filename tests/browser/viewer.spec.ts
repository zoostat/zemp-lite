// The plot viewer (release 0.1, step 12): the gallery strip, compare, pop out, the journal
// sizes, and a figure saved by the engine's `export`.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { expect, test, useExample } from "./support";

const READY = "engine Zeff 0.10.0 ready";
const kept = (name: string) => readFileSync(new URL(`../scripts/figures/${name}`, import.meta.url));
/** The SHA-256 of a file the released command line wrote in the theme `screen`, by its name. */
const digestOf = (name: string) =>
  kept("screen-figures.sha256")
    .toString("utf8")
    .split("\n")
    .map((line) => line.split(/\s+/))
    .find(([, file]) => file === name)?.[0];

/** Run the example and open the plot viewer, which is the Plots place, in a window of `width`. */
async function viewer(
  page: Page,
  press: (target: Locator) => Promise<void>,
  width = 1400,
): Promise<Locator> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Plots" }),
  );
  const plots = page.getByTestId("plots");
  await expect(plots.locator(".stage img")).toBeVisible();
  return plots;
}

/** The image of a figure: the size it is shown at, and the size the SVG gives itself, in pixels. */
async function sizes(image: Locator) {
  await expect(image).toBeVisible();
  return image.evaluate((node) => {
    const img = node as HTMLImageElement;
    const svg = decodeURIComponent(img.src.slice(img.src.indexOf(",") + 1));
    const own = /<svg[^>]*\swidth="([\d.]+)pt"\sheight="([\d.]+)pt"/.exec(svg);
    return {
      shown: [img.width, img.height] as [number, number],
      own: [(Number(own?.[1]) * 96) / 72, (Number(own?.[2]) * 96) / 72] as [number, number],
      svg,
    };
  });
}

test("the viewer shows a plot drawn to fit, and the strip holds every plot of the run as a thumbnail", async ({
  page,
  press,
}) => {
  // A window whose place for the plot is narrower than the 1,100 pixels a figure is drawn at
  // most, so that the figure drawn to fit fills it.
  const plots = await viewer(page, press, 1280);
  await expect(plots.locator(".stage").getByRole("heading", { level: 2 })).toHaveText(
    /line 17\s+w2010 · log\(wage\) against educ/,
  );
  const stage = (await plots.locator(".stage").boundingBox())!;
  const main = await sizes(plots.locator(".stage img"));
  // Drawn to fit the pane: nearly all its width and height, at the figure's own size.
  expect(main.shown[0]).toBeGreaterThan(stage.width - 60);
  expect(main.shown[1]).toBeGreaterThan(stage.height - 80);
  expect(Math.abs(main.own[0] - main.shown[0])).toBeLessThan(1);

  const strip = plots.getByRole("list", { name: "Plots of each script's latest run" });
  const thumbs = strip.getByRole("listitem");
  await expect(thumbs).toHaveCount(2);
  await expect(thumbs.nth(0)).toContainText("w2010 · log(wage) against educ");
  await expect(thumbs.nth(1)).toContainText("w2010 · log(wage)");
  await expect(thumbs.nth(0).locator("img")).toBeVisible();
  await expect(thumbs.nth(1).locator("img")).toBeVisible();
  // A click on a thumbnail shows its plot.
  await press(strip.getByRole("button", { name: "Show the plot w2010 · log(wage)", exact: true }));
  await expect(plots.locator(".stage").getByRole("heading", { level: 2 })).toHaveText(
    /line 21\s+w2010 · log\(wage\)$/,
  );
  await expect(thumbs.nth(1)).toHaveClass(/on/);
  const second = await sizes(plots.locator(".stage img"));
  expect(second.svg).not.toBe(main.svg);
});

test("the thumbnails are reordered with the keyboard, and by dragging one to another's place", async ({
  page,
  press,
  mouseWorks,
  browserName,
}) => {
  const plots = await viewer(page, press);
  const strip = plots.getByRole("list", { name: "Plots of each script's latest run" });
  const names = () => strip.locator(".name").allTextContents();
  expect(await names()).toEqual(["w2010 · log(wage) against educ", "w2010 · log(wage)"]);
  await strip.getByRole("button", { name: "Show the plot w2010 · log(wage) against educ" }).focus();
  await page.keyboard.press("Alt+ArrowRight");
  await expect.poll(names).toEqual(["w2010 · log(wage)", "w2010 · log(wage) against educ"]);
  await page.keyboard.press("Alt+ArrowLeft");
  await expect.poll(names).toEqual(["w2010 · log(wage) against educ", "w2010 · log(wage)"]);
  // Dragging with the mouse, where the test browser carries a drag out as a person's does.
  if (mouseWorks && browserName === "chromium") {
    await strip.getByRole("listitem").nth(0).dragTo(strip.getByRole("listitem").nth(1));
    await expect.poll(names).toEqual(["w2010 · log(wage)", "w2010 · log(wage) against educ"]);
  }
});

test("two plots are pinned side by side, each drawn to fit its half", async ({ page, press }) => {
  const plots = await viewer(page, press);
  const single = await sizes(plots.locator(".stage img"));
  const pins = plots.getByRole("checkbox", { name: "Compare" });
  await press(pins.nth(0));
  // One plot pinned is no comparison yet.
  await expect(plots.getByTestId("comparing")).toHaveCount(0);
  await press(pins.nth(1));
  await expect(plots.getByTestId("comparing")).toHaveText("comparing 2");
  const images = plots.locator(".stage img");
  await expect(images).toHaveCount(2);
  const left = (await images.nth(0).boundingBox())!;
  const right = (await images.nth(1).boundingBox())!;
  expect(Math.abs(left.y - right.y)).toBeLessThan(2);
  expect(right.x).toBeGreaterThan(left.x + left.width);
  // Each is drawn afresh for its half, not the one figure made smaller.
  const half = await sizes(images.nth(0));
  expect(half.shown[0]).toBeLessThan(single.shown[0] * 0.6);
  expect(Math.abs(half.own[0] - half.shown[0])).toBeLessThan(1);
  await expect(plots.locator(".stage").getByRole("heading", { level: 2 })).toHaveText([
    /line 17/,
    /line 21/,
  ]);
  await press(plots.getByRole("button", { name: "Unpin all" }));
  await expect(images).toHaveCount(1);
  await expect(pins.nth(0)).not.toBeChecked();
});

test("a plot is previewed at the sizes of a journal column, a page's width and a slide", async ({
  page,
  press,
}) => {
  const plots = await viewer(page, press);
  // The plot's panel closed, so that a slide has room at its true size.
  await press(plots.getByRole("button", { name: "The plot", exact: true }));
  const image = plots.locator(".stage img");
  const group = plots.getByRole("group", { name: "Size" });
  for (const [name, mm, px, pt] of [
    ["One column", "89 × 66 mm", [336, 249], "252.283"],
    ["Two columns", "183 × 110 mm", [692, 416], "518.74"],
    ["Slide", "254 × 143 mm", [960, 540], "720"],
  ] as const) {
    await press(group.getByRole("button", { name }));
    await expect(plots.getByText(mm)).toBeVisible();
    await expect(image).toHaveAttribute("data-size", `${px[0]}x${px[1]}`);
    const drawn = await sizes(image);
    // The figure is the engine's at that page: its width in points is the page's.
    expect(drawn.svg).toContain(`width="${pt}`);
    expect(Math.abs(drawn.own[0] - drawn.shown[0])).toBeLessThan(1);
  }
  await press(group.getByRole("button", { name: "Fit" }));
  await expect.poll(async () => (await sizes(image)).shown[0]).toBeGreaterThan(960);
});

for (const format of ["svg", "pdf", "png"] as const) {
  test(`a plot saved as ${format.toUpperCase()} at one-column size is the file \`zeff run\` 0.10.0 writes, byte for byte`, async ({
    page,
    press,
  }) => {
    const plots = await viewer(page, press);
    await press(
      plots.getByRole("group", { name: "Size" }).getByRole("button", { name: "One column" }),
    );
    await plots.getByLabel("Save as").selectOption(format);
    // Save offers the look on the screen first (open decision #349, point 5; release 0.4,
    // step 5): the script names no theme, so the statement beside it gives the plot the
    // theme `screen`, and the file is the one the released command line wrote for that
    // statement (`tests/scripts/figures/screen-figures.sha256`).
    const theme = plots.getByRole("combobox", { name: "In the theme" });
    await expect(theme).toHaveValue("screen");
    await expect(theme.locator("option")).toHaveText(["screen, as shown", "journal, for print"]);
    await expect(plots.getByTestId("export-statement")).toHaveText(
      `schooling.theme(screen).export("output/schooling.${format}", size: one_column)`,
    );
    const save = async () => {
      const download = page.waitForEvent("download");
      await press(plots.getByRole("button", { name: "Save" }));
      const saved = await download;
      expect(saved.suggestedFilename()).toBe(`schooling.${format}`);
      return readFileSync(await saved.path());
    };
    expect(
      createHash("sha256")
        .update(await save())
        .digest("hex"),
    ).toBe(digestOf(`screen-schooling-one-column.${format}`));
    // With `journal` beside it: the statement names no theme, as `export` needs none for
    // it, and the file is the one the command line writes for a script that names none.
    await theme.selectOption("journal");
    await expect(plots.getByTestId("export-statement")).toHaveText(
      `schooling.export("output/schooling.${format}", size: one_column)`,
    );
    expect((await save()).equals(kept(`schooling-one-column.${format}`))).toBe(true);
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
}

test("saved to fit, a figure has the size it is shown at, and the statement says so", async ({
  page,
  press,
}) => {
  const plots = await viewer(page, press);
  const shown = await sizes(plots.locator(".stage img"));
  const statement = (await plots.getByTestId("export-statement").textContent()) ?? "";
  const size = /size: \[([\d.]+), ([\d.]+)\]\)$/.exec(statement);
  expect(size).not.toBeNull();
  // Millimetres of the place on the screen: a pixel is 25.4/96 mm.
  expect(Math.abs((Number(size![1]) * 96) / 25.4 - shown.shown[0])).toBeLessThan(40);
  await press(plots.getByRole("button", { name: "Copy as Zeff" }));
  await expect(plots.getByRole("button", { name: /Copied|Copy as Zeff/ })).toBeVisible();
});

test("a plot pops out into a window of its own, which redraws it to fit when resized", async ({
  page,
  press,
}) => {
  const plots = await viewer(page, press);
  const opening = page.waitForEvent("popup");
  await press(plots.getByRole("button", { name: "Pop out" }));
  const popup = await opening;
  await expect(popup).toHaveTitle("Plot: w2010 · log(wage) against educ");
  await expect(popup.getByRole("heading", { level: 1 })).toHaveText(
    /line 17\s+w2010 · log\(wage\) against educ/,
  );
  const image = popup.locator("img");
  await popup.setViewportSize({ width: 900, height: 640 });
  await expect
    .poll(async () => (await sizes(image)).shown, { timeout: 10_000 })
    .toEqual([876, 576]);
  const first = await sizes(image);
  expect(Math.abs(first.own[0] - first.shown[0])).toBeLessThan(1);
  await popup.setViewportSize({ width: 600, height: 500 });
  await expect
    .poll(async () => (await sizes(image)).shown, { timeout: 10_000 })
    .toEqual([576, 436]);
  // A plot's own window is not the app: however narrow, it is never told that Zemp Lite is
  // made for a computer (open decision #243).
  await expect(popup.getByTestId("computer-notice")).toHaveCount(0);
  await expect(popup.getByRole("dialog")).toHaveCount(0);
  const second = await sizes(image);
  expect(Math.abs(second.own[0] - second.shown[0])).toBeLessThan(1);
  expect(second.svg).not.toBe(first.svg);
  // The popped window has this window's look: its fonts and its colours.
  expect(await popup.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain(
    "Atkinson Hyperlegible Next",
  );
  // It follows this window's switch (release 0.4, step 5): its plot, which the script gives
  // no theme, is laid out again in the dark form of `screen`, and its own ground turns too.
  const ground = () =>
    image.evaluate((node) => {
      const src = (node as HTMLImageElement).src;
      const svg = decodeURIComponent(src.slice(src.indexOf(",") + 1));
      return /<g id="background">\s*<rect[^>]*\sfill="(#[0-9A-F]{6})"/.exec(svg)?.[1];
    });
  expect(await ground()).toBe("#FFFFFF");
  expect(await popup.evaluate(() => document.documentElement.dataset["theme"])).toBe("light");
  await press(page.getByRole("switch", { name: "Dark" }));
  await expect.poll(ground, { timeout: 10_000 }).toBe("#15171D");
  expect(await popup.evaluate(() => document.documentElement.dataset["theme"])).toBe("dark");
  await press(page.getByRole("switch", { name: "Dark" }));
  await expect.poll(ground, { timeout: 10_000 }).toBe("#FFFFFF");
  // It closes with the project.
  const closed = popup.waitForEvent("close");
  await press(page.getByRole("button", { name: "All projects" }));
  await closed;
});

test("the viewer is opened with ⌘K too, as the Plots place, and Script goes back", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("plot viewer");
  await page.keyboard.press("Enter");
  const plots = page.getByTestId("plots");
  await expect(plots.locator(".stage img")).toBeVisible();
  await expect(
    plots.getByRole("list", { name: "Plots of each script's latest run" }).getByRole("listitem"),
  ).toHaveCount(2);
  // The viewer is the Plots place, and the top bar says so.
  const places = page.getByRole("navigation", { name: "Places" });
  await expect(places.getByRole("button", { name: "Plots" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await press(places.getByRole("button", { name: "Script" }));
  await expect(page.getByRole("textbox", { name: "The script", exact: true })).toBeVisible();
  await expect(plots).toHaveCount(0);
  await expect(places.getByRole("button", { name: "Script" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("the viewer says so where the last run drew no plot", async ({ page, press }) => {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("plot viewer");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("plots")).toContainText("Run the script to see its plots here.");
});

test("the Plots place: the plots of the run as a strip of its row, the plot in the middle, and its panel at the right with its statement, its size and Save", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  const places = page.getByRole("navigation", { name: "Places" });
  await expect(places.getByRole("button", { name: "Script" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await press(places.getByRole("button", { name: "Plots" }));
  await expect(places.getByRole("button", { name: "Plots" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // Release 0.3.1, step 9 (open decision #245): until then the plots were a pane at the left
  // and the plot's facts a pane at the right, each with a link and a × of its own.
  const bar = page.getByRole("toolbar", { name: "Plots: its panes and its controls" });
  await expect(page.getByRole("button", { name: "Plots of the run" })).toHaveCount(0);
  const aboutLink = bar.getByRole("button", { name: "The plot", exact: true });
  await expect(aboutLink).toHaveAttribute("aria-pressed", "true");
  const list = page.getByRole("list", { name: "Plots of each script's latest run" });
  await expect(list).toBeVisible();
  // Each plot by its name, its line and its kind, as the engine's table of what it drew names it.
  await expect(list).toContainText("w2010 · log(wage) against educ");
  await expect(list).toContainText("line 17 · fit band, points, fit line");
  await expect(list).toContainText("line 21 · histogram");
  // The plot's own pane: its statement as the script has it, its line, its kind and the size
  // it is saved at, which is the size it is shown at while it is drawn to fit.
  const about = page.getByRole("complementary", { name: "The plot" });
  // The plot was printed by its name: the statement that bound the name stands over it.
  await expect(about.getByTestId("code")).toHaveText(
    "let schooling = w2010.scatter(educ, log(wage), fit: linear) schooling",
  );
  const facts = about.getByTestId("plot-facts");
  await expect(facts).toContainText("line 17");
  await expect(facts).toContainText(/Kind\s*fit band, points, fit line/);
  await expect(facts).toContainText(/Export size\s*[\d.]+ × [\d.]+ mm, to fit/);
  // It follows the plot chosen, and the page chosen for its size.
  await press(list.getByRole("button", { name: /^Show the plot/ }).last());
  await expect(about.getByTestId("code")).toHaveText(
    "let shape = w2010.plot(x: log(wage)).histogram(bins: 30) shape",
  );
  await expect(facts).toContainText("line 21");
  await press(bar.getByRole("button", { name: "One column", exact: true }));
  await expect(facts).toContainText(/Export size\s*[\d.]+ × [\d.]+ mm, one column/);
  await press(bar.getByRole("button", { name: "Fit", exact: true }));
  // The line is a link to the statement in the script, and Plots comes back as it was left.
  // The pane names the script and the line, a link to it (open decision #298, point 5).
  await press(facts.getByRole("button", { name: "scripts/main.zeff, line 21" }));
  await expect(places.getByRole("button", { name: "Script" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("21");
  await press(places.getByRole("button", { name: "Plots" }));
  await expect(about.getByTestId("code")).toContainText("let shape");
  // The strip is in the row, across the place's top, its plots side by side; the sizes and
  // Pop out stand after it; the plot is under the row, and its panel at the plot's right.
  const boxes = {
    row: (await bar.boundingBox())!,
    strip: (await list.boundingBox())!,
    first: (await list.getByRole("listitem").first().boundingBox())!,
    last: (await list.getByRole("listitem").last().boundingBox())!,
    sizes: (await bar.getByRole("group", { name: "Size" }).boundingBox())!,
    out: (await bar.getByRole("button", { name: "Pop out" }).boundingBox())!,
    stage: (await page.getByTestId("plots").locator(".stage").boundingBox())!,
    panel: (await about.boundingBox())!,
  };
  expect(boxes.strip.y).toBeGreaterThanOrEqual(boxes.row.y);
  expect(boxes.strip.y + boxes.strip.height).toBeLessThanOrEqual(boxes.row.y + boxes.row.height);
  expect(boxes.last.x).toBeGreaterThanOrEqual(boxes.first.x + boxes.first.width);
  expect(Math.abs(boxes.last.y - boxes.first.y)).toBeLessThan(2);
  expect(boxes.sizes.x).toBeGreaterThanOrEqual(boxes.strip.x + boxes.strip.width);
  expect(boxes.out.x).toBeGreaterThanOrEqual(boxes.sizes.x + boxes.sizes.width);
  expect(boxes.stage.y).toBeGreaterThanOrEqual(boxes.row.y + boxes.row.height - 1);
  expect(boxes.panel.x).toBeGreaterThanOrEqual(boxes.stage.x + boxes.stage.width - 1);
  expect(Math.round(boxes.panel.x + boxes.panel.width)).toBe(page.viewportSize()!.width);
  expect(boxes.panel.width).toBe(300);
  // The panel holds, under the plot's facts, the format with Save and the statement that
  // saves the figure, with Copy as Zeff.
  await expect(about.getByRole("heading", { level: 3 })).toHaveText(["The plot", "Save it"]);
  await expect(about.getByRole("combobox", { name: "Save as" })).toHaveValue("svg");
  await expect(about.getByRole("button", { name: "Save" })).toBeVisible();
  await expect(about.getByTestId("export-statement")).toHaveText(
    /^shape\.theme\(screen\)\.export\("output\/shape\.svg", size: \[[\d.]+, [\d.]+\]\)$/,
  );
  await expect(about.getByRole("button", { name: "Copy as Zeff" })).toBeVisible();
  // The plot's facts name the theme it is shown in, the viewer's where the script names none.
  await expect(about.getByTestId("plot-theme")).toHaveText(
    "screen, the viewer's: the script names none",
  );
  // The panel's word closes and opens it; closed, the plot has the place's whole width.
  await press(aboutLink);
  await expect(about).toHaveCount(0);
  await expect(aboutLink).toHaveAttribute("aria-pressed", "false");
  await expect
    .poll(async () => {
      const stage = (await page.getByTestId("plots").locator(".stage").boundingBox())!;
      return Math.round(stage.x + stage.width);
    })
    .toBe(page.viewportSize()!.width);
  await press(aboutLink);
  await expect(about).toBeVisible();
  await expect(list).toBeVisible();
});
