// Zoom, pan and the legend in the plot viewer (release 0.5, step 16; open decision #350,
// points 3, 4 and 6): a drag over a panel sets the limits of its axes of numbers, with the
// other axis fitted where the plot zooms one way; Pan moves the view; a double-click, Reset
// or Escape goes back; a key of the legend hides its group, shows it alone, and brings it
// forward under the pointer. All of it is view state: the engine lays the kept plot out
// again with no run, the script is not touched, and a new run draws the plot as it is made.
import type { Locator, Page } from "@playwright/test";
import { expect, test, write, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

const SCRIPT = `let wages = dataset(wages).drop_missing(wage).add(lwage = log(wage))
let y2019 = wages.where(year == 2019)
let cloud = y2019.scatter(educ, lwage)
let bins = y2019.histogram(lwage, bins: 30)
let yearly = wages.aggregate(mean_lwage = mean(lwage), by: [year, female])
let course = yearly.line(year, mean_lwage, color: female)
`;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const foot = (page: Page) => page.getByTestId("foot-run");

async function drawn(page: Page, press: Press): Promise<Locator> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, SCRIPT);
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

interface Viewed {
  x?: [number, number];
  y?: [number, number];
  fit?: boolean;
  hidden?: { scale: string; place: number }[];
}
/** The view the layer asks for, once the figure under it is the figure of that view. */
async function viewOf(plots: Locator, layer: Locator): Promise<Viewed> {
  await expect(layer).toHaveAttribute("data-stale", "false");
  const text = (await layer.getAttribute("data-view"))!;
  await expect(plots.locator(".stage img").first()).toHaveAttribute("data-view", text);
  return JSON.parse(text) as Viewed;
}

/** A drag over the layer, between two places given as shares of its width and height. */
async function drag(
  page: Page,
  layer: Locator,
  from: [number, number],
  to: [number, number],
  during?: () => Promise<void>,
): Promise<void> {
  const box = (await layer.boundingBox())!;
  const at = ([across, down]: [number, number]) =>
    [box.x + across * box.width, box.y + down * box.height] as const;
  await page.mouse.move(...at(from));
  await page.mouse.down();
  await page.mouse.move(...at([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]), { steps: 4 });
  await page.mouse.move(...at(to), { steps: 4 });
  if (during !== undefined) await during();
  await page.mouse.up();
}

const marks = async (layer: Locator) => Number(await layer.getAttribute("data-marks"));

