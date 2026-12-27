// The examples of Help, shown in the page (release 0.3, step 9; open decision #211, item 11),
// as release 0.4.1 has them (step 10; open decision #392): an example is its code, coloured,
// not edited in place and selectable as text, then what the page's data says the engine
// printed and said (release 0.5, step 11; shown at once, where 0.4 showed what the reader's
// engine gave once it had run), a code opening its page, and the plots drawn by the engine. Each example is run as
// its page opens, in a session of its own that holds nothing of the reader's project and
// leaves the reader's results as they were. No example has a button: **Run**, **Reset**,
// **Copy to script** and **Try in the console** are gone, and the tests of them with them
// (each named in `docs/decisions.md`, 23 December 2026, step 10).
import type { Locator, Page } from "@playwright/test";
import { countAsked, expect, printed, test, useExample, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
const shown = (page: Page) => page.getByTestId("help-page");
const title = (page: Page) => page.getByTestId("help-title");
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
/** The examples of the page shown, each a group of its own. */
const examples = (page: Page) => shown(page).getByTestId("example");
/** Those of the page's own examples, which run one after another as one script. */
const listed = (page: Page) =>
  shown(page)
    .getByRole("region", { name: /^(Example|More examples)$/ })
    .getByTestId("example");
/** The statements of an example: text to read, not a field. */
const code = (example: Locator) => example.getByTestId("example-code");
/** The buttons of an example that are not a code of a warning or an error, which is a link. */
const buttons = (example: Locator) =>
  example.getByRole("button").filter({ hasNotText: /^[WZ]\d{4}$/ });
const status = (example: Locator) => example.getByTestId("example-status");
const output = (example: Locator) => example.getByTestId("example-output");

/** What the page of `mean` says its first example shows. */
const CAPTION = "The mean of the wages. The warning counts the rows with no wage.";

/**
 * Every example of the page shown has had the engine's answer. From release 0.5, step 11, an
 * example shows what its page's data says the engine printed, at once, and the run its page
 * makes as it opens says nothing under it: a line stands there only where a run failed.
 */
async function allRan(page: Page): Promise<void> {
  await expect(examples(page).first()).toHaveAttribute("data-phase", "ran", { timeout: 20_000 });
  await expect(shown(page).locator('[data-testid="example"]:not([data-phase="ran"])')).toHaveCount(
    0,
    { timeout: 20_000 },
  );
  await expect(status(examples(page))).toHaveCount(0);
}

test("a page opens and its examples are run, each showing what this engine gave, which is what the page says", async ({
  page,
}) => {
  const asked = await countAsked(page);
  await page.goto("/#/help/name/mean");
  await expect(title(page)).toHaveText("mean");
  await expect(page.getByRole("status")).toHaveText(READY);
  // What the page says each example prints, as the engine's data has it, is shown at once,
  // before any ran, and stays as each is run: the build holds that the engine prints the same.
  const first = listed(page).first();
  await expect(output(first)).toHaveText(
    "27.36954\nwarning[W0201]: 211 rows with NA in wage were skipped (line 2)",
  );
  await allRan(page);
  // What the example shows stands over it, in the page's words.
  await expect(first.getByTestId("example-caption")).toHaveText(CAPTION);
  // The first example stands under Example, the others under More examples.
  await expect(
    shown(page).getByRole("region", { name: "Example", exact: true }).getByTestId("example"),
  ).toHaveCount(1);
  await expect(
    shown(page).getByRole("region", { name: "More examples", exact: true }).getByTestId("example"),
  ).toHaveCount(4);
  expect(await code(first).textContent()).toBe("> let wages = dataset(wages)\n> wages.mean(wage)");
  await expect(output(first)).toHaveText(
    "27.36954\nwarning[W0201]: 211 rows with NA in wage were skipped (line 2)",
  );
  // The wrong call of "A common mistake" is run too, after the page's examples, as the engine
  // runs it: the engine's words, without the excerpt of a script the page does not show.
  const mistake = examples(page).filter({ hasText: "dataset(wages).mean(log(wage))" });
  await expect(output(mistake)).toHaveText(
    /^error\[Z0401\]: `var` of `mean` takes a variable of the frame, not an expression\n {2}= help: compute it first/,
  );
  await expect(output(mistake)).not.toContainText("examples.zeff");
  // The page's examples went to the engine as two scripts: the examples in their order, and
  // the wrong call after them. No run of the reader's was made.
  expect(await asked("example")).toBe(2);
  expect(await asked("run")).toBe(0);
  // A code of a warning opens its page, and so does the code of an error.
  await listed(page).first().getByRole("button", { name: "W0201" }).click();
  await expect(title(page)).toHaveText("W0201");
  await page.goto("/#/help/name/mean");
  await expect(title(page)).toHaveText("mean");
  await allRan(page);
  await output(examples(page).filter({ hasText: "dataset(wages).mean(log(wage))" }))
    .getByRole("button", { name: "Z0401" })
    .click();
  await expect(title(page)).toHaveText("Z0401");
});

test("an example has no button and no field: its code is text, selected and copied as any text is, and typing changes nothing", async ({
  page,
}) => {
  const asked = await countAsked(page);
  await page.goto("/#/help/name/mean");
  await expect(title(page)).toHaveText("mean");
  await allRan(page);
  expect(await examples(page).count()).toBeGreaterThan(3);
  // No Run, Reset, Copy to script or Try in the console, on any example of the page: the
  // only buttons in an example are the codes of what the engine said, which are links.
  await expect(buttons(examples(page))).toHaveCount(0);
  for (const gone of ["Run", "Reset", "Copy to script", "Try in the console"]) {
    await expect(shown(page).getByRole("button", { name: gone }), gone).toHaveCount(0);
  }
  await expect(examples(page).getByRole("textbox")).toHaveCount(0);
  await expect(examples(page).locator("textarea, input, [contenteditable]")).toHaveCount(0);
  // The code is coloured as in the script: a name the language keeps has its own colour.
  const first = listed(page).first();
  const inks = await code(first).evaluate((node) => [
    ...new Set([...node.querySelectorAll("span")].map((one) => getComputedStyle(one).color)),
  ]);
  expect(inks.length).toBeGreaterThan(2);
  // Selected as text: the statements, without the sign the print opens each line with.
  await code(first).selectText();
  expect(await page.evaluate(() => getSelection()!.toString())).toBe(
    "let wages = dataset(wages)\nwages.mean(wage)",
  );
  // Copied as any text is: what the copy takes is what is selected.
  await page.evaluate(() => {
    document.addEventListener("copy", () => {
      (window as unknown as { taken: string }).taken = getSelection()!.toString();
    });
  });
  await page.keyboard.press("ControlOrMeta+c");
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { taken?: string }).taken))
    .toBe("let wages = dataset(wages)\nwages.mean(wage)");
  // Typed at, the code does not change, and nothing more is run.
  const runs = await asked("example");
  await code(first).focus();
  await page.keyboard.type("x = 1");
  await page.keyboard.press("Delete");
  expect(await code(first).textContent()).toBe("> let wages = dataset(wages)\n> wages.mean(wage)");
  await expect(first).toHaveAttribute("data-phase", "ran");
  expect(await asked("example")).toBe(runs);
});

