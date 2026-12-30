// A causal graph in the plot viewer (release 0.5, step 17; open decisions #350, point 8, and
// #193): a variable under the pointer gives its part and what it causes and is caused by, an
// arrow the paths that run along it; a variable is dragged, as view state, and the viewer
// says that its places are no longer the script's; Copy as Zeff gives the statement that
// places the variables as shown, and pasted and run it draws them there.
import type { Locator, Page } from "@playwright/test";
import { expect, test, write, ownProject, scriptText } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

const GRAPH = `let g = dag {
    ability -> training -> productivity
    ability -> productivity
    training -> tenure -> productivity
    [age, region] -> training
    latent ability
}
`;
const PLOT = "let drawn = g.plot(exposure: training, outcome: productivity)";
// The variables in the order of the graph, which is the order the keys reach them in.
const NAMES = ["ability", "training", "productivity", "tenure", "age", "region"];

// Copying asks the browser for the clipboard; Chromium under test grants it only when told.
test.beforeEach(async ({ browserName, context }) => {
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  }
});

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const foot = (page: Page) => page.getByTestId("foot-run");

/** Run a script in a project of the test's own and show its graph in Plots; the graph's layer. */
async function drawn(page: Page, press: Press, script: string): Promise<Locator> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, script);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
  await press(places(page).getByRole("button", { name: "Plots" }));
  return ready(page);
}

/** The layer over the graph shown, once the engine has said where the graph stands and what it is. */
async function ready(page: Page): Promise<Locator> {
  const layer = page.getByTestId("plots").locator(".stage").getByTestId("graph");
  await expect(layer).toBeVisible({ timeout: 30_000 });
  await layer.focus();
  await expect(layer).toHaveAttribute("data-ready", "true", { timeout: 15_000 });
  return layer;
}

/** The places the layer shows, once the figure under it is the figure of its view. */
async function placesOf(page: Page, layer: Locator): Promise<[number, number][]> {
  await expect(layer).toHaveAttribute("data-stale", "false");
  const view = (await layer.getAttribute("data-view"))!;
  await expect(page.getByTestId("plots").locator(".stage img").first()).toHaveAttribute(
    "data-view",
    view,
  );
  return JSON.parse((await layer.getAttribute("data-places"))!) as [number, number][];
}

