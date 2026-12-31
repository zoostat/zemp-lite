// The menu a right-click opens, **Open**, **New paper**, **New text file**, and the keys of a
// row (release 0.4.1, step 7; open decision #394, points 1 to 3, 5 and 9), in the window of
// all the files and in the list beside **Files** of **Projects ▾**: each item by the
// right-click and by its key; a file opened in its place; a new paper opened in Paper with
// its settings file beside it; a deletion asked first; and what the engine and Zemp open by
// name left as it is.
import type { Locator, Page } from "@playwright/test";
import {
  cancelPreview,
  closeFiles,
  expect,
  filesWindow,
  importPreview,
  openFiles,
  test,
  ownProject,
  OWN,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const shownFile = (page: Page) => page.getByTestId("shown-file");
const find = (page: Page) => filesWindow(page).getByRole("textbox", { name: "Find a file" });
/** The line of a file or a folder in the window, by its path; and the row in it. */
const line = (page: Page, path: string) => filesWindow(page).locator(`[data-row="${path}"]`);
const row = (page: Page, path: string) => line(page, path).locator(".row");
const more = (page: Page, path: string) =>
  filesWindow(page).getByRole("button", { name: `Actions for ${path}`, exact: true });
const menu = (page: Page, of: string) =>
  page.getByRole("menu", { name: `Actions for ${of}`, exact: true });
const item = (page: Page, of: string, name: string) =>
  menu(page, of).getByRole("menuitem", { name, exact: true });
const copied = (page: Page) => filesWindow(page).getByTestId("copied-file");
const projects = (page: Page) => page.getByRole("button", { name: "Projects ▾" });
const list = (page: Page) => page.getByRole("menu", { name: "Projects", exact: true });
const beside = (page: Page) => page.getByRole("menu", { name: "Files", exact: true });
/** Whether the tests' browser is on a Mac, where the key for commands is ⌘. */
const mac = process.platform === "darwin";

const FILE = [
  "Open",
  "Rename",
  "Move to",
  "Duplicate",
  "Copy",
  "Delete",
  "Save a copy",
  "Versions",
];

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/**
 * A right-click on a thing, at a point of it (its middle where none is given); the point on
 * the screen. Where the mouse of the tests' browser does not land, the event a right-click
 * sends is sent in its place.
 */
async function rightPress(
  target: Locator,
  mouseWorks: boolean,
  at?: { x: number; y: number },
): Promise<{ x: number; y: number }> {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const inside = at ?? { x: Math.round(box.width / 2), y: Math.round(box.height / 2) };
  const point = { x: box.x + inside.x, y: box.y + inside.y };
  if (mouseWorks) await target.click({ button: "right", position: inside });
  else {
    await target.dispatchEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: point.x,
      clientY: point.y,
    });
  }
  return point;
}

/** A folder made at the project's top, from the foot of the window. */
async function folder(page: Page, press: Press, name: string): Promise<void> {
  await press(filesWindow(page).locator("footer").getByRole("button", { name: "New folder" }));
  const field = filesWindow(page).getByRole("textbox", { name: "The name of the new folder" });
  await field.fill(name);
  await field.press("Enter");
  await expect(line(page, name)).toBeVisible();
}

/** The list beside Files, opened from Projects ▾. */
async function filesList(page: Page, press: Press): Promise<Locator> {
  await press(projects(page));
  await press(list(page).getByRole("menuitem", { name: "Files", exact: true }));
  await expect(beside(page)).toBeVisible();
  return beside(page);
}

