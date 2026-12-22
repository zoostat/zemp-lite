// The plots of every script's latest run, in Plots (release 0.4, step 6; open decision #298,
// points 1 to 5): the strip grouped by script in the order of the Project pane, each group
// headed by its script and the time of its run; a run of a script replacing its group alone;
// ‹ and › at the strip's ends; **Every script ▾**; a script edited since its run hatched, its
// plot faded under a line with a button that runs it; a script renamed keeping its plots and
// a script deleted taking them; and the plot's pane naming the script, the line and the run.
//
// The project is the Scratch project a visitor opens: `main.zeff` draws 2 plots and
// `plots.zeff` 21.
import type { Locator, Page } from "@playwright/test";
import { countAsked, cursorTo, editor, expect, scriptText, test } from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

/** A time of day as a run's head writes it: "9:05", "15:42". */
const CLOCK = String.raw`\d{1,2}:\d{2}`;
/** How each script of the Scratch project begins. */
const BEGINS = {
  "main.zeff": /^\/\/ Returns to schooling/,
  "plots.zeff": /^\/\/ Plots in Zeff/,
  "instruments.zeff": /^\/\/ Instrumental variables/,
};

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** The number of the window's last run, as the foot says it: 0 before the first. */
async function runs(page: Page): Promise<number> {
  const said = (await page.getByTestId("foot-run").textContent()) ?? "";
  return Number(/^\s*Run (\d+)/.exec(said)?.[1] ?? 0);
}

/** The run after `before` has ended: the foot names it, and the status line says done. */
async function ended(page: Page, before: number): Promise<void> {
  // The status line still says "done" of the run before for a moment: the foot's number is
  // what tells this run from that one.
  await expect(page.getByTestId("foot-run")).toHaveText(new RegExp(`^\\s*Run ${before + 1}\\b`), {
    timeout: 45_000,
  });
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 45_000 });
}

async function run(page: Page, press: Press): Promise<void> {
  const before = await runs(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await ended(page, before);
}

/** Show a script of the project in Script, from ⌘K. */
async function open(page: Page, name: keyof typeof BEGINS): Promise<void> {
  await page.keyboard.press("ControlOrMeta+1");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill(name);
  await page.keyboard.press("Enter");
  await expect.poll(() => scriptText(page)).toMatch(BEGINS[name]);
}

/** Run both scripts, `first` then the other, and leave the other shown in Script. */
async function both(page: Page, press: Press, first: "main.zeff" | "plots.zeff"): Promise<void> {
  const second = first === "main.zeff" ? "plots.zeff" : "main.zeff";
  await open(page, first);
  await run(page, press);
  await open(page, second);
  await run(page, press);
}

async function toPlots(page: Page, press: Press): Promise<Locator> {
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Plots" }),
  );
  const plots = page.getByTestId("plots");
  await expect(plots.locator(".stage img")).toBeVisible({ timeout: 20_000 });
  return plots;
}

const strip = (plots: Locator) =>
  plots.getByRole("list", { name: "Plots of each script's latest run" });
const groups = (plots: Locator) => plots.getByTestId("plots-group");
const group = (plots: Locator, script: string) =>
  plots.locator(`[data-testid="plots-group"][data-script="scripts/${script}"]`);
const heading = (plots: Locator) => plots.locator(".stage").getByRole("heading", { level: 2 });
const menuButton = (plots: Locator) =>
  plots.getByRole("button", { name: /▾$/ }).and(plots.locator('[aria-haspopup="menu"]'));
const scriptsMenu = (page: Page) =>
  page.getByRole("menu", { name: "The scripts whose plots are shown" });

/** Choose a line of **Every script ▾** by how it begins. */
async function choose(page: Page, plots: Locator, press: Press, begins: string): Promise<void> {
  await press(menuButton(plots));
  await press(
    scriptsMenu(page).getByRole("menuitem", {
      name: new RegExp(`^${begins.replace(".", String.raw`\.`)} · `),
    }),
  );
  await expect(scriptsMenu(page)).toHaveCount(0);
}

