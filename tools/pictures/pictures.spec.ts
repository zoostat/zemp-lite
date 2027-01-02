// The scenes of the pictures of Using Zemp Lite (release 0.2.3, step 8b; `npm run pictures`).
// Each brings the app to what its picture shows, as a reader would, in Chromium, in the light
// theme and in a window of one size; the screen is then taken and written, compressed, into
// `src/using/pictures/<name>.webp`, under the name the page gives the picture. A page of
// `src/using/pages/` names its picture as `![words](name)`; a unit test holds the pages and
// the pictures to each other.
//
// From release 0.4.1, step 21, the scenes are of an example project, the return to schooling,
// which a reader can download and open to see on their own screen what a picture shows.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import {
  beginPaper,
  cursorTo,
  expect,
  importPreview,
  openFiles,
  paperChoose,
  paperShown,
  projectButton,
  test,
  write,
} from "../../tests/browser/support";

/** The size every picture is taken at: the narrowest window the app is laid out for. */
const SIZE = { width: 1200, height: 750 };
/** How closely a picture is kept, of 1: enough that the letters of the screen stay sharp. */
const KEPT = 0.86;

const folder = fileURLToPath(new URL("../../src/using/pictures/", import.meta.url));
const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

/** The example project of the scenes. */
const STUDY = { name: "return-to-schooling", title: "The return to schooling" };
/** A project of the reader's own, for the scenes of the screen of projects. */
const MINE = "Wages in 2019";

/** The study downloaded, on the page of all the examples. */
async function downloaded(page: Page, press: Press): Promise<Locator> {
  await press(page.getByRole("button", { name: "More", exact: true }));
  const row = page.locator(`tbody tr.study[data-study="${STUDY.name}"]`);
  await press(row.getByRole("button", { name: /^Download / }));
  const open = row.getByRole("button", { name: /^Open / });
  await expect(open).toBeVisible({ timeout: 30_000 });
  return open;
}

/** The study open on its first script, as a reader opens it. */
async function study(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(await downloaded(page, press));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(STUDY.title);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** The same, its script run. */
async function ran(page: Page, press: Press): Promise<void> {
  await study(page, press);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
}

/** A project of the reader's own made, and back on the screen of projects. */
async function mine(page: Page, press: Press): Promise<void> {
  await press(page.getByRole("button", { name: /^New project/ }));
  await page.getByLabel("The name of the new project").fill(MINE);
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places(page).getByRole("button", { name: "All projects" }));
  await expect(projectButton(page, MINE)).toBeVisible();
}

/** A script that fails, as the tests of the report have it: a file that is not there. */
const FAILING = readFileSync(
  new URL("../../tests/scripts/report/error.zeff", import.meta.url),
  "utf8",
);

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const source = (page: Page) => page.getByRole("region", { name: "The paper's source" });

/** The first page on the screen, drawn. */
async function drawn(page: Page): Promise<void> {
  await expect(page.getByTestId("paper-pages")).toHaveText(/^\d+ pages?$/, { timeout: 60_000 });
  const picture = page.getByTestId("paper-page").first().locator("img");
  await expect
    .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
    .toBe(true);
}

/** The study's paper open in Paper, its page set. */
async function paper(page: Page, press: Press): Promise<void> {
  await study(page, press);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await press(
    page
      .getByRole("region", { name: "No paper is open" })
      .getByRole("button", { name: "paper/paper.typ" }),
  );
  await drawn(page);
}

/** A new paper of the study, with this writing in it. */
async function newPaper(page: Page, press: Press, name: string, text: string): Promise<void> {
  await study(page, press);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await beginPaper(page, press);
  await page.getByRole("textbox", { name: "The new paper's name" }).fill(name);
  await page.keyboard.press("Enter");
  await drawn(page);
  await paperShown(page, "Writing").focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}