test("a right-click on a row opens the menu of its ⋯ where the pointer is, and one on the empty part of the list the menu of what is made in the project", async ({
  page,
  press,
  mouseWorks,
}) => {
  await scratch(page, press);
  const window = await openFiles(page, press);

  // A file: the items of its ⋯, Open first, where the pointer is, the keyboard on the first.
  const point = await rightPress(line(page, "scripts/plots.zeff"), mouseWorks);
  const plots = menu(page, "scripts/plots.zeff");
  await expect(plots.getByRole("menuitem")).toHaveText(FILE);
  await expect(plots.getByRole("menuitem").first()).toBeFocused();
  const box = (await plots.boundingBox())!;
  const screen = page.viewportSize()!;
  expect(Math.abs(box.x - point.x)).toBeLessThanOrEqual(1);
  // (Under the pointer where there is room below, and over it where there is not.)
  expect(
    Math.abs(box.y - point.y) <= 1 || Math.abs(box.y + box.height - point.y) <= 1,
    `the menu at ${box.y}, of height ${box.height}, the pointer at ${point.y}`,
  ).toBe(true);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(screen.height);
  expect(box.x + box.width).toBeLessThanOrEqual(screen.width);
  // Each item that has keys says them, and they are no part of its name.
  await expect(item(page, "scripts/plots.zeff", "Open")).toHaveAttribute(
    "aria-keyshortcuts",
    "Enter",
  );
  await expect(item(page, "scripts/plots.zeff", "Rename")).toHaveAttribute(
    "aria-keyshortcuts",
    "F2",
  );
  await expect(item(page, "scripts/plots.zeff", "Duplicate")).toHaveAttribute(
    "aria-keyshortcuts",
    mac ? "Meta+D" : "Control+D",
  );
  await expect(item(page, "scripts/plots.zeff", "Copy")).toHaveAttribute(
    "aria-keyshortcuts",
    mac ? "Meta+C" : "Control+C",
  );
  await expect(item(page, "scripts/plots.zeff", "Delete")).toHaveAttribute(
    "aria-keyshortcuts",
    mac ? "Meta+Backspace" : "Delete",
  );
  // Escape closes it, and the keyboard is on the row again.
  await page.keyboard.press("Escape");
  await expect(plots).toHaveCount(0);
  await expect(row(page, "scripts/plots.zeff")).toBeFocused();
  // It is the menu of the row's ⋯, item for item.
  await press(more(page, "scripts/plots.zeff"));
  await expect(plots.getByRole("menuitem")).toHaveText(FILE);
  await page.keyboard.press("Escape");

  // A folder the engine knows by name: what is made in it, and no Rename, Move to or Delete.
  await rightPress(line(page, "scripts"), mouseWorks);
  await expect(menu(page, "scripts").getByRole("menuitem")).toHaveText([
    "New script",
    "New text file",
    "New folder",
    "Add files",
    "Duplicate",
    "Copy",
    "Save as a zip",
  ]);
  await page.keyboard.press("Escape");
  // And `zeff.toml`, without which this is no project.
  await rightPress(line(page, "zeff.toml"), mouseWorks);
  await expect(menu(page, "zeff.toml").getByRole("menuitem")).toHaveText([
    "Open",
    "Duplicate",
    "Copy",
    "Save a copy",
    "Versions",
  ]);
  await page.keyboard.press("Escape");

  // The empty part of the list, under the last row: what is made in the project.
  const files = window.locator("#files-list");
  const room = (await files.boundingBox())!;
  await rightPress(files, mouseWorks, { x: 200, y: Math.round(room.height) - 12 });
  const all = menu(page, "the project's files");
  await expect(all.getByRole("menuitem")).toHaveText([
    "New script",
    "New paper",
    "New text file",
    "New folder",
    "Add files",
  ]);
  // A right-click on another row closes it and opens that row's.
  await rightPress(line(page, "scripts/main.zeff"), mouseWorks);
  await expect(all).toHaveCount(0);
  await expect(menu(page, "scripts/main.zeff").getByRole("menuitem")).toHaveText([
    "Open",
    "Duplicate",
    "Copy",
    "Save a copy",
    "Versions",
  ]);
  // A press beside it closes it.
  await press(window.getByRole("heading", { name: OWN }));
  await expect(menu(page, "scripts/main.zeff")).toHaveCount(0);
  await expect(window).toBeVisible();
});