/** Where the strip stands: how far it has moved, its width, and the width of all it holds. */
/** The colour a control's words are drawn in. */
const colourOf = (control: Locator) => control.evaluate((one) => getComputedStyle(one).color);
/** The grey of the small print, in which a control that can do nothing is drawn (#425). */
const small = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement("i");
    probe.style.color = "var(--ink-3)";
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  });
const moved = (plots: Locator) =>
  strip(plots).evaluate((list) => ({
    left: list.scrollLeft,
    width: list.clientWidth,
    whole: list.scrollWidth,
  }));

/** Press an arrow of the strip until it has faded, the strip coming to rest after each press. */
async function toEnd(plots: Locator, arrow: Locator, press: Press): Promise<void> {
  for (let presses = 0; presses < 60 && (await arrow.isEnabled()); presses += 1) {
    const before = (await moved(plots)).left;
    await press(arrow);
    await expect.poll(async () => (await moved(plots)).left).not.toBe(before);
    // The strip moves smoothly: it has come to rest when two readings agree.
    await expect(async () => {
      const one = (await moved(plots)).left;
      await new Promise((resolve) => setTimeout(resolve, 120));
      expect((await moved(plots)).left).toBe(one);
    }).toPass();
  }
  await expect(arrow).toBeDisabled();
}

test("the plots of every script's latest run are kept: `main.zeff` then `plots.zeff` of the Scratch project, 2 and 21, each group headed by its script and the time of its run", async ({
  page,
  press,
}) => {
  test.setTimeout(150_000);
  const asked = await countAsked(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await scratch(page, press);
  await both(page, press, "main.zeff");
  expect(await asked("run")).toBe(2);
  const plots = await toPlots(page, press);
  // Two groups, in the order of the Project pane, each headed by its script and its time.
  await expect(groups(plots)).toHaveCount(2);
  await expect(groups(plots).locator(".gname")).toHaveText([
    new RegExp(`^main\\.zeff · ${CLOCK}$`),
    new RegExp(`^plots\\.zeff · ${CLOCK}$`),
  ]);
  await expect(group(plots, "main.zeff").getByRole("listitem")).toHaveCount(2);
  await expect(group(plots, "plots.zeff").getByRole("listitem")).toHaveCount(21);
  await expect(strip(plots).getByRole("listitem")).toHaveCount(23);
  // The run just made is the one looked at: the plot shown is its first.
  await expect(heading(plots)).toHaveText(/^plots\.zeff · line 13\s/);
  await expect(plots.getByTestId("plot-run")).toHaveText(new RegExp(`^run 2 · ${CLOCK}$`));
  // The plots of the script that ran first are still the engine's to lay out: both of its
  // small pictures are drawn, and its plot is shown, with nothing run.
  await expect(group(plots, "main.zeff").locator("img")).toHaveCount(2, { timeout: 30_000 });
  await press(strip(plots).getByRole("button", { name: "Show the plot shape", exact: true }));
  await expect(heading(plots)).toHaveText(/^main\.zeff · line 11\s+shape$/);
  await expect(plots.locator(".stage img")).toBeVisible();
  await expect(plots.locator(".stage img")).toHaveAttribute("alt", "Plot: shape");
  expect(await asked("run")).toBe(2);
  // The plot's pane names the script and the line, a link to it, and the run that drew it.
  const facts = plots.getByTestId("plot-facts");
  await expect(facts).toContainText(/Script\s*scripts\/main\.zeff, line 11/);
  await expect(plots.getByTestId("plot-run")).toHaveText(new RegExp(`^run 1 · ${CLOCK}$`));
  // The Plots place says how many plots it holds, and of how many scripts.
  await expect(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Plots" }),
  ).toContainText("23 plots of 2 scripts");
  // The link goes to the statement, in its own script, whichever script was shown.
  await press(facts.getByRole("button", { name: "scripts/main.zeff, line 11" }));
  await expect.poll(() => scriptText(page)).toMatch(BEGINS["main.zeff"]);
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("11");
  // Run on a script replaces that script's group alone.
  await run(page, press);
  expect(await asked("run")).toBe(3);
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Plots" }),
  );
  await expect(groups(plots)).toHaveCount(2);
  await expect(group(plots, "main.zeff").getByRole("listitem")).toHaveCount(2);
  await expect(group(plots, "plots.zeff").getByRole("listitem")).toHaveCount(21);
  await expect(heading(plots)).toHaveText(/^main\.zeff · line 11\s+shape$/);
  await expect(plots.getByTestId("plot-run")).toHaveText(new RegExp(`^run 3 · ${CLOCK}$`));
  await expect(plots.locator(".stage img")).toBeVisible();
  // The other script's plots were not run again for it: they are shown as they were.
  await press(
    group(plots, "plots.zeff")
      .getByRole("button", { name: /^Show the plot/ })
      .first(),
  );
  await expect(heading(plots)).toHaveText(/^plots\.zeff · line 13\s/);
  await expect(plots.locator(".stage img")).toBeVisible();
  await expect(plots.getByTestId("plot-run")).toHaveText(new RegExp(`^run 2 · ${CLOCK}$`));
  expect(await asked("run")).toBe(3);
});

