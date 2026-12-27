// The Help place as release 0.5 draws it (step 12; open decision #387, points 1, 4 and 5):
// its front is a search field and plain lists, which are Start here, the functions the open
// script uses, the pages read lately, the methods by topic, and the reference. A page is one
// column of about 700 pixels with On this page and See also at its right, and the index that
// stood at the left of Help is gone. A page reached from the script keeps the line it came
// from, with **Back to the script**, and a message's page gives the reader's line and what
// was said of it first.
import type { Locator, Page } from "@playwright/test";
import {
  cursorTo,
  expect,
  faintText,
  ownProject,
  scriptText,
  smallestText,
  test,
  write,
} from "./support";

type Press = (target: Locator) => Promise<void>;

const READY = "engine Zeff 0.11.0 ready";
// A script of five statements: the last has an error (Z0406), which a check finds. The
// tests' own project has several scripts, so a page opened from this one names its file.
const SCRIPT = [
  "let wages = dataset(wages)",
  "let young = wages.where(age < 30)",
  "let m = young.reg(log(wage) ~ educ + exper, se: robust)",
  "young.mean(wage) // not summary()",
  "young.mean()",
  "",
].join("\n");
const TOPICS = [
  ["Linear regression", 12],
  ["Panel data and fixed effects", 5],
  ["Instrumental variables", 5],
  ["Causal graphs", 7],
  ["Binary outcomes", 7],
  ["Effects after a fit", 6],
  ["Means, proportions and variances", 8],
  ["Rank-based tests", 3],
  ["Analysis of variance", 5],
  ["Tables and association", 5],
  ["Describing data", 5],
  ["Measurement scales", 1],
  ["Distributions", 5],
  ["Graphics", 8],
  ["Tables of results", 5],
  ["Data management", 8],
  ["Dates and text", 3],
] as const;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page) => page.getByRole("toolbar", { name: "Help: its panes and its controls" });
const help = (page: Page) => page.getByTestId("help");
const front = (page: Page) => page.getByTestId("help-page");
const title = (page: Page) => page.getByTestId("help-title");
const field = (page: Page) => page.getByRole("combobox", { name: /^Search Help/ });
const came = (page: Page) => page.getByTestId("help-came");
const homeButton = (page: Page) => bar(page).getByRole("button", { name: "Home" });
const back = (page: Page) => bar(page).getByRole("button", { name: "Back" });
const forward = (page: Page) => bar(page).getByRole("button", { name: "Forward" });
const onThisPage = (page: Page) => page.getByRole("navigation", { name: "On this page" });
const seeAlso = (page: Page) => page.getByRole("navigation", { name: "See also" });
/** One of the front's lists, by the words over it. */
const listOf = (page: Page, name: string) => front(page).getByRole("list", { name, exact: true });
const activeLine = (page: Page) => page.locator(".cm-lineNumbers .cm-activeLineGutter");

/** The tests' own project with the script above in it, kept. */
async function scratch(page: Page, press: Press, script = SCRIPT) {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, script);
  await expect.poll(() => scriptText(page)).toBe(script);
  // (The list of names a last letter typed may have opened is closed.)
  await page.keyboard.press("Escape");
  await expect(page.getByText("saving")).toHaveCount(0);
}

/** The cursor at a column of a line of the script (both counted from 1). */
async function cursorAt(page: Page, line: number, column: number) {
  await cursorTo(page, line);
  for (let at = 1; at < column; at++) await page.keyboard.press("ArrowRight");
}

/** The page of the error of the script's last line, opened from the block under that line. */
async function openError(page: Page, press: Press) {
  await expect(page.getByTestId("show-error")).toHaveText("Show error");
  await press(page.getByTestId("show-error"));
  await press(page.getByTestId("error-block").getByRole("link", { name: "Page of Z0406" }));
}

async function toHelp(page: Page, press: Press) {
  await press(places(page).getByRole("button", { name: "Help" }));
  await expect(front(page).getByRole("heading", { level: 3 })).toHaveText("Help");
  await expect(page.getByTestId("help-reference")).toBeVisible();
}

