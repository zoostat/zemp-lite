// Mathematics in Paper (release 0.4.1, step 16b; open decision #437): the equation's bar,
// which comes while the cursor is in an equation and goes when it leaves; **Matrix ▾**; the
// list of notation that opens as one types in an equation; the palette of symbols under the
// text; Insert's **Equation** and its key, ⌃= on a Mac and Alt = elsewhere; the numbering of
// an equation; and the page of Typst and LaTeX. What each piece writes, and how it is found
// by name, are held in `src/paper/math/*.test.ts`; the pictures in `paper/js/pictures.test.mjs`.
import type { Locator, Page } from "@playwright/test";
import { expect, paperBar, paperMenu, test, ownPaper, ownProject, restOn, toldOf } from "./support";

// The tests' own project is brought with the sample paper in it.
test.use({ samplePaper: true });

const READY = "engine Zeff 0.11.0 ready";
const SET = /^Typst 0\.15\.1, set in \d+ ms$/;

type Press = (target: Locator) => Promise<void>;

const foot = (page: Page) => page.getByTestId("paper-typst");
const source = (page: Page) => page.getByRole("region", { name: "The paper's source" });
const box = (page: Page) => page.getByRole("textbox", { name: "The paper's source" });
const lineOf = (page: Page, line: number) =>
  source(page)
    .locator(".cm-content .cm-line")
    .nth(line - 1);
const activeLine = (page: Page) => source(page).locator(".cm-activeLineGutter");
const insert = (page: Page) => paperBar(page).getByRole("button", { name: "Insert ▾" });
const menu = (page: Page) => page.getByRole("menu", { name: "Insert", exact: true });
const bar = (page: Page) => page.getByTestId("equation-bar");
const inBar = (page: Page, name: string) => bar(page).getByRole("button", { name, exact: true });
const name = (page: Page) => page.getByTestId("equation-name");
const said = (page: Page) => page.getByTestId("equation-said");
const symbols = (page: Page) => page.getByTestId("symbols");
const about = (page: Page) => page.getByTestId("symbols-about");
const list = (page: Page) => page.locator(".cm-tooltip-autocomplete.cm-zemp-notation");
const rows = (page: Page) => list(page).getByRole("option");
const tried = (page: Page) => page.getByTestId("paper-tried");
const areas = (page: Page) => page.getByTestId("paper-tried-area");

/**
 * A key the list of suggestions is to take, pressed as a person presses it: the list takes no
 * key in its first moments, so that one meant for the text is not taken by a list that has
 * just opened (the editor's own rule, as for the list of a script's names).
 */
async function inList(page: Page, key: string): Promise<void> {
  await page.waitForTimeout(200);
  await page.keyboard.press(key);
}

/** The tests' own project, in Paper with the sample paper set. */
async function sample(page: Page, press: Press): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await ownPaper(page, press);
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper.typ");
  await expect(foot(page)).toHaveText(SET, { timeout: 60_000 });
}

/** The text of the source. (These are short: every line is drawn.) */
const shownText = async (page: Page): Promise<string> =>
  (
    await source(page)
      .locator(".cm-content .cm-line")
      .evaluateAll((lines) => lines.map((line) => line.textContent ?? ""))
  ).join("\n");

