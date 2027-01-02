// The app's own pages in Help, Using Zemp Lite (release 0.2.3, step 8a; open decision #211,
// item 9): kept as text files of the app, set in the type of the engine's pages, and reached
// as every page is: from the list of them that the front's reference opens (from the Topics
// pane, until release 0.5, step 12), from search, by the trail and by links.
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { expect, faintText, smallestText, test, useExample, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
const file = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

async function scratch(page: Page, press: (target: Locator) => Promise<void>) {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Help" }),
  );
  await expect(page.getByTestId("help-reference")).toBeVisible();
  // These tests are of the app's own pages, so each begins on the list of them, which the
  // front's reference opens.
  await press(
    page
      .getByTestId("help-reference")
      .getByRole("button", { name: "Using Zemp Lite", exact: true }),
  );
  await expect(page.getByTestId("help-title")).toHaveText("Using Zemp Lite");
}

const bar = (page: Page) => page.getByRole("toolbar", { name: "Help: its panes and its controls" });
const trail = (page: Page) => bar(page).getByRole("navigation", { name: "Where this page stands" });
const field = (page: Page) => page.getByRole("combobox", { name: /^Search Help/ });
const back = (page: Page) => bar(page).getByRole("button", { name: "Back" });
const title = (page: Page) => page.getByTestId("help-title");
const shown = (page: Page) => page.getByTestId("help-page");
/** The list of the app's pages, where it is the page shown. */
const using = (page: Page) => shown(page).locator("tbody");
/** Back on the list of the app's pages, from one of them, by the trail. */
async function toList(page: Page, press: (target: Locator) => Promise<void>) {
  await press(trail(page).getByRole("button", { name: "Using Zemp Lite", exact: true }));
  await expect(title(page)).toHaveText("Using Zemp Lite");
}
const reads = async (page: Page) =>
  (await trail(page).getByRole("listitem").allInnerTexts())
    .map((text) => text.replace(/\s+/g, " ").trim())
    .join(" ");

/** The pages there are, in the order they are read. */
const PAGES = [
  "Getting started",
  "The example projects",
  "Projects, scripts and files",
  // (These two, and Getting work back, from release 0.5, step 42.)
  "Reading a data file",
  "Writing a script",
  "Running a script",
  "The console",
  "Past runs",
  "The notes beside each statement",
  "Sections and the outline",
  "The Data place",
  "The Plots place",
  "Papers and PDFs",
  "Writing a paper",
  "Equations in a paper",
  "Tables in a paper",
  "The settings of a paper",
  "Finding help",
  "Commands with ⌘K",
  "Keyboard shortcuts",
  "Settings",
  "Exporting and opening a project",
  "Where the work is kept",
  "Getting work back",
  "On a shared computer",
  "Reporting a problem",
];