test("a drag zooms a cloud of points along both axes; Pan moves the view; Reset, the keys and Escape go back", async ({
  page,
  press,
}) => {
  test.setTimeout(90_000);
  const plots = await drawn(page, press);
  // The two buttons stand at the top right of the figure, on the line that names it, and
  // not in the row of Plots, which has no room for them at 1,024 pixels.
  const stage = plots.locator(".stage");
  const reset = stage.getByRole("button", { name: "Reset", exact: true });
  const pan = stage.getByRole("button", { name: "Pan", exact: true });
  const layer = await show(plots, press, "cloud");
  const [named, last, figure] = await Promise.all([
    stage.locator("h2").boundingBox(),
    reset.boundingBox(),
    stage.getByTestId("figure").boundingBox(),
  ]);
  expect(Math.abs(named!.y + named!.height / 2 - (last!.y + last!.height / 2))).toBeLessThan(4);
  expect(last!.y + last!.height).toBeLessThanOrEqual(figure!.y + 8);
  expect(Math.abs(last!.x + last!.width - (figure!.x + figure!.width))).toBeLessThan(40);
  await expect(layer).toHaveAttribute("data-ways", "across up");
  await expect(layer).toHaveAttribute("data-view", "{}");
  const all = await marks(layer);
  // The whole figure is shown: there is nothing to go back from, and the button says so.
  await expect(reset).toBeDisabled();
  await expect(reset).toHaveAttribute("title", /^The whole figure is shown/);
  await expect(pan).toHaveAttribute("aria-pressed", "false");

  // A drag: its rectangle is drawn while the button is down, and the limits are set when it
  // is let go.
  await drag(page, layer, [0.3, 0.3], [0.6, 0.7], async () => {
    await expect(layer.getByTestId("inspect-band")).toHaveCount(1);
  });
  await expect(layer.getByTestId("inspect-band")).toHaveCount(0);
  await expect(layer).not.toHaveAttribute("data-view", "{}");
  const near = await viewOf(plots, layer);
  expect(near.fit).toBeUndefined();
  expect(near.hidden).toBeUndefined();
  const [x0, x1] = near.x!;
  const [y0, y1] = near.y!;
  // Years of schooling run from 8 to 20 and log wages from under 2 to over 4.5.
  expect(x0).toBeGreaterThan(8);
  expect(x1).toBeLessThan(20);
  expect(x1 - x0).toBeGreaterThan(2);
  expect(y0).toBeGreaterThan(1.5);
  expect(y1).toBeLessThan(4.7);
  expect(y1 - y0).toBeGreaterThan(0.5);
  // Fewer marks are in sight, and each still says what it shows: a point in sight is
  // within the limits.
  await expect.poll(() => marks(layer)).toBeLessThan(all);
  expect(await marks(layer)).toBeGreaterThan(0);
  await layer.press("ArrowRight");
  const card = layer.getByTestId("inspect-card");
  await expect(card.locator(".title")).toHaveText(/^Row [\d,]+ of y2019$/);
  const schooling = Number(
    await card.locator("dl div", { hasText: "Years of schooling" }).locator("dd").textContent(),
  );
  expect(schooling).toBeGreaterThanOrEqual(x0);
  expect(schooling).toBeLessThanOrEqual(x1);
  await layer.press("Escape");
  await expect(card).toHaveCount(0);
  await expect(layer).toHaveAttribute("data-view", JSON.stringify(near));

  // Pan: a drag moves the view, by as much as the pointer moved.
  await expect(reset).toBeEnabled();
  await press(pan);
  await expect(pan).toHaveAttribute("aria-pressed", "true");
  await drag(page, layer, [0.4, 0.5], [0.5, 0.5]);
  await expect(layer).not.toHaveAttribute("data-view", JSON.stringify(near));
  const moved = await viewOf(plots, layer);
  // To the right by a tenth of the layer: the limits along x go down, as far apart as they were.
  expect(moved.x![0]).toBeLessThan(x0);
  expect(moved.x![1]).toBeLessThan(x1);
  expect(moved.x![1] - moved.x![0]).toBeCloseTo(x1 - x0, 1);
  expect(moved.y![0]).toBeCloseTo(y0, 1);
  expect(moved.y![1]).toBeCloseTo(y1, 1);
  await press(pan);
  await expect(pan).toHaveAttribute("aria-pressed", "false");

  // Reset goes back to the whole figure.
  await press(reset);
  await expect(layer).toHaveAttribute("data-view", "{}");
  await viewOf(plots, layer);
  await expect.poll(() => marks(layer)).toBe(all);
  await expect(reset).toBeDisabled();

  // The same from the keys: + comes nearer, - goes further, Shift with an arrow moves the
  // view, and Escape goes back.
  await layer.focus();
  await layer.press("+");
  await expect(layer).not.toHaveAttribute("data-view", "{}");
  const nearer = await viewOf(plots, layer);
  await layer.press("+");
  await expect(layer).not.toHaveAttribute("data-view", JSON.stringify(nearer));
  const nearest = await viewOf(plots, layer);
  expect(nearest.x![1] - nearest.x![0]).toBeLessThan(nearer.x![1] - nearer.x![0]);
  expect(nearest.y![1] - nearest.y![0]).toBeLessThan(nearer.y![1] - nearer.y![0]);
  await layer.press("Shift+ArrowRight");
  await expect(layer).not.toHaveAttribute("data-view", JSON.stringify(nearest));
  const right = await viewOf(plots, layer);
  expect(right.x![0]).toBeGreaterThan(nearest.x![0]);
  expect(right.y).toEqual(nearest.y);
  await layer.press("Shift+ArrowUp");
  await expect(layer).not.toHaveAttribute("data-view", JSON.stringify(right));
  const higher = await viewOf(plots, layer);
  expect(higher.y![0]).toBeGreaterThan(right.y![0]);
  expect(higher.x).toEqual(right.x);
  await layer.press("-");
  await expect(layer).not.toHaveAttribute("data-view", JSON.stringify(higher));
  const further = await viewOf(plots, layer);
  expect(further.x![1] - further.x![0]).toBeGreaterThan(higher.x![1] - higher.x![0]);
  await layer.press("Escape");
  await expect(layer).toHaveAttribute("data-view", "{}");

  // Nothing was run for any of it, and the script was not touched.
  await expect(foot(page)).toContainText("Run 1");
  await expect(plots.getByTestId("plot-edited")).toHaveCount(0);
});