/** Replace all of the writing by `text`, as typing would. */
async function typed(page: Page, text: string): Promise<void> {
  await box(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
  await expect.poll(() => shownText(page)).toBe(text);
}

/**
 * The cursor at the start of line `line`, then `right` characters along it: the line is
 * pressed at its start (the arrow keys would step through the lines as they wrap on screen).
 */
async function cursorAt(page: Page, line: number, right: number): Promise<void> {
  await lineOf(page, line).click({ position: { x: 1, y: 4 } });
  await expect(activeLine(page)).toHaveText(String(line));
  for (let count = 0; count < right; count += 1) await page.keyboard.press("ArrowRight");
}

/** A paper of a heading, a sentence with an equation in it, and an equation set apart. */
const TEXT =
  "= Wages\n\nThe mean of $x$ is written here, and the model is\n\n$ y = a + b x $\n\nwith more words after it.";
/** The line of the equation set apart, and how far along it its `a` stands. */
const APART = 5;
const BEFORE_A = "$ y = ".length;
/** The line of the sentence, and how far along it the x of its equation stands. */
const SENTENCE = 3;
const BEFORE_X = "The mean of $".length;
const with_ = (from: string, to: string) => TEXT.replace(from, to);

test("the equation's bar comes while the cursor is in an equation and goes when it leaves, and the text keeps its place on the screen", async ({
  page,
  press,
}) => {
  await sample(page, press);
  await typed(page, TEXT);
  // In the text there is no bar.
  await cursorAt(page, 1, 2);
  await expect(bar(page)).toHaveCount(0);
  const before = await lineOf(page, APART).boundingBox();

  // In the equation set apart it is there, and names what it is the bar of.
  await cursorAt(page, APART, BEFORE_A);
  await expect(bar(page)).toBeVisible();
  await expect(bar(page)).toHaveAttribute("aria-label", "Equation: its notation and its number");
  await expect(name(page)).toHaveText("Equation");
  // The line pressed stands where it stood: the bar took its room over the text.
  expect((await lineOf(page, APART).boundingBox())?.y).toBeCloseTo(before?.y ?? 0, 0);
  // Its seven structures, Matrix, cases and lines, each named, with what it writes.
  for (const [named, writes] of [
    ["Fraction", "frac(a, b)"],
    ["Index and power", "x_i^2"],
    ["Square root", "sqrt(x)"],
    ["Sum", "sum_(i=1)^n"],
    ["Integral", "integral_a^b f(x) dif x"],
    ["Hat", "hat(x)"],
    ["Bar", "overline(x)"],
  ] as const) {
    await expect(inBar(page, named)).toHaveAttribute("title", new RegExp(`^${named}, `));
    expect(await inBar(page, named).getAttribute("title")).toContain(`writes ${writes}`);
  }
  await expect(inBar(page, "Fraction")).toHaveAttribute(
    "title",
    "Fraction, Structures, Parts, writes frac(a, b), LaTeX \\frac{a}{b}",
  );
  for (const named of ["Matrix", "Cases", "Lines lined up at =", "Symbols", "Numbered"]) {
    await expect(inBar(page, named)).toBeVisible();
  }
  await expect(inBar(page, "Typst and LaTeX")).toBeVisible();

  // Insert, in an equation: what writes a block of its own, and a reference, wait greyed.
  await press(insert(page));
  for (const [item, why] of [
    [/^Heading/, "The cursor is in an equation"],
    [/^Table/, "The cursor is in an equation"],
    [/^Figure/, "The cursor is in an equation"],
    [/^Equation/, "The cursor is in an equation already"],
    [/^Citation/, "A citation is written in the text, not in an equation"],
    [/^Cross-reference/, "A reference is written in the text, not in an equation"],
  ] as const) {
    const one = menu(page).getByRole("menuitem", { name: item });
    await expect(one).toHaveAttribute("aria-disabled", "true");
    await expect(one).toHaveAttribute("title", why);
  }
  await expect(menu(page).getByRole("menuitem", { name: /^Number this equation/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);

  // The cursor leaves by the keyboard: the bar goes, and the text stands where it stood.
  await box(page).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(bar(page)).toHaveCount(0);
  expect((await lineOf(page, APART).boundingBox())?.y).toBeCloseTo(before?.y ?? 0, 0);

  // And in the equation of a sentence it is there too, reached by the keys.
  await cursorAt(page, SENTENCE, BEFORE_X - 2);
  await expect(bar(page)).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(bar(page)).toBeVisible();
  // Only an equation on lines of its own is numbered.
  await expect(inBar(page, "Numbered")).toBeDisabled();
  await expect(inBar(page, "Numbered")).toHaveAttribute(
    "title",
    "Only an equation on lines of its own is numbered",
  );
});

test("a double click in an equation chooses the word aimed at, and a structure of the bar is written at the cursor with its first part chosen", async ({
  page,
  press,
}) => {
  await sample(page, press);
  await typed(page, with_("a + b x", "alpha + b x"));
  await cursorAt(page, 1, 0);
  await expect(bar(page)).toHaveCount(0);
  // The bar comes between the two presses: the second lands on the same word.
  const word = lineOf(page, APART).getByText("alpha", { exact: false });
  const spot = await lineOf(page, APART).boundingBox();
  expect(spot).not.toBeNull();
  await word.dblclick({ position: { x: 70, y: 8 } });
  await expect(bar(page)).toBeVisible();
  await page.keyboard.insertText("c");
  await expect.poll(() => shownText(page)).toBe(with_("a + b x", "c + b x"));

  // A fraction, with its a chosen to type over.
  await cursorAt(page, APART, BEFORE_A);
  await press(inBar(page, "Fraction"));
  await expect.poll(() => shownText(page)).toBe(with_("a + b x", "frac(a, b) c + b x"));
  await expect(box(page)).toBeFocused();
  await page.keyboard.insertText("u");
  await expect.poll(() => shownText(page)).toBe(with_("a + b x", "frac(u, b) c + b x"));
  // ⌘Z takes the letter back, and then the fraction.
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => shownText(page)).toBe(with_("a + b x", "c + b x"));
});

test("Matrix says the size pointed at and tries it on the page, a click writes a 3 × 3 matrix with its first entry chosen, and the brackets are chosen", async ({
  page,
  press,
}) => {
  test.slow();
  await sample(page, press);
  await typed(page, TEXT);
  await cursorAt(page, APART, BEFORE_A);
  await press(inBar(page, "Matrix"));
  const matrix = page.getByTestId("matrix-menu");
  await expect(matrix).toBeVisible();
  await expect(page.getByTestId("matrix-size")).toHaveText("Point at it");
  await expect(matrix.getByRole("menuitem", { name: /^\d by \d$/ })).toHaveCount(36);
  await expect(matrix.getByRole("menuitemradio", { name: "round brackets" })).toHaveAttribute(
    "aria-checked",
    "true",
  );

  // Pointed at, the size is said, and the page is drawn with the matrix in one outline.
  await matrix.getByRole("menuitem", { name: "3 by 3" }).hover();
  await expect(page.getByTestId("matrix-size")).toHaveText("3 × 3");
  await expect(tried(page)).toHaveText("Tried on page 1, not yet written");
  await expect(areas(page)).toHaveCount(1);
  // Nothing is written before the click.
  expect(await shownText(page)).toBe(TEXT);

  await press(matrix.getByRole("menuitem", { name: "3 by 3" }));
  await expect(matrix).toHaveCount(0);
  const three =
    "mat(\n  a_(11), a_(12), a_(13);\n  a_(21), a_(22), a_(23);\n  a_(31), a_(32), a_(33)\n) ";
  await expect.poll(() => shownText(page)).toBe(with_("a + b x", `${three}a + b x`));
  // Its first entry is chosen, to type over.
  await page.keyboard.insertText("k");
  await expect
    .poll(() => shownText(page))
    .toBe(with_("a + b x", `${three.replace("a_(11)", "k")}a + b x`));
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => shownText(page)).toBe(TEXT);

  // Square brackets, by the keyboard: the menu opens at its grid, Escape gives the button
  // the focus back.
  await cursorAt(page, APART, BEFORE_A);
  await inBar(page, "Matrix").focus();
  await page.keyboard.press("Enter");
  await expect(matrix).toBeVisible();
  await press(matrix.getByRole("menuitemradio", { name: "square brackets" }));
  await expect(matrix.getByRole("menuitemradio", { name: "square brackets" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await press(matrix.getByRole("menuitem", { name: "2 by 2" }));
  const two = 'mat(delim: "[",\n  a_(11), a_(12);\n  a_(21), a_(22)\n) ';
  await expect.poll(() => shownText(page)).toBe(with_("a + b x", `${two}a + b x`));
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => shownText(page)).toBe(TEXT);

  // The brackets chosen are kept for the next matrix, and one of the three of a kind is
  // written with them.
  await cursorAt(page, APART, BEFORE_A);
  await press(inBar(page, "Matrix"));
  await expect(matrix.getByRole("menuitemradio", { name: "square brackets" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await press(matrix.getByRole("menuitem", { name: "Identity" }));
  await expect
    .poll(() => shownText(page))
    .toBe(with_("a + b x", 'mat(delim: "[",\n  1, 0, 0;\n  0, 1, 0;\n  0, 0, 1\n) a + b x'));
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("Escape");
});

test("Matrix opened from the keyboard under a pointer at rest is the keys' alone, until the pointer moves", async ({
  page,
  press,
  mouseWorks,
}) => {
  test.skip(!mouseWorks, "this test browser does not deliver the mouse where it is aimed");
  test.slow();
  await sample(page, press);
  await typed(page, TEXT);
  await cursorAt(page, APART, BEFORE_A);
  const matrix = page.getByTestId("matrix-menu");
  const size = page.getByTestId("matrix-size");
  // Over a size of the grid, and over a kind under it: each would take the place of the
  // size the keys are at.
  for (const name of ["4 by 4", "Identity"]) {
    await press(inBar(page, "Matrix"));
    const under = matrix.getByRole("menuitem", { name, exact: true });
    const at = await restOn(page, under);
    await page.keyboard.press("Escape");
    await expect(matrix).toHaveCount(0);
    await inBar(page, "Matrix").focus();
    await page.keyboard.press("Enter");
    await expect(size).toHaveText("1 × 1");
    await page.keyboard.press("ArrowRight");
    await expect(size).toHaveText("1 × 2");
    await toldOf(under, at);
    await expect(size).toHaveText("1 × 2");
    await expect(matrix.getByRole("menuitem", { name: "1 by 2" })).toBeFocused();
    // The hand moves, on the same one: now it is pointed at.
    await page.mouse.move(at.x + 3, at.y);
    await expect(size).toHaveText(name === "Identity" ? "Point at it" : "4 × 4");
    await page.keyboard.press("Escape");
    await expect(matrix).toHaveCount(0);
  }
});

test("two letters typed in an equation open a list of what they may begin: ↑ ↓ choose, Return or Tab writes it, Esc closes, any other key goes on typing", async ({
  page,
  press,
}) => {
  await sample(page, press);
  await typed(page, TEXT);
  // In the text no list opens.
  await cursorAt(page, 7, 4);
  await page.keyboard.type(" al");
  await expect(list(page)).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => shownText(page)).toBe(TEXT);

  // In the equation, after its x: one letter opens none, two open it.
  await cursorAt(page, APART, "$ y = a + b x".length);
  await page.keyboard.type(" + a");
  await expect(list(page)).toHaveCount(0);
  await page.keyboard.type("l");
  await expect(list(page)).toBeVisible();
  await expect(rows(page).first()).toContainText("alpha");
  await expect(rows(page).first()).toHaveAttribute("aria-selected", "true");
  // Each row: the piece as Typst sets it, its name, the Typst it writes and its LaTeX.
  await expect(rows(page).first().locator(".cm-zemp-shape")).toBeVisible();
  await expect(rows(page).first().locator(".cm-zemp-writes")).toHaveText("alpha");
  await expect(rows(page).first().locator(".cm-zemp-latex")).toHaveText("\\alpha");
  await expect(page.getByTestId("notation-foot")).toHaveText(
    "↑ ↓ choose, Return or Tab writes it, Esc closes",
  );
  // Nothing is converted unseen: the letters stand as typed until a row is chosen.
  expect(await shownText(page)).toBe(with_("b x $", "b x + al $"));

  // ↓ and ↑ choose, and Tab writes the row marked in place of the letters.
  const count = await rows(page).count();
  expect(count).toBeGreaterThan(1);
  await inList(page, "ArrowDown");
  await expect(rows(page).nth(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowUp");
  await expect(rows(page).first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Tab");
  await expect(list(page)).toHaveCount(0);
  await expect.poll(() => shownText(page)).toBe(with_("b x $", "b x + alpha $"));

  // A backslash and a letter find by LaTeX's word, and Return writes: a fraction, its a
  // chosen to type over.
  await page.keyboard.type(" + \\fr");
  await expect(rows(page).first()).toContainText("Fraction");
  await expect(rows(page).first().locator(".cm-zemp-latex")).toHaveText("\\frac{a}{b}");
  await inList(page, "Enter");
  await expect.poll(() => shownText(page)).toBe(with_("b x $", "b x + alpha + frac(a, b) $"));
  await page.keyboard.insertText("u");
  await expect.poll(() => shownText(page)).toBe(with_("b x $", "b x + alpha + frac(u, b) $"));

  // Esc closes the list and leaves the letters, and any other key goes on typing.
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.type(" + be");
  await expect(list(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(bar(page)).toBeVisible();
  await page.keyboard.type("ta");
  await page.keyboard.press("Escape");
  await page.keyboard.type(" x");
  await expect
    .poll(() => shownText(page))
    .toBe(with_("b x $", "b x + alpha + frac(u, b) + beta x $"));
});

test("the palette of symbols stays open while one types, says what is pointed at, finds across its groups, and a click writes at the cursor", async ({
  page,
  press,
}) => {
  await sample(page, press);
  await typed(page, TEXT);
  await cursorAt(page, APART, BEFORE_A);
  await expect(symbols(page)).toHaveCount(0);
  await expect(inBar(page, "Symbols")).toHaveAttribute("aria-pressed", "false");
  await press(inBar(page, "Symbols"));
  await expect(symbols(page)).toBeVisible();
  await expect(inBar(page, "Symbols")).toHaveAttribute("aria-pressed", "true");
  // Its groups, Statistics first and open.
  const groups = symbols(page).getByRole("toolbar", { name: "Symbols: their groups" });
  await expect(groups.getByRole("button")).toHaveText([
    "Statistics",
    "Structures",
    "Greek",
    "Relations",
    "Operators",
    "Arrows",
    "Sets",
    "×",
  ]);
  await expect(groups.getByRole("button", { name: "Statistics" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const pieces = page.getByTestId("symbols-pieces").getByRole("button");
  await expect(pieces).toHaveCount(28);
  await expect(about(page)).toHaveText(
    "Click one to write it at the cursor. Point at one for what it is.",
  );

  // Pointed at, a piece is named at the foot: its group, its Typst and its LaTeX.
  await symbols(page).getByRole("button", { name: "Variance", exact: true }).hover();
  await expect(about(page)).toContainText("Variance");
  await expect(about(page)).toContainText("Statistics, Moments");
  await expect(about(page)).toContainText('writes op("Var")(X)');
  await expect(about(page)).toContainText("LaTeX \\operatorname{Var}(X)");

  // A click writes it where the cursor is, and the strip stays as one goes on typing.
  await press(symbols(page).getByRole("button", { name: "Variance", exact: true }));
  await expect.poll(() => shownText(page)).toBe(with_("a + b x", 'op("Var")(X) a + b x'));
  await expect(box(page)).toBeFocused();
  await page.keyboard.insertText("Y");
  await expect.poll(() => shownText(page)).toBe(with_("a + b x", 'op("Var")(Y) a + b x'));
  await expect(symbols(page)).toBeVisible();

  // In the text a piece is written between $ signs, and the strip is still there with no bar.
  await cursorAt(page, 7, "with".length);
  await expect(bar(page)).toHaveCount(0);
  await expect(symbols(page)).toBeVisible();
  await press(groups.getByRole("button", { name: "Greek" }));
  await expect(groups.getByRole("button", { name: "Greek" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const greek = await pieces.count();
  expect(greek).toBeGreaterThan(20);
  await press(symbols(page).getByRole("button", { name: "alpha", exact: true }));
  await expect
    .poll(() => shownText(page))
    .toBe(with_("a + b x", 'op("Var")(Y) a + b x').replace("with more", "with $alpha$ more"));

  // The search finds across the groups, by meaning and, after a backslash, by LaTeX's word.
  const search = symbols(page).getByRole("textbox", { name: "Search the symbols" });
  await search.fill("delta");
  await expect(pieces).toHaveCount(2);
  await expect(groups.getByRole("button", { name: "Greek" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await search.fill("\\leq");
  await expect(pieces).toHaveCount(1);
  await pieces.first().hover();
  await expect(about(page)).toContainText("Relations");
  await expect(about(page)).toContainText("LaTeX \\leq");
  await search.fill("no such sign");
  await expect(page.getByTestId("symbols-pieces")).toHaveText("Nothing goes by that name.");
  // Escape empties the field and gives the text the cursor back.
  await page.keyboard.press("Escape");
  await expect(box(page)).toBeFocused();
  await expect(pieces).toHaveCount(greek);

  // The arrow keys move among the pieces, from the one the Tab key comes to.
  await pieces.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(pieces.nth(1)).toBeFocused();
  await page.keyboard.press("End");
  await expect(pieces.last()).toBeFocused();
  await page.keyboard.press("Home");
  await expect(pieces.first()).toBeFocused();

  // It is closed by its own button, and opened again from Insert.
  await press(symbols(page).getByRole("button", { name: "Close the symbols" }));
  await expect(symbols(page)).toHaveCount(0);
  await press(insert(page));
  await press(menu(page).getByRole("menuitem", { name: /^Symbol/ }));
  await expect(symbols(page)).toBeVisible();
  await expect(box(page)).toBeFocused();
});

test("⌃= writes an equation in the sentence, set apart on an empty line, and round the words chosen", async ({
  page,
  press,
}) => {
  await sample(page, press);
  await typed(page, TEXT);
  // The key is ⌃= on a Mac, where ⌥= types a sign, and Alt = elsewhere, where Ctrl = is
  // the browser's own key for drawing the page larger.
  const mac = await page.evaluate(() => /Mac|iPhone|iPad/.test(navigator.platform));
  const key = mac ? "Control+=" : "Alt+=";

  // In a sentence: $x$, the x chosen to type over, and the bar is there.
  await cursorAt(page, 7, "with more".length);
  await page.keyboard.press(key);
  await expect.poll(() => shownText(page)).toBe(with_("with more", "with more $x$"));
  await expect(bar(page)).toBeVisible();
  await page.keyboard.insertText("z");
  await expect.poll(() => shownText(page)).toBe(with_("with more", "with more $z$"));
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => shownText(page)).toBe(TEXT);

  // On an empty line: set apart, on a line of its own, the y chosen.
  await cursorAt(page, 6, 0);
  await page.keyboard.press(key);
  await expect
    .poll(() => shownText(page))
    .toBe(with_("$ y = a + b x $\n\n", "$ y = a + b x $\n\n$ y $\n\n"));
  await page.keyboard.insertText("w");
  await expect
    .poll(() => shownText(page))
    .toBe(with_("$ y = a + b x $\n\n", "$ y = a + b x $\n\n$ w $\n\n"));
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => shownText(page)).toBe(TEXT);

  // Round words that are chosen: the two $ signs.
  await cursorAt(page, 7, "with ".length);
  for (let count = 0; count < "more words".length; count += 1) {
    await page.keyboard.press("Shift+ArrowRight");
  }
  await page.keyboard.press(key);
  await expect.poll(() => shownText(page)).toBe(with_("more words", "$more words$"));
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => shownText(page)).toBe(TEXT);

  // Insert's Equation does the same, says its key, and is tried on the page while pointed at.
  await cursorAt(page, 7, "with more".length);
  await press(insert(page));
  const equation = menu(page).getByRole("menuitem", { name: /^Equation/ });
  await expect(equation).toContainText(mac ? "⌃=" : "Alt =");
  await expect(equation).toHaveAttribute("aria-keyshortcuts", mac ? "Control+=" : "Alt+=");
  await equation.hover();
  await expect(tried(page)).toHaveText("Tried on page 1, not yet written");
  await expect(areas(page)).toHaveCount(1);
  expect(await shownText(page)).toBe(TEXT);
  await press(equation);
  await expect.poll(() => shownText(page)).toBe(with_("with more", "with more $x$"));
});

test("Numbered gives an equation its label, writes once the line that has Typst number them, says so, and takes the number off only where nothing refers to it", async ({
  page,
  press,
}) => {
  test.slow();
  await sample(page, press);
  await typed(page, TEXT);
  const LINE = '#set math.equation(numbering: "(1)")\n\n';
  await cursorAt(page, APART, BEFORE_A);
  await expect(name(page)).toHaveText("Equation");
  await expect(inBar(page, "Numbered")).toHaveAttribute("aria-pressed", "false");

  // Pointed at, it is tried on the page: the equation with its number.
  await inBar(page, "Numbered").hover();
  await expect(tried(page)).toHaveText("Tried on page 1, not yet written");
  expect(await shownText(page)).toBe(TEXT);

  await press(inBar(page, "Numbered"));
  const numbered = LINE + with_("b x $", "b x $ <eq-1>");
  await expect.poll(() => shownText(page)).toBe(numbered);
  await expect(name(page)).toHaveText("Equation (1)");
  await expect(inBar(page, "Numbered")).toHaveAttribute("aria-pressed", "true");
  // The bar says what was written, and where.
  await expect(said(page)).toHaveText(
    "Equation 1 is numbered. Refer to it as @eq-1, or from Cross-reference of Insert. Line 1, written now, has Typst number every equation set apart.",
  );
  await expect(foot(page)).toHaveText(SET);

  // Cross-reference offers it, as Equation 1, and writes the reference in the text.
  await cursorAt(page, 9, "with more".length);
  await expect(said(page)).toHaveCount(0);
  await press(insert(page));
  await press(menu(page).getByRole("menuitem", { name: /^Cross-reference/ }));
  const offered = menu(page).getByRole("menu").getByRole("menuitem", { name: /^eq-1/ });
  await expect(offered).toContainText("Equation 1");
  await press(offered);
  const referred = numbered.replace("with more", "with more @eq-1");
  await expect.poll(() => shownText(page)).toBe(referred);

  // While the text refers to it, its number is not taken away, and the bar says why.
  await cursorAt(page, 7, BEFORE_A);
  await press(inBar(page, "Numbered"));
  await expect(said(page)).toHaveText(
    "The text refers to this equation as @eq-1. Take that reference away first.",
  );
  expect(await shownText(page)).toBe(referred);

  // With the reference gone, the label is taken off; the line that numbers stays.
  await cursorAt(page, 9, "with more @eq-1".length);
  for (let count = 0; count < " @eq-1".length; count += 1) await page.keyboard.press("Backspace");
  await expect.poll(() => shownText(page)).toBe(numbered);
  await cursorAt(page, 7, BEFORE_A);
  await press(inBar(page, "Numbered"));
  await expect.poll(() => shownText(page)).toBe(LINE + TEXT);
  await expect(inBar(page, "Numbered")).toHaveAttribute("aria-pressed", "false");
  // Typst numbers every equation set apart while the line stands, with a label or without
  // one: the equation keeps its number, and the bar says so.
  await expect(name(page)).toHaveText("Equation (1)");
  await expect(said(page)).toHaveText(
    "The label <eq-1> is taken away. The equation keeps its number while line 1 has Typst number every equation set apart.",
  );
  await expect(inBar(page, "Numbered")).toHaveAttribute(
    "title",
    "Give this equation a label to refer to it by. Typst numbers it already",
  );

  // Numbered again, the line is not written a second time, and the bar does not say it is.
  await press(inBar(page, "Numbered"));
  await expect.poll(() => shownText(page)).toBe(numbered);
  await expect(said(page)).toHaveText(
    "Equation 1 is numbered. Refer to it as @eq-1, or from Cross-reference of Insert.",
  );

  // Insert's Numbered equation, in the text, writes one on lines of its own with the next
  // label, its y chosen.
  await cursorAt(page, 9, 0);
  await press(insert(page));
  const item = menu(page).getByRole("menuitem", { name: /^Numbered equation/ });
  await expect(item).toContainText("<eq-2>");
  await press(item);
  await expect.poll(() => shownText(page)).toContain("$ y $ <eq-2>");
  await expect(name(page)).toHaveText("Equation (2)");
});

test("the find field of the bar finds a piece by its meaning, by Typst's word and by LaTeX's, and Return writes the one marked", async ({
  page,
  press,
}) => {
  await sample(page, press);
  await typed(page, TEXT);
  await cursorAt(page, APART, BEFORE_A);
  const field = bar(page).getByRole("combobox", { name: "Find a sign or a structure by name" });
  const foundList = page.getByTestId("equation-found");
  await press(field);
  await expect(foundList).toHaveCount(0);

  // By meaning.
  await field.fill("var");
  await expect(foundList.getByRole("option")).toHaveText([
    /^\s*Variance\s+op\("Var"\)\(X\)\s+\\operatorname\{Var\}\(X\)$/,
    /^\s*Covariance/,
  ]);
  await expect(foundList.getByRole("option").first()).toHaveAttribute("aria-selected", "true");
  // By Typst's word, and after a backslash by LaTeX's.
  await field.fill("overline");
  await expect(foundList.getByRole("option").first()).toContainText("overline(x)");
  await field.fill("\\leq");
  await expect(foundList.getByRole("option")).toHaveCount(1);
  await expect(foundList.getByRole("option").first()).toContainText("<=");
  await field.fill("no such sign");
  await expect(foundList).toHaveText("Nothing goes by that name.");

  // ↓ marks the next, and Return writes it where the cursor was.
  await field.fill("var");
  await page.keyboard.press("ArrowDown");
  await expect(foundList.getByRole("option").nth(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect.poll(() => shownText(page)).toBe(with_("a + b x", 'op("Cov")(X, Y) a + b x'));
  await expect(box(page)).toBeFocused();
  await expect(field).toHaveValue("");

  // Escape leaves the field for the text.
  await press(field);
  await field.fill("sum");
  await page.keyboard.press("Escape");
  await expect(field).toHaveValue("");
  await expect(box(page)).toBeFocused();
});

test("Typst and LaTeX is a page of the two side by side, each row as Typst sets it, opened from the bar and from Insert", async ({
  page,
  press,
}) => {
  await sample(page, press);
  await typed(page, TEXT);
  await cursorAt(page, APART, BEFORE_A);
  await press(inBar(page, "Typst and LaTeX"));
  const window = page.getByRole("dialog", { name: "Typst and LaTeX" });
  await expect(window).toBeVisible();
  await expect(window.getByRole("columnheader")).toHaveText(["LaTeX", "Typst", "As Typst sets it"]);
  await expect(window.getByRole("row")).toHaveCount(28);
  await expect(window.getByRole("row").nth(1)).toContainText("\\frac{a}{b}");
  await expect(window.getByRole("row").nth(1)).toContainText("a / b or frac(a, b)");
  await expect(window).toContainText(
    "Paper's equations are written in Typst's words. A formula from a LaTeX paper is written again in them: nothing here converts it.",
  );
  // Escape closes it, and the cursor is in the text again.
  await page.keyboard.press("Escape");
  await expect(window).toHaveCount(0);
  await expect(box(page)).toBeFocused();

  // From Insert, in the text.
  await cursorAt(page, 1, 2);
  await press(insert(page));
  await press(menu(page).getByRole("menuitem", { name: "Typst and LaTeX" }));
  await expect(window).toBeVisible();
  await press(window.getByRole("button", { name: "Close" }));
  await expect(window).toHaveCount(0);
});