test("the front of Help in a project: the search field, Start here, the script's functions, the pages read lately, the methods by topic and the reference", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await toHelp(page, press);
  await expect(homeButton(page)).toHaveAttribute("aria-current", "page");
  // No index at the left, and no pane at all: the row has Home, Back and Forward.
  await expect(page.getByRole("complementary", { name: "Help: the left pane" })).toHaveCount(0);
  await expect(page.locator('[data-pane="topics"]')).toHaveCount(0);
  await expect(bar(page).getByRole("button", { name: "Topics" })).toHaveCount(0);
  await expect(bar(page).getByRole("button")).toHaveText(["Home", "", ""]);
  await expect(title(page)).toHaveCount(0);
  // The field under the title, and in the row no second one.
  await expect(front(page).getByRole("combobox", { name: /^Search Help/ })).toBeVisible();
  await expect(field(page)).toHaveCount(1);
  await expect(bar(page).getByRole("combobox")).toHaveCount(0);
  await expect(page.getByTestId("help-hint")).toHaveText(/^In a script, F1 opens /);
  // The headings, in their order.
  await expect(front(page).getByRole("heading", { level: 4 })).toHaveText([
    "Start here",
    "In your script",
    "Read lately",
    "What Zeff does, by topic",
    "Reference",
  ]);
  await expect(listOf(page, "Start here").getByRole("button")).toHaveText([
    "Getting started",
    "Coming from R or Stata",
    "The language in eighteen pages",
    "Keyboard shortcuts",
  ]);
  // The functions the script calls, first used first, each once: `summary`, which stands in
  // a comment, is not among them.
  await expect(listOf(page, "In your script").getByRole("button")).toHaveText([
    "dataset",
    "where",
    "reg",
    "log",
    "mean",
  ]);
  // Nothing read yet in this project.
  await expect(page.getByTestId("help-lately")).toContainText(
    "The pages you read are listed here.",
  );
  await expect(listOf(page, "Read lately")).toHaveCount(0);
  // The topics of the methods, each with its count.
  const topics = listOf(page, "What Zeff does, by topic").getByRole("listitem");
  await expect(topics).toHaveText(TOPICS.map(([name, count]) => `${name} ${count}`));
  // The reference, each row with what it leads to.
  await expect(listOf(page, "Reference").getByRole("listitem")).toHaveText([
    "Functions 286, in 14 packages",
    "Messages 175 codes, each with its fix",
    "The language 18 pages",
    "Using Zemp Lite the places, step by step, in 21 pages",
  ]);
  // The script changed: the list follows it when Help is next shown.
  await press(places(page).getByRole("button", { name: "Script" }));
  await write(page, "let w = dataset(wages)\nw.t_test(wage, by: union)\nw.summary()\n");
  await expect(page.getByText("saving")).toHaveCount(0);
  await press(places(page).getByRole("button", { name: "Help" }));
  await expect(listOf(page, "In your script").getByRole("button")).toHaveText([
    "dataset",
    "t_test",
    "summary",
  ]);
  // A script that calls no function of Zeff's says so.
  await press(places(page).getByRole("button", { name: "Script" }));
  await write(page, "let a = 1 + 2\n");
  await expect(page.getByText("saving")).toHaveCount(0);
  await press(places(page).getByRole("button", { name: "Help" }));
  await expect(listOf(page, "In your script")).toHaveCount(0);
  await expect(page.getByTestId("help-in-script").locator("p")).toHaveText(/\S/);
});

