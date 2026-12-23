// Find in project (release 0.4.1, step 9; open decision #399, the finding): ⇧⌘F and the list
// of commands open a window that searches every script, paper and text file of the project;
// the matches are grouped by file, each with its line; a press, or ↵, opens the file at the
// line, in Script or in Paper; Esc closes the window. Nothing is replaced.
//
// The Scratch project is searched as a first visit has it (three scripts and `zeff.toml`),
// with a paper made for the test; what each search is to find there was counted apart from
// the app's own code.
import type { Locator, Page } from "@playwright/test";
import { editor, expect, filesWindow, openFiles, test } from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

const find = (page: Page) => page.getByRole("dialog", { name: "Find in project", exact: true });
const field = (page: Page) => find(page).getByRole("combobox", { name: "Find in the project" });
const count = (page: Page) => find(page).getByTestId("find-count");
const way = (page: Page, name: string) => find(page).getByRole("button", { name, exact: true });
const groups = (page: Page) => find(page).locator(".group .file .mono");
/** The lines of the matches listed for one file. */
const linesOf = (page: Page, path: string) =>
  find(page).locator(`[role="option"][data-path="${path}"] .no`);
const match = (page: Page, path: string, line: number) =>
  find(page).locator(`[role="option"][data-path="${path}"][data-line="${line}"]`);
