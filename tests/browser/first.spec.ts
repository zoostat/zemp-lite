// The first visit (release 0.2, step 18). Until release 0.4.1, step 20c, a visitor opened the
// Scratch project, and the tests' own project holds what it held: the
// returns to schooling on `wages`, the script the margin editor's design is drawn on, the
// engine's own sample of 0.9.0 on instrumental variables (the owner's answer to question 7
// of the release), and the showcase of plots (his answer of 21 November 2026); each prints what the released `zeff run` 0.10.0 prints for it, kept in
// `tests/sandbox/expected/`.
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { SHOWN } from "./release-host";
import {
  expect,
  onPage,
  placeOf,
  printed,
  saidOnPage,
  scriptText,
  test,
  wholeScript,
  ownProject,
  studyProject,
} from "./support";

const READY = "engine Zeff 0.10.0 ready";
const scratch = (file: string) =>
  readFileSync(new URL(`../../tests/sandbox/${file}`, import.meta.url), "utf8");

async function opened(page: Page, press: (target: ReturnType<Page["locator"]>) => Promise<void>) {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/**
 * The run of this number has ended, and ended well. The status line says "done" from the end
 * of one run until something else is done, a second run's start not being such a thing: read
 * alone after Run is pressed again, it is the first run's word still, and what follows would
 * measure a page whose outputs are yet to come (seen in WebKit on a slow machine, where the
 * second script's run took 865 ms: the window was made no taller, and the last outputs were
 * never drawn). The foot names the run only once it has ended.
 */
async function ended(page: Page, run: number): Promise<void> {
  await expect(page.getByTestId("foot-run")).toHaveText(new RegExp(`^Run ${run} · `));
  await expect(page.getByRole("status")).toHaveText("done");
}

test("the tests' own project opens on the returns to schooling, and both its scripts print what `zeff run` prints", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1100, height: 3600 });
  await opened(page, press);
  await expect.poll(() => scriptText(page)).toBe(scratch("scripts/main.zeff"));
  // The page prints at the width of its place, and `zeff run` at 118 characters: the window is
  // given the width at which the place is 118 characters wide.
  await placeOf(page, 118);
  // A run unfolds every output under its statement; the window is made tall enough to hold
  // them all, so that the whole of what the run printed and said is on the page.
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await ended(page, 1);
  await wholeScript(page);
  await expect(page.locator(".sheet")).toHaveAttribute("data-width", "118");
  await expect.poll(() => printed(page)).toBe(scratch("expected/main.stdout"));
  await expect.poll(() => saidOnPage(page, press)).toBe(onPage(scratch("expected/main.stderr")));
  // The second script, opened from ⌘K and run.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("instruments");
  await page.keyboard.press("Enter");
  // (The editor draws the lines near its window, so a long script is known by its start.)
  await expect
    .poll(() => scriptText(page))
    .toMatch(/^\/\/ Instrumental variables, end to end, on the staff data/);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await ended(page, 2);
  await wholeScript(page);
  await expect(page.locator(".sheet")).toHaveAttribute("data-width", "118");
  await expect.poll(() => printed(page)).toBe(scratch("expected/instruments.stdout"));
  await expect
    .poll(() => saidOnPage(page, press))
    .toBe(onPage(scratch("expected/instruments.stderr")));
});