test("each list of the front opens its pages: a first page, a function of the script, a topic with its methods, and the reference", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await toHelp(page, press);
  // Start here.
  await press(listOf(page, "Start here").getByRole("button", { name: "Getting started" }));
  await expect(title(page)).toHaveText("Getting started");
  // On a page the search field is at the right end of the row.
  await expect(bar(page).getByRole("combobox", { name: /^Search Help/ })).toBeVisible();
  await expect(field(page)).toHaveCount(1);
  await press(homeButton(page));
  await press(
    listOf(page, "Start here").getByRole("button", { name: "The language in eighteen pages" }),
  );
  await expect(title(page)).toHaveText("The language");
  await press(back(page));
  await press(listOf(page, "Start here").getByRole("button", { name: "Coming from R or Stata" }));
  await expect(title(page)).toHaveText("Coming from R or Stata");
  await press(back(page));
  // A function of the script: its page, with no line of the script over it, since it was
  // not opened from one.
  await press(listOf(page, "In your script").getByRole("button", { name: "reg" }));
  await expect(title(page)).toHaveText("reg");
  await expect(came(page)).toHaveCount(0);
  await press(back(page));
  // A topic: a page of its own, which lists its methods, each with its one line.
  await press(
    listOf(page, "What Zeff does, by topic").getByRole("button", { name: "Causal graphs" }),
  );
  await expect(title(page)).toHaveText("Causal graphs");
  await expect(bar(page).getByRole("navigation").getByRole("listitem")).toHaveText([
    "Methods",
    /Causal graphs$/,
  ]);
  const rows = front(page).locator("tbody tr");
  await expect(rows).toHaveCount(7);
  await expect(front(page)).toContainText("7 methods");
  // A method of the topic: its trail names the topic, which leads back to the list.
  const first = (await rows.first().getByRole("button").innerText()).trim();
  await press(rows.first().getByRole("button"));
  await expect(title(page)).toHaveText(first);
  const trail = bar(page).getByRole("navigation", { name: "Where this page stands" });
  await expect(trail.getByRole("button")).toHaveText(["Methods", "Causal graphs"]);
  await press(trail.getByRole("button", { name: "Causal graphs" }));
  await expect(title(page)).toHaveText("Causal graphs");
  await press(trail.getByRole("button", { name: "Methods" }));
  await expect(title(page)).toHaveText("Methods");
  await press(homeButton(page));
  // The reference.
  const reference = listOf(page, "Reference");
  for (const [name, heading] of [
    ["Functions", "Functions"],
    ["Messages", "Messages"],
    ["The language", "The language"],
    ["Using Zemp Lite", "Using Zemp Lite"],
  ] as const) {
    await press(reference.getByRole("button", { name, exact: true }));
    await expect(title(page)).toHaveText(heading);
    await press(back(page));
    await expect(homeButton(page)).toHaveAttribute("aria-current", "page");
  }
  // What was read is listed, the page read last first; a list that leads to pages is not.
  await expect(listOf(page, "Read lately").getByRole("button")).toHaveText([
    first,
    "reg",
    "Coming from R or Stata",
    "Getting started",
  ]);
  await press(listOf(page, "Read lately").getByRole("button", { name: "reg" }));
  await expect(title(page)).toHaveText("reg");
  await press(homeButton(page));
  await expect(listOf(page, "Read lately").getByRole("button").first()).toHaveText("reg");
});

test("the front with no project: no list of a script's functions, and the rest as in a project", async ({
  page,
  press,
}) => {
  await page.goto("/#/help");
  await expect(front(page).getByRole("heading", { level: 3 })).toHaveText("Help");
  await expect(page.getByTestId("help-reference")).toBeVisible();
  await expect(front(page).getByRole("heading", { level: 4 })).toHaveText([
    "Start here",
    "Read lately",
    "What Zeff does, by topic",
    "Reference",
  ]);
  await expect(page.getByTestId("help-in-script")).toHaveCount(0);
  await expect(listOf(page, "Start here").getByRole("button")).toHaveCount(4);
  await expect(listOf(page, "What Zeff does, by topic").getByRole("listitem")).toHaveCount(
    TOPICS.length,
  );
  await expect(listOf(page, "Reference").getByRole("listitem")).toHaveCount(4);
  await expect(page.getByTestId("help-lately")).toContainText(
    "The pages you read are listed here.",
  );
  // Two columns stand where a project has three.
  const columns = await front(page)
    .locator(".three > section")
    .evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().top)));
  expect(columns).toHaveLength(2);
  expect(columns[0]).toBe(columns[1]);
  // The field finds, and the page found is read: it is listed while the window is open.
  await field(page).fill("ttest");
  await field(page).press("Enter");
  await expect(title(page)).toHaveText("t_test");
  await expect(came(page)).toHaveCount(0);
  await press(homeButton(page));
  await expect(listOf(page, "Read lately").getByRole("button")).toHaveText(["t_test"]);
});

