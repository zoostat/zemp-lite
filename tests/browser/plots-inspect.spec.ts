// The values under the pointer in the plot viewer (release 0.5, step 15; open decision #350,
// points 1, 2 and 6): a card beside the mark for a point, a box, a bar, a bin, a line and a
// term of a fit; a point ringed with guides to both axes; a click that opens the point's row
// in Data; and the same from the keyboard. Every figure on a card is the engine's: a point's
// values are held here to the cells of its row in Data, which the engine prints.
import type { Locator, Page } from "@playwright/test";
import { expect, test, write, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

/** One plot of each kind the step names, on the datasets the engine has with it. */
const SCRIPT = `let wages = dataset(wages).drop_missing(wage).add(lwage = log(wage))
let y2019 = wages.where(year == 2019)
let firms = dataset(firms)
let cloud = y2019.scatter(educ, lwage)
let boxes = y2019.boxplot(lwage, group: industry)
let counted = firms.bar(industry)
let yearly = wages.aggregate(mean_lwage = mean(lwage), by: [year, female])
let course = yearly.line(year, mean_lwage, color: female)
let fit = wages.reg(lwage ~ educ + exper + female + union, fe: year, cluster: worker)
let terms = fit.coef_plot()
let bins = y2019.histogram(lwage, bins: 30)
`;

async function drawn(page: Page, press: Press): Promise<Locator> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, SCRIPT);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Plots" }),
  );
  const plots = page.getByTestId("plots");
  await expect(plots.locator(".stage img")).toBeVisible();
  return plots;
}

/** Show a plot by the name its statement binds, and give the layer that answers the pointer. */
async function show(plots: Locator, press: Press, name: string): Promise<Locator> {
  await press(plots.getByRole("button", { name: `Show the plot ${name}`, exact: true }));
  const layer = plots.locator(".stage").getByTestId("inspect");
  await expect(layer).toBeVisible();
  return layer;
}

const card = (layer: Locator) => layer.getByTestId("inspect-card");
/** The card's lines, each a name and a value. */
const lines = async (layer: Locator) =>
  Object.fromEntries(
    await card(layer)
      .locator("dl div")
      .evaluateAll((rows) =>
        rows.map((row) => [
          row.querySelector("dt")?.textContent ?? "",
          row.querySelector("dd")?.textContent ?? "",
        ]),
      ),
  ) as Record<string, string>;