const top = (page: Page) => page.getByRole("banner");
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const paperSource = (page: Page) => page.getByRole("textbox", { name: "The paper's source" });

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** A paper made from the foot of the files window, opened in Paper, holding `text`. */
async function paper(page: Page, press: Press, name: string, text: string): Promise<void> {
  const window = await openFiles(page, press);
  await press(window.locator("footer").getByRole("button", { name: "New paper", exact: true }));
  const named = filesWindow(page).getByRole("textbox", { name: "The name of the new paper" });
  await named.fill(name);
  await named.press("Enter");
  await expect(window).toHaveCount(0);
  await expect(top(page).locator(".file")).toHaveText(new RegExp(`^/ ${name}\\.typ · `));
  await paperSource(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}

async function openFind(page: Page): Promise<void> {
  await page.keyboard.press("ControlOrMeta+Shift+f");
  await expect(find(page)).toBeVisible();
  await expect(field(page)).toBeFocused();
}

test("a name is found in two scripts and a paper, grouped by file, each match with its line; a press opens the script at the line and ↵ the paper; Esc closes", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await paper(
    page,
    press,
    "study",
    "= Returns to schooling\n\nA year of schooling adds to the wage, and schooling is long.\nSee the figure of schooling and the wage.\n",
  );
  // From the paper's source, where the cursor is.
  await openFind(page);
  // Before anything is typed, the window says what is searched.
  await expect(count(page)).toHaveText(
    "Type what to find. Scripts, papers and text files are searched. Data is not.",
  );
  await expect(find(page).getByRole("option")).toHaveCount(0);
  await expect(find(page).getByRole("button")).toHaveText([
    "Close",
    "Whole words",
    "Match case",
    "Regular expression",
  ]);

  await field(page).fill("schooling");
  await expect(count(page)).toHaveText("9 matches in 3 files");
  // Grouped by file, the files in the order of their paths.
  await expect(groups(page)).toHaveText([
    "paper/study.typ",
    "scripts/main.zeff",
    "scripts/plots.zeff",
  ]);
  // Each match with its line; a line with two has two rows.
  await expect(linesOf(page, "paper/study.typ")).toHaveText(["1", "3", "3", "4"]);
  await expect(linesOf(page, "scripts/main.zeff")).toHaveText(["1", "23"]);
  await expect(linesOf(page, "scripts/plots.zeff")).toHaveText(["37", "71", "88"]);
  await expect(find(page).locator(".group .file em")).toHaveText([
    "4 matches",
    "2 matches",
    "3 matches",
  ]);
  // The line is shown, with what matched marked in it.
  const row = match(page, "scripts/main.zeff", 23);
  await expect(row.locator(".text")).toHaveText(
    "let schooling = y2019.scatter(educ, lwage, fit: linear)",
  );
  await expect(row.locator("mark")).toHaveText("schooling");
  await expect(row).toHaveAccessibleName(
    "scripts/main.zeff, line 23: let schooling = y2019.scatter(educ, lwage, fit: linear)",
  );

  // A press on a match opens its file at the line, the cursor where the match begins.
  await press(match(page, "scripts/plots.zeff", 88));
  await expect(find(page)).toHaveCount(0);
  await expect(places(page).getByRole("button", { name: "Script", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(top(page).locator(".file")).toHaveText(/^\/ plots\.zeff · /);
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("88");
  await expect(editor(page)).toBeFocused();
  await page.keyboard.insertText("@");
  await expect(page.locator(".cm-activeLine")).toContainText('"Mean years of @schooling"');
  await page.keyboard.press("Backspace");
  await expect(page.locator(".cm-activeLine")).toContainText('"Mean years of schooling"');

  // Opened again, the window has what was typed and what was found: the next match is a key away.
  await openFind(page);
  await expect(field(page)).toHaveValue("schooling");
  await expect(count(page)).toHaveText("9 matches in 3 files");
  // ↓ and ↑ move through the matches; the first is marked to begin with.
  const marked = find(page).locator('[role="option"][aria-selected="true"]');
  await expect(marked).toHaveAttribute("data-path", "paper/study.typ");
  await expect(marked).toHaveAttribute("data-line", "1");
  await page.keyboard.press("ArrowUp");
  await expect(marked).toHaveAttribute("data-line", "1");
  for (let times = 0; times < 4; times += 1) await page.keyboard.press("ArrowDown");
  await expect(marked).toHaveAttribute("data-path", "scripts/main.zeff");
  await page.keyboard.press("ArrowUp");
  await expect(marked).toHaveAttribute("data-path", "paper/study.typ");
  await expect(marked).toHaveAttribute("data-line", "4");
  await expect(field(page)).toHaveAttribute("aria-activedescendant", "find-3");
  // ↵ opens the paper at that line, in Paper, the cursor where the match begins.
  await page.keyboard.press("Enter");
  await expect(find(page)).toHaveCount(0);
  await expect(places(page).getByRole("button", { name: "Paper", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(top(page).locator(".file")).toHaveText(/^\/ study\.typ · /);
  await expect(paperSource(page)).toBeFocused();
  await expect(paperSource(page).locator(".cm-activeLine")).toHaveText(
    "See the figure of schooling and the wage.",
  );
  await page.keyboard.insertText("@");
  await expect(paperSource(page).locator(".cm-activeLine")).toHaveText(
    "See the figure of @schooling and the wage.",
  );

  // Esc closes the window, and so do the keys that opened it; nothing was replaced.
  await openFind(page);
  await page.keyboard.press("Escape");
  await expect(find(page)).toHaveCount(0);
  await openFind(page);
  await page.keyboard.press("ControlOrMeta+Shift+f");
  await expect(find(page)).toHaveCount(0);
  await openFind(page);
  await press(find(page).getByRole("button", { name: "Close", exact: true }));
  await expect(find(page)).toHaveCount(0);
});

test("the three ways of matching; an expression that cannot be read is said plainly; the list of commands opens the window; what is typed and not yet written is found", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // From the list of commands, which names the keys.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("find in");
  const command = page.getByRole("option", { name: /^Find in project/ });
  await expect(command).toContainText(/every script, paper and text file · (⇧⌘F|Ctrl ⇧ F)$/);
  await page.keyboard.press("Enter");
  await expect(find(page)).toBeVisible();
  await expect(field(page)).toBeFocused();

  // As the letters typed, in either case, wherever they stand.
  await field(page).fill("WAGE");
  await expect(count(page)).toHaveText("69 matches in 2 files");
  // As whole words: `wages` and `lwage` are no longer found.
  await press(way(page, "Whole words"));
  await expect(way(page, "Whole words")).toHaveAttribute("aria-pressed", "true");
  await expect(field(page)).toBeFocused();
  await expect(count(page)).toHaveText("24 matches in 2 files");
  await expect(groups(page)).toHaveText(["scripts/main.zeff", "scripts/plots.zeff"]);
  await expect(linesOf(page, "scripts/main.zeff")).toHaveText(["7"]);
  await expect(match(page, "scripts/main.zeff", 7).locator("mark")).toHaveText("wage");
  // With case: no script writes it in capitals.
  await press(way(page, "Match case"));
  await expect(count(page)).toHaveText("Nothing found");
  await expect(find(page).getByRole("option")).toHaveCount(0);
  await field(page).fill("Log");
  await expect(count(page)).toHaveText("1 match in 1 file");
  await expect(linesOf(page, "scripts/plots.zeff")).toHaveText(["46"]);
  await press(way(page, "Match case"));
  await expect(count(page)).toHaveText("8 matches in 2 files");
  await press(way(page, "Whole words"));

  // As a regular expression, each line by itself.
  await press(way(page, "Regular expression"));
  await field(page).fill("^let \\w+ = wages");
  await expect(count(page)).toHaveText("10 matches in 2 files");
  await expect(linesOf(page, "scripts/main.zeff")).toHaveText(["11", "14", "15", "17", "22"]);
  // One that cannot be read is said plainly, and nothing is listed.
  await field(page).fill("log(");
  await expect(find(page).getByRole("alert")).toHaveText(
    "That is not an expression that can be read. A bracket may be left open, or a *, + or ? may have nothing before it. To find the letters as they are typed, switch Regular expression off.",
  );
  await expect(find(page).getByRole("alert").locator("b")).toHaveText("Regular expression");
  await expect(find(page).getByRole("alert").locator("code")).toHaveText(["*", "+", "?"]);
  await expect(field(page)).toHaveAttribute("aria-invalid", "true");
  await expect(find(page).getByRole("option")).toHaveCount(0);
  await expect(count(page)).toHaveCount(0);
  // Switched off, the same letters are found as they are.
  await press(way(page, "Regular expression"));
  await expect(find(page).getByRole("alert")).toHaveCount(0);
  await expect(field(page)).toHaveAttribute("aria-invalid", "false");
  await expect(count(page)).toHaveText("2 matches in 2 files");
  await expect(find(page).locator("mark").first()).toHaveText("log(");
  await page.keyboard.press("Escape");

  // What is typed in a script is found at once, written or not.
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("\nlet zebra_crossing = 1");
  await openFind(page);
  await field(page).fill("zebra_crossing");
  await expect(count(page)).toHaveText("1 match in 1 file");
  await expect(groups(page)).toHaveText(["scripts/main.zeff"]);
  // What the engine and Zemp keep for themselves is not searched: the view Zemp keeps names
  // the tab that is open, and no file that is searched does.
  await field(page).fill("file:scripts/main.zeff");
  await expect(count(page)).toHaveText("Nothing found");
});
