// The pages of Using Zemp Lite name the controls of the app in bold, as the screen names them
// (release 0.2.3, step 9a; finding 7 of its plan). Here each page is read from its file, and
// every control it names is looked for on the screens the page speaks of: a page that goes
// stale, naming a button the app no longer has or has renamed, fails.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { readUsing, type Piece } from "../../src/using/read";
import {
  OWN,
  beginPaper,
  closeFiles,
  expect,
  exportScriptAs,
  openFiles,
  paperChoose,
  paperMenu,
  test,
  toConsole,
  write,
  ownProject,
  studyProject,
  cancelPreview,
  importPreview,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
const folder = new URL("../../src/using/pages/", import.meta.url);
type Press = (target: Locator) => Promise<void>;

/** The controls a page names in bold, in its order, each once. */
function controlsOf(slug: string): string[] {
  const doc = readUsing(readFileSync(new URL(`${slug}.md`, folder), "utf8"));
  const pieces: Piece[] = doc.blocks.flatMap((block) =>
    block.kind === "paragraph" ? block.pieces : block.kind === "list" ? block.items.flat() : [],
  );
  return [
    ...new Set(pieces.filter((piece) => piece.kind === "control").map((piece) => piece.text)),
  ];
}

/**
 * What the controls on the screen are called: for each button, link, field, box and menu
 * item, its name for a screen reader, its words, and what it says on resting.
 */
async function named(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const names = new Set<string>();
    const controls = document.querySelectorAll<HTMLElement>(
      "button, a[href], input, select, textarea, label, summary, [role='button'], [role='menuitem'], [role='checkbox'], [role='switch'], [role='option'], [role='tab'], [role='combobox']",
    );
    for (const one of controls) {
      // Its own words, and those of each part of it (a button's word beside its key).
      for (const text of [
        one.getAttribute("aria-label"),
        one.textContent,
        one.getAttribute("title"),
        one.getAttribute("placeholder"),
        ...[...one.children].map((part) => part.textContent),
      ]) {
        const name = text?.replace(/\s+/g, " ").trim();
        if (name) names.add(name);
      }
    }
    return [...names];
  });
}

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page, place: string) =>
  page.getByRole("toolbar", { name: `${place}: its panes and its controls` });

async function scratch(page: Page, press: Press): Promise<void> {
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}
async function run(page: Page, press: Press): Promise<void> {
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
}

/**
 * The screens each page speaks of: the app is brought to each, as a reader would, and `see`
 * notes what the controls there are called. Every page begins on the screen of projects.
 */
const SCREENS: Record<
  string,
  (page: Page, press: Press, see: () => Promise<void>) => Promise<void>
