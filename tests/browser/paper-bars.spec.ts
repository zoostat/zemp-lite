// Paper in two bars (release 0.4.1, step 14; open decision #403, points 5 to 7). Over the
// source: **Paper ▾** (the paper's files, a new paper, Export PDF, Close), **View ▾** (the
// text's size, Wrap, Spelling, the Outline pane and the page), **Outline**, **Insert ▾**,
// **Find** and **Show in page**. Over the page: the count of pages, **Fit width** and the
// zoom. No **Run**: ⌘↵ and ⌘⇧↵ run the scripts, and ⌘K has Run. The paper's length, where
// its tables come from and Typst's version and timing stand in the line at the window's
// foot. What Typst says of the paper, its settings or its references raises a bar at the foot
// of the text, which goes when the problem is put right. The wording of that bar is held in
// `src/paper/problem.test.ts`.
import type { Locator, Page } from "@playwright/test";
import {
  countAsked,
  expect,
  paperBar,
  paperChoose,
  paperLine,
  paperLines,
  paperMenu,
  paperShown,
  paperTicked,
  test,
} from "./support";

// The Outline button is off as Zemp Lite starts (release 0.4.1, step 15; open decision #403,
// point 8). These tests press it, as a reader who has switched it on in Settings → Bars.
test.use({ outlineButtons: true });

// The Scratch project is given its sample paper, with its settings and its references.
test.use({ samplePaper: true });

const READY = "engine Zeff 0.10.0 ready";
const SET = /^Typst 0\.15\.1 · set in \d+ ms$/;
const LAST =
  "The page shows the paper as it last set. This bar goes when the problem is put right.";

type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const typst = (page: Page) => page.getByTestId("paper-typst");
const length = (page: Page) => page.getByTestId("paper-length");
const from = (page: Page) => page.getByTestId("paper-from");
const source = (page: Page) => page.getByRole("region", { name: "The paper's source" });
const thePage = (page: Page) => page.getByRole("region", { name: "The page" });
const pageBar = (page: Page) =>
  page.getByRole("toolbar", { name: "The page: its pages and its size" });
const sheets = (page: Page) => page.getByTestId("paper-page");
const problem = (page: Page) => page.getByTestId("paper-problem");
const activeLine = (page: Page) => source(page).locator(".cm-activeLineGutter");
const file = (page: Page) => page.locator("header .file");
const outlinePane = (page: Page) =>
  page
    .getByRole("complementary", { name: "Paper: the left pane" })
    .getByRole("region", { name: "Outline" });

/** The Scratch project, in Paper with its sample paper set. */
async function sample(
  page: Page,
  press: Press,
  size = { width: 1280, height: 900 },
): Promise<void> {
  await page.setViewportSize(size);
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper.typ");
  await expect(typst(page)).toHaveText(SET, { timeout: 60_000 });
}

/** Replace all of the file shown by `text`, as typing would. */
async function typed(
  page: Page,
  shown: "Writing" | "Settings" | "References",
  text: string,
): Promise<void> {
  await paperShown(page, shown).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}

/** The text of the file shown, where it is short enough for every line to be drawn. */
const shownText = async (page: Page): Promise<string> =>
  (
    await source(page)
      .locator(".cm-content .cm-line")
      .evaluateAll((lines) => lines.map((line) => line.textContent ?? ""))
  ).join("\n");

/** The cursor at the start of a line of the file shown. */
async function cursorAt(page: Page, line: number): Promise<void> {
  await source(page)
    .locator(".cm-content .cm-line")
    .nth(line - 1)
    .click({ position: { x: 1, y: 4 } });
  await expect(activeLine(page)).toHaveText(String(line));
}