test("a histogram zooms along x with y fitted; a key hides its group, shows it alone and brings it forward; a new run draws the plot as it is made", async ({
  page,
  press,
}) => {
  test.setTimeout(120_000);
  const plots = await drawn(page, press);
  const reset = page.getByRole("button", { name: "Reset", exact: true });

  // A histogram: the drag sets the limits along x alone, across the whole height, and the
  // engine fits y to the bins in sight. A double-click goes back.
  let layer = await show(plots, press, "bins");
  await expect(layer).toHaveAttribute("data-ways", "across");
  await drag(page, layer, [0.2, 0.4], [0.45, 0.5], async () => {
    const band = (await layer.getByTestId("inspect-band").boundingBox())!;
    const whole = (await layer.boundingBox())!;
    expect(band.height).toBeGreaterThan(whole.height * 0.7);
  });
  await expect(layer).toHaveAttribute("data-view", /^\{"x":\[[-\d.]+,[-\d.]+\],"fit":true\}$/);
  await viewOf(plots, layer);
  await expect(reset).toBeEnabled();
  const box = (await layer.boundingBox())!;
  await page.mouse.dblclick(box.x + box.width * 0.5, box.y + box.height * 0.2);
  await expect(layer).toHaveAttribute("data-view", "{}");
  await viewOf(plots, layer);

  // The legend of the lines: a key for each group.
  layer = await show(plots, press, "course");
  await expect(layer).toHaveAttribute("data-ways", "across");
  const keys = layer.getByTestId("inspect-key");
  await expect(keys).toHaveCount(2);
  const male = layer.getByRole("button", { name: "male", exact: true });
  const female = layer.getByRole("button", { name: "female", exact: true });
  await expect(male).toHaveAttribute("aria-pressed", "true");
  const hiddenFemale = '{"hidden":[{"scale":"color","place":2}]}';
  const hiddenMale = '{"hidden":[{"scale":"color","place":1}]}';

  // Under the pointer, a key brings its group forward: the group's marks are laid over
  // the figure, and go when the pointer leaves the key.
  await male.hover();
  await expect(plots.getByTestId("figure-front")).toHaveCount(1);
  const panel = (await layer.boundingBox())!;
  await page.mouse.move(panel.x + panel.width * 0.4, panel.y + panel.height * 0.5);
  await expect(plots.getByTestId("figure-front")).toHaveCount(0);
  // The lines' card names both groups.
  const names = () =>
    layer
      .getByTestId("inspect-card")
      .locator("dt")
      .evaluateAll((all) => all.map((one) => one.textContent));
  await expect.poll(names).toEqual(["mean_lwage, male", "mean_lwage, female"]);

  // Clicked, a key hides its group: the figure is laid out without it, and the card under
  // the pointer has the other group alone. Clicked again, it shows it.
  await female.click();
  await expect(layer).toHaveAttribute("data-view", hiddenFemale);
  await viewOf(plots, layer);
  await expect(female).toHaveAttribute("aria-pressed", "false");
  await expect(female).toHaveAttribute("title", "Show female");
  await page.mouse.move(panel.x + panel.width * 0.4, panel.y + panel.height * 0.5);
  await page.mouse.move(panel.x + panel.width * 0.41, panel.y + panel.height * 0.5);
  await expect.poll(names).toEqual(["mean_lwage, male"]);
  await female.click();
  await expect(layer).toHaveAttribute("data-view", "{}");
  await viewOf(plots, layer);

  // Double-clicked, a key shows its group alone, and double-clicked again, all.
  await female.dblclick();
  await expect(layer).toHaveAttribute("data-view", hiddenMale);
  await viewOf(plots, layer);
  await expect(male).toHaveAttribute("aria-pressed", "false");
  await female.dblclick();
  await expect(layer).toHaveAttribute("data-view", "{}");
  await viewOf(plots, layer);
  // From the keys: Enter hides, and Enter with Shift shows alone.
  await male.focus();
  await page.keyboard.press("Enter");
  await expect(layer).toHaveAttribute("data-view", hiddenMale);
  await page.keyboard.press("Enter");
  await expect(layer).toHaveAttribute("data-view", "{}");
  await page.keyboard.press("Shift+Enter");
  await expect(layer).toHaveAttribute("data-view", hiddenFemale);
  await viewOf(plots, layer);

  // A zoom beside a hidden group: both are the view, and Reset goes back to the whole
  // figure with the group still hidden.
  await drag(page, layer, [0.3, 0.4], [0.6, 0.5]);
  await expect(layer).toHaveAttribute(
    "data-view",
    /^\{"x":\[[\d.]+,[\d.]+\],"fit":true,"hidden":\[\{"scale":"color","place":2\}\]\}$/,
  );
  await viewOf(plots, layer);
  await press(reset);
  await expect(layer).toHaveAttribute("data-view", hiddenFemale);

  // No run was made for any of it. A new run draws the plot as its script makes it: the
  // view is gone.
  await expect(foot(page)).toContainText("Run 1");
  await press(places(page).getByRole("button", { name: "Script" }));
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(foot(page)).toContainText("Run 2", { timeout: 30_000 });
  await press(places(page).getByRole("button", { name: "Plots" }));
  layer = await show(plots, press, "course");
  await expect(layer).toHaveAttribute("data-view", "{}");
  await expect(layer.getByRole("button", { name: "female", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await viewOf(plots, layer);
});

test("a pan of a figure of many points moves the picture with the pointer and asks the engine once, at its end", async ({
  page,
  press,
}) => {
  // A figure of many marks takes the engine and the page a moment to draw: drawn at every
  // place the pointer passes, it would hold the drag up. The figure shown is moved as a
  // picture, and the engine lays the plot out within the new limits when the button is let go.
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(
    page,
    `let x = dist.normal().draw(n: 15000, seed: 1)
let y = dist.normal().draw(n: 15000, seed: 2)
let many = frame(x = x, y = y).scatter(x, y)
`,
  );
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
  await press(places(page).getByRole("button", { name: "Plots" }));
  const plots = page.getByTestId("plots");
  const img = plots.locator(".stage img").first();
  await expect(img).toBeVisible({ timeout: 30_000 });
  const layer = plots.locator(".stage").getByTestId("inspect");
  await layer.focus();
  await expect(layer).toHaveAttribute("data-marks", "15000", { timeout: 30_000 });
  await press(page.getByRole("button", { name: "Pan", exact: true }));

  const box = (await layer.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5 + 60, box.y + box.height * 0.5 + 30, { steps: 6 });
  // The button is still down: the view is the one the pointer has reached, the figure shown
  // is still the whole one, moved by as much as the pointer, and nothing is being drawn.
  await expect(layer).not.toHaveAttribute("data-view", "{}");
  await expect(layer).toHaveAttribute("data-stale", "true");
  await expect(img).toHaveAttribute("data-view", "{}");
  const moved = await img.evaluate((one: HTMLElement) => one.style.transform);
  const [right, down] = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(moved)!.slice(1).map(Number);
  expect(right).toBeGreaterThan(55);
  expect(right).toBeLessThan(65);
  expect(down).toBeGreaterThan(26);
  expect(down).toBeLessThan(34);
  await expect(plots.getByTestId("drawing")).toHaveCount(0);
  await page.mouse.up();
  // Let go: the engine's figure of the view takes its place, where the picture was moved to.
  const text = (await layer.getAttribute("data-view"))!;
  await expect(img).toHaveAttribute("data-view", text, { timeout: 30_000 });
  await expect(layer).toHaveAttribute("data-stale", "false");
  expect(await img.evaluate((one: HTMLElement) => one.style.transform)).toBe("");
  const view = JSON.parse(text) as Viewed;
  // To the right and down: the limits along x go down and those along y go up.
  expect(view.x![0] + view.x![1]).toBeLessThan(0);
  expect(view.y![0] + view.y![1]).toBeGreaterThan(0);
});