> = {
  "getting-started": async (page, press, see) => {
    // The page begins at the landing page, which a browser shows that has not started the
    // app before: this page's test is run as a first visit (below).
    const start = page.getByRole("button", { name: "Start", exact: true });
    await expect(start).toBeEnabled({ timeout: 30_000 });
    await see();
    await press(start);
    await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
    await see();
    // The page sends its reader to an example project, by its row (from release 0.4.1, step
    // 20c; until then to the Scratch project, by its button): Download, then Open and Fresh
    // copy in the same row.
    await see();
    await studyProject(page, press, see);
    await expect(page.getByRole("status")).toHaveText(READY);
    await see();
  },
  // The screen of projects, the page of all the studies with one downloaded, and that one
  // open; then the first page of its author's package, which has Verify (release 0.5, step 41).
  "the-example-projects": async (page, press, see) => {
    await see();
    await studyProject(page, press, see);
    await see();
    await expect(page.getByRole("status")).toHaveText(READY);
    await page.keyboard.press("ControlOrMeta+k");
    await page
      .getByRole("combobox", { name: "Type a command" })
      .fill("Replication package: its first page");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("dialog", { name: "Replication package" }).getByRole("button", {
        name: "Verify",
      }),
    ).toBeVisible();
    await see();
  },
  "projects-scripts-and-files": async (page, press, see) => {
    // A project of the reader's own, so that the list has a row with its menu.
    await press(page.getByRole("button", { name: "New project" }));
    await page.getByLabel("The name of the new project").fill("Named controls");
    await press(page.getByRole("button", { name: "Create" }));
    await expect(page.getByRole("status")).toHaveText(READY);
    await see();
    // Find in project: its window, and its name in the list of commands.
    await page.keyboard.press("ControlOrMeta+Shift+f");
    await expect(page.getByRole("dialog", { name: "Find in project", exact: true })).toBeVisible();
    await see();
    await page.keyboard.press("Escape");
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("find in");
    await see();
    await page.keyboard.press("Escape");
    // Its files: Projects ▾ with Files beside it, the window, and a file's own menu.
    await press(page.getByRole("button", { name: "Projects ▾" }));
    await see();
    await press(page.getByRole("menuitem", { name: "Files", exact: true }));
    await see();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    const window = await openFiles(page, press);
    await see();
    // A data file added: the import preview, with OK, Cancel and Open as text.
    await window.getByLabel("Data files to add").setInputFiles({
      name: "pay.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("id,wage\n1,23.5\n"),
    });
    await expect(importPreview(page)).toBeVisible();
    await see();
    await cancelPreview(page, press);
    // A file a script names, renamed: the note that lists the line, and the line as it would be.
    await closeFiles(page, press);
    await write(page, 'let pay = import("data/pay.csv")\n');
    await expect(page.getByTestId("shown-file")).toHaveText("main.zeff saved");
    await openFiles(page, press);
    await press(page.getByRole("button", { name: "Actions for data/pay.csv" }));
    await press(page.getByRole("menuitem", { name: "Rename", exact: true }));
    await page.getByRole("textbox", { name: /new name/i }).fill("wages.csv");
    await page.keyboard.press("Enter");
    await expect(window.getByTestId("named")).toBeVisible();
    await see();
    await press(window.getByRole("button", { name: "Change these lines too" }));
    await expect(window.getByTestId("lines-shown")).toBeVisible();
    await see();
    await press(window.getByRole("button", { name: "Change the line", exact: true }));
    await expect(window.getByTestId("lines-changed")).toBeVisible();
    await see();
    await press(window.getByRole("button", { name: "Dismiss" }));
    // A plain text added, whose menu has Import (release 0.5, step 22).
    await window.getByLabel("Data files to add").setInputFiles({
      name: "census.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("  1 34\n  2 41\n"),
    });
    await press(page.getByRole("button", { name: "Actions for data/census.txt" }));
    await see();
    await page.keyboard.press("Escape");
    // A script of the reader's own, whose menu has every item (the main script keeps its place).
    await press(window.getByRole("button", { name: "New script", exact: true }));
    await page.getByRole("textbox", { name: "The name of the new script" }).fill("second");
    await page.keyboard.press("Enter");
    // (The script is opened, which closes the window.)
    await expect(window).toHaveCount(0);
    await openFiles(page, press);
    await press(page.getByRole("button", { name: /^Actions for .*second\.zeff$/ }));
    await see();
    await page.keyboard.press("Escape");
    // Two rows chosen from the keyboard: the window counts them, and has what is done with both.
    await page.locator('[data-row="scripts/main.zeff"] .row').focus();
    await page.keyboard.press("Shift+ArrowDown");
    await expect(page.getByTestId("several")).toBeVisible();
    await see();
    await press(page.getByTestId("several").getByRole("button", { name: "Clear" }));
    await press(page.getByRole("button", { name: /^Actions for .*second\.zeff$/ }));
    // Copied, a folder's menu has Paste.
    await press(page.getByRole("menuitem", { name: "Copy", exact: true }));
    await press(page.getByRole("button", { name: "Actions for scripts", exact: true }));
    await see();
    await page.keyboard.press("Escape");
    // A picture, added from this computer and opened: it is shown in Plots.
    const choosing = page.waitForEvent("filechooser");
    await press(page.getByRole("button", { name: "Add files", exact: true }));
    await (
      await choosing
    ).setFiles({
      name: "bar.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80"/></svg>',
      ),
    });
    await press(page.getByRole("button", { name: /^bar\.svg/ }));
    await expect(page.getByTestId("picture")).toBeVisible();
    await see();
    await press(page.getByRole("button", { name: "Back to the plots" }));
    await closeFiles(page, press);
    // Back on the screen of projects, the project's row and its menu.
    await press(page.getByRole("button", { name: "All projects" }));
    await see();
    await press(page.getByRole("button", { name: "Actions for Named controls" }));
    await see();
  },
  // The import preview of one file of each kind with choices of its own, and the menu of a
  // plain text, whose Import opens it too.
  "reading-a-data-file": async (page, press, see) => {
    test.setTimeout(120_000);
    await scratch(page, press);
    await press(page.getByRole("button", { name: "Projects ▾" }));
    await see();
    await page.keyboard.press("Escape");
    const window = await openFiles(page, press);
    await see();
    const kept = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));
    const files: [string, Buffer, string][] = [
      ["pay.csv", Buffer.from("id,wage\n1,23.5\n"), "import-separator"],
      ["made.xlsx", kept("workbooks/made.xlsx"), "import-sheet"],
      ["path.json", kept("data-files/path.json"), "import-records"],
      ["people.fwf", kept("data-files/people.fwf"), "import-fields-by"],
      ["several.zip", kept("data-files/several.zip"), "import-member"],
    ];
    for (const [name, buffer, choice] of files) {
      await window
        .getByLabel("Data files to add")
        .setInputFiles({ name, mimeType: "application/octet-stream", buffer });
      await expect(importPreview(page).getByTestId(choice)).toBeVisible({ timeout: 30_000 });
      await see();
      await cancelPreview(page, press);
    }
    await window.getByLabel("Data files to add").setInputFiles({
      name: "census.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("  1 34\n  2 41\n"),
    });
    await press(page.getByRole("button", { name: "Actions for data/census.txt" }));
    await see();
    await press(page.getByRole("menuitem", { name: "Import", exact: true }));
    await expect(importPreview(page).getByTestId("import-layout")).toBeVisible();
    await see();
  },
  // The page of writing a script names keys and a command, and no control.
  "writing-a-script": async () => {},
  // A file deleted and its list; then a script changed, its versions, and one restored.
  "getting-work-back": async (page, press, see) => {
    await scratch(page, press);
    await write(page, "let a = 6\n");
    await expect(page.getByTestId("shown-file")).toHaveText("main.zeff saved");
    const window = await openFiles(page, press);
    await window.getByLabel("Data files to add").setInputFiles({
      name: "notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("A note.\n"),
    });
    await press(page.getByRole("button", { name: "Actions for data/notes.txt" }));
    await press(page.getByRole("menuitem", { name: "Delete", exact: true }));
    await press(window.getByRole("button", { name: "Delete", exact: true }).first());
    await expect(window.getByTestId("deleted-note")).toBeVisible();
    await see();
    await press(window.getByTestId("recently-deleted"));
    await expect(window.getByTestId("deleted-list")).toContainText("data/notes.txt");
    await see();
    await press(window.getByRole("button", { name: "Back to the files" }));
    await press(page.getByRole("button", { name: "Actions for scripts/main.zeff" }));
    await see();
    await press(page.getByRole("menuitem", { name: "Versions", exact: true }));
    await expect(window.getByTestId("versions-list").locator("li").first()).toBeVisible();
    await see();
    await press(window.getByRole("button", { name: /^Restore the version of / }).first());
    await expect(window.getByTestId("restored-note")).toBeVisible();
    await see();
  },
  "running-a-script": async (page, press, see) => {
    await scratch(page, press);
    await run(page, press);
    // The tests' own project's summary warns, for Show warning.
    await expect(page.getByTestId("show-warning")).toHaveText("Show warning");
    await see();
    // A line with an error, for Show error; and its error opened, for Fold.
    await write(page, "let d = dataset(wages)\nd.discribe()\n");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("show-error")).toHaveText("Show error");
    await see();
    await press(page.getByTestId("show-error"));
    await expect(page.getByTestId("show-error")).toHaveText("Fold");
    await see();
  },
  "the-console": async (page, press, see) => {
    await scratch(page, press);
    await write(page, "let a = 6\n");
    await page.keyboard.press("Escape");
    await run(page, press);
    // An answer from before a run, and what may be done with it; then a statement put into
    // the script, which can be taken back.
    const line = await toConsole(page);
    await line.fill("a * 7");
    await line.press("Enter");
    await expect(page.getByTestId("entry")).toContainText("42");
    await see();
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("button", { name: "Ask them again" })).toBeVisible();
    await see();
    await press(page.getByRole("button", { name: "Into the script", exact: true }));
    await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeVisible();
    await see();
  },
  "past-runs": async (page, press, see) => {
    await scratch(page, press);
    await run(page, press);
    // In the list that Projects opens, its window with a run's record open, and Clear past
    // runs in Settings.
    await press(page.getByRole("button", { name: /^Projects/ }));
    await expect(page.getByRole("menuitem", { name: "Past runs" })).toBeVisible();
    await see();
    await press(page.getByRole("menuitem", { name: "Past runs" }));
    const past = page.getByRole("dialog", { name: "Past runs" });
    await expect(past.getByTestId("past-list")).toBeVisible();
    await see();
    await press(past.getByRole("button", { name: "Its record", exact: true }));
    await expect(past.getByTestId("past-text")).toBeVisible();
    await see();
    await press(past.getByRole("button", { name: "Close", exact: true }));
    await press(page.getByRole("button", { name: "Settings", exact: true }));
    await expect(page.getByRole("button", { name: "Clear past runs" })).toBeVisible();
    await see();
  },
  "the-notes": async (page, press, see) => {
    await scratch(page, press);
    await run(page, press);
    await see();
  },
  "sections-and-the-outline": async (page, press, see) => {
    await scratch(page, press);
    await see();
    // The button of the pane, switched on in Settings under Bars (release 0.4.1, step 15).
    await press(page.getByRole("button", { name: "Settings", exact: true }));
    await press(
      page
        .getByRole("group", { name: "Script's bar", exact: true })
        .getByRole("switch", { name: "Outline", exact: true }),
    );
    await press(places(page).getByRole("button", { name: "Script" }));
    await expect(
      bar(page, "Script").getByRole("button", { name: "Outline", exact: true }),
    ).toBeVisible();
    await see();
  },
  "the-data-place": async (page, press, see) => {
    await scratch(page, press);
    await run(page, press);
    await see();
    await press(places(page).getByRole("button", { name: "Data" }));
    await expect(page.getByRole("grid")).toBeVisible();
    // A column's head pressed, for the variable's card at the grid's right.
    await press(
      page
        .getByRole("grid")
        .getByRole("columnheader", { name: "wage", exact: true })
        .getByRole("button")
        .first(),
    );
    await expect(page.getByTestId("variable-card")).toBeVisible();
    await see();
    // Columns ▾, open, for the list of the columns shown.
    await press(page.getByTestId("columns-button"));
    await expect(page.getByRole("dialog", { name: "Columns shown" })).toBeVisible();
    await see();
    await page.keyboard.press("Escape");
    // The menu of a column's head (#390), opened by the right button: freeze, then set free.
    const educ = page
      .getByRole("grid")
      .getByRole("columnheader", { name: "educ", exact: true })
      .locator("button.pick");
    const menu = page.getByRole("menu", { name: "The column educ" });
    await educ.dispatchEvent("contextmenu", { button: 2 });
    await expect(menu).toBeVisible();
    await see();
    await press(menu.getByRole("menuitem"));
    await educ.dispatchEvent("contextmenu", { button: 2 });
    await expect(menu.getByRole("menuitem")).toHaveText("Unfreeze");
    await see();
    await page.keyboard.press("Escape");
    await press(bar(page, "Data").getByRole("button", { name: "Variables", exact: true }));
    const variables = page.getByRole("region", { name: "Variables" });
    await expect(variables).toBeVisible();
    await see();
    // The list of the variables, in the place of the one selected.
    await press(variables.getByRole("button", { name: "Close the card" }));
    await expect(variables.getByTestId("dictionary")).toBeVisible();
    await see();
    // A variable with value labels, for the edits its card offers, and one begun.
    await press(variables.getByRole("button", { name: "female", exact: true }));
    await expect(page.getByTestId("variable-edits")).toBeVisible();
    await see();
    await press(page.getByRole("button", { name: "Edit the label of female", exact: true }).last());
    await expect(page.getByTestId("variable-edit")).toBeVisible();
    await see();
    await press(page.getByTestId("variable-edit").getByRole("button", { name: "Cancel" }));
    // A category, for its levels.
    await press(variables.getByRole("button", { name: "industry", exact: true }));
    await expect(page.getByTestId("variable-edits")).toContainText("Levels");
    await see();
    // A plain file, read back with nothing but its names and values, for the suggested kinds.
    await press(places(page).getByRole("button", { name: "Script" }));
    await write(
      page,
      'dataset(wages).save("output/wages_plain.csv")\nlet w = import("output/wages_plain.csv")',
    );
    await run(page, press);
    await press(places(page).getByRole("button", { name: "Data" }));
    await expect(variables.getByTestId("suggestions-band")).toBeVisible({ timeout: 30_000 });
    await see();
    // A yes or no: its card, and after Accept the two words it asks for.
    await press(variables.getByRole("button", { name: "female", exact: true }));
    const suggested = page.getByTestId("variable-suggested");
    await expect(suggested).toBeVisible();
    await see();
    await press(suggested.getByRole("button", { name: "Accept", exact: true }));
    await expect(suggested.getByRole("textbox", { name: "What 1 means" })).toBeVisible();
    await see();
  },
  "the-plots-place": async (page, press, see) => {
    await scratch(page, press);
    await run(page, press);
    await see();
    await press(places(page).getByRole("button", { name: "Plots" }));
    const strip = page.getByRole("list", { name: "Plots of each script's latest run" });
    await expect(strip).toBeVisible();
    await see();
    // Two plots compared, for what is offered then.
    await strip.getByRole("checkbox", { name: "Compare" }).nth(0).check();
    await strip.getByRole("checkbox", { name: "Compare" }).nth(1).check();
    await see();
    // A causal graph with a variable moved, for the line under it.
    await press(page.getByRole("button", { name: "Unpin all" }));
    await press(places(page).getByRole("button", { name: "Script" }));
    await write(
      page,
      "let g = dag {\n    x -> y\n    z -> x\n}\nlet drawn = g.plot(exposure: x, outcome: y)\n",
    );
    await page.keyboard.press("Escape");
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByTestId("foot-run")).toHaveText(/^Run 2 at /);
    await press(places(page).getByRole("button", { name: "Plots" }));
    const graph = page.getByTestId("graph");
    await graph.press("ArrowRight");
    await graph.press("Shift+ArrowRight");
    await expect(page.getByTestId("graph-moved")).toBeVisible();
    await see();
  },
  commands: async (page, press, see) => {
    await scratch(page, press);
    await see();
  },
  // The page of keys names keys, not controls; its keys are held by a test of their own.
  "keyboard-shortcuts": async () => {},
  "exporting-and-opening-a-project": async (page, press, see) => {
    await see();
    await scratch(page, press);
    await see();
    // Back on the screen of projects, where the project has its row, with Export at its end.
    await press(page.getByRole("button", { name: "All projects" }));
    await expect(page.getByRole("button", { name: `Actions for ${OWN}` })).toBeVisible();
    await see();
    // A replication package opened: its first page, which has Verify (release 0.5, step 31).
    await page
      .getByLabel("A project's zip to open")
      .setInputFiles(fileURLToPath(new URL("../packages/sample-panel.zip", import.meta.url)));
    await expect(
      page.getByRole("dialog", { name: "Replication package" }).getByRole("button", {
        name: "Verify",
      }),
    ).toBeVisible();
    await see();
  },
  "where-the-work-is-kept": async (page, press, see) => {
    // The screen of projects, with its note and what exports every project; then a project,
    // and Settings, which has Load the newest version.
    await see();
    await scratch(page, press);
    await see();
    await press(page.getByRole("button", { name: "Settings", exact: true }));
    await expect(page.getByTestId("load-newest")).toBeVisible();
    await see();
  },
  "on-a-shared-computer": async (page, press, see) => {
    // The screen of projects with its notes, a project brought so that the table has a row;
    // then the band, opened from the second note.
    // The band is opened from the list of commands in a project, which every browser has: the
    // WebKit these tests drive keeps nothing, as a private window, and its note has no button.
    await see();
    await scratch(page, press);
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("finish");
    await expect(page.getByRole("option", { name: /^Finish on a shared computer/ })).toBeVisible();
    await see();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Finish on a shared computer" })).toBeVisible();
    // A project ticked, for what Save and Remove are called then.
    await press(page.getByRole("checkbox", { name: `Tick ${OWN}`, exact: true }));
    await expect(page.getByRole("button", { name: /^Save / })).toBeVisible();
    await see();
  },
  settings: async (page, press, see) => {
    await see();
    // A project open, and Settings by its gear; every group is on the one page.
    await scratch(page, press);
    await press(page.getByRole("button", { name: "Settings", exact: true }));
    await expect(page.getByRole("heading", { name: "Settings", level: 2 })).toBeVisible();
    await see();
    // A paper open, for the menu over it that changes the code's size too.
    await press(places(page).getByRole("button", { name: "Paper" }));
    await beginPaper(page, press);
    await page.getByRole("textbox", { name: "The new paper's name" }).press("Enter");
    await expect(page.getByRole("textbox", { name: "The paper's source" })).toBeVisible();
    await see();
    await menus(page, press, see);
  },
  "reporting-a-problem": async (page, press, see) => {
    // The slow script below takes some seconds here and, in WebKit on a machine of the
    // continuous check, 27 of the 30 a test has (the check of step 28): this scene has three
    // minutes.
    test.setTimeout(180_000);
    await scratch(page, press);
    await run(page, press);
    await see();
    // The list that Projects opens, at the top left, has the report too.
    await press(page.getByRole("button", { name: /^Projects/ }));
    await expect(page.getByRole("menuitem", { name: "Report a problem" })).toBeVisible();
    await see();
    await page.keyboard.press("Escape");
    // A script that takes some seconds and then fails: its report is as long in the
    // building, and the window has Cancel meanwhile (release 0.5, step 28).
    await write(
      page,
      'let w = dataset(wages)\nfor i in 1..30000 {\n    let rows = w.where(year == 2015).n_rows()\n}\nlet none = import("data/none.csv")\n',
    );
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText(/^ended with exit code \d$/, {
      timeout: 90_000,
    });
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("report a problem");
    await page.keyboard.press("Enter");
    const building = page.getByRole("dialog", { name: "Report a problem" });
    await expect(building.getByRole("button", { name: "Cancel" })).toBeVisible();
    await see();
    await press(building.getByRole("button", { name: "Cancel" }));
    await expect(building).toHaveCount(0);
    // A script that fails, and its report.
    await write(
      page,
      readFileSync(new URL("../scripts/report/error.zeff", import.meta.url), "utf8"),
    );
    await press(page.getByRole("button", { name: "Run", exact: true }));
    // The run before ended with the same words, so the foot's run number says this one has.
    await expect(page.getByTestId("foot-run")).toHaveText(/^Run 3 at /);
    await expect(page.getByRole("status")).toHaveText(/^ended with exit code \d$/);
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("report a problem");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("dialog", { name: "Report a problem" }).getByTestId("report-text"),
    ).toBeVisible();
    await see();
  },
  "papers-and-pdfs": async (page, press, see) => {
    await scratch(page, press);
    // Paper, with the line that asks a new paper's name, and then with a paper open and set.
    await press(places(page).getByRole("button", { name: "Paper" }));
    await beginPaper(page, press);
    await see();
    await page.getByRole("textbox", { name: "The new paper's name" }).press("Enter");
    await expect(page.getByTestId("paper-pages")).toHaveText("1 page", { timeout: 60_000 });
    await see();
    await menus(page, press, see);
    // Its settings naming a file of references the project lacks, with the offer to make it;
    // the file made, and shown; and a key mistyped in the writing, with its nearest match.
    const typed = async (shown: string, box: string, text: string) => {
      await paperChoose(page, press, "Paper", shown);
      await page.getByRole("textbox", { name: box }).focus();
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.insertText(text);
    };
    await typed("Settings", "The paper's settings", "title: Paper\nbibliography: ../refs.bib\n");
    const make = page.getByRole("button", { name: "Make refs.bib", exact: true });
    await expect(make).toBeVisible();
    await see();
    await press(make);
    await expect(page.getByRole("textbox", { name: "The paper's references" })).toBeVisible();
    await typed(
      "References",
      "The paper's references",
      "@book{mincer1974,\n  author = {Mincer, Jacob},\n  title = {Schooling},\n  year = {1974}\n}\n",
    );
    await typed("Writing", "The paper's source", "= Introduction\n\nSee @mincr1974.\n");
    // (Twice: at its line in the text, and in the bar at the foot of the text.)
    await expect(page.getByRole("button", { name: "Use mincer1974", exact: true })).toHaveCount(2);
    await see();
    // The two menus again, now that the paper has a file of references to open.
    await menus(page, press, see);
    // Script, with what is offered for a script that has not been run.
    await press(places(page).getByRole("button", { name: "Script" }));
    // The menu open, for its three items; then the first chosen, for what a script not run
    // is offered.
    await press(bar(page, "Script").getByRole("button", { name: "Export ▾", exact: true }));
    await expect(page.getByRole("menu", { name: "Export" })).toBeVisible();
    await see();
    await page.keyboard.press("Escape");
    await exportScriptAs(page, press, "Script with output, as PDF");
    await see();
  },
  "writing-a-paper": async (page, press, see) => {
    await scratch(page, press);
    // A new paper, its writing shown with the bar over it.
    await press(places(page).getByRole("button", { name: "Paper" }));
    await beginPaper(page, press);
    await page.getByRole("textbox", { name: "The new paper's name" }).press("Enter");
    await expect(page.getByTestId("paper-pages")).toHaveText("1 page", { timeout: 60_000 });
    await expect(page.getByTestId("paper-length")).toBeVisible();
    await see();
    await menus(page, press, see);
    // A key mistyped in the writing, for the bar at the foot of the text and its two ways on.
    const typed = async (shown: string, box: string, text: string) => {
      await paperChoose(page, press, "Paper", shown);
      await page.getByRole("textbox", { name: box }).focus();
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.insertText(text);
    };
    await typed("Settings", "The paper's settings", "title: Paper\nbibliography: ../refs.bib\n");
    await press(page.getByRole("button", { name: "Make refs.bib", exact: true }));
    await expect(page.getByRole("textbox", { name: "The paper's references" })).toBeVisible();
    await typed(
      "References",
      "The paper's references",
      "@book{mincer1974,\n  author = {Mincer, Jacob},\n  title = {Schooling},\n  year = {1974}\n}\n",
    );
    await typed("Writing", "The paper's source", "= Introduction\n\nSee @mincr1974.\n");
    // (Twice: at its line in the text, and in the bar at the foot of the text.)
    await expect(page.getByRole("button", { name: "Use mincer1974", exact: true })).toHaveCount(2);
    await see();
  },
  // A new paper with an equation, the cursor in it: its bar, and the symbols it opens.
  "equations-in-a-paper": async (page, press, see) => {
    await written(page, press, "= The model\n\n$ y = a + b x $\n");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    const equation = page.getByTestId("equation-bar");
    await expect(equation).toBeVisible();
    await press(equation.getByRole("button", { name: "Symbols", exact: true }));
    await expect(page.getByTestId("symbols")).toBeVisible();
    await see();
  },
  // A new paper with a table, the cursor in a cell of it: its bar, and each of its menus open.
  "tables-in-a-paper": async (page, press, see) => {
    await written(
      page,
      press,
      "= The groups\n\n#figure(\n  table(\n    columns: 2,\n    stroke: none,\n    [Group], [Mean],\n    [Treated], [1.2],\n  ),\n  caption: [Two groups.],\n) <tbl-1>",
    );
    for (let line = 0; line < 3; line += 1) await page.keyboard.press("ArrowUp");
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    const table = page.getByTestId("table-bar");
    await expect(table).toBeVisible();
    await see();
    for (const name of ["Merge", "Row", "Column", "Lines"]) {
      await press(table.getByRole("button", { name: `${name} ▾` }));
      await expect(page.getByRole("menu", { name, exact: true })).toBeVisible();
      await see();
      await page.keyboard.press("Escape");
    }
  },
  "the-settings-of-a-paper": async (page, press, see) => {
    await written(page, press, "= The model\n");
    await see();
    await menus(page, press, see);
  },
  "finding-help": async (page, press, see) => {
    await see();
    await scratch(page, press);
    await run(page, press);
    await see();
    // The card of a function, under the pointer resting on its name. The pointer's moves are
    // given to the page as events, so that the card shows where a test browser's own pointer
    // does not land where it is aimed.
    const word = page.locator(".cm-line").getByText("dataset", { exact: true }).first();
    const box = (await word.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
    for (const along of [-2, 0]) {
      await word.dispatchEvent("mousemove", {
        bubbles: true,
        clientX: box.x + box.width / 2 + along,
        clientY: box.y + box.height / 2,
      });
    }
    await expect(page.getByTestId("hover-page")).toBeVisible();
    await see();
    await page.locator(".cm-content").dispatchEvent("mousemove", {
      bubbles: true,
      clientX: box.x + 300,
      clientY: box.y + 300,
    });
    await expect(page.getByTestId("hover-page")).toHaveCount(0);
    // Help beside the script, opened by F1 with the cursor on a function's name.
    await page.getByRole("textbox", { name: "The script", exact: true }).focus();
    await page
      .locator(".cm-line")
      .getByText("dataset", { exact: true })
      .first()
      .evaluate((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        range.collapse(true);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      });
    await page.keyboard.press("F1");
    await expect(page.getByTestId("beside-name")).toHaveText("dataset");
    await see();
    // The function's page, opened from that line by ⇧F1: it has the way back to the script.
    await page.keyboard.press("Shift+F1");
    await expect(page.getByTestId("help-title")).toHaveText("dataset");
    await expect(page.getByTestId("help-came")).toBeVisible();
    await see();
    await press(
      page
        .getByRole("toolbar", { name: "Help: its panes and its controls" })
        .getByRole("button", { name: "Home" }),
    );
    await expect(page.getByTestId("help-reference")).toBeVisible();
    await see();
    // A function's page, for what stands under its examples.
    await page.getByRole("combobox", { name: /^Search Help/ }).fill("mean");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("help-title")).toHaveText("mean");
    await expect(page.getByTestId("example").first()).toBeVisible();
    await see();
  },
};