/** Press a line of the paper's source that begins so, then go `right` letters along it. */
async function at(page: Page, begins: string, right: number): Promise<void> {
  await source(page)
    .locator(".cm-content .cm-line")
    .filter({ hasText: begins })
    .first()
    .click({ position: { x: 1, y: 4 } });
  await page.keyboard.press("Home");
  for (let count = 0; count < right; count += 1) await page.keyboard.press("ArrowRight");
}

/** A paper with a model in it, for the bar of an equation. */
const MODEL = `= The model

The wage of worker $i$ depends on schooling and on experience.

$ ln(w_i) = alpha + beta s_i + gamma_1 x_i + gamma_2 x_i^2 + epsilon_i $

The share by which a year of schooling raises the wage is $e^beta - 1$.
`;

/** A paper with a table typed in it, for the bar of a table. */
const TYPED = `= The groups

The two groups are of much the same age.

#figure(
  table(
    columns: 4,
    align: (left, right, right, right),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header([Group], [People], [Mean age], [SD]),
    table.hline(stroke: 0.5pt),
    [Treated], [120], [41.2], [9.8],
    [Control], [118], [40.7], [10.1],
    table.hline(stroke: 0.8pt),
  ),
  caption: [The two groups before the course.],
) <tbl-1>
`;

/** A file of wages, for the import preview. */
const PAY = [
  "id,region,schooling,wage",
  "1,north,12,18.40",
  "2,south,16,27.15",
  "3,north,10,",
  "4,east,12,16.90",
  "5,west,18,34.20",
  "6,south,12,19.75",
  "7,east,16,24.60",
  "8,west,11,15.35",
  "9,north,14,21.80",
  "",
].join("\n");

/** A command chosen from the list of commands. */
async function command(page: Page, name: string): Promise<void> {
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill(name);
  await page.keyboard.press("Enter");
}

/** The scenes whose picture is of what the pointer is at: it is left there, and in every other put out of the way. */
const POINTING = ["the-bar-over-a-paper", "the-values-of-a-point"];