test("each item of the right-click menu does what it says: Open, Rename, Duplicate, Copy and Paste into another folder, Move to, Delete after it asks, and Save a copy", async ({
  page,
  press,
  mouseWorks,
}) => {
  await scratch(page, press);
  const window = await openFiles(page, press);
  await folder(page, press, "drafts");

  // Rename, answered in the row.
  await rightPress(line(page, "scripts/plots.zeff"), mouseWorks);
  await press(item(page, "scripts/plots.zeff", "Rename"));
  const name = window.getByRole("textbox", { name: "The new name of plots.zeff" });
  await expect(name).toBeFocused();
  await name.fill("figures.zeff");
  await name.press("Enter");
  await expect(line(page, "scripts/figures.zeff")).toBeVisible();
  await expect(line(page, "scripts/plots.zeff")).toHaveCount(0);

  // Duplicate: a copy beside it.
  await rightPress(line(page, "scripts/figures.zeff"), mouseWorks);
  await press(item(page, "scripts/figures.zeff", "Duplicate"));
  await expect(line(page, "scripts/figures copy.zeff")).toBeVisible();

  // Copy, said at the window's foot; then Paste, in the menu of a folder, into that folder.
  await rightPress(line(page, "drafts"), mouseWorks);
  await expect(item(page, "drafts", "Paste")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await rightPress(line(page, "scripts/figures.zeff"), mouseWorks);
  await press(item(page, "scripts/figures.zeff", "Copy"));
  await expect(copied(page)).toHaveText("figures.zeff is copied");
  await rightPress(line(page, "drafts"), mouseWorks);
  await expect(menu(page, "drafts").getByRole("menuitem")).toHaveText([
    "New script",
    "New text file",
    "New folder",
    "Add files",
    "Paste",
    "Rename",
    "Move to",
    "Duplicate",
    "Copy",
    "Delete",
    "Save as a zip",
  ]);
  await expect(item(page, "drafts", "Paste")).toHaveAttribute(
    "aria-keyshortcuts",
    mac ? "Meta+V" : "Control+V",
  );
  await press(item(page, "drafts", "Paste"));
  await expect(line(page, "drafts/figures.zeff")).toBeVisible();
  // The original is where it was, and a second paste has a name with "copy" in it.
  await expect(line(page, "scripts/figures.zeff")).toBeVisible();
  await rightPress(line(page, "drafts"), mouseWorks);
  await press(item(page, "drafts", "Paste"));
  await expect(line(page, "drafts/figures copy.zeff")).toBeVisible();
  // On the empty part of the list, Paste puts it at the project's top.
  const files = window.locator("#files-list");
  await files.evaluate((node) => (node.scrollTop = node.scrollHeight));
  const room = (await files.boundingBox())!;
  await rightPress(files, mouseWorks, { x: 200, y: Math.round(room.height) - 6 });
  // (Where the rows fill the list there is no empty part: the menu is then a row's.)
  if (await menu(page, "the project's files").isVisible()) {
    await press(item(page, "the project's files", "Paste"));
    await expect(line(page, "figures.zeff")).toBeVisible();
  } else await page.keyboard.press("Escape");

  // Move to: the folder is chosen in the row.
  await rightPress(line(page, "drafts/figures copy.zeff"), mouseWorks);
  await press(item(page, "drafts/figures copy.zeff", "Move to"));
  const where = window.getByRole("combobox", {
    name: "The folder to move figures copy.zeff into",
  });
  await expect(where).toBeFocused();
  // (Its own name is taken in scripts, and the move there is refused in the row.)
  await where.selectOption("scripts");
  // (By the button: ↵ on a list of choices confirms in a browser on a Mac, and not on Linux.)
  await press(window.getByRole("button", { name: "Move", exact: true }));
  await expect(window.getByRole("alert")).toContainText("is already in this project");
  await where.press("Escape");
  await expect(line(page, "drafts/figures copy.zeff")).toBeVisible();

  // Delete asks first, in the row: Keep keeps, Delete deletes.
  await rightPress(line(page, "drafts/figures copy.zeff"), mouseWorks);
  await press(item(page, "drafts/figures copy.zeff", "Delete"));
  const asked = window.getByRole("group", { name: "Delete figures copy.zeff?" });
  await expect(asked).toContainText("It goes to Recently deleted for 30 days.");
  await expect(asked.getByRole("button", { name: "Keep" })).toBeFocused();
  await expect(line(page, "drafts/figures copy.zeff")).toBeVisible();
  await press(asked.getByRole("button", { name: "Keep" }));
  await expect(asked).toHaveCount(0);
  await expect(line(page, "drafts/figures copy.zeff")).toBeVisible();
  await rightPress(line(page, "drafts/figures copy.zeff"), mouseWorks);
  await press(item(page, "drafts/figures copy.zeff", "Delete"));
  await press(asked.getByRole("button", { name: "Delete" }));
  await expect(line(page, "drafts/figures copy.zeff")).toHaveCount(0);

  // Save a copy: the file, to the computer.
  await rightPress(line(page, "drafts/figures.zeff"), mouseWorks);
  const [saved] = await Promise.all([
    page.waitForEvent("download"),
    press(item(page, "drafts/figures.zeff", "Save a copy")),
  ]);
  expect(saved.suggestedFilename()).toBe("figures.zeff");

  // What is made in a folder, from its menu: named in the row, in that folder.
  await rightPress(line(page, "drafts"), mouseWorks);
  await press(item(page, "drafts", "New folder"));
  const inner = window.getByRole("textbox", { name: "The name of the new folder" });
  await inner.fill("old");
  await inner.press("Enter");
  await expect(line(page, "drafts/old")).toBeVisible();

  // Open: the file in its place, and the window closed.
  await rightPress(line(page, "drafts/figures.zeff"), mouseWorks);
  await press(item(page, "drafts/figures.zeff", "Open"));
  await expect(window).toHaveCount(0);
  await expect(shownFile(page)).toHaveText("figures.zeff saved");
});

test("the row the keyboard is on answers F2, Delete, ⌘D, ⌘C and ⌘V, and Return opens it; in the field those keys are the field's own", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const window = await openFiles(page, press);
  await folder(page, press, "drafts");
  const newName = window.getByRole("textbox", { name: /^The new name of / });
  const question = window.getByRole("group", { name: /^Delete / });

  // In the field the keys of a row do nothing to a file: they are the field's.
  await find(page).focus();
  await page.keyboard.press("F2");
  await page.keyboard.press("Delete");
  await page.keyboard.press("ControlOrMeta+d");
  await expect(newName).toHaveCount(0);
  await expect(question).toHaveCount(0);
  await expect(line(page, "scripts/instruments copy.zeff")).toHaveCount(0);

  // ↓ puts the keyboard on a row; ↑ from the first row puts it back in the field.
  await page.keyboard.press("ArrowDown");
  await expect(row(page, "scripts/main.zeff")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(row(page, "scripts/instruments.zeff")).toBeFocused();
  // (A folder is a row as any other.)
  await page.keyboard.press("ArrowUp");
  await expect(row(page, "scripts")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(find(page)).toBeFocused();

  // ⌘V with nothing copied says so, and nothing is made.
  await row(page, "drafts").focus();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(window.getByRole("alert")).toHaveText(
    "Nothing is copied yet. Copy a file or a folder first.",
  );

  // F2 renames, in the row; the keyboard is on a row again when the name is given.
  await row(page, "scripts/plots.zeff").focus();
  await page.keyboard.press("F2");
  await expect(window.getByRole("textbox", { name: "The new name of plots.zeff" })).toBeFocused();
  await page.keyboard.type("figures");
  await page.keyboard.press("Enter");
  await expect(line(page, "scripts/figures.zeff")).toBeVisible();
  await expect(window.locator("#files-list .row:focus")).toHaveCount(1);

  // ⌘D duplicates.
  await row(page, "scripts/figures.zeff").focus();
  await page.keyboard.press("ControlOrMeta+d");
  await expect(line(page, "scripts/figures copy.zeff")).toBeVisible();

  // Delete asks first: the question in the row, the keyboard on Keep, the file still there.
  await row(page, "scripts/figures copy.zeff").focus();
  await page.keyboard.press("Delete");
  const asked = window.getByRole("group", { name: "Delete figures copy.zeff?" });
  await expect(asked.getByRole("button", { name: "Keep" })).toBeFocused();
  await expect(line(page, "scripts/figures copy.zeff")).toBeVisible();
  // Return on Keep keeps it, and the keyboard is on its row again.
  await page.keyboard.press("Enter");
  await expect(asked).toHaveCount(0);
  await expect(row(page, "scripts/figures copy.zeff")).toBeFocused();
  // On a Mac, whose keyboard has no Delete key of its own, ⌘⌫ asks the same.
  if (mac) {
    await page.keyboard.press("Meta+Backspace");
    await expect(asked.getByRole("button", { name: "Keep" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(asked).toHaveCount(0);
    await row(page, "scripts/figures copy.zeff").focus();
  }
  // Delete again, and the answer that deletes.
  // (Safari's Tab key passes buttons over unless ⌥ is held, so the keyboard is put on it.)
  await page.keyboard.press("Delete");
  await expect(asked.getByRole("button", { name: "Keep" })).toBeFocused();
  await asked.getByRole("button", { name: "Delete" }).focus();
  await page.keyboard.press("Enter");
  await expect(line(page, "scripts/figures copy.zeff")).toHaveCount(0);

  // ⌘C copies, said at the window's foot; ⌘V on a folder pastes into it, on a file into the
  // folder the file is in.
  await row(page, "scripts/figures.zeff").focus();
  await page.keyboard.press("ControlOrMeta+c");
  await expect(copied(page)).toHaveText("figures.zeff is copied");
  await row(page, "drafts").focus();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(line(page, "drafts/figures.zeff")).toBeVisible();
  await row(page, "zeff.toml").focus();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(line(page, "figures.zeff")).toBeVisible();
  // Where the name is taken the copy has "copy" in its name.
  await row(page, "scripts/main.zeff").focus();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(line(page, "scripts/figures copy.zeff")).toBeVisible();
  // A folder is copied with all it holds.
  await row(page, "drafts").focus();
  await page.keyboard.press("ControlOrMeta+c");
  await expect(copied(page)).toHaveText("drafts is copied");
  await row(page, "scripts").focus();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(line(page, "scripts/drafts/figures.zeff")).toBeVisible();
  // And not into itself: said, and nothing made.
  await row(page, "drafts").focus();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(window.getByRole("alert")).toHaveText(
    "`drafts` is not copied into itself. Choose another folder.",
  );

  // What the engine and Zemp open by name is not renamed or deleted: the key says why.
  await row(page, "zeff.toml").focus();
  await page.keyboard.press("F2");
  await expect(window.getByRole("alert")).toHaveText(
    "`zeff.toml` is not renamed or moved: without it this is no project.",
  );
  await expect(newName).toHaveCount(0);
  await page.keyboard.press("Delete");
  await expect(window.getByRole("alert")).toHaveText(
    "`zeff.toml` is not deleted: without it this is no project.",
  );
  await expect(question).toHaveCount(0);
  await row(page, "scripts").focus();
  await page.keyboard.press("Delete");
  await expect(window.getByRole("alert")).toHaveText(
    "`scripts` is not deleted: the engine and Zemp open it by this name.",
  );
  await row(page, "scripts/main.zeff").focus();
  await page.keyboard.press("F2");
  await expect(window.getByRole("alert")).toHaveText(
    "`scripts/main.zeff` is not renamed or moved: the engine and Zemp open it by this name.",
  );
  await expect(line(page, "zeff.toml")).toBeVisible();
  await expect(line(page, "scripts/main.zeff")).toBeVisible();

  // A letter typed on a row is typed in the field, and finds a file.
  await row(page, "scripts/main.zeff").focus();
  await page.keyboard.type("instr");
  await expect(find(page)).toBeFocused();
  await expect(find(page)).toHaveValue("instr");
  await expect(window.locator("#files-list .row.file .name")).toHaveText(["instruments.zeff"]);
  // ↓ onto its row, and Return opens it.
  await page.keyboard.press("ArrowDown");
  await expect(row(page, "scripts/instruments.zeff")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(window).toHaveCount(0);
  await expect(shownFile(page)).toHaveText("instruments.zeff saved");
});

test("New paper makes a paper with its settings file and opens it in Paper; New text file makes a text file and opens it in Script", async ({
  page,
  press,
  mouseWorks,
}) => {
  await scratch(page, press);
  const window = await openFiles(page, press);
  const foot = window.locator("footer");
  await expect(foot.getByRole("button")).toHaveText([
    "New script",
    "New paper",
    "New text file",
    "New folder",
    "Add files",
    "Recently deleted",
  ]);

  // A paper, named in a row of the window: `.typ` is added, and it opens in Paper.
  await press(foot.getByRole("button", { name: "New paper", exact: true }));
  const paper = window.getByRole("textbox", { name: "The name of the new paper" });
  await expect(paper).toBeFocused();
  await expect(paper).toHaveAttribute("placeholder", "name.typ");
  await paper.fill("study");
  await paper.press("Enter");
  await expect(window).toHaveCount(0);
  await expect(places(page).getByRole("button", { name: "Paper", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(shownFile(page)).toHaveText("study.typ saved");
  // Its settings file is beside it, in the folder of papers.
  await openFiles(page, press);
  await expect(line(page, "paper/study.typ")).toBeVisible();
  await expect(line(page, "paper/study.yml")).toBeVisible();
  // The folder of papers has New paper in its menu, and no other folder has.
  await rightPress(line(page, "paper"), mouseWorks);
  await expect(menu(page, "paper").getByRole("menuitem").first()).toHaveText("New script");
  await expect(item(page, "paper", "New paper")).toBeVisible();
  await page.keyboard.press("Escape");
  await rightPress(line(page, "scripts"), mouseWorks);
  await expect(item(page, "scripts", "New paper")).toHaveCount(0);
  await page.keyboard.press("Escape");
  // A name taken is refused in the row, and nothing is made.
  await rightPress(line(page, "paper"), mouseWorks);
  await press(item(page, "paper", "New paper"));
  await paper.fill("study");
  await paper.press("Enter");
  await expect(window.getByRole("alert")).toContainText("is already in this project");
  await paper.press("Escape");
  await expect(paper).toHaveCount(0);

  // A text file: `.txt` where the name has no ending, made at the project's top, opened in
  // Script to be written in.
  await press(foot.getByRole("button", { name: "New text file", exact: true }));
  const text = window.getByRole("textbox", { name: "The name of the new text file" });
  await expect(text).toBeFocused();
  await expect(text).toHaveAttribute("placeholder", "name.txt");
  // (Another ending is refused, in a sentence.)
  await text.fill("table.csv");
  await text.press("Enter");
  await expect(window.getByRole("alert")).toHaveText(
    "A text file ends in `.txt` or `.md`. Choose such a name, or leave the ending out.",
  );
  await text.fill("README");
  await text.press("Enter");
  await expect(window).toHaveCount(0);
  await expect(places(page).getByRole("button", { name: "Script", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(shownFile(page)).toHaveText("README.txt saved");
  await page.locator(".cm-content").click();
  await page.keyboard.type("What this project is.");
  await expect(page.locator(".cm-content")).toHaveText("What this project is.");
  // In a folder, from the folder's menu, with `.md` kept.
  await openFiles(page, press);
  await expect(line(page, "README.txt")).toBeVisible();
  await rightPress(line(page, "scripts"), mouseWorks);
  await press(item(page, "scripts", "New text file"));
  await text.fill("notes.md");
  await text.press("Enter");
  await expect(shownFile(page)).toHaveText("notes.md saved");
  await openFiles(page, press);
  await expect(line(page, "scripts/notes.md")).toBeVisible();
});

test("Open shows a file in its place: a script and a text in Script, a paper in Paper, a picture in Plots; what is none of them is not opened, and says why", async ({
  page,
  press,
  mouseWorks,
}) => {
  await scratch(page, press);
  const window = await openFiles(page, press);
  // A picture in two kinds, a data file that is text, and a file that is neither.
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  const choosing = page.waitForEvent("filechooser");
  await press(window.locator("footer").getByRole("button", { name: "Add files", exact: true }));
  await (
    await choosing
  ).setFiles([
    { name: "dot.png", mimeType: "image/png", buffer: png },
    {
      name: "bar.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#246"/></svg>',
      ),
    },
    { name: "pay.csv", mimeType: "text/csv", buffer: Buffer.from("id,wage\n1,23.5\n") },
    {
      name: "blob.bin",
      mimeType: "application/octet-stream",
      buffer: Buffer.from([0, 1, 2, 255, 254, 0, 7]),
    },
  ]);
  await expect(line(page, "data/blob.bin")).toBeVisible();
  // The delimited file among them opens the import preview (release 0.5, step 19), which is left.
  await cancelPreview(page, press);
  const picture = page.getByTestId("picture");
  const plotsPlace = places(page).getByRole("button", { name: "Plots", exact: true });

  // A picture: in the Plots place, as it is, with its path and its size.
  await rightPress(line(page, "data/dot.png"), mouseWorks);
  await press(item(page, "data/dot.png", "Open"));
  await expect(window).toHaveCount(0);
  await expect(plotsPlace).toHaveAttribute("aria-current", "page");
  await expect(picture.getByTestId("picture-path")).toHaveText("data/dot.png");
  const drawn = picture.getByRole("img", { name: "The picture data/dot.png" });
  await expect(drawn).toBeVisible();
  await expect(picture).toContainText("a file of the project, 1 × 1 pixels");
  expect(await drawn.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBe(1);
  // Back to the plots: the place shows the plots of the runs again.
  await press(picture.getByRole("button", { name: "Back to the plots" }));
  await expect(picture).toHaveCount(0);
  await expect(page.getByTestId("plots")).toBeVisible();

  // An SVG is a picture too: a press on its row opens it, as Open does.
  await openFiles(page, press);
  await press(row(page, "data/bar.svg"));
  await expect(picture.getByTestId("picture-path")).toHaveText("data/bar.svg");
  await expect(picture).toContainText("120 × 80 pixels");
  // Another place, and Plots again: the plots, not the file.
  await press(places(page).getByRole("button", { name: "Script", exact: true }));
  await press(plotsPlace);
  await expect(page.getByTestId("plots")).toBeVisible();
  await expect(picture).toHaveCount(0);

  // A delimited data file opens in the import preview (release 0.5, step 19), which shows
  // the statement that reads it; its own text is read in Script, by Open as text there.
  await openFiles(page, press);
  await rightPress(line(page, "data/pay.csv"), mouseWorks);
  await press(item(page, "data/pay.csv", "Open"));
  await expect(importPreview(page)).toBeVisible();
  await expect(page.getByTestId("import-statement")).toHaveText('let pay = import("data/pay.csv")');
  await press(importPreview(page).getByRole("button", { name: "Open as text", exact: true }));
  await expect(importPreview(page)).toHaveCount(0);
  await expect(shownFile(page)).toHaveText("pay.csv read only");
  await expect(page.locator(".cm-content")).toContainText("id,wage");

  // A script in Script, by Return on its row.
  await openFiles(page, press);
  await row(page, "scripts/plots.zeff").focus();
  await page.keyboard.press("Enter");
  await expect(shownFile(page)).toHaveText("plots.zeff saved");

  // What is not text, a paper or a picture is not opened: its row is no button, Open is
  // greyed in its menu and says why, and Return on its row opens nothing.
  await openFiles(page, press);
  await expect(window.getByRole("button", { name: /^blob\.bin/ })).toHaveCount(0);
  await rightPress(line(page, "data/blob.bin"), mouseWorks);
  await expect(item(page, "data/blob.bin", "Open")).toBeDisabled();
  await expect(item(page, "data/blob.bin", "Open")).toHaveAttribute(
    "title",
    "Not text, a paper or a picture, so it is not opened. A script reads data with import",
  );
  // (The keyboard begins on the first item that can be chosen.)
  await expect(item(page, "data/blob.bin", "Rename")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(row(page, "data/blob.bin")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(window).toBeVisible();
  // Its own keys still answer: F2 renames it.
  await page.keyboard.press("F2");
  const name = window.getByRole("textbox", { name: "The new name of blob.bin" });
  await name.fill("raw.bin");
  await name.press("Enter");
  await expect(line(page, "data/raw.bin")).toBeVisible();

  // A paper opens in Paper.
  await press(window.locator("footer").getByRole("button", { name: "New paper", exact: true }));
  const paper = window.getByRole("textbox", { name: "The name of the new paper" });
  await paper.fill("study");
  await paper.press("Enter");
  await press(places(page).getByRole("button", { name: "Script", exact: true }));
  await openFiles(page, press);
  await rightPress(line(page, "paper/study.typ"), mouseWorks);
  await press(item(page, "paper/study.typ", "Open"));
  await expect(places(page).getByRole("button", { name: "Paper", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(shownFile(page)).toHaveText("study.typ saved");
});

test("in the list beside Files a right-click on a file or a folder opens its menu, and the item the keyboard is on answers the keys of a row", async ({
  page,
  press,
  mouseWorks,
}) => {
  await scratch(page, press);
  const window = filesWindow(page);
  const file = (name: string) => beside(page).getByRole("menuitem", { name, exact: true });

  // A right-click on a file: its menu, over the list, the keyboard on its first item.
  await filesList(page, press);
  await rightPress(file("plots.zeff"), mouseWorks);
  const plots = menu(page, "scripts/plots.zeff");
  await expect(plots.getByRole("menuitem")).toHaveText(FILE);
  await expect(plots.getByRole("menuitem").first()).toBeFocused();
  const box = (await plots.boundingBox())!;
  const screen = page.viewportSize()!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(screen.height);
  expect(box.x + box.width).toBeLessThanOrEqual(screen.width);
  // Escape goes back to the file's item, the lists still open.
  await page.keyboard.press("Escape");
  await expect(plots).toHaveCount(0);
  await expect(file("plots.zeff")).toBeFocused();
  // Rename: the window of all the files opens on the file's row, which asks the name.
  await rightPress(file("plots.zeff"), mouseWorks);
  await press(item(page, "scripts/plots.zeff", "Rename"));
  await expect(list(page)).toHaveCount(0);
  const name = window.getByRole("textbox", { name: "The new name of plots.zeff" });
  await expect(name).toBeFocused();
  await name.fill("figures.zeff");
  await name.press("Enter");
  await expect(line(page, "scripts/figures.zeff")).toBeVisible();
  await closeFiles(page, press);

  // A folder: what is made in it. New folder is named in the window, in that folder.
  await filesList(page, press);
  await rightPress(file("scripts"), mouseWorks);
  await expect(menu(page, "scripts").getByRole("menuitem")).toHaveText([
    "New script",
    "New text file",
    "New folder",
    "Add files",
    "Duplicate",
    "Copy",
    "Save as a zip",
  ]);
  await press(item(page, "scripts", "New folder"));
  const made = window.getByRole("textbox", { name: "The name of the new folder" });
  await expect(made).toBeFocused();
  await made.fill("old");
  await made.press("Enter");
  await expect(line(page, "scripts/old")).toBeVisible();
  await closeFiles(page, press);

  // Open, from the menu: the file in its place.
  await filesList(page, press);
  await rightPress(file("instruments.zeff"), mouseWorks);
  await press(item(page, "scripts/instruments.zeff", "Open"));
  await expect(list(page)).toHaveCount(0);
  await expect(shownFile(page)).toHaveText("instruments.zeff saved");

  // The keys, on the item the keyboard is on. ⌘D duplicates, and the lists close.
  await filesList(page, press);
  await file("figures.zeff").focus();
  await page.keyboard.press("ControlOrMeta+d");
  await expect(list(page)).toHaveCount(0);
  await filesList(page, press);
  await expect(file("figures copy.zeff")).toBeVisible();
  // ⌘C copies, and the lists stay for the paste; ⌘V on a folder pastes into it.
  await file("figures copy.zeff").focus();
  await page.keyboard.press("ControlOrMeta+c");
  await expect(beside(page)).toBeVisible();
  await file("old").focus();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(list(page)).toHaveCount(0);
  await openFiles(page, press);
  await expect(line(page, "scripts/old/figures copy.zeff")).toBeVisible();
  await expect(copied(page)).toHaveText("figures copy.zeff is copied");
  await closeFiles(page, press);
  // F2: the window opens on the row, which asks the name. (Two files have the name now, in
  // two folders: the one in scripts is meant.)
  const inScripts = () => beside(page).locator('[data-key="scripts/figures copy.zeff"]');
  await filesList(page, press);
  await inScripts().focus();
  await page.keyboard.press("F2");
  await expect(list(page)).toHaveCount(0);
  await expect(
    window.getByRole("textbox", { name: "The new name of figures copy.zeff" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await closeFiles(page, press);
  // Delete: the window opens on the row, which asks first; the file is there until answered.
  await filesList(page, press);
  await inScripts().focus();
  await page.keyboard.press("Delete");
  const asked = window.getByRole("group", { name: "Delete figures copy.zeff?" });
  await expect(asked.getByRole("button", { name: "Keep" })).toBeFocused();
  await expect(line(page, "scripts/figures copy.zeff")).toBeVisible();
  await press(asked.getByRole("button", { name: "Delete" }));
  await expect(line(page, "scripts/figures copy.zeff")).toHaveCount(0);
  await closeFiles(page, press);
  // What is protected says why, in the window, and is left as it is.
  await filesList(page, press);
  await file("zeff.toml").focus();
  await page.keyboard.press("Delete");
  await expect(window.getByRole("alert")).toHaveText(
    "`zeff.toml` is not deleted: without it this is no project.",
  );
  await expect(window.getByRole("group", { name: /^Delete / })).toHaveCount(0);
  await expect(line(page, "zeff.toml")).toBeVisible();
  // Return on a file's item opens it, as a press does.
  await closeFiles(page, press);
  await filesList(page, press);
  await file("main.zeff").focus();
  await page.keyboard.press("Enter");
  await expect(shownFile(page)).toHaveText("main.zeff saved");
});

test("at 1,024 by 768 a right-click menu is inside the window wherever the pointer is, and every item of it is to be pressed", async ({
  page,
  press,
  mouseWorks,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await scratch(page, press);
  const window = await openFiles(page, press);
  await folder(page, press, "drafts");
  const inside = async (what: Locator) => {
    const box = (await what.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1024);
    expect(box.y + box.height).toBeLessThanOrEqual(768);
  };
  // At the right end of a row, and on the lowest row.
  for (const path of ["drafts", "zeff.toml", "scripts/plots.zeff"]) {
    const width = (await line(page, path).boundingBox())!.width;
    await rightPress(line(page, path), mouseWorks, { x: Math.round(width) - 40, y: 14 });
    await expect(menu(page, path)).toBeVisible();
    await inside(menu(page, path));
    for (const one of await menu(page, path).getByRole("menuitem").all()) await inside(one);
    await page.keyboard.press("Escape");
  }
  // The foot of the window holds its five buttons on one line, none cut.
  const foot = window.locator("footer");
  const tops = await foot
    .getByRole("button")
    .evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  for (const one of await foot.getByRole("button").all()) {
    expect(await one.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  }
});