test("the showcase of plots prints what `zeff run` prints, and its 21 plots are listed in Plots", async ({
  page,
  press,
}) => {
  // 35 statements, 21 figures at the place's size and again as thumbnails: given the time.
  test.setTimeout(120_000);
  await opened(page, press);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("plots.zeff");
  await page.keyboard.press("Enter");
  await expect
    .poll(() => scriptText(page))
    .toMatch(/^\/\/ Plots in Zeff, from one line to a figure ready for a journal/);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
  // Every output is unfolded under its statement, the 21 figures among them: the window is
  // made tall enough to hold them all.
  await wholeScript(page);
  // Printed at the width of the place, a wide table is laid out otherwise than at the
  // 80 columns of `expected/plots.stdout`, which the native test holds the whole text to; what
  // does not depend on the width is held here: the head of each plot, in order, and every
  // message as the engine words it.
  const heads = (text: string) => text.split("\n").filter((line) => line.startsWith("plot · "));
  await expect
    .poll(async () => heads(await printed(page)))
    .toEqual(heads(scratch("expected/plots.stdout")));
  await expect.poll(() => saidOnPage(page, press)).toBe(onPage(scratch("expected/plots.stderr")));
  // Every plot the script prints is one of the plots of the run, each drawn by the engine.
  // (In a window of a reader's height again, for a plot drawn to fit takes the height of its
  // place; the width as it was, so that nothing printed is laid out afresh.)
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 900 });
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Plots" }),
  );
  const plots = page.getByTestId("plots");
  await expect(
    plots.getByRole("list", { name: "Plots of each script's latest run" }).getByRole("listitem"),
  ).toHaveCount(21);
  await expect(plots.locator('[data-testid="figure"] img').first()).toBeVisible();
  // Each is drawn, the one shown at its full size among them: found at 0.2.1, a plot of
  // twelve panels, which the engine will not draw as small as a thumbnail, ended the run that
  // drew the thumbnails, and every figure after it was never written, the one shown too. A
  // figure the engine refuses now costs itself alone, and says what the engine said.
  const thumbs = plots
    .getByRole("list", { name: "Plots of each script's latest run" })
    .getByRole("listitem");
  await expect(plots.locator(".stage img")).toBeVisible({ timeout: 30_000 });
  await expect(thumbs.locator("img")).toHaveCount(20, { timeout: 30_000 });
  const refused = thumbs.filter({ hasText: "too small for the 12 panels" });
  await expect(refused).toHaveCount(1);
  await expect(plots).not.toContainText("The engine wrote no figure.");
  // At the size of the Plots place the same plot has room, and is drawn.
  await press(refused.getByRole("button", { name: /^Show the plot/ }));
  await expect(plots.locator(".stage img")).toBeVisible({ timeout: 30_000 });
  await expect(plots.locator(".stage")).not.toContainText("too small");
});

test("each statement of the returns to schooling has its note beside it once it has run", async ({
  page,
  press,
}) => {
  await opened(page, press);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  // Run unfolds every output, and the editor draws only what is near the window: folded, the
  // whole script and its nine notes are on the page.
  await press(page.getByRole("button", { name: "Fold all", exact: true }));
  const note = (line: number) => page.locator(`[data-testid="note"][data-line="${line}"]`);
  for (const [line, words] of [
    [5, /^wages\s*Frame · [\d,]+ × 13/],
    [10, /^summary\s*Table · by female\s*W0201/],
    [11, /^shape\s*Plot/],
    // A fit with the observations it used, as the engine's own facts of it give them
    // (release 0.3, step 6a; Zemp Specification, section 5: `m3 RegFit · N 15,366`).
    // (A note that has something to unfold ends with its mark, ›.)
    [14, /^m1\s*RegFit · N [\d,]+\s*›?$/],
    [15, /^m2\s*RegFit · N [\d,]+\s*›?$/],
    [17, /^m3\s*RegFit · N 15,366\s*›?$/],
    // A statement that binds no name is noted by what the engine printed: the models' columns.
    [19, /\(1\)\s+\(2\)\s+\(3\)\s*Table/],
    [22, /^y2019\s*Frame · [\d,]+ × 13/],
    [23, /^schooling\s*Plot/],
  ] as const) {
    await expect(note(line)).toHaveText(words);
  }
});