test("‹ and › move the strip by its width less one picture, each fading where nothing lies further; a group's head stays at the strip's left edge, and the picture of the plot shown is brought into view", async ({
  page,
  press,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await scratch(page, press);
  await both(page, press, "main.zeff");
  const plots = await toPlots(page, press);
  const earlier = plots.getByRole("button", { name: "Earlier plots" });
  const later = plots.getByRole("button", { name: "Later plots" });
  await expect(strip(plots).getByRole("listitem")).toHaveCount(23);
  // The strip holds more than its row shows, and draws no bar of its own to move by.
  const all = await moved(plots);
  expect(all.whole).toBeGreaterThan(all.width * 3);
  expect(
    await strip(plots).evaluate((list) => (list as HTMLElement).offsetHeight - list.clientHeight),
  ).toBeLessThanOrEqual(1);
  /** Whether the picture of the plot shown is whole within the strip, clear of its group's head. */
  const shownInView = () =>
    strip(plots).evaluate((list) => {
      const item = list.querySelector('button.thumb[aria-current="true"]')?.closest(".one");
      if (item === null || item === undefined) return false;
      const room = list.getBoundingClientRect();
      const at = item.getBoundingClientRect();
      const head = item.closest("li.grp")?.querySelector(".gname")?.getBoundingClientRect();
      return at.left >= room.left + (head?.width ?? 0) - 1 && at.right <= room.right + 1;
    });
  // The plot shown is the first of `plots.zeff`, past the two of `main.zeff`: in view.
  await expect(heading(plots)).toHaveText(/^plots\.zeff · line 13\s/);
  await expect.poll(shownInView).toBe(true);
  // At the strip's start ‹ has faded: nothing lies further that way.
  await toEnd(plots, earlier, press);
  expect((await moved(plots)).left).toBe(0);
  await expect(earlier).toBeDisabled();
  expect(await colourOf(earlier)).toBe(await small(page));
  await expect(later).toBeEnabled();
  expect(await colourOf(later)).not.toBe(await small(page));
  // › moves the strip by its width less one picture.
  const picture = await strip(plots)
    .getByRole("listitem")
    .first()
    .evaluate((item) => (item as HTMLElement).offsetWidth);
  const { width } = await moved(plots);
  await press(later);
  await expect
    .poll(async () => Math.abs((await moved(plots)).left - (width - picture)))
    .toBeLessThanOrEqual(2);
  await expect(earlier).toBeEnabled();
  // ‹ moves it back as far.
  await press(earlier);
  await expect.poll(async () => (await moved(plots)).left).toBe(0);
  // At the strip's end › has faded, and the head of the group going past is held at the
  // strip's left edge, over its own plots.
  await toEnd(plots, later, press);
  const end = await moved(plots);
  expect(end.left + end.width).toBeGreaterThanOrEqual(end.whole - 1);
  await expect(later).toBeDisabled();
  expect(await colourOf(later)).toBe(await small(page));
  await expect(earlier).toBeEnabled();
  const edges = await strip(plots).evaluate((list) => {
    const head = list.querySelector('[data-script="scripts/plots.zeff"] .gname')!;
    const first = list.querySelector('[data-script="scripts/plots.zeff"] .one')!;
    return {
      strip: list.getBoundingClientRect().left,
      head: head.getBoundingClientRect().left,
      first: first.getBoundingClientRect().left,
    };
  });
  expect(Math.abs(edges.head - edges.strip)).toBeLessThanOrEqual(1);
  expect(edges.first).toBeLessThan(edges.strip);
  await expect(group(plots, "plots.zeff").locator(".gname")).toBeVisible();
  // The first picture of the first group shown, the strip is at its start again: its
  // group's head is beside it there, not over it.
  await press(strip(plots).getByRole("button", { name: "Show the plot shape", exact: true }));
  await expect(heading(plots)).toHaveText(/^main\.zeff · line 11\s+shape$/);
  await expect.poll(async () => (await moved(plots)).left).toBe(0);
  await expect(earlier).toBeDisabled();
  await expect.poll(shownInView).toBe(true);
  // A click on a picture shows its plot.
  await press(
    group(plots, "plots.zeff")
      .getByRole("button", { name: /^Show the plot/ })
      .last(),
  );
  const last = (await heading(plots).textContent()) ?? "";
  expect(last).toMatch(/^plots\.zeff · line \d+\s/);
  expect(last).not.toMatch(/line 13\s/);
  // The strip shown another way and back keeps the plot shown, and brings its picture into
  // view: one script alone, then every script again.
  await choose(page, plots, press, "main.zeff");
  await expect(groups(plots)).toHaveCount(1);
  await choose(page, plots, press, "Every script");
  await expect(groups(plots)).toHaveCount(2);
  await expect(heading(plots)).toHaveText(last);
  await expect.poll(shownInView).toBe(true);
  expect((await moved(plots)).left).toBeGreaterThan(0);
});

test("**Every script ▾** shows every script's plots or one script's alone, each line with its count of plots and the time of its run, and turns to a script that is run", async ({
  page,
  press,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await scratch(page, press);
  await both(page, press, "main.zeff");
  const plots = await toPlots(page, press);
  await expect(menuButton(plots)).toHaveText("Every script ▾");
  await press(menuButton(plots));
  await expect(scriptsMenu(page).getByRole("menuitem")).toHaveText([
    "Every script · 23 plots",
    "instruments.zeff · not run",
    new RegExp(`^main\\.zeff · 2 plots · ran ${CLOCK}$`),
    new RegExp(`^plots\\.zeff · 21 plots · ran ${CLOCK}$`),
  ]);
  // No line is cut short: the list is as wide as its longest line.
  expect(
    await scriptsMenu(page)
      .getByRole("menuitem")
      .evaluateAll((items) => items.every((item) => item.scrollWidth <= item.clientWidth + 1)),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(scriptsMenu(page)).toHaveCount(0);
  // One script alone: its group, and the plot shown one of its own.
  await choose(page, plots, press, "main.zeff");
  await expect(menuButton(plots)).toHaveText("main.zeff ▾");
  await expect(groups(plots).locator(".gname")).toHaveText([
    new RegExp(`^main\\.zeff · ${CLOCK}$`),
  ]);
  await expect(strip(plots).getByRole("listitem")).toHaveCount(2);
  await expect(heading(plots)).toHaveText(/^main\.zeff · line 11\s+shape$/);
  await expect(plots.locator(".stage img")).toBeVisible();
  // A script that has not run has no plot: the place says so, and the menu is still there.
  await choose(page, plots, press, "instruments.zeff");
  await expect(menuButton(plots)).toHaveText("instruments.zeff ▾");
  const none = plots.getByTestId("plots-none-of-script");
  await expect(none).toContainText("instruments.zeff has not run in this window.");
  await expect(strip(plots).getByRole("listitem")).toHaveCount(0);
  // Run, it draws no plot: its line and the place say so, with the time of its run, and a
  // run that drew no plot leaves the strip on what the reader chose.
  await open(page, "instruments.zeff");
  await run(page, press);
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Plots" }),
  );
  await expect(menuButton(plots)).toHaveText("instruments.zeff ▾");
  await expect(none).toContainText("instruments.zeff drew no plot.");
  await expect(none).toContainText(new RegExp(`Its latest run, at ${CLOCK}, ended in none\\.`));
  await press(menuButton(plots));
  await expect(scriptsMenu(page).getByRole("menuitem").nth(1)).toHaveText(
    new RegExp(`^instruments\\.zeff · no plot · ran ${CLOCK}$`),
  );
  await page.keyboard.press("Escape");
  await press(none.getByRole("button", { name: "Show every script" }));
  await expect(menuButton(plots)).toHaveText("Every script ▾");
  await expect(strip(plots).getByRole("listitem")).toHaveCount(23);
  // A script with no plot has no group in the strip.
  await expect(groups(plots)).toHaveCount(2);
  // A run of another script than the one held alone turns the strip to the run's script.
  await choose(page, plots, press, "plots.zeff");
  await expect(strip(plots).getByRole("listitem")).toHaveCount(21);
  await open(page, "main.zeff");
  await run(page, press);
  await toPlots(page, press);
  await expect(menuButton(plots)).toHaveText("main.zeff ▾");
  await expect(strip(plots).getByRole("listitem")).toHaveCount(2);
  // (That the choice is kept with the project is tested with the rest of what is kept, in
  // `kept.spec.ts`, where the browser has a storage that lasts.)
});

test("a script edited since its run has its group hatched and marked edited, and its plot faded under a line with the time and a button that runs it; the plot is never taken away", async ({
  page,
  press,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await scratch(page, press);
  await both(page, press, "plots.zeff");
  // `main.zeff` is shown in Script, and ran last: a line is added at its end.
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("\n// a note added after the run");
  const plots = await toPlots(page, press);
  const main = group(plots, "main.zeff");
  const other = group(plots, "plots.zeff");
  // Its group is hatched and marked; the other script's is as it was.
  await expect(main.locator(".gname")).toHaveText(
    new RegExp(`^main\\.zeff · ${CLOCK}\\s*\\(edited\\)$`),
  );
  await expect(main).toHaveClass(/stale/);
  expect(await main.evaluate((node) => getComputedStyle(node).backgroundImage)).toContain(
    "repeating-linear-gradient",
  );
  await expect(other.locator(".gname")).toHaveText(new RegExp(`^plots\\.zeff · ${CLOCK}$`));
  await expect(other).not.toHaveClass(/stale/);
  expect(await other.evaluate((node) => getComputedStyle(node).backgroundImage)).toBe("none");
  // Its plot is still there, faded, under a line that says why, with the time of the run.
  await expect(heading(plots)).toHaveText(/^main\.zeff · line 11\s+shape$/);
  const figure = plots.locator(".stage img");
  await expect(figure).toBeVisible();
  await expect(figure).toHaveCSS("opacity", "0.55");
  const banner = plots.getByTestId("plot-edited");
  await expect(banner).toHaveText(
    new RegExp(
      `^scripts/main\\.zeff has changed since this plot was drawn at\\s+${CLOCK}\\.\\s*Run main\\.zeff$`,
    ),
  );
  await expect(plots.getByTestId("plot-run")).toHaveText(
    new RegExp(`^run 2 · ${CLOCK}\\s*· script edited since$`),
  );
  // Both of its plots stay in the strip.
  await expect(main.getByRole("listitem")).toHaveCount(2);
  // A plot of the script that was not edited is whole, with no such line.
  await press(other.getByRole("button", { name: /^Show the plot/ }).first());
  await expect(heading(plots)).toHaveText(/^plots\.zeff · line 13\s/);
  await expect(banner).toHaveCount(0);
  await expect(figure).toHaveCSS("opacity", "1");
  await expect(plots.getByTestId("plot-run")).toHaveText(new RegExp(`^run 1 · ${CLOCK}$`));
  // The button runs that script, as it now stands: its plots are the script's again.
  await press(strip(plots).getByRole("button", { name: "Show the plot shape", exact: true }));
  await expect(banner).toBeVisible();
  await press(banner.getByRole("button", { name: "Run main.zeff" }));
  await ended(page, 2);
  await expect(banner).toHaveCount(0);
  await expect(main).not.toHaveClass(/stale/);
  await expect(main.locator(".gname")).toHaveText(new RegExp(`^main\\.zeff · ${CLOCK}$`));
  await expect(heading(plots)).toHaveText(/^main\.zeff · line 11\s+shape$/);
  await expect(figure).toBeVisible();
  await expect(figure).toHaveCSS("opacity", "1");
  await expect(plots.getByTestId("plot-run")).toHaveText(new RegExp(`^run 3 · ${CLOCK}$`));
  await expect(other.getByRole("listitem")).toHaveCount(21);
});

test("a script renamed keeps its plots under its new name, the page's frames left as they were, and a script deleted takes its plots with it", async ({
  page,
  press,
}) => {
  test.setTimeout(180_000);
  const asked = await countAsked(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await scratch(page, press);
  await both(page, press, "plots.zeff");
  expect(await asked("run")).toBe(2);
  // The Project pane, where a file is renamed and deleted.
  await press(
    page
      .getByRole("toolbar", { name: "Script: its panes and its controls" })
      .getByRole("button", { name: "Project", exact: true }),
  );
  const tree = page
    .getByRole("complementary", { name: "Script: the left pane" })
    .getByRole("region", { name: "Project" });
  const more = (path: string) =>
    tree.getByRole("button", { name: `Actions for ${path}`, exact: true });
  const actions = (path: string) =>
    page.getByRole("menu", { name: `Actions for ${path}`, exact: true });
  await press(more("scripts/plots.zeff"));
  await press(actions("scripts/plots.zeff").getByRole("menuitem", { name: "Rename" }));
  const name = tree.getByRole("textbox", { name: "The new name of plots.zeff" });
  await name.fill("figures.zeff");
  await name.press("Enter");
  await expect(page.getByRole("status")).toHaveText("renamed to figures.zeff");
  const plots = await toPlots(page, press);
  // The group is the script's under its new name, in its new place of the Project pane's
  // order, with every plot it had.
  await expect(groups(plots).locator(".gname")).toHaveText([
    new RegExp(`^figures\\.zeff · ${CLOCK}$`),
    new RegExp(`^main\\.zeff · ${CLOCK}$`),
  ]);
  const figures = group(plots, "figures.zeff");
  await expect(figures.getByRole("listitem")).toHaveCount(21);
  await expect(group(plots, "main.zeff").getByRole("listitem")).toHaveCount(2);
  await press(figures.getByRole("button", { name: /^Show the plot/ }).first());
  await expect(heading(plots)).toHaveText(/^figures\.zeff · line 13\s/);
  await expect(plots.locator(".stage img")).toBeVisible({ timeout: 30_000 });
  await expect(plots.getByTestId("plot-facts")).toContainText(
    /Script\s*scripts\/figures\.zeff, line 13/,
  );
  await expect(plots.getByTestId("plot-run")).toHaveText(new RegExp(`^run 1 · ${CLOCK}$`));
  await expect(figures.locator("img").first()).toBeVisible({ timeout: 30_000 });
  // The engine knew the plots by the script's old name: the text of that run was run once
  // more, aside, and no more than once for all its figures.
  await expect.poll(() => asked("run"), { timeout: 30_000 }).toBe(3);
  // A run made aside leaves the page's run as it was: Data still holds the frames of
  // `main.zeff`, which ran last, and shows their rows.
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  );
  await expect(page.getByTestId("frame-header")).toHaveText(/^wages · 15,571 rows × 13 variables/);
  await expect(page.getByRole("grid").getByRole("row").nth(1)).toBeVisible();
  expect(await asked("run")).toBe(3);
  // Deleted, the script takes its plots with it: the other script's stay.
  await page.keyboard.press("ControlOrMeta+1");
  await press(more("scripts/figures.zeff"));
  await press(actions("scripts/figures.zeff").getByRole("menuitem", { name: "Delete" }));
  await press(
    tree.getByRole("group", { name: "Delete figures.zeff?" }).getByRole("button", {
      name: "Delete",
    }),
  );
  await expect(page.getByRole("status")).toHaveText("deleted figures.zeff");
  await toPlots(page, press);
  await expect(groups(plots).locator(".gname")).toHaveText([
    new RegExp(`^main\\.zeff · ${CLOCK}$`),
  ]);
  await expect(strip(plots).getByRole("listitem")).toHaveCount(2);
  await expect(heading(plots)).toHaveText(/^main\.zeff · line 11\s+shape$/);
  await press(menuButton(plots));
  await expect(scriptsMenu(page).getByRole("menuitem")).toHaveText([
    "Every script · 2 plots",
    "instruments.zeff · not run",
    new RegExp(`^main\\.zeff · 2 plots · ran ${CLOCK}$`),
  ]);
});

test("a statement run alone replaces its own plot in its script's group, and takes none of the script's other plots away, though another script ran in between", async ({
  page,
  press,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await scratch(page, press);
  await both(page, press, "plots.zeff");
  // Back in the script of 21 plots, one of its statements is run alone.
  await open(page, "plots.zeff");
  await cursorTo(page, 13);
  await page.keyboard.press("ControlOrMeta+Enter");
  // The third run of the window.
  await ended(page, 2);
  const plots = await toPlots(page, press);
  await expect(group(plots, "plots.zeff").getByRole("listitem")).toHaveCount(21);
  await expect(group(plots, "main.zeff").getByRole("listitem")).toHaveCount(2);
  // The plot shown is of the script just run, drawn by the run just made.
  await expect(heading(plots)).toHaveText(/^plots\.zeff · line 13\s/);
  await expect(plots.locator(".stage img")).toBeVisible({ timeout: 30_000 });
  await expect(plots.getByTestId("plot-run")).toHaveText(new RegExp(`^run 3 · ${CLOCK}$`));
  // The script's other plots are still drawn: the one after it, and the last.
  for (const which of ["nth", "last"] as const) {
    const all = group(plots, "plots.zeff").getByRole("button", { name: /^Show the plot/ });
    await press(which === "nth" ? all.nth(1) : all.last());
    await expect(heading(plots)).not.toHaveText(/line 13\s/);
    await expect(plots.locator(".stage img")).toBeVisible({ timeout: 30_000 });
  }
});

test("at 1,024 by 768 the row of Plots holds the menu, the arrows, the strip, the sizes and Pop out, and nothing of the page is cut off", async ({
  page,
  press,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1024, height: 768 });
  await scratch(page, press);
  await both(page, press, "main.zeff");
  const plots = await toPlots(page, press);
  const parts = [
    menuButton(plots),
    plots.getByRole("button", { name: "Earlier plots" }),
    strip(plots),
    plots.getByRole("button", { name: "Later plots" }),
    plots.getByRole("group", { name: "Size" }),
    plots.getByRole("button", { name: "Pop out" }),
  ];
  const boxes = [];
  for (const part of parts) {
    await expect(part).toBeVisible();
    boxes.push((await part.boundingBox())!);
  }
  // Left to right in that order, none over the next, all within the window, on one row.
  for (const [at, box] of boxes.entries()) {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1024);
    if (at > 0) {
      const before = boxes[at - 1]!;
      expect(box.x).toBeGreaterThanOrEqual(before.x + before.width - 1);
    }
    expect(Math.abs(box.y + box.height / 2 - (boxes[0]!.y + boxes[0]!.height / 2))).toBeLessThan(
      12,
    );
  }
  // The strip keeps room for a picture, and the page does not move sideways.
  expect(boxes[2]!.width).toBeGreaterThan(120);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1024);
  await expect(plots.locator(".stage img")).toBeVisible();
});
