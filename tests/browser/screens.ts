// The screens of Zemp Lite, each with how the app is brought to it (release 0.4.1, step 2):
// the tests that hold every screen to a rule walk this list. Step 2's holds each control to
// its kind (`kinds.spec.ts`), and step 4's holds the words to the house style
// (`words.spec.ts`).
import type { Locator, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import {
  OWN,
  ambiguousProject,
  cursorTo,
  expect,
  frameShown,
  openFiles,
  ownPaper,
  ownProject,
  write,
  toConsole,
} from "./support";

export const READY = "engine Zeff 0.11.0 ready";
export const SIZE = { width: 1200, height: 750 };
export type Press = (target: Locator) => Promise<void>;

export const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
export const bar = (page: Page, place: string) =>
  page.getByRole("toolbar", { name: `${place}: its panes and its controls` });

export async function scratch(page: Page, press: Press, paper = false): Promise<void> {
  await page.goto("/");
  await ownProject(page, press, paper);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/**
 * The sample paper's table renamed in the window of the files: the script that writes it and
 * the paper that includes it name the old path. Gives the window, with its note.
 */
async function renamedTable(page: Page, press: Press): Promise<Locator> {
  await scratch(page, press, true);
  const window = await openFiles(page, press, "Tree");
  await press(window.getByRole("button", { name: "Actions for output/returns.typ" }));
  await press(page.getByRole("menuitem", { name: "Rename", exact: true }));
  const field = window.getByRole("textbox", { name: "The new name of returns.typ" });
  await field.fill("table.typ");
  await field.press("Enter");
  await expect(window.getByTestId("named")).toBeVisible();
  return window;
}

/**
 * The versions of the sample script, after a line is typed at its end (release 0.5, step 36):
 * the script as it was before is kept, and **Versions** in its menu lists it. Gives the window.
 */
async function versionsOfScript(page: Page, press: Press): Promise<Locator> {
  await scratch(page, press);
  await page.getByRole("textbox", { name: "The script", exact: true }).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("\nprint(1)\n");
  await expect(page.getByTestId("shown-file")).toHaveText("main.zeff saved");
  const window = await openFiles(page, press, "Tree");
  await press(window.getByRole("button", { name: "Actions for scripts/main.zeff" }));
  await press(page.getByRole("menuitem", { name: "Versions", exact: true }));
  await expect(window.getByTestId("versions-list").locator("li")).toHaveCount(1);
  return window;
}

export async function ran(page: Page, press: Press, paper = false): Promise<void> {
  await scratch(page, press, paper);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
}

export async function paper(page: Page, press: Press): Promise<void> {
  await scratch(page, press, true);
  await ownPaper(page, press);
  await expect(page.getByTestId("paper-pages")).toHaveText("2 pages", { timeout: 60_000 });
}

/**
 * The sample paper with an equation set apart written at its end and the cursor in it: the
 * equation's bar stands under Paper's (release 0.4.1, step 16b).
 */
export async function equation(page: Page, press: Press): Promise<void> {
  await paper(page, press);
  await page.getByRole("textbox", { name: "The paper's source" }).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("\n\n$ y = a + b x $");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("equation-bar")).toBeVisible();
}

/**
 * The sample paper with a table typed at its end and the cursor in a cell of it: the table's
 * bar stands under Paper's (release 0.4.1, step 17b).
 */
export async function typedTable(page: Page, press: Press): Promise<void> {
  await paper(page, press);
  await page.getByRole("textbox", { name: "The paper's source" }).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText(
    [
      "",
      "",
      "#figure(",
      "  table(",
      "    columns: 2,",
      "    stroke: none,",
      "    table.header([Group], [Mean]),",
      "    [Treated], [1.2],",
      "    [Control], [0.9],",
      "  ),",
      "  caption: [Two groups.],",
      ") <tbl-groups>",
    ].join("\n"),
  );
  // From the end of the last line, up to the line of the second row: into its second cell.
  for (let line = 0; line < 3; line += 1) await page.keyboard.press("ArrowUp");
  await expect(page.getByTestId("table-bar")).toBeVisible();
  await expect(page.getByTestId("table-name")).toHaveText(/, row 2, column 2$/);
}

/** A script that fails, as the tests of the report have it: a file that is not there. */
export const FAILING = readFileSync(
  new URL("../scripts/report/error.zeff", import.meta.url),
  "utf8",
);

/** The screens: what each is, and how the app is brought to it. */
export const SCREENS: Record<string, (page: Page, press: Press) => Promise<void>> = {
  "the screen of projects on a first visit": async (page) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
  },
  "the screen of projects, a project being named": async (page, press) => {
    await page.goto("/");
    await press(page.getByRole("button", { name: "New project" }));
    await expect(page.getByLabel("The name of the new project")).toBeVisible();
  },
  "the menu of a project's row": async (page, press) => {
    await page.goto("/");
    await press(page.getByRole("button", { name: "New project" }));
    await page.getByLabel("The name of the new project").fill("Returns to schooling");
    await press(page.getByRole("button", { name: "Create" }));
    await expect(page.getByRole("status")).toHaveText(READY);
    await press(places(page).getByRole("button", { name: "All projects" }));
    await press(page.getByRole("button", { name: "Actions for Returns to schooling" }));
    await expect(page.getByRole("menuitem", { name: "Export project" })).toBeVisible();
  },
  "finishing on a shared computer": async (page, press) => {
    await scratch(page, press);
    await press(places(page).getByRole("button", { name: "All projects" }));
    await press(page.getByRole("button", { name: "Finish on a shared computer" }));
    await press(page.getByRole("checkbox", { name: `Tick ${OWN}`, exact: true }));
    await expect(page.getByRole("button", { name: /^Save / })).toBeVisible();
  },
  // The example projects (release 0.4.1, step 19): the page of all seven as it opens; and
  // with one study downloaded, a fresh copy of it made and the network gone, so that its row
  // offers Open and Fresh copy, the others say why they cannot be downloaded, and the list
  // says what it last did.
  "the page of example projects": async (page) => {
    await page.goto("/#/examples");
    await expect(
      page
        .getByRole("region", { name: "Example projects" })
        .getByRole("button", { name: /^Download / }),
    ).toHaveCount(7);
  },
  "the page of example projects, a study downloaded and no network": async (page, press) => {
    await page.goto("/#/examples");
    const list = page.getByRole("region", { name: "Example projects" });
    await press(list.getByRole("button", { name: "Download The O-rings of the Challenger" }));
    const copy = list.getByRole("button", { name: "Fresh copy of The O-rings of the Challenger" });
    await expect(copy).toBeVisible({ timeout: 30_000 });
    await press(copy);
    await expect(list.getByTestId("examples-said")).toHaveText(/^A fresh copy of /);
    await page.context().setOffline(true);
    await expect(list.getByTestId("why-not")).toHaveCount(6);
  },
  "Script, not run yet": scratch,
  "Script after a run": ran,
  // Help beside the script (release 0.5, step 13): on a function, with the reader's call;
  // on an error, with its meaning and its fix in words; and on an error for which the engine
  // gives one sure replacement, with **Change to …** in the column and under the line.
  "Script, Help beside it on a function": async (page, press) => {
    await scratch(page, press);
    await write(page, "let w = dataset(wages)\nlet m = w.reg(wage ~ educ, se: robust)\nw.mean()\n");
    await cursorTo(page, 2);
    for (let at = 0; at < 11; at++) await page.keyboard.press("ArrowRight");
    await page.keyboard.press("F1");
    await expect(page.getByTestId("beside-name")).toHaveText("reg");
    await expect(page.getByTestId("beside-example")).toBeVisible();
  },
  "Script, Help beside it on an error": async (page, press) => {
    await scratch(page, press);
    await write(page, "let w = dataset(wages)\nlet m = w.reg(wage ~ educ, se: robust)\nw.mean()\n");
    await cursorTo(page, 3);
    await page.keyboard.press("F1");
    await expect(page.getByTestId("beside-name")).toHaveText("Z0406");
    await expect(page.getByTestId("beside-meaning")).toBeVisible();
  },
  "Script, Help beside it on an error with a sure fix": async (page, press) => {
    await ambiguousProject(page);
    await press(page.getByText("Show error").first());
    await expect(page.getByTestId("error-fix").first()).toBeVisible();
    await cursorTo(page, 2);
    await page.keyboard.press("F1");
    await expect(page.getByTestId("beside-fix")).toBeVisible();
  },
  // (Until 0.4.1 the files were a pane of Script; they are a window and a list of Projects ▾.)
  "the files' window, as a tree": async (page, press) => {
    await ran(page, press);
    await openFiles(page, press, "Tree");
  },
  "the files' window, the latest first, with a part of a name typed": async (page, press) => {
    await ran(page, press);
    const window = await openFiles(page, press, "Latest first");
    await window.getByRole("textbox", { name: "Find a file" }).fill("ma");
    await expect(window.locator("mark")).toHaveText("ma");
  },
  "the files' window, a script being named and a file's menu": async (page, press) => {
    await scratch(page, press);
    const window = await openFiles(page, press, "Tree");
    await press(window.getByRole("button", { name: "New script", exact: true }));
    await expect(window.getByRole("textbox", { name: "The name of the new script" })).toBeVisible();
  },
  // Recently deleted (release 0.5, step 34): the note after a delete, and the list.
  "the files' window after a delete, with Undo in its note": async (page, press) => {
    await scratch(page, press);
    const window = await openFiles(page, press, "Tree");
    await press(window.getByRole("button", { name: "Actions for scripts/plots.zeff" }));
    await press(page.getByRole("menuitem", { name: "Delete", exact: true }));
    await press(window.getByRole("button", { name: "Delete", exact: true }));
    await expect(window.getByTestId("deleted-note")).toBeVisible();
  },
  "Recently deleted, a thing asked whether it goes for good": async (page, press) => {
    await scratch(page, press);
    const window = await openFiles(page, press, "Tree");
    for (const name of ["plots", "instruments"]) {
      await press(window.getByRole("button", { name: `Actions for scripts/${name}.zeff` }));
      await press(page.getByRole("menuitem", { name: "Delete", exact: true }));
      await press(window.getByRole("button", { name: "Delete", exact: true }));
      await expect(window.locator(`[data-row="scripts/${name}.zeff"]`)).toHaveCount(0);
    }
    await press(window.getByRole("button", { name: "Recently deleted", exact: true }));
    await press(window.getByRole("button", { name: "Delete scripts/plots.zeff for good" }));
    await expect(window.getByRole("group", { name: /for good\?$/ })).toBeVisible();
  },
  "Recently deleted with nothing in it": async (page, press) => {
    await scratch(page, press);
    const window = await openFiles(page, press, "Tree");
    await press(window.getByRole("button", { name: "Recently deleted", exact: true }));
    await expect(window.getByTestId("deleted-room")).toBeVisible();
  },
  // Change these lines too (release 0.5, step 35): the note, the lines as they would stand,
  // and what is said once they are changed.
  "the files' window after a rename, with the lines that name the old path": async (
    page,
    press,
  ) => {
    await renamedTable(page, press);
  },
  "the files' window, the lines shown as they would stand": async (page, press) => {
    const window = await renamedTable(page, press);
    await press(window.getByRole("button", { name: "Change these lines too", exact: true }));
    await expect(window.getByTestId("lines-shown")).toBeVisible();
  },
  "the files' window, the lines changed, with Undo": async (page, press) => {
    const window = await renamedTable(page, press);
    await press(window.getByRole("button", { name: "Change these lines too", exact: true }));
    await press(window.getByRole("button", { name: "Change 2 lines", exact: true }));
    await expect(window.getByTestId("lines-changed")).toBeVisible();
  },
  "the script left as it is by Format the script, with the reason": async (page, press) => {
    await scratch(page, press);
    await page.getByRole("textbox", { name: "The script", exact: true }).focus();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.insertText("\nlet b = (1 +\n");
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("format the script");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toHaveText(/^not formatted, for line /);
    await expect(page.getByTestId("error-block")).toBeVisible();
  },
  "Script with the list of names, and a call's usage at its foot": async (page, press) => {
    await page.addInitScript(() => localStorage.setItem("zemp-call-usage", "strip"));
    await scratch(page, press);
    await write(page, "let wages = dataset(wages)\n");
    await page.keyboard.type("wages.reg(lwage ~ educ,");
    await page.keyboard.press("Enter");
    await page.keyboard.type("se:");
    await expect(page.getByTestId("completion-told")).toBeVisible();
    await expect(page.getByTestId("usage-now")).toContainText("se:");
  },
  "Script with a call's card, an argument wrong": async (page, press) => {
    await scratch(page, press);
    await write(page, "let wages = dataset(wages)\n");
    await page.keyboard.insertText("let m = wages.reg(wage ~ educ, se: robus, level: 0.9)");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByTestId("call-card").getByTestId("card-fix")).toBeVisible();
  },
  // The card written from (release 0.5, step 40): a fixed list's values, one written and the
  // default outlined, and the first seven rows of a long card.
  "Script with a call's card, the values of an argument as buttons": async (page, press) => {
    await scratch(page, press);
    await write(page, "let wages = dataset(wages)\n");
    await page.keyboard.insertText("wages.histogram(wage, scale: density)");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByTestId("call-card").getByTestId("card-value")).toHaveCount(4);
  },
  "Script with a call's long card, the keyboard in it": async (page, press) => {
    await scratch(page, press);
    await write(page, "let wages = dataset(wages)\n");
    await page.keyboard.insertText("wages.glm(union ~ educ, )");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByTestId("card-more")).toBeVisible();
    await page.keyboard.press("Control+Shift+Space");
    await expect(page.getByTestId("call-card")).toContainText("Esc goes back to the code");
  },
  "the files' window, the versions of a script": async (page, press) => {
    await versionsOfScript(page, press);
  },
  "the files' window, a version beside the script as it is": async (page, press) => {
    const window = await versionsOfScript(page, press);
    await press(window.getByRole("button", { name: /^Compare the version of / }));
    await expect(window.getByTestId("compared")).toBeVisible();
  },
  "the files' window, a version restored, with Undo": async (page, press) => {
    const window = await versionsOfScript(page, press);
    await press(window.getByRole("button", { name: /^Restore the version of / }));
    await expect(window.getByTestId("restored-note")).toBeVisible();
  },
  "the files' window, two rows chosen": async (page, press) => {
    await scratch(page, press);
    const window = await openFiles(page, press, "Tree");
    await window.locator('[data-row="scripts/main.zeff"] .row').focus();
    await page.keyboard.press("Shift+ArrowDown");
    await expect(window.getByTestId("several")).toBeVisible();
  },
  "Find in project, a name found": async (page, press) => {
    await scratch(page, press);
    await page.keyboard.press("ControlOrMeta+Shift+f");
    const find = page.getByRole("dialog", { name: "Find in project", exact: true });
    await find.getByRole("combobox", { name: "Find in the project" }).fill("schooling");
    await expect(find.getByTestId("find-count")).toHaveText("5 matches in 2 files");
  },
  "Find in project, an expression that cannot be read": async (page, press) => {
    await scratch(page, press);
    await page.keyboard.press("ControlOrMeta+Shift+f");
    const find = page.getByRole("dialog", { name: "Find in project", exact: true });
    await press(find.getByRole("button", { name: "Regular expression", exact: true }));
    await find.getByRole("combobox", { name: "Find in the project" }).fill("log(");
    await expect(find.getByRole("alert")).toBeVisible();
  },
  "Projects ▾ with the list of Files beside it": async (page, press) => {
    await scratch(page, press);
    await press(page.getByRole("button", { name: "Projects ▾" }));
    await press(page.getByRole("menuitem", { name: "Files", exact: true }));
    await expect(page.getByRole("menu", { name: "Files", exact: true })).toBeVisible();
  },
  "Script with the Outline pane and the outputs folded": async (page, press) => {
    await ran(page, press);
    await press(page.getByRole("button", { name: "Fold all", exact: true }));
    // The pane from the list of commands: its button is off as Zemp Lite starts (release
    // 0.4.1, step 15).
    await page.keyboard.press("ControlOrMeta+k");
    const box = page.getByRole("combobox", { name: "Type a command" });
    await box.fill("script show outline");
    await expect(page.getByRole("option").first()).toHaveText(/^Script: show Outline/);
    await box.press("Enter");
    await expect(page.getByRole("region", { name: "Outline" })).toBeVisible();
  },
  "Script after a run that failed": async (page, press) => {
    await scratch(page, press);
    await write(page, FAILING);
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText(/^ended with exit code \d$/);
  },
  "the export's menu": async (page, press) => {
    await scratch(page, press);
    await press(
      bar(page, "Script")
        .getByRole("button", { name: /^Export/ })
        .first(),
    );
    await expect(page.getByRole("menu").first()).toBeVisible();
  },
  "the menu of projects": async (page, press) => {
    await scratch(page, press);
    await press(page.getByRole("button", { name: /^Projects/ }).first());
    await expect(page.getByRole("menu").first()).toBeVisible();
  },
  "the list of commands": async (page, press) => {
    await scratch(page, press);
    await cursorTo(page, 10);
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("run");
    await expect(page.getByRole("dialog", { name: "Commands" })).toBeVisible();
  },
  "the console line": async (page, press) => {
    await ran(page, press);
    await page.keyboard.press("Control+Backquote");
    await page.keyboard.type("print(6 * 7)");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("log", { name: "Console output" }).getByTestId("entry"),
    ).toHaveCount(1);
  },
  "the console after another run, an answer kept in view and a statement chosen": async (
    page,
    press,
  ) => {
    await ran(page, press);
    const line = await toConsole(page);
    await line.fill("6 * 7");
    await line.press("Enter");
    await expect(page.getByTestId("console-printed")).toHaveText("42");
    await press(page.getByRole("button", { name: "Keep in view" }));
    await press(page.getByRole("checkbox", { name: "Choose 6 * 7" }));
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByTestId("foot-run")).toHaveText(/^Run 2 at /);
    await expect(page.getByRole("button", { name: "Ask them again" })).toBeVisible();
    await line.fill("6 * 8");
    await expect(page.getByTestId("console-peek")).toHaveText("48");
  },
  "the console beside the script, a name made and a slip in it": async (page, press) => {
    await ran(page, press);
    await page.setViewportSize({ width: 1440, height: 900 });
    const line = await toConsole(page);
    await press(page.getByRole("button", { name: "View: the console" }));
    await press(page.getByRole("menu").getByText("Beside the script", { exact: true }));
    for (const statement of ["let six = 6", "print(sixx)"]) {
      await line.fill(statement);
      await line.press("Enter");
    }
    await expect(page.getByTestId("slip")).toBeVisible();
    await expect(page.getByRole("button", { name: "Ask with six" })).toBeVisible();
  },
  "the report of a problem": async (page, press) => {
    await scratch(page, press);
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
  "Past runs, the list of the runs": async (page, press) => {
    await ran(page, press);
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill("past runs");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("dialog", { name: "Past runs" }).getByTestId("past-list"),
    ).toBeVisible();
  },
  "Past runs, the record of a run": async (page, press) => {
    await ran(page, press);
    await press(page.getByRole("button", { name: "Projects ▾" }));
    await press(page.getByRole("menuitem", { name: "Past runs" }));
    const past = page.getByRole("dialog", { name: "Past runs" });
    await press(past.getByRole("button", { name: "Its record", exact: true }));
    await expect(past.getByTestId("past-text")).toBeVisible();
  },
  "Data, a frame as a grid": async (page, press) => {
    await ran(page, press);
    await press(places(page).getByRole("button", { name: "Data" }));
    await expect(page.getByRole("grid")).toBeVisible();
  },
  "Data, the variables": async (page, press) => {
    await ran(page, press);
    await press(places(page).getByRole("button", { name: "Data" }));
    await frameShown(page);
    await press(page.getByRole("button", { name: "Variables", exact: true }).first());
    await expect(page.getByTestId("dictionary")).toBeVisible();
  },
  Plots: async (page, press) => {
    await ran(page, press);
    await press(places(page).getByRole("button", { name: "Plots" }));
    await expect(
      page.getByRole("list", { name: "Plots of each script's latest run" }),
    ).toBeVisible();
  },
  "Paper, the sample paper": paper,
  "Paper, its settings": async (page, press) => {
    await paper(page, press);
    await press(page.getByRole("button", { name: "Settings", exact: true }).last());
  },
  "Paper, Insert open at Table, its grid over the tables of a script": async (page, press) => {
    await paper(page, press);
    await page
      .getByRole("region", { name: "The paper's source" })
      .locator(".cm-content .cm-line")
      .nth(7)
      .click({ position: { x: 1, y: 4 } });
    await press(page.getByRole("button", { name: "Insert ▾" }));
    const menu = page.getByRole("menu", { name: "Insert", exact: true });
    await press(menu.getByRole("menuitem", { name: /^Table/ }));
    const table = menu.getByRole("menu", { name: "Table" });
    await expect(table).toBeVisible();
    // A size pointed at: the boxes up to it are marked, and its words stand beside the grid.
    await table
      .getByRole("menuitem", { name: "3 rows by 4 columns", exact: true })
      .dispatchEvent("pointerenter");
    await expect(table.getByTestId("insert-size")).toHaveText("3 rows, 4 columns");
  },
  "Paper, the equation's bar": equation,
  "Paper, Matrix open in the equation's bar": async (page, press) => {
    await equation(page, press);
    await press(page.getByTestId("equation-bar").getByRole("button", { name: "Matrix" }));
    await expect(page.getByTestId("matrix-menu")).toBeVisible();
  },
  "Paper, what a name finds in the equation's bar": async (page, press) => {
    await equation(page, press);
    await page.getByTestId("equation-bar").getByRole("combobox").fill("var");
    await expect(page.getByTestId("equation-found")).toBeVisible();
  },
  "Paper, the symbols under the text": async (page, press) => {
    await equation(page, press);
    await press(page.getByTestId("equation-bar").getByRole("button", { name: "Symbols" }));
    await expect(page.getByTestId("symbols")).toBeVisible();
  },
  "Paper, Typst and LaTeX": async (page, press) => {
    await equation(page, press);
    await press(page.getByTestId("equation-bar").getByRole("button", { name: "Typst and LaTeX" }));
    await expect(page.getByRole("dialog", { name: "Typst and LaTeX" })).toBeVisible();
  },
  "Paper, the table's bar": typedTable,
  "Paper, Merge open in the table's bar, with what cannot be merged": async (page, press) => {
    await typedTable(page, press);
    await press(page.getByTestId("table-bar").getByRole("button", { name: "Merge ▾" }));
    await expect(page.getByRole("menu", { name: "Merge", exact: true })).toBeVisible();
  },
  "Paper, Lines open in the table's bar, its four looks": async (page, press) => {
    await typedTable(page, press);
    await press(page.getByTestId("table-bar").getByRole("button", { name: "Lines ▾" }));
    await expect(page.getByRole("menu", { name: "Lines", exact: true })).toBeVisible();
    await expect(page.getByTestId("look-picture").locator(".set")).toHaveCount(4);
  },
  "Help, its first page": async (page, press) => {
    await scratch(page, press);
    await press(places(page).getByRole("button", { name: "Help" }));
    await expect(page.getByTestId("help-reference")).toBeVisible();
  },
  "Help, what a search found": async (page, press) => {
    await scratch(page, press);
    await press(places(page).getByRole("button", { name: "Help" }));
    await expect(page.getByTestId("help-reference")).toBeVisible();
    await page.getByRole("combobox", { name: /^Search Help/ }).pressSequentially("lm");
    await expect(page.getByRole("listbox", { name: "What was found" })).toBeVisible();
  },
  "Help, a function's page": async (page, press) => {
    await scratch(page, press);
    await press(places(page).getByRole("button", { name: "Help" }));
    await page.getByRole("combobox", { name: /^Search Help/ }).fill("reg");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("help-title")).toHaveText("reg");
  },
  Settings: async (page, press) => {
    await scratch(page, press);
    await press(page.getByRole("button", { name: "Settings", exact: true }));
    await expect(page.getByRole("heading", { name: "Settings", level: 2 })).toBeVisible();
  },
  // The two places that need no project (release 0.4.1, step 20b), in the window that has
  // none: its bar, its side menu and its foot are not a project's.
  "Help with no project open": async (page) => {
    await page.goto("/#/help/name/reg");
    await expect(page.getByTestId("help-title")).toHaveText("reg");
    await expect(page.getByTestId("no-project-foot")).toBeVisible();
  },
  "Settings with no project open": async (page) => {
    await page.goto("/#/settings");
    await expect(page.getByRole("heading", { name: "Settings", level: 2 })).toBeVisible();
    await expect(page.getByTestId("no-project-foot")).toBeVisible();
  },
};