/** A new paper with this writing in it, the cursor at its end. */
async function written(page: Page, press: Press, text: string): Promise<void> {
  await scratch(page, press);
  await press(places(page).getByRole("button", { name: "Paper" }));
  await beginPaper(page, press);
  await page.getByRole("textbox", { name: "The new paper's name" }).press("Enter");
  await expect(page.getByTestId("paper-pages")).toHaveText("1 page", { timeout: 60_000 });
  await page.getByRole("textbox", { name: "The paper's source" }).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}

/** The two menus over a paper, each read open. */
async function menus(page: Page, press: Press, see: () => Promise<void>): Promise<void> {
  for (const menu of ["Paper", "View"] as const) {
    await press(paperMenu(page, menu));
    await expect(page.getByRole("menu", { name: menu, exact: true })).toBeVisible();
    await see();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu", { name: menu, exact: true })).toHaveCount(0);
  }
}

const pages = readdirSync(folder)
  .filter((file) => file.endsWith(".md"))
  .map((file) => file.slice(0, -3))
  .sort();

test("every page of Using Zemp Lite has its screens here", () => {
  expect(Object.keys(SCREENS).sort()).toEqual(pages);
});

/** The pages that begin at the landing page: their test is a first visitor's. */
const FROM_THE_LANDING_PAGE = ["getting-started"];

for (const slug of pages) {
  const first = FROM_THE_LANDING_PAGE.includes(slug);
  test.describe(first ? "from the landing page" : "from the screen of projects", () => {
    test.use({ firstVisit: first });

    test(`every control the page ${slug} names is on the screen by that name`, async ({
      page,
      press,
    }) => {
      const controls = controlsOf(slug);
      await page.goto("/");
      if (!first) {
        await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
      }
      const seen = new Set<string>();
      await SCREENS[slug]?.(page, press, async () => {
        for (const name of await named(page)) seen.add(name);
      });
      // A control is there under the name the page gives it: that name whole, or the words a
      // longer name begins with ("Projects ▾"; "New project", with its line under it).
      const there = (control: string) =>
        [...seen].some((name) => name === control || name.startsWith(`${control} `));
      expect(controls.filter((control) => !there(control))).toEqual([]);
    });
  });
}