test("a plot of an example is drawn by the engine in the page, in `screen` light or dark as the app is, and laid out again when the page is made narrower", async ({
  page,
  press,
}) => {
  const asked = await countAsked(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/#/help/name/scatter");
  await expect(title(page)).toHaveText("scatter");
  await allRan(page);
  const figures = shown(page).getByTestId("example-figure");
  // Five examples of the page end in a plot (two until Zeff 0.10.0, four until 0.11.0, which
  // added the see-through points): each has its figure.
  await expect(figures).toHaveCount(5);
  const sizes = async (figure: Locator) =>
    figure.locator("img").evaluate((node) => {
      const img = node as HTMLImageElement;
      const svg = decodeURIComponent(img.src.slice(img.src.indexOf(",") + 1));
      const size = /<svg[^>]*\swidth="([\d.]+)pt"\sheight="([\d.]+)pt"/.exec(svg);
      return {
        svg,
        shown: img.getBoundingClientRect().width,
        own: size === null ? 0 : (Number(size[1]) * 96) / 72,
      };
    });
  const wide = await sizes(figures.first());
  expect(wide.svg).toContain("<svg");
  // At its own size: laid out for the page's width, not stretched to it.
  expect(Math.abs(wide.own - wide.shown)).toBeLessThan(1);
  expect(wide.svg).not.toBe((await sizes(figures.nth(1))).svg);
  // The example names no theme, so its figure is in the theme `screen` (open decision #349,
  // point 4; release 0.4, step 5): on white in the light theme, and in the dark theme in
  // the dark form on its ground, at once and with no example run again; back, as it was.
  const ground = (figure: Locator) =>
    figure.evaluate((node) => getComputedStyle(node).backgroundColor);
  expect(wide.svg).toContain('<g id="background">\n<rect x="0" y="0"');
  expect(wide.svg).toMatch(/<g id="background">\n<rect [^>]*fill="#FFFFFF"/);
  expect(wide.svg).toContain("#0072B2");
  expect(await ground(figures.first())).toBe("rgb(255, 255, 255)");
  const ranBefore = await asked("example");
  await press(page.getByRole("switch", { name: "Dark" }));
  await expect.poll(() => ground(figures.first())).toBe("rgb(21, 23, 29)");
  const night = await sizes(figures.first());
  expect(night.svg).toMatch(/<g id="background">\n<rect [^>]*fill="#15171D"/);
  expect(night.svg).toContain("#56B4E9");
  expect(Math.abs(night.own - night.shown)).toBeLessThan(1);
  await press(page.getByRole("switch", { name: "Dark" }));
  await expect.poll(() => ground(figures.first())).toBe("rgb(255, 255, 255)");
  expect((await sizes(figures.first())).svg).toBe(wide.svg);
  expect(await asked("example")).toBe(ranBefore);
  // A narrower page: the figures are laid out again, by a run of the examples as they last
  // ran, and are at their own size again. (From release 0.5, step 12, a page is one column of
  // 700 pixels at most, and Help has no pane at its left to draw wide: open decision #387. The
  // column is narrower only in a window narrower than itself, so the window is made so. Until
  // then the window went to a tablet's width with Topics drawn wide by the keyboard.)
  // The page is left to settle first, so that the narrowing counted below is one move,
  // answered by one run.
  await expect
    .poll(
      async () => {
        const runs = await asked("example");
        const size = (await sizes(figures.first())).shown;
        await page.waitForTimeout(1200);
        return (await asked("example")) === runs && (await sizes(figures.first())).shown === size;
      },
      { timeout: 30_000 },
    )
    .toBe(true);
  const before = await asked("example");
  await page.setViewportSize({ width: 640, height: 900 });
  // (A window under 1,000 pixels says first that the app is made for a computer: #243.)
  await page.getByRole("button", { name: "Go on anyway" }).click();
  await expect
    .poll(
      async () => {
        const now = await sizes(figures.first());
        return now.shown < wide.shown - 40 && Math.abs(now.own - now.shown) < 1;
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  const narrow = await sizes(figures.first());
  expect(Math.abs(narrow.own - narrow.shown)).toBeLessThan(1);
  expect(narrow.svg).not.toBe(wide.svg);
  expect(await asked("example")).toBe(before + 1);
});

test("the reader's script and its results are untouched by the examples, which hold nothing of the reader's project", async ({
  page,
  press,
}) => {
  const asked = await countAsked(page);
  await page.setViewportSize({ width: 1280, height: 3200 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(page.getByRole("button", { name: "Unfold all", exact: true }));
  const before = await printed(page);
  const facts = await page.getByTestId("foot-run").textContent();
  const figure = page.locator('[data-testid="figure"][data-line="17"] img');
  await expect(figure).toBeVisible();
  const drawn = await figure.getAttribute("src");

  // A page of Help whose examples bind `wages`, as the reader's script does, and run.
  await press(places(page).getByRole("button", { name: "Help" }));
  await page.getByRole("combobox", { name: /^Search Help/ }).fill("mean");
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("mean");
  await allRan(page);
  expect(await asked("example")).toBe(2);

  // The reader's run, made from Help beside the examples that have run there.
  // (Help has no Run, from release 0.3.2: the keys run the script from any place. They are
  // pressed with the keyboard on no control, so that they are the window's alone.)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("ControlOrMeta+Shift+Enter");
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 8_000 });
  await press(places(page).getByRole("button", { name: "Script" }));
  // The reader's results: the run just made, of the same text, prints the same, and the
  // figure of line 17 is the same drawing.
  await press(page.getByRole("button", { name: "Unfold all", exact: true }));
  expect(await printed(page)).toBe(before);
  expect(await page.getByTestId("foot-run").textContent()).not.toBe(facts);
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run 2 at /);
  await expect(figure).toBeVisible();
  expect(await figure.getAttribute("src")).toBe(drawn);
  // The engine still holds the reader's run, whatever examples ran beside it: a figure in a
  // new place is laid out from it, and no run is asked for.
  await page.setViewportSize({ width: 1280, height: 900 });
  await press(places(page).getByRole("button", { name: "Plots" }));
  await expect(page.getByTestId("draw-time")).toHaveText(/^laid out by the engine in \d/);
  expect(await asked("run")).toBe(2);
  // The Data place lists the frames of the reader's run, and none of an example's.
  await press(places(page).getByRole("button", { name: "Data" }));
  await press(page.getByTestId("data").locator('button[aria-haspopup="menu"]'));
  await expect(
    page.getByRole("menu", { name: "Frames of each script's latest run" }).getByRole("menuitem"),
  ).toHaveText(["wages", "w2010"]);
});

test("the example of an explained code is the page's illustration: it is not run, says so, and shows what the page says it prints", async ({
  page,
}) => {
  const asked = await countAsked(page);
  await page.goto("/#/help/code/Z0401");
  await expect(title(page)).toHaveText("Z0401");
  await expect(page.getByRole("status")).toHaveText(READY);
  const one = examples(page).first();
  await expect(one).toHaveAttribute("data-phase", "kept");
  await expect(status(one)).toHaveText("the page's illustration, not run");
  await expect(output(one)).toHaveText(
    /^error\[Z0401\]: `var` of `mean` must be a Var, but this is a Str/,
  );
  // Nothing asks for it to be run: it has no button, and the engine was not asked.
  await expect(buttons(one)).toHaveCount(0);
  await expect(one.getByRole("textbox")).toHaveCount(0);
  expect(await asked("example")).toBe(0);
});

test("an example's code and what it printed are reached by the Tab key, each by its name, and its words are no smaller than 12.5 pixels", async ({
  page,
}) => {
  await page.goto("/#/help/name/mean");
  await allRan(page);
  const first = listed(page).first();
  // The code is reached by Tab, by its name, so that a wide line can be scrolled by the keys.
  const statements = first.getByRole("group", { name: "The statements of the example" });
  await expect(statements).toHaveAttribute("tabindex", "0");
  await statements.focus();
  await expect(statements).toBeFocused();
  // What it printed is reached by the Tab key too, by its name, and scrolls where it is wide.
  await expect(first.getByRole("group", { name: "What the example printed" })).toHaveAttribute(
    "tabindex",
    "0",
  );
  // The sign that opens each line is not read out with the statements.
  await expect(code(first).locator(".prompt").first()).toHaveAttribute("aria-hidden", "true");
  const sizes = await first.evaluate((node) =>
    [...node.querySelectorAll<HTMLElement>("button, .status, pre")].map((one) =>
      Number.parseFloat(getComputedStyle(one).fontSize),
    ),
  );
  expect(sizes.length).toBeGreaterThan(2);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12.5);
});