test("two rows stand above a paper's text at 1,024 × 768: the top bar and the bar over the source, with the page's bar beside it and no Run", async ({
  page,
  press,
}) => {
  test.slow();
  await sample(page, press, { width: 1024, height: 768 });
  // The bar over the source, and the bar over the page.
  await expect(paperBar(page).getByRole("button")).toHaveText([
    "Paper ▾",
    "View ▾",
    "Outline",
    "Insert ▾",
    "Find",
    "Show in page",
  ]);
  await expect(pageBar(page).getByTestId("paper-pages")).toHaveText("2 pages");
  await expect(pageBar(page).getByRole("button")).toHaveText(["Fit width", "−", "+"]);
  // The place has those two bars and no other, and no Run.
  const place = page.locator('.frame[data-place="Paper"]');
  await expect(place.getByRole("toolbar")).toHaveCount(2);
  await expect(place.getByRole("button", { name: /^Run\b/ })).toHaveCount(0);
  // Two rows above the text: the top bar, then the bar, then the first line of the source.
  const top = (await page.getByRole("banner").boundingBox())!;
  const bar = (await paperBar(page).boundingBox())!;
  const text = (await source(page).locator(".cm-editor").boundingBox())!;
  const beside = (await pageBar(page).boundingBox())!;
  expect(bar.y - (top.y + top.height)).toBeLessThanOrEqual(3);
  expect(Math.abs(text.y - (bar.y + bar.height))).toBeLessThanOrEqual(1);
  expect(Math.abs(beside.y - bar.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(beside.height - bar.height)).toBeLessThanOrEqual(1);
  // The line at the window's foot: the length and Typst, whole; where the tables come from
  // is said in a wide window, and is the length's title in a narrow one.
  await expect(length(page)).toHaveText("130 words · 1 table · 1 figure");
  await expect(length(page)).toHaveAttribute(
    "title",
    "The text of the paper: headings, paragraphs and captions. The code, the equations and the tables are not counted. Its table and figure from scripts/paper.zeff",
  );
  await expect(typst(page)).toHaveText(SET);
  for (const part of [length(page), typst(page)]) {
    expect(
      await part.locator(".cut").evaluate((node) => node.scrollWidth <= node.clientWidth),
      "the foot's words are whole at 1,024",
    ).toBe(true);
  }
  await expect(from(page)).toBeHidden();
  // The strip under the page is gone: the page's pane says nothing of Typst.
  await expect(thePage(page)).not.toContainText("Typst 0.15.1");
  await expect(problem(page)).toHaveCount(0);
  await expect(paperBar(page)).not.toContainText("problem");
  // A wide window says where the tables and figures come from.
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(from(page)).toHaveText("table and figure from scripts/paper.zeff");
  const order = [];
  for (const part of [length(page), from(page), typst(page), page.getByTestId("foot-run")]) {
    order.push((await part.boundingBox())!.x);
  }
  expect([...order].sort((a, b) => a - b)).toEqual(order);
});

test("Paper ▾ opens the paper's writing, its settings and its references, begins a new paper, exports the PDF and closes the paper", async ({
  page,
  press,
}) => {
  test.slow();
  await sample(page, press);
  expect(await paperLines(page, press, "Paper")).toEqual([
    "Writing",
    "Settings",
    "References",
    "New paper",
    "Export PDF",
    "Close paper",
  ]);
  // Under Open, the paper's three files, each with its name, the one shown ticked.
  await press(paperMenu(page, "Paper"));
  const menu = page.getByRole("menu", { name: "Paper", exact: true });
  await expect(menu.locator(".head")).toHaveText("Open");
  await expect(menu.getByRole("menuitemradio")).toHaveText([
    /^✓\s*Writing\s*paper\.typ$/,
    /^Settings\s*paper\.yml$/,
    /^References\s*refs\.bib$/,
  ]);
  await expect(paperLine(page, "Paper", "Writing")).toHaveAttribute("aria-checked", "true");
  await expect(paperLine(page, "Paper", "Settings")).toHaveAttribute("aria-checked", "false");
  // By the keyboard: the first line has the focus, the arrows move, Escape closes the menu
  // and gives the button the focus again.
  await expect(paperLine(page, "Paper", "Writing")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(paperLine(page, "Paper", "Settings")).toBeFocused();
  await page.keyboard.press("End");
  await expect(paperLine(page, "Paper", "Close paper")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(paperLine(page, "Paper", "Writing")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(paperMenu(page, "Paper")).toBeFocused();
  // Settings, then References, then the writing again.
  await paperChoose(page, press, "Paper", "Settings");
  await expect(paperShown(page, "Settings")).toBeVisible();
  await expect(file(page)).toHaveText("/ paper.yml · saved");
  expect(await paperTicked(page, press, "Paper", "Settings")).toBe(true);
  expect(await paperTicked(page, press, "Paper", "Writing")).toBe(false);
  await paperChoose(page, press, "Paper", "References");
  await expect(paperShown(page, "References")).toBeVisible();
  await expect(file(page)).toHaveText("/ refs.bib · saved");
  await paperChoose(page, press, "Paper", "Writing");
  await expect(paperShown(page, "Writing")).toBeVisible();
  await expect(file(page)).toHaveText("/ paper.typ · saved");
  // Export PDF: the paper's PDF, saved to this computer.
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    paperChoose(page, press, "Paper", "Export PDF"),
  ]);
  expect(download.suggestedFilename()).toBe("paper.pdf");
  // New paper: its name is asked in a line of the place, and Cancel leaves without one.
  await paperChoose(page, press, "Paper", "New paper");
  const name = page.getByRole("textbox", { name: "The new paper's name" });
  await expect(name).toBeFocused();
  await press(
    page.getByRole("form", { name: "A new paper" }).getByRole("button", { name: "Cancel" }),
  );
  await expect(name).toHaveCount(0);
  // Close paper: the place lists the project's papers, and has no bar.
  await paperChoose(page, press, "Paper", "Close paper");
  await expect(page.getByRole("region", { name: "No paper is open" })).toBeVisible();
  await expect(paperBar(page)).toHaveCount(0);
  await expect(typst(page)).toHaveCount(0);
  await expect(length(page)).toHaveCount(0);
});

test("View ▾ changes the text's size without closing, and ticks Wrap, Spelling, the Outline pane and the page when each is on", async ({
  page,
  press,
}) => {
  test.slow();
  await sample(page, press);
  expect(await paperLines(page, press, "View")).toEqual([
    "Wrap long lines",
    "Spelling",
    "Outline pane",
    "The page",
  ]);
  // The text's size: a step at each press, the menu staying open.
  const menu = page.getByRole("menu", { name: "View", exact: true });
  const size = menu.getByRole("group", { name: "Text size" });
  const drawn = () =>
    source(page)
      .locator(".cm-content")
      .evaluate((node) => getComputedStyle(node).fontSize);
  await press(paperMenu(page, "View"));
  await expect(size).toHaveText(/^\s*Text size\s*A−\s*14\s*A\+\s*$/);
  expect(await drawn()).toBe("14px");
  await press(size.getByRole("menuitem", { name: "Larger code text" }));
  await press(size.getByRole("menuitem", { name: "Larger code text" }));
  await expect(size).toHaveText(/^\s*Text size\s*A−\s*16\s*A\+\s*$/);
  await expect(menu).toBeVisible();
  expect(await drawn()).toBe("16px");
  await press(size.getByRole("menuitem", { name: "Smaller code text" }));
  await press(size.getByRole("menuitem", { name: "Smaller code text" }));
  await expect(size).toHaveText(/^\s*Text size\s*A−\s*14\s*A\+\s*$/);
  expect(await drawn()).toBe("14px");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  // Wrap long lines: on as Zemp Lite starts.
  const content = source(page).locator(".cm-content");
  expect(await paperTicked(page, press, "View", "Wrap long lines")).toBe(true);
  await expect(content).toHaveClass(/cm-lineWrapping/);
  await paperChoose(page, press, "View", "Wrap long lines");
  expect(await paperTicked(page, press, "View", "Wrap long lines")).toBe(false);
  await expect(content).not.toHaveClass(/cm-lineWrapping/);
  await paperChoose(page, press, "View", "Wrap long lines");
  await expect(content).toHaveClass(/cm-lineWrapping/);
  // Spelling: off as Zemp Lite starts, and kept in this browser.
  const kept = () => page.evaluate(() => localStorage.getItem("zemp-paper-spelling"));
  expect(await paperTicked(page, press, "View", "Spelling")).toBe(false);
  await paperChoose(page, press, "View", "Spelling");
  expect(await paperTicked(page, press, "View", "Spelling")).toBe(true);
  expect(await kept()).toBe("underlined");
  await paperChoose(page, press, "View", "Spelling");
  expect(await paperTicked(page, press, "View", "Spelling")).toBe(false);
  // The Outline pane: the same as the bar's Outline, which stays pressed while it is open.
  const outline = paperBar(page).getByRole("button", { name: "Outline", exact: true });
  const open = await paperTicked(page, press, "View", "Outline pane");
  await expect(outline).toHaveAttribute("aria-pressed", String(open));
  await expect(outlinePane(page)).toHaveCount(open ? 1 : 0);
  await paperChoose(page, press, "View", "Outline pane");
  expect(await paperTicked(page, press, "View", "Outline pane")).toBe(!open);
  await expect(outline).toHaveAttribute("aria-pressed", String(!open));
  await expect(outlinePane(page)).toHaveCount(open ? 0 : 1);
  await press(outline);
  expect(await paperTicked(page, press, "View", "Outline pane")).toBe(open);
  // The page: closed and opened again, the source taking its room meanwhile.
  expect(await paperTicked(page, press, "View", "The page")).toBe(true);
  await paperChoose(page, press, "View", "The page");
  await expect(thePage(page)).toHaveCount(0);
  expect(await paperTicked(page, press, "View", "The page")).toBe(false);
  await paperChoose(page, press, "View", "The page");
  await expect(thePage(page)).toBeVisible();
  await expect(sheets(page)).toHaveCount(2);
});

test("⌘↵ and ⌘⇧↵ run the paper's scripts from Paper, and ⌘K has Run", async ({ page, press }) => {
  test.slow();
  const asked = await countAsked(page);
  const runs = () => asked("run");
  // Each setting of the paper that Typst is asked for.
  const sets = () => asked("set");
  await sample(page, press);
  const ran = page.getByTestId("foot-run");
  await expect(ran).toHaveText("Not run yet");
  // A run from Paper is over once the files it wrote are kept in the project, which is when
  // Typst is asked to set the paper again with them. The foot gives the run's sentence a
  // moment sooner, and a key pressed in that moment is not taken, as none is while a run
  // goes: so each run is waited to its end before the next is asked for. (A slow machine
  // makes that moment long: on one, the second key of this test was lost.)
  const over = async (ranBefore: number, setBefore: number): Promise<void> => {
    await expect.poll(runs, { timeout: 60_000 }).toBeGreaterThan(ranBefore);
    await expect(ran).toHaveAttribute("data-state", "in sync", { timeout: 60_000 });
    await expect.poll(sets, { timeout: 60_000 }).toBeGreaterThan(setBefore);
    await expect(typst(page)).toHaveText(SET, { timeout: 60_000 });
  };
  let before = [await runs(), await sets()] as const;
  await paperShown(page, "Writing").focus();
  await page.keyboard.press("ControlOrMeta+Shift+Enter");
  await over(...before);
  // ⌘↵ in a paper is the same: a paper is not run a statement at a time.
  before = [await runs(), await sets()];
  await paperShown(page, "Writing").focus();
  await page.keyboard.press("ControlOrMeta+Enter");
  await over(...before);
  // And from ⌘K.
  before = [await runs(), await sets()];
  await page.keyboard.press("ControlOrMeta+k");
  const box = page.getByRole("combobox", { name: "Type a command" });
  await box.fill("Run the script");
  await box.press("Enter");
  await over(...before);
});

test("a problem in the paper, in its settings or in its references raises a bar at the foot of the text, with the way to its line; it goes when the problem is put right", async ({
  page,
  press,
}) => {
  test.slow();
  await sample(page, press);
  await expect(problem(page)).toHaveCount(0);

  // In the writing: the file and the line, Typst's words, and Go to line.
  await paperShown(page, "Writing").focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("\n#nosuch\n");
  // (The cursor is left on the line after the one typed: the line is read from the editor.)
  const last = Number(await activeLine(page).textContent()) - 1;
  await expect(problem(page)).toBeVisible({ timeout: 30_000 });
  await expect(problem(page).locator("strong")).toHaveText(`paper.typ, line ${last}:`);
  await expect(problem(page).locator(".said span")).toHaveText("unknown variable: nosuch");
  await expect(problem(page).locator("small")).toHaveText(LAST);
  await expect(problem(page).getByRole("button")).toHaveText([`Go to line ${last}`]);
  // The page keeps the last version that set, marked as not the present text.
  await expect(sheets(page)).toHaveCount(2);
  await expect(sheets(page).first().locator("figcaption")).toHaveText("not the present text");
  await cursorAt(page, 6);
  await press(problem(page).getByRole("button", { name: `Go to line ${last}` }));
  await expect(activeLine(page)).toHaveText(String(last));
  await expect(source(page).locator(".cm-activeLine")).toHaveText("#nosuch");
  // The bar stands at the foot of the text, under the source and over the window's foot.
  const bar = (await problem(page).boundingBox())!;
  const editor = (await source(page).locator(".cm-editor").boundingBox())!;
  const pane = (await source(page).boundingBox())!;
  expect(Math.abs(bar.y - (editor.y + editor.height))).toBeLessThanOrEqual(1);
  expect(Math.abs(bar.y + bar.height - (pane.y + pane.height))).toBeLessThanOrEqual(1);
  // Put right (the line typed is taken back), the bar goes by itself.
  await paperShown(page, "Writing").focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(problem(page)).toHaveCount(0, { timeout: 30_000 });
  await expect(sheets(page).first().locator("figcaption")).toHaveCount(0);

  // In the settings, while the writing is shown: the bar names the other file, and opens it
  // at the line.
  await paperChoose(page, press, "Paper", "Settings");
  const settings = await shownText(page);
  const at = settings.split("\n").findIndex((line) => line.startsWith("paper: a4")) + 1;
  expect(at).toBeGreaterThan(0);
  await typed(page, "Settings", settings.replace("paper: a4 ", "paper: a5 "));
  await expect(problem(page).locator("strong")).toHaveText(`paper.yml, line ${at}:`, {
    timeout: 30_000,
  });
  // (In its own file the way is Go to line.)
  await expect(problem(page).getByRole("button")).toHaveText([`Go to line ${at}`]);
  await paperChoose(page, press, "Paper", "Writing");
  await expect(problem(page).locator("strong")).toHaveText(`paper.yml, line ${at}:`);
  await expect(problem(page).locator(".said span")).toHaveText(
    "paper: the Article template is set on `a4` or on `us-letter`",
  );
  await expect(problem(page).getByRole("button")).toHaveText([`Open paper.yml at line ${at}`]);
  await press(problem(page).getByRole("button", { name: `Open paper.yml at line ${at}` }));
  await expect(paperShown(page, "Settings")).toBeVisible();
  await expect(activeLine(page)).toHaveText(String(at));
  await typed(page, "Settings", settings);
  await expect(problem(page)).toHaveCount(0, { timeout: 30_000 });

  // In the references: an entry left open.
  await paperChoose(page, press, "Paper", "References");
  const works = await shownText(page);
  await typed(page, "References", works.replace("{1974}\n}", "{1974\n"));
  await paperChoose(page, press, "Paper", "Writing");
  await expect(problem(page).locator("strong")).toHaveText(/^refs\.bib, line \d+:$/, {
    timeout: 30_000,
  });
  await expect(problem(page).locator(".said span")).toHaveText(/^failed to parse BibLaTeX/);
  const open = problem(page).getByRole("button", { name: /^Open refs\.bib at line \d+$/ });
  const line = /line (\d+)$/.exec((await open.textContent()) ?? "")?.[1] ?? "";
  await press(open);
  await expect(paperShown(page, "References")).toBeVisible();
  await expect(activeLine(page)).toHaveText(line);
  await typed(page, "References", works);
  await expect(problem(page)).toHaveCount(0, { timeout: 30_000 });
  await paperChoose(page, press, "Paper", "Writing");
  await expect(typst(page)).toHaveText(SET);
  await expect(length(page)).toHaveText("130 words · 1 table · 1 figure");
});

test("three problems are shown in turn, what Typst refuses first, and the nearest name is one press away", async ({
  page,
  press,
}) => {
  test.slow();
  await sample(page, press);
  // Two settings Typst does not read, which it warns of, and a key that is not there, which
  // it refuses: the error first, then the warnings in the order of their lines.
  await paperChoose(page, press, "Paper", "Settings");
  const settings = await shownText(page);
  await typed(page, "Settings", `${settings}\nrunning-hed: Schooling\ndigits: 3\n`);
  await paperChoose(page, press, "Paper", "Writing");
  await expect(problem(page).getByRole("button", { name: "1 of 2 ›" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(problem(page)).toHaveClass(/warning/);
  await paperShown(page, "Writing").focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("\nSchooling pays @mincr1974, it is said.\n");
  const count = (words: string) => problem(page).getByRole("button", { name: words });
  await expect(count("1 of 3 ›")).toBeVisible({ timeout: 30_000 });
  await expect(problem(page)).toHaveClass(/error/);
  await expect(problem(page).locator("strong")).toHaveText(/^paper\.typ, line \d+:$/);
  await expect(problem(page).locator(".said span")).toContainText("mincr1974");
  await expect(problem(page).locator("small")).toHaveText(LAST);
  // The next, and the next, and round to the first again.
  await press(count("1 of 3 ›"));
  await expect(count("2 of 3 ›")).toBeVisible();
  await expect(problem(page)).toHaveClass(/warning/);
  await expect(problem(page).locator("strong")).toHaveText(/^paper\.yml, line \d+:$/);
  await expect(problem(page).locator(".said span")).toContainText("running-hed");
  await press(count("2 of 3 ›"));
  await expect(count("3 of 3 ›")).toBeVisible();
  await expect(problem(page).locator(".said span")).toContainText("digits");
  await press(count("3 of 3 ›"));
  await expect(count("1 of 3 ›")).toBeVisible();
  // The nearest name, one press away: the key is written, and the error is gone.
  await press(problem(page).getByRole("button", { name: "Use mincer1974", exact: true }));
  expect((await shownText(page)).endsWith("\nSchooling pays @mincer1974, it is said.\n")).toBe(
    true,
  );
  await expect(count("1 of 2 ›")).toBeVisible({ timeout: 30_000 });
  await expect(problem(page)).toHaveClass(/warning/);
  await expect(problem(page).locator("small")).toHaveText(
    "The page is set all the same. This bar goes when the problem is put right.",
  );
  // The warnings put right in the settings: no bar.
  await press(problem(page).getByRole("button", { name: /^Open paper\.yml at line \d+$/ }));
  await typed(page, "Settings", settings);
  await expect(problem(page)).toHaveCount(0, { timeout: 30_000 });
});