test("the two plots the returns to schooling binds with `let` are drawn under their statements and listed in Plots", async ({
  page,
  press,
}) => {
  // A window tall enough for the whole script with its outputs unfolded: the editor draws
  // only the lines near its window.
  await page.setViewportSize({ width: 1280, height: 3200 });
  await opened(page, press);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  // A plot bound with `let` prints nothing; its note opens to the figure the engine draws.
  await press(page.getByRole("button", { name: "Unfold all", exact: true }));
  for (const line of [11, 23]) {
    const image = page.locator(`[data-testid="figure"][data-line="${line}"] img`);
    await expect(image).toBeVisible({ timeout: 15_000 });
    expect(await image.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
  }
  await expect(page.locator('[data-testid="figure"][data-line="11"] img')).toHaveAttribute(
    "alt",
    "Plot: shape",
  );
  const places = page.getByRole("navigation", { name: "Places" });
  await press(places.getByRole("button", { name: "Plots" }));
  const list = page.getByRole("list", { name: "Plots of each script's latest run" });
  await expect(list).toContainText("shape");
  await expect(list).toContainText("schooling");
});

test.describe("a first visit, in a browser that has never opened Zemp Lite", () => {
  test.use({ firstVisit: true });

  test("opens on the Start screen: the engine fetched, checked and started, then Start", async ({
    page,
    press,
  }) => {
    await page.goto("/");
    const start = page.getByTestId("start");
    // The landing page (release 0.4.1, step 5): the name, the owner's two lines, and the
    // versions with alpha in the foot. `start.spec.ts` holds the page; here it is met first.
    await expect(start.getByRole("heading", { level: 1 })).toHaveText("Zemp Lite");
    await expect(start).toContainText("Reproducible Statistical Analysis");
    await expect(start).toContainText("On your Browser");
    await expect(page.getByTestId("start-versions")).toHaveText(
      `Zemp Lite ${SHOWN} alpha · engine Zeff 0.10.0`,
    );
    await expect(page.getByTestId("alpha")).toHaveCount(0);
    // The three steps, each done in turn, under one bar; the last says the engine is ready.
    // The size is the size that travels (`start.spec.ts` holds it to the build's own figure).
    await expect(start.getByTestId("step-fetch")).toHaveClass(/done/);
    await expect(start.getByTestId("step-fetch-how")).toHaveText(/^[\d.]+ MB, once$/);
    await expect(start.getByTestId("step-check")).toHaveClass(/done/);
    await expect(start.getByTestId("step-start")).toHaveClass(/done/);
    await expect(start.getByTestId("step-start")).toHaveText("Zeff 0.10.0 is ready");
    await expect(page.getByRole("progressbar", { name: "Starting the engine" })).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
    await expect(page.getByRole("link", { name: "What is counted" })).toBeVisible();
    const open = start.getByRole("button", { name: "Start", exact: true });
    await expect(open).toBeEnabled();
    await press(open);
    await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
    await expect(page.getByTestId("version")).toHaveText(/ alpha$/);
    await expect(page.getByText("Report a problem", { exact: true })).toBeVisible();

    // The next visit opens straight on the welcome screen.
    await page.reload();
    await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
    await expect(page.getByTestId("start")).toHaveCount(0);

    // No project was made for the visitor (release 0.4.1, step 20c): none yet, and the
    // examples under the words.
    await expect(page.getByTestId("project-count")).toHaveText(/^None yet\./);
    await expect(page.getByText("Scratch")).toHaveCount(0);
    // And a stranger downloads an example, runs it and reads its results, untold: Run, and
    // each result is open under its statement, with its note beside it.
    await studyProject(page, press);
    await expect(page.getByRole("status")).toHaveText(READY);
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText("done", { timeout: 60_000 });
    await expect(page.locator(".cm-zemp-output").first()).toContainText(
      "data/flights.csv read as CSV: 23 rows × 5 variables",
    );
    await expect(page.locator('[data-testid="note"][data-line="7"]')).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  // Until release 0.3.1 a test here held the line a window narrower than 1,200 pixels was
  // shown on the Start and welcome screens (open decision #33). From 1,000 pixels nothing is
  // said now, and below it a page says that Zemp Lite is made for a computer, on a first visit
  // too (#243): `computer.spec.ts`.
});