/** The middle of the ring on the page, where the pointer finds the same mark. */
async function ringAt(layer: Locator): Promise<{ x: number; y: number }> {
  const box = (await layer.getByTestId("inspect-ring").boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** The first mark, by the keys: the figure takes the focus and the right arrow goes to it. */
async function first(layer: Locator): Promise<void> {
  await layer.focus();
  await expect(layer).not.toHaveAttribute("data-marks", "", { timeout: 15_000 });
  await layer.press("ArrowRight");
  await expect(card(layer)).toBeVisible();
}

test("a point: its card, its ring and guides, by the pointer and by the keys, and its row opened in Data", async ({
  page,
  press,
}) => {
  const plots = await drawn(page, press);
  const layer = await show(plots, press, "cloud");
  await first(layer);
  // The card names the row and gives the point's two values, marked on the axes too.
  const title = (await card(layer).locator(".title").textContent()) ?? "";
  const row = Number(/^Row (\d+) of y2019$/.exec(title)?.[1]);
  expect(row).toBeGreaterThan(0);
  const byKeys = await lines(layer);
  // (The axis of `educ` has the variable's label for its title, and the card has it too.)
  const EDUC = "Years of schooling";
  expect(Object.keys(byKeys)).toEqual([EDUC, "lwage"]);
  await expect(layer.getByTestId("inspect-across")).toHaveText(byKeys[EDUC]!);
  await expect(layer.getByTestId("inspect-up")).toHaveText(byKeys.lwage!);
  await expect(card(layer).locator(".hint")).toHaveText(
    "Click, or press Enter, to open the row in Data",
  );
  // Another mark by the keys, and back; Escape goes back to the whole figure.
  await layer.press("ArrowRight");
  await expect(card(layer).locator(".title")).not.toHaveText(title);
  await layer.press("ArrowLeft");
  await expect(card(layer).locator(".title")).toHaveText(title);
  const at = await ringAt(layer);
  await layer.press("Escape");
  await expect(card(layer)).toHaveCount(0);
  await expect(layer.getByTestId("inspect-ring")).toHaveCount(0);
  // The pointer on the same place finds a point there, with a card of the same kind. (Points
  // of whole years of schooling lie on one another: the one found is the nearest.)
  await page.mouse.move(at.x - 30, at.y - 30);
  await page.mouse.move(at.x, at.y);
  await expect(card(layer)).toBeVisible();
  const pointed = (await card(layer).locator(".title").textContent()) ?? "";
  const found = Number(/^Row (\d+) of y2019$/.exec(pointed)?.[1]);
  expect(found).toBeGreaterThan(0);
  const byPointer = await lines(layer);
  // A click opens that row in Data, marked, and its cells are the card's values.
  await page.mouse.click(at.x, at.y);
  const data = page.getByTestId("data");
  await expect(data.getByTestId("row-asked")).toContainText(`Row ${found.toLocaleString("en-GB")}`);
  const marked = data.locator('[data-testid="data-row"].asked');
  await expect(marked).toBeVisible();
  await expect(marked.locator('[role="rowheader"]')).toHaveText(String(found));
  const heads = await data
    .locator('[role="columnheader"]')
    .evaluateAll((all) => all.map((one) => (one.textContent ?? "").replace(/[↑↓↕]/g, "").trim()));
  const cells = await marked.locator('[role="gridcell"]').allTextContents();
  const cell = (name: string) => cells[heads.findIndex((head) => head.startsWith(name)) - 1];
  expect(Number(cell("educ"))).toBe(Number(byPointer[EDUC]));
  expect(Number(cell("lwage"))).toBe(Number(byPointer.lwage));
});

test("a box, a bar, a bin, a line and a term of a fit each say what they show", async ({
  page,
  press,
}) => {
  const plots = await drawn(page, press);

  // A box: its five numbers and its rows, under the category it stands at.
  let layer = await show(plots, press, "boxes");
  await first(layer);
  await expect(card(layer).locator(".title")).toHaveText("Agriculture");
  const box = await lines(layer);
  expect(Object.keys(box)).toEqual([
    "Upper whisker",
    "Upper quartile",
    "Median",
    "Lower quartile",
    "Lower whisker",
    "Rows",
  ]);
  const five = ["Lower whisker", "Lower quartile", "Median", "Upper quartile", "Upper whisker"].map(
    (name) => Number(box[name]),
  );
  expect([...five].sort((a, b) => a - b)).toEqual(five);
  expect(Number(box.Rows)).toBeGreaterThan(0);

  // A bar the engine counted: its count and its share.
  layer = await show(plots, press, "counted");
  await first(layer);
  await expect(card(layer).locator(".title")).toHaveText("Agriculture");
  expect(await lines(layer)).toEqual({ Count: "13", Share: "0.0325" });

  // A bin: its range and its count.
  layer = await show(plots, press, "bins");
  await first(layer);
  await expect(card(layer).locator(".title")).toHaveText("Bin");
  const bin = await lines(layer);
  expect(bin.lwage).toMatch(/^\d\.\d+ to \d\.\d+$/);
  expect(bin.Count).toBe("1");

  // A term of a fit: its estimate, standard error, interval and p value.
  layer = await show(plots, press, "terms");
  await first(layer);
  const term = await lines(layer);
  expect(Object.keys(term)).toEqual([
    "Estimate",
    "Standard error",
    "Confidence interval (0.95)",
    "P value",
  ]);
  const [low, high] = term["Confidence interval (0.95)"]!.split(" to ").map(Number);
  expect(low!).toBeLessThan(Number(term.Estimate));
  expect(high!).toBeGreaterThan(Number(term.Estimate));

  // Lines: every line's value at the year under the pointer, with a guide there.
  layer = await show(plots, press, "course");
  await layer.focus();
  await expect(layer).not.toHaveAttribute("data-marks", "", { timeout: 15_000 });
  const place = (await layer.boundingBox())!;
  await page.mouse.move(place.x + place.width * 0.4, place.y + place.height * 0.5);
  await expect(layer.getByTestId("inspect-guide")).toHaveCount(1);
  await expect(card(layer).locator(".title")).toHaveText(/^Calendar year 20\d\d$/);
  const course = await lines(layer);
  expect(Object.keys(course)).toEqual(["mean_lwage, male", "mean_lwage, female"]);
  for (const value of Object.values(course)) expect(Number(value)).toBeGreaterThan(2);
  // The pointer gone, the card goes.
  await page.mouse.move(place.x - 20, place.y - 20);
  await expect(card(layer)).toHaveCount(0);
});