/** The middle of a variable's outline on the screen. */
async function middle(layer: Locator, name: string): Promise<{ x: number; y: number }> {
  const box = (await layer.locator(`[data-node="${NAMES.indexOf(name)}"]`).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** A place on an arrow's line on the screen: half the way along it. */
const onArrow = (layer: Locator, edge: number) =>
  layer.locator(`[data-edge="${edge}"]`).evaluate((path: SVGPathElement) => {
    const at = path.getPointAtLength(path.getTotalLength() / 2);
    const on = at.matrixTransform(path.getScreenCTM()!);
    return { x: on.x, y: on.y };
  });

/** Drag a variable by a number of pixels. */
async function drag(
  page: Page,
  layer: Locator,
  name: string,
  right: number,
  down: number,
  during?: () => Promise<void>,
): Promise<void> {
  const from = await middle(layer, name);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + right / 2, from.y + down / 2, { steps: 4 });
  await page.mouse.move(from.x + right, from.y + down, { steps: 4 });
  if (during !== undefined) await during();
  await page.mouse.up();
}

test("a variable says its part and what it causes and is caused by, and an arrow the paths along it, by the pointer and by the keys", async ({
  page,
  press,
}) => {
  test.setTimeout(90_000);
  const layer = await drawn(page, press, `${GRAPH}${PLOT}\n`);
  const card = layer.getByTestId("graph-card");
  const said = layer.getByTestId("graph-said");
  await page.mouse.move(5, 5);
  await layer.press("Escape");
  await expect(card).toHaveCount(0);

  // A variable under the pointer.
  const tenure = await middle(layer, "tenure");
  await page.mouse.move(tenure.x, tenure.y);
  await expect(card).toBeVisible();
  await expect(card.locator(".title")).toHaveText("tenure");
  await expect(card.locator("dl > div")).toHaveText([
    /^Part\s*mediator$/,
    /^Caused by\s*training$/,
    /^Causes\s*productivity$/,
  ]);
  await expect(card).toContainText(
    "On a causal path from training to productivity. Adjusting for it takes away the part of the effect that runs through it.",
  );
  await expect(card).toContainText("Drag it to move it.");
  // The card stands beside the variable, inside the figure.
  const [box, frame] = await Promise.all([card.boundingBox(), layer.boundingBox()]);
  expect(box!.x).toBeGreaterThanOrEqual(frame!.x);
  expect(box!.x + box!.width).toBeLessThanOrEqual(frame!.x + frame!.width);
  expect(box!.y + box!.height).toBeLessThanOrEqual(frame!.y + frame!.height);

  const ability = await middle(layer, "ability");
  await page.mouse.move(ability.x, ability.y);
  await expect(card.locator(".title")).toHaveText("ability");
  await expect(card.locator("dl > div")).toHaveText([
    /^Part\s*latent common cause$/,
    /^Caused by\s*nothing in the graph$/,
    /^Causes\s*training, productivity$/,
  ]);
  const age = await middle(layer, "age");
  await page.mouse.move(age.x, age.y);
  await expect(card.locator("dl > div").first()).toHaveText(/^Part\s*instrument$/);
  await expect(card).toContainText("Moves training and reaches productivity only through it.");

  // An arrow under the pointer: the paths from the exposure to the outcome that run along it.
  const along = await onArrow(layer, 0);
  await page.mouse.move(along.x, along.y);
  await expect(card.locator(".title")).toHaveText("ability → training");
  await expect(card.locator(".path")).toHaveText(["training ← ability → productivity"]);
  await expect(card.locator(".state")).toHaveText(["back-door, open"]);
  const causal = await onArrow(layer, 3);
  await page.mouse.move(causal.x, causal.y);
  await expect(card.locator(".title")).toHaveText("training → tenure");
  await expect(card.locator(".path")).toHaveText(["training → tenure → productivity"]);
  await expect(card.locator(".state")).toHaveText(["causal, carries the effect"]);
  const none = await onArrow(layer, 5);
  await page.mouse.move(none.x, none.y);
  await expect(card.locator(".title")).toHaveText("age → training");
  await expect(card).toContainText("On no path from training to productivity.");
  // Off the graph, the card goes.
  const ground = (await layer.boundingBox())!;
  await page.mouse.move(ground.x + 6, ground.y + 6);
  await expect(card).toHaveCount(0);

  // By the keys: the variables in the order of the graph, then the arrows.
  await layer.focus();
  await layer.press("ArrowRight");
  await expect(card.locator(".title")).toHaveText("ability");
  await expect(said).toHaveText(
    /^ability\. Part latent common cause\. Caused by nothing in the graph\. Causes training, productivity\./,
  );
  await layer.press("ArrowRight");
  await expect(card.locator(".title")).toHaveText("training");
  await expect(card.locator("dl > div").first()).toHaveText(/^Part\s*exposure$/);
  await layer.press("ArrowLeft");
  await layer.press("ArrowLeft");
  // Back past the first: the last arrow.
  await expect(card.locator(".title")).toHaveText("region → training");
  await layer.press("Home");
  await expect(card.locator(".title")).toHaveText("ability");
  await layer.press("End");
  await expect(card.locator(".title")).toHaveText("region → training");
  // What the keys reached stays when the pointer goes, and Escape lets it go.
  await page.mouse.move(ground.x + 8, ground.y + 8);
  await expect(card).toBeVisible();
  await layer.press("Escape");
  await expect(card).toHaveCount(0);
  await expect(said).toHaveText("");
  // Nothing was moved, and nothing run.
  await expect(layer).toHaveAttribute("data-moved", "false");
  await expect(foot(page)).toHaveText(/^Run 1 /);

  // In the dark theme the card is dark, and says the same.
  await press(page.getByRole("switch", { name: "Dark theme" }));
  const dark = await ready(page);
  await expect(dark).toHaveClass(/dark/);
  const again = await middle(dark, "tenure");
  await page.mouse.move(again.x, again.y);
  await expect(dark.getByTestId("graph-card").locator(".title")).toHaveText("tenure");
});

test("a variable is dragged, as view state; the viewer says so; Copy as Zeff pasted and run draws the variables where they were shown", async ({
  page,
  press,
  browserName,
}) => {
  test.setTimeout(120_000);
  const script = `${GRAPH}${PLOT}\n`;
  const layer = await drawn(page, press, script);
  const plots = page.getByTestId("plots");
  const stage = plots.locator(".stage");
  const img = stage.locator("img").first();
  const reset = stage.getByRole("button", { name: "Reset", exact: true });
  const pan = stage.getByRole("button", { name: "Pan", exact: true });
  const note = stage.getByTestId("graph-moved");
  const before = await placesOf(page, layer);
  const plain = await img.getAttribute("src");
  // As the script draws it: nothing to put back, and no axis for Pan.
  await expect(layer).toHaveAttribute("data-moved", "false");
  await expect(note).toHaveCount(0);
  await expect(reset).toBeDisabled();
  await expect(reset).toHaveAttribute("title", /^The variables stand where the script has them/);
  await expect(pan).toBeDisabled();
  await expect(pan).toHaveAttribute("title", /^A graph has no axes/);

  // A drag: where the variable will come to rest is drawn while the button is down.
  await drag(page, layer, "tenure", 130, 0, async () => {
    await expect(layer.getByTestId("graph-ghost")).toBeVisible();
    await expect(layer.getByTestId("graph-card")).toHaveCount(0);
  });
  await expect(layer).toHaveAttribute("data-moved", "true");
  const moved = await placesOf(page, layer);
  const tenure = NAMES.indexOf("tenure");
  // To the right, on a half step, in its row, and every other variable where it was.
  expect(moved[tenure]![0]).toBeGreaterThan(before[tenure]![0]);
  expect(Number.isInteger(moved[tenure]![0] * 2)).toBe(true);
  expect(moved[tenure]![1]).toBe(before[tenure]![1]);
  NAMES.forEach((name, at) => {
    if (name !== "tenure") expect(moved[at], name).toEqual(before[at]);
  });
  expect(await img.getAttribute("src")).not.toBe(plain);
  // The viewer says that the places are not the script's, and Reset can put them back.
  await expect(note).toContainText(
    "Moved by hand. The script and a saved file keep the places the script gives.",
  );
  await expect(reset).toBeEnabled();
  await expect(reset).toHaveAttribute("title", /^Put the variables back where the script has them/);
  // Nothing was run, and the script is as it was.
  await expect(foot(page)).toHaveText(/^Run 1 /);

  // At the size of a page the figure is the script's, as a saved file is.
  await press(plots.getByRole("button", { name: "One column", exact: true }));
  await expect(stage.getByTestId("graph")).toHaveCount(0);
  await expect(note).toHaveCount(0);
  await expect(img).not.toHaveAttribute("data-view", /at/);
  await press(plots.getByRole("button", { name: "Fit", exact: true }));
  await expect(layer).toHaveAttribute("data-moved", "true");
  expect(await placesOf(page, layer)).toEqual(moved);

  // Copy as Zeff: the statement of the plot with the places shown, off the grid as `at:`.
  await press(note.getByRole("button", { name: "Copy as Zeff", exact: true }));
  await expect(note).toContainText("Copied. Paste it over the plot's statement in the script.");
  const statement = (await stage.getByTestId("graph-statement").textContent())!;
  expect(statement).toMatch(
    /^let drawn = g\.plot\(exposure: training, outcome: productivity, at: \{ability: \[[\d.]+, [\d.]+\], training: /,
  );
  expect(statement).toContain(`tenure: [${moved[tenure]![0]}, ${moved[tenure]![1]}]`);
  if (browserName === "chromium") {
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(statement);
  }
  // The statement stands under the figure, in sight: the figure gives it its room.
  await expect
    .poll(async () => {
      const [shown, within] = await Promise.all([
        stage.getByTestId("graph-statement").boundingBox(),
        plots.boundingBox(),
      ]);
      return shown!.y + shown!.height <= within!.y + within!.height;
    })
    .toBe(true);
  await expect(layer).toHaveAttribute("data-stale", "false");

  // Reset puts the variables back; so does a double-click on the graph, and Escape.
  await press(reset);
  await expect(layer).toHaveAttribute("data-moved", "false");
  expect(await placesOf(page, layer)).toEqual(before);
  expect(await img.getAttribute("src")).toBe(plain);
  await expect(note).toHaveCount(0);
  await drag(page, layer, "age", -60, 40);
  await expect(layer).toHaveAttribute("data-moved", "true");
  const ground = (await layer.boundingBox())!;
  await page.mouse.dblclick(ground.x + 10, ground.y + 10);
  await expect(layer).toHaveAttribute("data-moved", "false");
  await drag(page, layer, "age", -60, 40);
  await expect(layer).toHaveAttribute("data-moved", "true");
  await page.mouse.move(ground.x + 10, ground.y + 10);
  await layer.press("Escape");
  await expect(layer).toHaveAttribute("data-moved", "false");
  expect(await placesOf(page, layer)).toEqual(before);

  // The statement pasted over the plot's and run: the variables stand where they were shown,
  // now by the script, so nothing is said to be moved.
  await press(places(page).getByRole("button", { name: "Script" }));
  expect(await scriptText(page)).toBe(script);
  await write(page, `${GRAPH}${statement}\n`);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(foot(page)).toHaveText(/^Run 2 /, { timeout: 30_000 });
  await expect(page.getByRole("status")).toHaveText("done");
  await press(places(page).getByRole("button", { name: "Plots" }));
  const placed = await ready(page);
  await expect(placed).toHaveAttribute("data-moved", "false");
  expect(await placesOf(page, placed)).toEqual(moved);
  await expect(note).toHaveCount(0);
  await expect(reset).toBeDisabled();
});

test("on a grid Copy as Zeff gives `layout:`; the keys move a variable half a step, back onto the script's place, and never onto another's", async ({
  page,
  press,
}) => {
  test.setTimeout(120_000);
  const grid =
    'let drawn = g.plot(exposure: training, outcome: productivity, layout: ["age ability region", ". training tenure", ". . productivity"])';
  const layer = await drawn(page, press, `${GRAPH}${grid}\n`);
  const stage = page.getByTestId("plots").locator(".stage");
  const note = stage.getByTestId("graph-moved");
  const said = layer.getByTestId("graph-said");
  const card = layer.getByTestId("graph-card");
  const scripted: [number, number][] = [
    [1, 0],
    [1, 1],
    [2, 2],
    [2, 1],
    [0, 0],
    [2, 0],
  ];
  expect(await placesOf(page, layer)).toEqual(scripted);

  // The keys reach tenure, and Shift with an arrow key moves it half a step at a time.
  await layer.focus();
  for (let at = 0; at <= NAMES.indexOf("tenure"); at++) await layer.press("ArrowRight");
  await expect(card.locator(".title")).toHaveText("tenure");
  await layer.press("Shift+ArrowRight");
  await expect(layer).toHaveAttribute("data-moved", "true");
  let now = await placesOf(page, layer);
  expect(now[NAMES.indexOf("tenure")]).toEqual([2.5, 1]);
  // The variable the keys moved is still the one shown.
  await expect(card.locator(".title")).toHaveText("tenure");
  // Half a step off the grid: `at:`.
  await press(note.getByRole("button", { name: "Copy as Zeff", exact: true }));
  await expect(stage.getByTestId("graph-statement")).toHaveText(
    "let drawn = g.plot(exposure: training, outcome: productivity, at: {ability: [1, 0], training: [1, 1], productivity: [2, 2], tenure: [2.5, 1], age: [0, 0], region: [2, 0]})",
  );
  // A whole step: on the grid again, and the statement is the grid, a column wider.
  await layer.press("Shift+ArrowRight");
  now = await placesOf(page, layer);
  expect(now[NAMES.indexOf("tenure")]).toEqual([3, 1]);
  // A new view takes the words of the last copy back.
  await expect(note).toContainText("Moved by hand.");
  await expect(stage.getByTestId("graph-statement")).toHaveCount(0);
  await press(note.getByRole("button", { name: "Copy as Zeff", exact: true }));
  await expect(stage.getByTestId("graph-statement")).toHaveText(
    'let drawn = g.plot(exposure: training, outcome: productivity, layout: ["age ability region .", ". training . tenure", ". . productivity ."])',
  );
  // Back onto the place the script gives it: moved no longer.
  await layer.focus();
  await layer.press("Shift+ArrowLeft");
  await expect(layer).toHaveAttribute("data-moved", "true");
  await layer.press("Shift+ArrowLeft");
  await expect(layer).toHaveAttribute("data-moved", "false");
  expect(await placesOf(page, layer)).toEqual(scripted);
  await expect(note).toHaveCount(0);

  // No variable comes to rest on another's place: age, two half steps right, would stand on
  // ability. The first half step is taken, the second is not, and the layer says why. Age
  // is the variable furthest left, from which the columns are counted: so half a step right
  // for it is written as half a step less for every other.
  await layer.press("ArrowRight");
  await expect(card.locator(".title")).toHaveText("age");
  await layer.press("Shift+ArrowRight");
  const nearer: [number, number][] = [
    [0.5, 0],
    [0.5, 1],
    [1.5, 2],
    [1.5, 1],
    [0, 0],
    [1.5, 0],
  ];
  expect(await placesOf(page, layer)).toEqual(nearer);
  await layer.press("Shift+ArrowRight");
  await expect(said).toHaveText("Another variable stands there. Each has a place of its own.");
  await expect(card).toContainText("Another variable stands there. Each has a place of its own.");
  expect(await placesOf(page, layer)).toEqual(nearer);
  // A drag onto another's place is not taken either.
  await layer.press("Escape");
  await layer.press("Escape");
  await expect(layer).toHaveAttribute("data-moved", "false");
  const [age, ability] = await Promise.all([middle(layer, "age"), middle(layer, "ability")]);
  await drag(page, layer, "age", ability.x - age.x, ability.y - age.y);
  await expect(card).toContainText("Another variable stands there. Each has a place of its own.");
  await expect(layer).toHaveAttribute("data-moved", "false");
  // Nothing was run for any of it.
  await expect(foot(page)).toHaveText(/^Run 1 /);
});