test("a page opened from the script keeps the line it came from, and Back to the script returns to that line", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // ⇧F1 on `reg`, in the third line.
  await cursorAt(page, 3, 16);
  await page.keyboard.press("Shift+F1");
  await expect(title(page)).toHaveText("reg");
  await expect(came(page).locator(".from")).toHaveText(
    "Opened from main.zeff, line 3: let m = young.reg(log(wage) ~ educ + exper, se: robust)",
  );
  await expect(came(page).getByRole("button")).toHaveText("Back to the script");
  // The box stands over the page's title.
  const box = (await came(page).boundingBox())!;
  const heading = (await front(page).getByRole("heading", { level: 3 }).boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(heading.y);
  // Another page, opened from this one, did not come from the script.
  await press(seeAlso(page).getByRole("button").first());
  await expect(title(page)).not.toHaveText("reg");
  await expect(came(page)).toHaveCount(0);
  // Back: the page from the script, with its line again; Forward: without.
  await press(back(page));
  await expect(title(page)).toHaveText("reg");
  await expect(came(page).locator(".from")).toContainText("line 3");
  await press(forward(page));
  await expect(came(page)).toHaveCount(0);
  await press(back(page));
  // The same page asked for again while it is shown is the same visit, and keeps its line.
  await field(page).fill("reg");
  await field(page).press("Enter");
  await expect(title(page)).toHaveText("reg");
  await expect(came(page).locator(".from")).toContainText("line 3");
  // Opened from the front it is another visit, with no line; Back twice is the first again.
  await press(homeButton(page));
  await expect(came(page)).toHaveCount(0);
  await press(listOf(page, "Read lately").getByRole("button", { name: "reg", exact: true }));
  await expect(title(page)).toHaveText("reg");
  await expect(came(page)).toHaveCount(0);
  await press(back(page));
  await press(back(page));
  await expect(title(page)).toHaveText("reg");
  await expect(came(page).locator(".from")).toContainText("line 3");
  // Back to the script: the Script place, the cursor on the line the page came from.
  await press(came(page).getByRole("button", { name: "Back to the script" }));
  await expect(places(page).getByRole("button", { name: "Script" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(help(page)).toHaveCount(0);
  await expect(activeLine(page)).toHaveText("3");
  // ⇧F1 on another name, on another line: that line.
  await cursorAt(page, 2, 20);
  await page.keyboard.press("Shift+F1");
  await expect(title(page)).toHaveText("where");
  await expect(came(page).locator(".from")).toHaveText(
    "Opened from main.zeff, line 2: let young = wages.where(age < 30)",
  );
  await press(came(page).getByRole("button"));
  await expect(activeLine(page)).toHaveText("2");
});

test("a message's page opened from its line gives the reader's line and what was said of it first", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await openError(page, press);
  await expect(title(page)).toHaveText("Z0406");
  await expect(came(page).locator(".from")).toHaveText(
    "Opened from main.zeff, line 5: young.mean()",
  );
  // In your script, before the meaning: the line, and the engine's message with its help.
  const yours = page.getByTestId("help-yours");
  await expect(yours.getByRole("heading")).toHaveText("In your script");
  const said = (await yours.locator("pre").innerText()).split("\n");
  expect(said[0]).toBe("> young.mean()");
  expect(said[1]).toBe("error[Z0406]: `mean` needs `var`");
  expect(said[2]).toMatch(/^ {2}= help: usage: `data\.mean\(var, /);
  await expect(front(page).getByRole("heading", { level: 4 })).toHaveText([
    "In your script",
    "Meaning",
    "Common causes",
    "Example",
    "Fix",
  ]);
  await expect(onThisPage(page).getByRole("button")).toHaveText([
    "In your script",
    "Meaning",
    "Common causes",
    "Example",
    "Fix",
  ]);
  // The trail: the messages, the code's family, the code.
  await expect(
    bar(page).getByRole("navigation", { name: "Where this page stands" }).getByRole("button"),
  ).toHaveText(["Messages", "Z04xx"]);
  // The same code's page opened from the front has neither the line nor that section.
  await press(homeButton(page));
  await press(listOf(page, "Read lately").getByRole("button", { name: "Z0406" }));
  await expect(title(page)).toHaveText("Z0406");
  await expect(came(page)).toHaveCount(0);
  await expect(page.getByTestId("help-yours")).toHaveCount(0);
  await expect(onThisPage(page).getByRole("button").first()).toHaveText("Meaning");
  // Back to the page from the line, and from it to the line.
  await press(back(page));
  await press(back(page));
  await expect(page.getByTestId("help-yours")).toBeVisible();
  await press(came(page).getByRole("button", { name: "Back to the script" }));
  await expect(activeLine(page)).toHaveText("5");
});

test("the pages read lately are kept for each project, and a new project has none", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await toHelp(page, press);
  for (const name of ["reg", "W0201", "glm"]) {
    await field(page).fill(name);
    await field(page).press("Enter");
    await expect(title(page)).toHaveText(name);
  }
  await press(homeButton(page));
  await expect(listOf(page, "Read lately").getByRole("button")).toHaveText(["glm", "W0201", "reg"]);
  // (That they come back after the page is loaded again is held in `kept.spec.ts`, whose
  // tests have a browser that keeps its projects: this one, in WebKit, keeps none.)
  // Another project keeps its own: a new one has read nothing.
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Read lately");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page).toHaveURL(/#\/p\/read-lately$/);
  await expect(page.getByRole("status")).toHaveText(READY);
  await toHelp(page, press);
  await expect(listOf(page, "Read lately")).toHaveCount(0);
  await field(page).fill("mean");
  await field(page).press("Enter");
  await expect(title(page)).toHaveText("mean");
  await press(homeButton(page));
  await expect(listOf(page, "Read lately").getByRole("button")).toHaveText(["mean"]);
  // This project has one script: a page opened from it says "your script", where a project
  // of several scripts names the file.
  await press(places(page).getByRole("button", { name: "Script" }));
  await write(page, "let w = dataset(wages)\n");
  await page.keyboard.press("Escape");
  await cursorAt(page, 1, 10);
  await page.keyboard.press("Shift+F1");
  await expect(title(page)).toHaveText("dataset");
  await expect(came(page).locator(".from")).toHaveText(
    "Opened from your script, line 1: let w = dataset(wages)",
  );
  await page.waitForTimeout(1500);
  // And the first project still has its three.
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await toHelp(page, press);
  await expect(listOf(page, "Read lately").getByRole("button")).toHaveText(["glm", "W0201", "reg"]);
});

for (const [width, height] of [
  [1280, 800],
  [1024, 768],
  [1180, 640],
] as const) {
  test(`at ${width} × ${height} a page is one column of at most 700 pixels with On this page at its right, and the front fits`, async ({
    page,
    press,
  }) => {
    await page.setViewportSize({ width, height });
    await scratch(page, press);
    await cursorAt(page, 3, 16);
    await page.keyboard.press("Shift+F1");
    await expect(title(page)).toHaveText("reg");
    await expect(came(page)).toBeVisible();
    const measure = () =>
      help(page).evaluate((node) => {
        const pane = node.querySelector(".page")!;
        const text = node.querySelector(".with > .text")!.getBoundingClientRect();
        const right = node.querySelector(".with > .right")?.getBoundingClientRect() ?? null;
        const box = pane.getBoundingClientRect();
        return {
          column: text.width,
          left: text.left - box.left,
          after: box.right - (right ?? text).right,
          gap: right === null ? null : right.left - text.right,
          beside: right === null ? null : right.width,
          across: pane.scrollWidth - pane.clientWidth,
          sideways: document.documentElement.scrollWidth - innerWidth,
        };
      });
    const at = await measure();
    // One column of text, no wider than 700 pixels, with the page's sections at its right.
    expect(at.column).toBeLessThanOrEqual(700.5);
    expect(at.column).toBeGreaterThan(560);
    expect(at.beside).not.toBeNull();
    expect(at.beside!).toBeGreaterThanOrEqual(170);
    expect(at.gap!).toBeGreaterThanOrEqual(24);
    // The two together stand in the middle of the place, and nothing is pushed sideways.
    expect(Math.abs(at.left - at.after)).toBeLessThanOrEqual(24);
    expect(at.across).toBeLessThanOrEqual(0);
    expect(at.sideways).toBe(0);
    await expect(onThisPage(page).getByRole("button").first()).toHaveText("In brief");
    await expect(seeAlso(page).getByRole("button").first()).toBeVisible();
    // The line of the script is cut short where it is long, and never wraps the box wide.
    const box = (await came(page).boundingBox())!;
    expect(box.width).toBeLessThanOrEqual(at.column + 1);
    // The row: Home, Back, Forward, the trail and the field, all in one line.
    const tops = await bar(page).evaluate((node) =>
      [...node.querySelectorAll("button, input")].map((one) => {
        const box = one.getBoundingClientRect();
        return Math.round(box.top + box.height / 2);
      }),
    );
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2);
    await expect(bar(page).getByRole("combobox", { name: /^Search Help/ })).toBeInViewport();

    // The front: its three columns side by side, every list inside the page.
    await press(homeButton(page));
    await expect(page.getByTestId("help-reference")).toBeVisible();
    const home = await help(page).evaluate((node) => {
      const pane = node.querySelector(".page")!;
      const columns = [...node.querySelectorAll(".three > section")].map((one) =>
        one.getBoundingClientRect(),
      );
      const text = node.querySelector(".with > .text")!.getBoundingClientRect();
      return {
        tops: columns.map((one) => Math.round(one.top)),
        column: text.width,
        across: pane.scrollWidth - pane.clientWidth,
        sideways: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(home.tops).toHaveLength(3);
    expect(new Set(home.tops).size).toBe(1);
    expect(home.column).toBeLessThanOrEqual(760.5);
    expect(home.across).toBeLessThanOrEqual(0);
    expect(home.sideways).toBe(0);
    // The search field is on the screen without moving the page, at every size.
    await expect(field(page)).toBeInViewport();
    await expect(listOf(page, "Start here")).toBeInViewport();
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`the front, a page from the script and a message's page keep to the sizes and the contrast, in the ${theme} theme`, async ({
    page,
    press,
    browserName,
  }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await scratch(page, press);
    if (theme === "dark") await press(page.getByRole("switch", { name: "Dark" }));
    await openError(page, press);
    await expect(page.getByTestId("help-yours")).toBeVisible();
    expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(help(page))).toEqual([]);
    await press(homeButton(page));
    await expect(page.getByTestId("help-reference")).toBeVisible();
    expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(help(page))).toEqual([]);
    // The pointer on a link of the front: still as readable.
    await listOf(page, "In your script").getByRole("button").first().hover();
    expect(await faintText(front(page))).toEqual([]);
    // From the keyboard: the field first, then the lists in their order.
    await field(page).focus();
    await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
    await expect(
      listOf(page, "Start here").getByRole("button", { name: "Getting started" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(title(page)).toHaveText("Getting started");
  });
}

test("Help: home, from ⌘K, opens the front from any place, and Back returns to the page left", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const command = async (words: string) => {
    await page.keyboard.press("ControlOrMeta+k");
    const box = page.getByRole("combobox", { name: "Type a command" });
    await box.fill(words);
    await expect(
      page.getByRole("dialog", { name: "Commands" }).getByRole("option").first(),
    ).toContainText("Help: home");
    await box.press("Enter");
  };
  await command("help home");
  await expect(front(page).getByRole("heading", { level: 3 })).toHaveText("Help");
  await expect(homeButton(page)).toHaveAttribute("aria-current", "page");
  // The title is in the display type, as the titles of the app's screens are.
  expect(
    await front(page)
      .getByRole("heading", { level: 3 })
      .evaluate((node) => getComputedStyle(node).fontFamily),
  ).toMatch(/^"?Newsreader/);
  // From a page of Help it is the front too, and Back returns to the page.
  await press(listOf(page, "Reference").getByRole("button", { name: "Functions", exact: true }));
  await press(front(page).getByRole("button", { name: "regress", exact: true }));
  await expect(title(page)).toHaveText("regress");
  await command("help home");
  await expect(front(page).getByRole("heading", { level: 3 })).toHaveText("Help");
  await press(back(page));
  await expect(title(page)).toHaveText("regress");
});

test("every package of Functions and every code of Messages opens its page", async ({
  page,
  press,
}) => {
  // (Until release 0.5, step 12, each was pressed in the Topics pane, which is gone.)
  test.slow();
  await scratch(page, press);
  await toHelp(page, press);
  await press(listOf(page, "Reference").getByRole("button", { name: "Functions", exact: true }));
  await expect(title(page)).toHaveText("Functions");
  const packages = await front(page).locator("tbody th .mono").allInnerTexts();
  expect(packages).toHaveLength(14);
  for (const name of packages) {
    const row = front(page)
      .getByRole("row")
      .filter({ has: page.getByRole("button", { name, exact: true }) });
    const count = Number(
      /^(\d+) functions?/.exec((await row.locator("td").innerText()).trim())![1],
    );
    await press(front(page).getByRole("button", { name, exact: true }));
    await expect(title(page)).toHaveText(name);
    await expect(front(page).getByRole("heading", { level: 3 })).toHaveText(name);
    await expect(front(page).locator("section").first().getByRole("row")).toHaveCount(count);
    await press(back(page));
    await expect(title(page)).toHaveText("Functions");
  }

  // The codes: every row of Messages in turn, pressed, read and left by Back.
  await press(homeButton(page));
  await press(listOf(page, "Reference").getByRole("button", { name: "Messages", exact: true }));
  await expect(title(page)).toHaveText("Messages");
  await expect(front(page).locator("tbody tr")).toHaveCount(175);
  const result = await page.evaluate(async () => {
    const pane = document.querySelector('[data-testid="help"]')!;
    const rows = () => [
      ...pane.querySelectorAll<HTMLElement>('[data-testid="help-page"] tbody tr'),
    ];
    const title = () => pane.querySelector('[data-testid="help-title"]')?.textContent?.trim();
    const shown = () => pane.querySelector<HTMLElement>('[data-testid="help-page"]');
    const settled = (done: () => boolean) =>
      new Promise<boolean>((resolve) => {
        const started = Date.now();
        const look = () =>
          done()
            ? resolve(true)
            : Date.now() - started > 4000
              ? resolve(false)
              : setTimeout(look, 5);
        look();
      });
    const flat = (text: string) => text.replaceAll("`", "").replace(/\s+/g, " ");
    const wrong: string[] = [];
    const count = rows().length;
    for (let at = 0; at < count; at++) {
      const row = rows()[at]!;
      const code = row.querySelector(".mono")!.textContent!.trim();
      const words = row.querySelector("td")!.textContent!.trim();
      row.querySelector("button")!.click();
      const there = await settled(
        () => title() === code && shown()?.querySelector("h3")?.textContent?.trim() === code,
      );
      // The page is that code's, with the title the list gave it among its words.
      if (!there || !flat(shown()?.innerText ?? "").includes(flat(words))) wrong.push(code);
      pane.querySelector<HTMLButtonElement>('button[aria-label="Back"]')!.click();
      const back = await settled(() => title() === "Messages" && rows().length === count);
      if (!back) {
        wrong.push(`${code}: no way back`);
        break;
      }
    }
    return { wrong, count };
  });
  expect(result.wrong).toEqual([]);
  expect(result.count).toBe(175);
});