/** The scenes: the name of each picture, and how the app is brought to it. */
const SCENES: Record<string, (page: Page, press: Press) => Promise<void>> = {
  // Getting started: the first script of the example run, a note beside each statement.
  "the-script-after-a-run": ran,
  // The example projects: the page of all eight, one of them downloaded.
  "the-example-projects": async (page, press) => {
    await page.goto("/");
    await downloaded(page, press);
  },
  // Projects, scripts and files: the window of all the files of the project, as a tree.
  "the-files-window": async (page, press) => {
    await study(page, press);
    const window = await openFiles(page, press, "Tree");
    // (Its longest folder folded, so that the paper and the scripts are in the picture too.)
    await press(window.locator('[data-row="output"] button.row'));
    await expect(window.locator('[data-row="scripts"]')).toBeVisible();
  },
  // Reading a data file: the import preview of a file of wages added to the project.
  "the-import-preview": async (page, press) => {
    await study(page, press);
    const window = await openFiles(page, press, "Tree");
    await window
      .getByLabel("Data files to add")
      .setInputFiles({ name: "pay.csv", mimeType: "text/csv", buffer: Buffer.from(PAY) });
    await expect(importPreview(page).getByTestId("import-rows")).toBeVisible();
    await expect(importPreview(page).getByTestId("import-ok")).toBeEnabled();
  },
  // Writing a script: a call being written, its card in the margin.
  "the-card-of-a-call": async (page, press) => {
    await study(page, press);
    await cursorTo(page, 12);
    await page.keyboard.insertText("let m0 = wages.reg(lwage ~ educ, se: )");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByTestId("call-card").getByTestId("card-value")).toHaveCount(4);
  },
  // Getting work back: the script as it was before two changes, beside the script as it is.
  "the-versions-of-a-file": async (page, press) => {
    await study(page, press);
    const was = readFileSync(
      new URL(`../../examples/studies/${STUDY.name}/scripts/1_the_estimates.zeff`, import.meta.url),
      "utf8",
    );
    await write(page, was.replace("bins: 30", "bins: 20").replace("se: robust", "se: hc3"));
    await expect(page.getByTestId("shown-file")).toHaveText(/saved$/);
    const window = await openFiles(page, press, "Tree");
    await press(page.getByRole("button", { name: /^Actions for .*1_the_estimates\.zeff$/ }));
    await press(page.getByRole("menuitem", { name: "Versions", exact: true }));
    await press(window.getByRole("button", { name: /^Compare the version of / }).first());
    await expect(window.getByTestId("compared")).toBeVisible();
  },
  // Exporting and opening a project: the first page of the study's package, verified.
  "a-package-verified": async (page, press) => {
    test.setTimeout(240_000);
    await study(page, press);
    await command(page, "Replication package: its first page");
    const first = page.getByRole("dialog", { name: "Replication package" });
    await press(first.getByRole("button", { name: "Verify", exact: true }));
    await expect(first.getByTestId("verdict-words")).toHaveText("identical", { timeout: 200_000 });
  },
  // Finding help: Help beside the script, the cursor inside a call of reg.
  "help-beside-the-script": async (page, press) => {
    await study(page, press);
    await cursorTo(page, 14);
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowLeft");
    // (The call's card hidden, so that the script is beside Help alone.)
    await expect(page.getByTestId("call-card")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("F1");
    await expect(page.getByTestId("beside-name")).toHaveText("reg");
  },
  // The Plots place: the values of a point under the pointer.
  "the-values-of-a-point": async (page, press) => {
    await ran(page, press);
    await press(places(page).getByRole("button", { name: "Plots" }));
    const strip = page.getByRole("list", { name: "Plots of each script's latest run" });
    await press(strip.getByRole("button", { name: /^Show the plot y2019/ }));
    const layer = page.getByTestId("inspect");
    await expect(layer).toBeVisible();
    const box = (await layer.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
    // The marks are read once the figure is come to. A point near the middle is found by the
    // keys, and the pointer is then moved to it.
    await layer.focus();
    await expect(layer).not.toHaveAttribute("data-marks", "", { timeout: 15_000 });
    const ring = layer.getByTestId("inspect-ring");
    for (let step = 0; step < 600; step += 1) {
      await layer.press("ArrowRight");
      const at = await ring.boundingBox();
      if (at !== null && at.x > box.x + box.width * 0.4 && at.y < box.y + box.height * 0.35) break;
    }
    const point = (await ring.boundingBox()) ?? box;
    await layer.press("Escape");
    await page.mouse.move(point.x + point.width / 2 + 2, point.y + point.height / 2 + 2);
    await page.mouse.move(point.x + point.width / 2, point.y + point.height / 2);
    await expect(ring).toBeVisible();
    await expect(layer.getByTestId("inspect-card")).toBeVisible();
  },
  // Running a script: the commands that run, in the list of commands.
  "the-ways-to-run": async (page, press) => {
    await study(page, press);
    await cursorTo(page, 10);
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("run");
    await expect(page.getByRole("dialog", { name: "Commands" })).toBeVisible();
  },
  // Past runs: two runs of the script over the four of the study's author, in the window that
  // lists them.
  "past-runs": async (page, press) => {
    await ran(page, press);
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByTestId("foot-run")).toHaveText(/^\s*Run 2\b/);
    await expect(page.getByRole("status")).toHaveText("done");
    await press(page.getByRole("button", { name: "Projects ▾" }));
    await press(page.getByRole("menuitem", { name: "Past runs" }));
    await expect(
      page.getByRole("dialog", { name: "Past runs" }).getByTestId("past-list").getByRole("button"),
    ).toHaveCount(6);
  },
  // The notes: a run, and every output folded, so that the notes alone are beside the script.
  "the-notes": async (page, press) => {
    await ran(page, press);
    await press(page.getByRole("button", { name: "Fold all", exact: true }));
  },
  // Sections and the outline: the Outline pane, listing the sections of the script.
  "the-outline": async (page, press) => {
    await ran(page, press);
    await press(page.getByRole("button", { name: "Fold all", exact: true }));
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("Script: show Outline");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("region", { name: "Outline" })).toBeVisible();
  },
  // The Data place: the frames of the run, and a frame as a table.
  "the-data-place": async (page, press) => {
    await ran(page, press);
    await press(places(page).getByRole("button", { name: "Data" }));
    await expect(page.getByRole("grid")).toBeVisible();
  },
  // The Plots place: the strip of the run's plots, one drawn large, and its facts.
  "the-plots-place": async (page, press) => {
    await ran(page, press);
    await press(places(page).getByRole("button", { name: "Plots" }));
    await expect(
      page.getByRole("list", { name: "Plots of each script's latest run" }),
    ).toBeVisible();
  },
  // Commands: the list of commands, before anything is typed.
  "the-commands": async (page, press) => {
    await study(page, press);
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.getByRole("dialog", { name: "Commands" })).toBeVisible();
  },
  // The console: its pane open under the script, a statement typed and answered in it.
  "the-console-line": async (page, press) => {
    await ran(page, press);
    await press(page.getByRole("button", { name: "Fold all", exact: true }));
    await page.keyboard.press("Control+Backquote");
    await page.keyboard.type("print(6 * 7)");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("log", { name: "Console output" }).getByTestId("entry"),
    ).toHaveCount(1);
  },
  // Keyboard shortcuts: the statements run, the list ⌃R opens over the console's line.
  "the-statements-run": async (page, press) => {
    await ran(page, press);
    await press(page.getByRole("button", { name: "Fold all", exact: true }));
    await page.keyboard.press("Control+Backquote");
    await page.keyboard.press("Control+r");
    await expect(page.getByTestId("ran-row").first()).toBeVisible();
  },
  // Exporting and opening a project: the menu of a project's row on the screen of projects.
  "the-menu-of-a-project": async (page, press) => {
    await page.goto("/");
    await mine(page, press);
    await press(page.getByRole("button", { name: `Actions for ${MINE}` }));
    await expect(page.getByRole("menuitem", { name: "Export project" })).toBeVisible();
  },
  // Where the work is kept: the screen of projects, with a project of the reader's own and an
  // example downloaded, and the note on where they are kept at the foot of the column on the
  // left. (The five examples under them are drawn at random as the page is loaded: here the
  // draw's numbers only rise, which shows the first five, so that the picture is the same
  // each time it is made.)
  "the-screen-of-projects": async (page, press) => {
    await page.addInitScript(() => {
      let last = 0;
      Math.random = () => (last += 1e-9);
    });
    await page.goto("/");
    await downloaded(page, press);
    await press(page.getByRole("button", { name: "‹ All projects", exact: true }));
    await mine(page, press);
    await expect(projectButton(page, STUDY.title)).toBeVisible();
  },
  // Settings: the place, at its first group, opened by the gear.
  "the-settings-place": async (page, press) => {
    await study(page, press);
    await press(page.getByRole("button", { name: "Settings", exact: true }));
    await expect(page.getByRole("heading", { name: "Settings", level: 2 })).toBeVisible();
  },
  // On a shared computer: the band above the table, a project ticked.
  "finishing-on-a-shared-computer": async (page, press) => {
    await page.goto("/");
    await mine(page, press);
    await press(page.getByRole("button", { name: "Finish on a shared computer" }));
    await expect(page.getByRole("heading", { name: "Finish on a shared computer" })).toBeVisible();
    await press(page.getByRole("checkbox", { name: `Tick ${MINE}`, exact: true }));
    await expect(page.getByRole("button", { name: /^Save / })).toBeVisible();
  },
  // Reporting a problem: the report of a script that fails, shown whole.
  "the-report": async (page, press) => {
    await study(page, press);
    await write(page, FAILING);
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText(/^ended with exit code \d$/);
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("report a problem");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("dialog", { name: "Report a problem" }).getByTestId("report-text"),
    ).toBeVisible();
  },
  // Papers and PDFs: the example's paper open in Paper, its page set by Typst from the tables
  // and the figures its scripts export.
  "the-paper-place": paper,
  // A paper's settings: a new paper's settings file, every setting in it, beside the page.
  "the-settings-of-a-paper": async (page, press) => {
    await newPaper(page, press, "wages", MODEL);
    await paperChoose(page, press, "Paper", "Settings");
    await expect(paperShown(page, "Settings")).toBeVisible();
  },
  // Writing a paper: the bar over the paper's source, Insert open at Table, and a size of the
  // grid pointed at, which is tried on the page.
  "the-bar-over-a-paper": async (page, press) => {
    await newPaper(
      page,
      press,
      "groups",
      "= The groups\n\nThe two groups are of much the same age.\n",
    );
    await at(page, "The two groups", 0);
    await press(page.getByRole("button", { name: "Insert ▾" }));
    const menu = page.getByRole("menu", { name: "Insert", exact: true });
    await press(menu.getByRole("menuitem", { name: /^Table/ }));
    const sizes = menu.getByRole("menu", { name: "Table" });
    await expect(sizes).toBeVisible();
    await sizes.getByRole("menuitem", { name: /^3 rows by 4 columns/ }).hover();
    await expect(page.getByTestId("paper-tried")).toHaveText(/^Tried on page/);
  },
  // Equations in a paper: the cursor in an equation, its bar over the text and the symbols
  // under it.
  "the-bar-of-an-equation": async (page, press) => {
    await newPaper(page, press, "wages", MODEL);
    await at(page, "$ ln(w_i)", 12);
    await expect(page.getByTestId("equation-bar")).toBeVisible();
    await press(page.getByTestId("equation-bar").getByRole("button", { name: "Symbols" }));
    await expect(page.getByTestId("symbols")).toBeVisible();
    await expect(page.getByTestId("paper-typst")).toHaveText(/set in/);
  },
  // Tables in a paper: the cursor in a cell of a typed table, its bar over the text, and the
  // edges of its cells on the page.
  "the-bar-of-a-table": async (page, press) => {
    await newPaper(page, press, "groups", TYPED);
    await at(page, "    [Treated], [120]", 16);
    await expect(page.getByTestId("table-name")).toHaveText("Table 1, row 1, column 2");
    await expect(page.getByTestId("paper-cells")).toHaveCount(1);
  },
  // Finding help: a name of R typed in the search field of Help.
  "search-in-help": async (page, press) => {
    await study(page, press);
    await press(places(page).getByRole("button", { name: "Help" }));
    await expect(page.getByTestId("help-reference")).toBeVisible();
    await page.getByRole("combobox", { name: /^Search Help/ }).pressSequentially("lm");
    await expect(page.getByRole("listbox", { name: "What was found" })).toBeVisible();
  },
};

/** A picture as the browser itself compresses it: no tool beside the test browser is needed. */
async function compressed(page: Page, png: Buffer): Promise<Buffer> {
  const blank = await page.context().newPage();
  const data = await blank.evaluate(
    async ([base64, kept]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext("2d")?.drawImage(image, 0, 0);
      return canvas.toDataURL("image/webp", kept).split(",")[1] ?? "";
    },
    [png.toString("base64"), KEPT] as const,
  );
  await blank.close();
  return Buffer.from(data, "base64");
}

for (const [name, scene] of Object.entries(SCENES)) {
  test(`the picture ${name}`, async ({ page, press }) => {
    await page.setViewportSize(SIZE);
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    await scene(page, press);
    // The pointer out of the way, and the page given a moment to finish drawing.
    if (!POINTING.includes(name)) await page.mouse.move(0, 0);
    await page.waitForTimeout(400);
    const picture = await compressed(page, await page.screenshot({ type: "png" }));
    expect(picture.length).toBeGreaterThan(4_000);
    mkdirSync(folder, { recursive: true });
    writeFileSync(`${folder}${name}.webp`, picture);
  });
}