/** The words of a text, without the marks of the page's file, or its pictures' own words. */
const wordsOf = (text: string) =>
  text
    .replace(/^!\[.*$/gm, " ")
    .replace(/<\/?kbd>/g, " ")
    .replace(/\]\([^)]*\)/g, " ")
    .replace(/^\d+\. |^- |^#+ /gm, " ")
    .replace(/[*`[\]]/g, "")
    .split(/\s+/)
    .filter((word) => word !== "");

test("a page of Using Zemp Lite opens from the list of them, set in type, every word its file's", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // The list has the pages there are, by their titles.
  await expect(using(page).getByRole("row")).toHaveCount(PAGES.length);
  await expect(using(page).getByRole("button")).toHaveText(PAGES);
  await press(using(page).getByRole("button", { name: "Getting started" }));
  await expect(title(page)).toHaveText("Getting started");
  await expect.poll(() => reads(page)).toBe("Using Zemp Lite › Getting started");

  // The title, the one line, the headings; a numbered list and a plain one.
  await expect(shown(page).getByRole("heading", { level: 3 })).toHaveText("Getting started");
  await expect(shown(page).locator(".does")).toHaveText(
    "Open an example project, run a script, and read what each statement made.",
  );
  await expect(shown(page).getByRole("heading", { level: 4 })).toHaveText([
    "Run the example",
    "The places",
    "Change something",
    "Writing a statement",
    "Where to go next",
  ]);
  await expect(shown(page).locator("ol > li")).toHaveCount(3);
  await expect(shown(page).locator("ul > li")).toHaveCount(5);
  // A control is named as the screen names it, a key is a key, and code is code.
  await expect(shown(page).locator("b.control")).toHaveText([
    // (From 0.4.1 the page begins at the landing page, whose one button it names.)
    "Start",
    // (From 0.4.1, step 20c, it sends its reader to an example project, by its row.)
    "Download",
    "Open",
    "Run",
    "Script",
    "Data",
    "Plots",
    "Paper",
    "Help",
    "All projects",
    // From 0.3.2 the page says what the foot offers after an edit, and names the code's size.
    "Run",
    "Smaller code text",
    "Larger code text",
    "Fresh copy",
  ]);
  await expect(shown(page).locator("kbd")).toHaveText([
    "⌘⇧↵",
    "Ctrl ⇧ ↵",
    "⌘1",
    "⌘5",
    "Tab",
    "↵",
    "↵",
  ]);
  await expect(shown(page).locator("code")).toHaveText(["edited, not run", "stale"]);
  // Every letter of the page is its file's, in its order, and nothing more (the spaces apart,
  // which the marks of the file and the type of the page set differently).
  const seen = (await shown(page).innerText()).replace(/\s+/g, "");
  expect(seen).toBe(wordsOf(file("src/using/pages/getting-started.md")).join(""));
  // The page's sections stand at its right, each going to its place; all the pages are a
  // step of the trail away.
  await expect(
    page.getByRole("navigation", { name: "On this page" }).getByRole("list").getByRole("button"),
  ).toHaveText([
    "Run the example",
    "The places",
    "Change something",
    "Writing a statement",
    "Where to go next",
  ]);
  await toList(page, press);
  await expect(using(page).getByRole("button")).toHaveText(PAGES);
});

test("links go from one page to another and to the engine's pages, each into the history", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(using(page).getByRole("button", { name: "Getting started" }));
  await expect(title(page)).toHaveText("Getting started");
  // To another of these pages.
  await press(shown(page).getByRole("button", { name: "Finding help" }));
  await expect(title(page)).toHaveText("Finding help");
  await expect.poll(() => reads(page)).toBe("Using Zemp Lite › Finding help");
  await expect(shown(page).locator("kbd")).toHaveText([
    "/",
    // From release 0.5, step 14, ⌘↵ copies the example of the match marked, and the page says
    // what ↵ and ↓ do where the name typed is several functions.
    "↓",
    "↑",
    "↵",
    "⌘↵",
    "Esc",
    "↵",
    "↓",
    // From release 0.5, step 13, F1 opens and closes Help beside the script, ⇧F1 opens the
    // whole page, and a change the column writes is taken back by ⌘Z.
    "F1",
    "F1",
    "⌘Z",
    "⇧F1",
    // (The keys of the list of names and of a call's card are on Writing a script from release
    // 0.5, step 42.)
    // (Until 0.4.1 the section on the examples named ⌘↵, which ran one, and ↵, which ran a
    // statement tried in the console: an example has no button and no key now, #392.)
    // The section on a name with two functions names the two keys once more.
    "F1",
    "⇧F1",
    "⌘[",
    "⌘]",
  ]);
  // To a function's page, to a code's, and back to where one was.
  await press(shown(page).getByRole("button", { name: "t_test" }));
  await expect(title(page)).toHaveText("t_test");
  await expect.poll(() => reads(page)).toBe("Functions › stats › t_test");
  await press(back(page));
  await expect(title(page)).toHaveText("Finding help");
  await press(shown(page).getByRole("button", { name: "W0201" }));
  await expect(title(page)).toHaveText("W0201");
  await press(back(page));
  await press(shown(page).getByRole("button", { name: "Getting started" }));
  await expect(title(page)).toHaveText("Getting started");
  await press(shown(page).getByRole("button", { name: "reg", exact: true }));
  await expect(title(page)).toHaveText("reg");
  // Back through all of it.
  for (const name of ["Getting started", "Finding help", "Getting started"]) {
    await press(back(page));
    await expect(title(page)).toHaveText(name);
  }
});

test("the pages are found by search and by the trail, and listed on a page of their own", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // By the title begun, and by a word of the one line.
  await field(page).fill("getting");
  const options = page.getByRole("listbox", { name: "What was found" }).getByRole("option");
  await expect(options.first()).toHaveText(
    /^\s*Getting started\s*page\s*Open an example project, run a script, and read what each statement made\.\s*$/,
  );
  await field(page).fill("finding");
  await expect(options.first()).toHaveText(
    /^\s*Finding help\s*page\s*Search by a name you know, browse/,
  );
  // A word of a one line finds the pages that have it.
  await field(page).fill("zip");
  await expect(options.first()).toHaveText(/^\s*Exporting and opening a project\s*page/);
  await field(page).fill("finding");
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("Finding help");
  // The trail's step: the list of the pages, each with its one line; its row opens a page.
  await press(trail(page).getByRole("button", { name: "Using Zemp Lite" }));
  await expect(title(page)).toHaveText("Using Zemp Lite");
  await expect.poll(() => reads(page)).toBe("Using Zemp Lite");
  await expect(shown(page).getByRole("heading", { level: 3 })).toHaveText("Using Zemp Lite");
  await expect(
    shown(page).getByRole("list", { name: "Facts of Using Zemp Lite" }).getByRole("listitem"),
  ).toHaveText([`${PAGES.length} pages`, "on the app itself, in Zemp's own words"]);
  // Each page with its one line, in the order they are read.
  const rows = shown(page).getByRole("row");
  await expect(rows.getByRole("button")).toHaveText(PAGES);
  await expect(rows.first()).toHaveText(/^Getting started\s*Open an example project, run a script/);
  await expect(rows.last()).toHaveText(/^Reporting a problem\s*When a script fails/);
  await press(shown(page).getByRole("button", { name: "Getting started" }));
  await expect(title(page)).toHaveText("Getting started");
  await press(bar(page).getByRole("button", { name: "Home" }));
  await expect(shown(page).getByRole("heading", { level: 3 })).toHaveText("Help");
});

test("a page's text is fetched when the page is opened, not with the app", async ({
  page,
  press,
}) => {
  const fetched: string[] = [];
  page.on("request", (request) => fetched.push(new URL(request.url()).pathname));
  await scratch(page, press);
  // The app, Help and Home are on the screen, and no page's text has been asked for.
  const texts = () => fetched.filter((path) => /getting-started|finding-help/.test(path));
  expect(texts()).toEqual([]);
  await press(using(page).getByRole("button", { name: "Finding help" }));
  await expect(title(page)).toHaveText("Finding help");
  expect(texts()).toHaveLength(1);
  expect(texts()[0]).toMatch(/^\/assets\/finding-help-[\w-]+\.js$/);
  // Opened again, it is not fetched again.
  await press(back(page));
  await press(using(page).getByRole("button", { name: "Finding help" }));
  await expect(title(page)).toHaveText("Finding help");
  expect(texts()).toHaveLength(1);
});

test("a page's picture is fetched when the page is opened, with its words, and keeps its place", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1200, height: 760 });
  const fetched: string[] = [];
  page.on("request", (request) => fetched.push(new URL(request.url()).pathname));
  await scratch(page, press);
  // With the app, Help and Home on the screen, no picture has been asked for.
  const pictures = () => fetched.filter((path) => path.endsWith(".webp"));
  expect(pictures()).toEqual([]);
  await press(using(page).getByRole("button", { name: "Getting started" }));
  await expect(title(page)).toHaveText("Getting started");
  const picture = shown(page).getByRole("img");
  await expect(picture).toHaveCount(1);
  // Its words, for a reader who cannot see it.
  await expect(picture).toHaveAttribute(
    "alt",
    /^The Script place after a run. The script has its line numbers, and a note beside each statement/,
  );
  // Brought into view, it arrives: the picture as it was taken, 1,200 by 750.
  await picture.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      picture.evaluate((node: HTMLImageElement) => `${node.naturalWidth}×${node.naturalHeight}`),
    )
    .toBe("1200×750");
  expect(pictures()).toHaveLength(1);
  expect(pictures()[0]).toMatch(/^\/assets\/the-script-after-a-run-[\w-]+\.webp$/);
  // It keeps to the page: no wider than its column, its shape kept, and nothing pushed sideways.
  const fits = async () => {
    const at = await picture.evaluate((node) => {
      const box = node.getBoundingClientRect();
      const column = node.closest("article")!.getBoundingClientRect();
      const pane = node.closest(".page")!;
      return {
        wide: box.width,
        shape: box.width / box.height,
        column: column.width,
        sideways: pane.scrollWidth - pane.clientWidth,
      };
    });
    expect(at.wide).toBeGreaterThan(300);
    expect(at.wide).toBeLessThanOrEqual(at.column + 0.5);
    expect(at.shape).toBeCloseTo(1200 / 750, 1);
    expect(at.sideways).toBeLessThanOrEqual(0);
    return at.wide;
  };
  const beside = await fits();
  // In a wider window it is no narrower, and never wider than it was taken.
  await page.setViewportSize({ width: 1440, height: 760 });
  expect(await fits()).toBeGreaterThanOrEqual(beside);
  expect(await fits()).toBeLessThanOrEqual(1200);
  await page.setViewportSize({ width: 1000, height: 760 });
  await fits();
  // The other page's picture is its own, fetched when that page is opened.
  await page.setViewportSize({ width: 1200, height: 760 });
  await press(shown(page).getByRole("button", { name: "Finding help" }));
  await expect(title(page)).toHaveText("Finding help");
  // (From release 0.5, step 42, the page has a second picture, of Help beside the script.)
  const first = shown(page).getByRole("img").first();
  await expect(first).toHaveAttribute("alt", /^The Help place with lm typed in its search field/);
  await first.scrollIntoViewIfNeeded();
  const theirs = /^\/assets\/(search-in-help|help-beside-the-script)-[\w-]+\.webp$/;
  await expect.poll(() => pictures().some((path) => path.includes("search-in-help"))).toBe(true);
  for (const path of pictures().slice(1)) expect(path).toMatch(theirs);
});

for (const theme of ["light", "dark"] as const) {
  test(`a page of the app's own keeps to the sizes and the contrast, and to its place, in the ${theme} theme`, async ({
    page,
    press,
    browserName,
  }) => {
    // Twenty-six pages, each opened and its pictures fetched.
    test.slow();
    await page.setViewportSize({ width: 1200, height: 760 });
    await scratch(page, press);
    if (theme === "dark") await press(page.getByRole("switch", { name: "Dark" }));
    for (const name of PAGES) {
      if ((await title(page).innerText()) !== "Using Zemp Lite") await toList(page, press);
      await press(using(page).getByRole("button", { name, exact: true }));
      await expect(title(page)).toHaveText(name);
      expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
      expect(await faintText(shown(page))).toEqual([]);
      // Each picture is on the page in either theme, with its edge to set it off.
      await expect(shown(page).getByRole("img").first()).toBeVisible();
      for (const picture of await shown(page).getByRole("img").all()) {
        await picture.scrollIntoViewIfNeeded();
        await expect
          .poll(() =>
            picture.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth),
          )
          .toBe(1200);
        expect(await picture.evaluate((node) => getComputedStyle(node).borderTopWidth)).toBe("1px");
      }
      const pane = page.getByTestId("help").locator(".page");
      expect(
        await pane.evaluate((node) => node.scrollWidth - node.clientWidth),
      ).toBeLessThanOrEqual(0);
    }
    // From the keyboard alone: a link of the page is a stop of the Tab key and answers to Enter.
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    await toList(page, press);
    await press(using(page).getByRole("button", { name: "Finding help" }));
    await expect(title(page)).toHaveText("Finding help");
    await shown(page).getByRole("button", { name: "t_test" }).focus();
    await page.keyboard.press(tab);
    await expect(shown(page).getByRole("button", { name: "W0201" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(title(page)).toHaveText("W0201");
  });
}
