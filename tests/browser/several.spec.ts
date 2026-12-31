// Dragging, and several rows at once (release 0.4.1, step 8; open decision #394, points 4
// and 6), in the window of all the files: a file or a folder dragged onto a folder moves
// there; files dragged from the computer onto a folder are added there; a ⇧-click and a
// ⌘-click choose several rows, which are moved together, all or none, and deleted together
// after one question that counts them.
import type { Locator, Page } from "@playwright/test";
import {
  cancelPreview,
  expect,
  filesWindow,
  importPreview,
  openFiles,
  test,
  ownProject,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

const line = (page: Page, path: string) => filesWindow(page).locator(`[data-row="${path}"]`);
const row = (page: Page, path: string) => line(page, path).locator(".row");
const bar = (page: Page) => filesWindow(page).getByTestId("several");
const chosen = (page: Page) => filesWindow(page).locator("#files-list .row[data-chosen] .name");
/** Whether the tests' browser is on a Mac, where the key for commands is ⌘. */
const mac = process.platform === "darwin";

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** A folder made at the project's top, from the foot of the window. */
async function folder(page: Page, press: Press, name: string): Promise<void> {
  await press(filesWindow(page).locator("footer").getByRole("button", { name: "New folder" }));
  const field = filesWindow(page).getByRole("textbox", { name: "The name of the new folder" });
  await field.fill(name);
  await field.press("Enter");
  await expect(line(page, name)).toBeVisible();
}

/**
 * A press with ⇧, or with the key for commands, held. Where the mouse of the tests' browser
 * does not land, the click such a press sends is sent in its place.
 */
async function pressWith(
  target: Locator,
  mouseWorks: boolean,
  key: "Shift" | "Command",
): Promise<void> {
  if (mouseWorks) {
    await target.click({ modifiers: [key === "Shift" ? "Shift" : "ControlOrMeta"] });
  } else {
    await target.dispatchEvent(
      "click",
      key === "Shift" ? { shiftKey: true } : mac ? { metaKey: true } : { ctrlKey: true },
    );
  }
}

/**
 * A row dragged onto another: the events a drag sends, with what the row gives the drag to
 * carry. `drop: false` drags over and lets go elsewhere.
 */
async function drag(page: Page, from: Locator, to: Locator, drop = true): Promise<void> {
  const carried = await page.evaluateHandle(() => new DataTransfer());
  await from.dispatchEvent("dragstart", { dataTransfer: carried });
  await to.dispatchEvent("dragover", { dataTransfer: carried });
  if (drop) await to.dispatchEvent("drop", { dataTransfer: carried });
  else await from.dispatchEvent("dragend", { dataTransfer: carried });
}

/** Files of the computer dropped on a folder's row. */
async function dropFiles(
  page: Page,
  onto: Locator,
  files: { name: string; text: string }[],
): Promise<void> {
  const carried = await page.evaluateHandle((given) => {
    const data = new DataTransfer();
    for (const one of given) data.items.add(new File([one.text], one.name, { type: "text/csv" }));
    return data;
  }, files);
  await onto.dispatchEvent("dragover", { dataTransfer: carried });
  await onto.dispatchEvent("drop", { dataTransfer: carried });
}

test("a file or a folder dragged onto a folder moves there, and files dragged from the computer onto a folder are added there", async ({
  page,
  press,
  mouseWorks,
  browserName,
}) => {
  await scratch(page, press);
  const window = await openFiles(page, press);
  await folder(page, press, "drafts");
  await folder(page, press, "old");

  // What the engine and Zemp open by name is not dragged; every other row is.
  for (const fixed of ["zeff.toml", "scripts", "scripts/main.zeff"]) {
    await expect(line(page, fixed), fixed).toHaveAttribute("draggable", "false");
  }
  for (const free of ["scripts/plots.zeff", "drafts"]) {
    await expect(line(page, free), free).toHaveAttribute("draggable", "true");
  }

  // A file over a folder: the folder is marked as the place it would go; let go elsewhere,
  // nothing is moved.
  await drag(page, line(page, "scripts/plots.zeff"), line(page, "drafts"), false);
  await expect(line(page, "drafts")).not.toHaveAttribute("data-drop");
  await expect(line(page, "scripts/plots.zeff")).toBeVisible();
  // Dropped on the folder, it moves there, and the folder is unfolded to show it.
  await drag(page, line(page, "scripts/plots.zeff"), line(page, "drafts"));
  await expect(line(page, "drafts/plots.zeff")).toBeVisible();
  await expect(line(page, "scripts/plots.zeff")).toHaveCount(0);
  await expect(window).toBeVisible();

  // A folder, with all it holds.
  await drag(page, line(page, "drafts"), line(page, "old"));
  await expect(line(page, "old/drafts/plots.zeff")).toBeVisible();
  await expect(line(page, "drafts")).toHaveCount(0);
  // Not into itself, nor into what lies in it: the folder does not take the drag.
  await drag(page, line(page, "old"), line(page, "old/drafts"));
  await expect(line(page, "old/drafts")).not.toHaveAttribute("data-drop");
  await expect(line(page, "old/drafts/plots.zeff")).toBeVisible();
  await expect(line(page, "old/drafts/old")).toHaveCount(0);
  // Nor onto the folder it is in already.
  await drag(page, line(page, "old/drafts"), line(page, "old"));
  await expect(line(page, "old/drafts/plots.zeff")).toBeVisible();
  await expect(window.getByRole("alert")).toHaveCount(0);

  // Where the folder has a file of that name, the move is refused in a sentence, and both
  // files are where they were.
  await row(page, "old/drafts/plots.zeff").focus();
  await page.keyboard.press("ControlOrMeta+c");
  await row(page, "scripts").focus();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(line(page, "scripts/plots.zeff")).toBeVisible();
  await drag(page, line(page, "scripts/plots.zeff"), line(page, "old/drafts"));
  await expect(window.getByRole("alert")).toHaveText(
    "`old/drafts/plots.zeff` is already in this project. Rename one of the two first.",
  );
  await expect(line(page, "scripts/plots.zeff")).toBeVisible();
  await expect(line(page, "old/drafts/plots.zeff")).toBeVisible();

  // Files from the computer, dropped on a folder: added there, under their own names.
  await dropFiles(page, line(page, "old"), [
    { name: "extra.csv", text: "id,wage\n1,23.5\n" },
    { name: "more.csv", text: "id,wage\n2,19.0\n" },
  ]);
  await expect(line(page, "old/extra.csv")).toBeVisible();
  await expect(line(page, "old/more.csv")).toBeVisible();
  // Data files dropped open the import preview (release 0.5, step 19), on the first of them.
  await expect(importPreview(page)).toHaveAccessibleName("Import extra.csv");
  await expect(page.getByTestId("import-statement")).toHaveText(
    'let extra = import("old/extra.csv")',
  );
  await cancelPreview(page, press);
  // On a folder that is folded: it unfolds to show what came.
  await press(row(page, "scripts"));
  await expect(line(page, "scripts/main.zeff")).toHaveCount(0);
  await dropFiles(page, line(page, "scripts"), [{ name: "notes.csv", text: "a\n1\n" }]);
  await expect(line(page, "scripts/notes.csv")).toBeVisible();
  await cancelPreview(page, press);
  // A second of that name is refused in a sentence, and the first is kept.
  await dropFiles(page, line(page, "scripts"), [{ name: "NOTES.csv", text: "b\n2\n" }]);
  await expect(window.getByRole("alert")).toContainText("differs from that name only in capitals");
  await expect(line(page, "scripts/NOTES.csv")).toHaveCount(0);
  // Dropped beside the folders, a file is not opened in the app's place: the window stays.
  const beside = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File(["x"], "stray.csv", { type: "text/csv" }));
    return data;
  });
  const list = window.locator("#files-list");
  expect(
    await list.evaluate((node, data) => {
      const sent = new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true });
      node.dispatchEvent(sent);
      return sent.defaultPrevented;
    }, beside),
  ).toBe(true);
  await expect(window).toBeVisible();
  await expect(line(page, "stray.csv")).toHaveCount(0);

  // With the mouse itself, in the browser whose test mouse drags: a file onto a folder.
  if (mouseWorks && browserName === "chromium") {
    await row(page, "old/more.csv").dragTo(line(page, "old/drafts"));
    await expect(line(page, "old/drafts/more.csv")).toBeVisible();
    await expect(line(page, "old/more.csv")).toHaveCount(0);
  }
});

test("a ⇧-click and a ⌘-click choose several rows, which are moved together, all or none, and dragged together", async ({
  page,
  press,
  mouseWorks,
}) => {
  await scratch(page, press);
  const window = await openFiles(page, press);
  await folder(page, press, "drafts");
  await folder(page, press, "old");

  // A ⌘-click chooses a row and does not open it; one row chosen has no bar yet.
  await pressWith(row(page, "scripts/instruments.zeff"), mouseWorks, "Command");
  await expect(window).toBeVisible();
  await expect(chosen(page)).toHaveText(["instruments.zeff"]);
  await expect(bar(page)).toHaveCount(0);
  // A second: the bar counts them, and has what is done with them all.
  await pressWith(row(page, "scripts/plots.zeff"), mouseWorks, "Command");
  await expect(chosen(page)).toHaveText(["instruments.zeff", "plots.zeff"]);
  await expect(bar(page).getByRole("status")).toHaveText("2 chosen");
  await expect(bar(page).getByRole("button")).toHaveText(["Move to", "Delete", "Clear"]);
  // A chosen row says so to a screen reader.
  await expect(row(page, "scripts/plots.zeff")).toHaveAccessibleName(/, chosen$/);
  await expect(row(page, "scripts/main.zeff")).not.toHaveAccessibleName(/chosen/);
  // A ⌘-click on a chosen row takes it out.
  await pressWith(row(page, "scripts/plots.zeff"), mouseWorks, "Command");
  await expect(chosen(page)).toHaveText(["instruments.zeff"]);
  await expect(bar(page)).toHaveCount(0);

  // A ⇧-click chooses from the row pressed last to the row pressed now, every row between
  // among them, upwards as well as downwards.
  await pressWith(row(page, "scripts/instruments.zeff"), mouseWorks, "Shift");
  await expect(chosen(page)).toHaveText(["instruments.zeff", "main.zeff", "plots.zeff"]);
  await expect(bar(page).getByRole("status")).toHaveText("3 chosen");

  // Moved together: all or none. The main script is not moved, so none is.
  await press(bar(page).getByRole("button", { name: "Move to", exact: true }));
  const where = bar(page).getByRole("combobox", { name: "The folder to move the 3 chosen into" });
  await expect(where).toBeFocused();
  // (The folders they may go into: not the one they are all in.)
  await expect(where.getByRole("option")).toHaveText([
    "the project's own folder",
    "data",
    "drafts",
    "old",
  ]);
  await where.selectOption("drafts");
  await press(bar(page).getByRole("button", { name: "Move", exact: true }));
  await expect(window.getByRole("alert")).toHaveText(
    "`scripts/main.zeff` is not renamed or moved: the engine and Zemp open it by this name.",
  );
  await expect(line(page, "scripts/instruments.zeff")).toBeVisible();
  await expect(line(page, "scripts/plots.zeff")).toBeVisible();
  await expect(line(page, "drafts/instruments.zeff")).toHaveCount(0);
  // Escape gives the question up, and the rows stay chosen.
  await where.press("Escape");
  await expect(where).toHaveCount(0);
  await expect(window).toBeVisible();
  await expect(bar(page).getByRole("status")).toHaveText("3 chosen");
  // Without it, the two are moved, and nothing stays chosen.
  await pressWith(row(page, "scripts/main.zeff"), mouseWorks, "Command");
  await expect(bar(page).getByRole("status")).toHaveText("2 chosen");
  await press(bar(page).getByRole("button", { name: "Move to", exact: true }));
  await bar(page)
    .getByRole("combobox", { name: "The folder to move the 2 chosen into" })
    .selectOption("drafts");
  await press(bar(page).getByRole("button", { name: "Move", exact: true }));
  await expect(line(page, "drafts/instruments.zeff")).toBeVisible();
  await expect(line(page, "drafts/plots.zeff")).toBeVisible();
  await expect(line(page, "scripts/instruments.zeff")).toHaveCount(0);
  await expect(line(page, "scripts/main.zeff")).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
  await expect(chosen(page)).toHaveCount(0);

  // Dragged together: one of the chosen dragged onto a folder takes the others with it.
  await pressWith(row(page, "drafts/instruments.zeff"), mouseWorks, "Command");
  await pressWith(row(page, "drafts/plots.zeff"), mouseWorks, "Command");
  const carried = await page.evaluateHandle(() => new DataTransfer());
  await line(page, "drafts/plots.zeff").dispatchEvent("dragstart", { dataTransfer: carried });
  await line(page, "old").dispatchEvent("dragover", { dataTransfer: carried });
  await expect(line(page, "old")).toHaveAttribute("data-drop", "");
  await line(page, "old").dispatchEvent("drop", { dataTransfer: carried });
  await expect(line(page, "old/instruments.zeff")).toBeVisible();
  await expect(line(page, "old/plots.zeff")).toBeVisible();
  await expect(line(page, "drafts/plots.zeff")).toHaveCount(0);
  await expect(chosen(page)).toHaveCount(0);
  // A row that is not among the chosen is dragged alone.
  await pressWith(row(page, "old/instruments.zeff"), mouseWorks, "Command");
  await pressWith(row(page, "old/plots.zeff"), mouseWorks, "Command");
  await press(row(page, "drafts"));
  await expect(chosen(page)).toHaveCount(0);

  // A right-click on one of several chosen: what is done with them all.
  await pressWith(row(page, "old/instruments.zeff"), mouseWorks, "Command");
  await pressWith(row(page, "old/plots.zeff"), mouseWorks, "Command");
  await line(page, "old/plots.zeff").dispatchEvent("contextmenu", {
    bubbles: true,
    cancelable: true,
    button: 2,
    clientX: 400,
    clientY: 300,
  });
  const menu = page.getByRole("menu", { name: "Actions for the 2 chosen", exact: true });
  await expect(menu.getByRole("menuitem")).toHaveText(["Move to", "Delete"]);
  await press(menu.getByRole("menuitem", { name: "Move to", exact: true }));
  await expect(
    bar(page).getByRole("combobox", { name: "The folder to move the 2 chosen into" }),
  ).toBeFocused();
  await press(bar(page).getByRole("button", { name: "Cancel", exact: true }));
  // A right-click on another row opens that row's own menu, and nothing stays chosen.
  await line(page, "zeff.toml").dispatchEvent("contextmenu", {
    bubbles: true,
    cancelable: true,
    button: 2,
    clientX: 400,
    clientY: 300,
  });
  await expect(
    page.getByRole("menu", { name: "Actions for zeff.toml", exact: true }),
  ).toBeVisible();
  await expect(chosen(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
});

test("several rows are deleted together after one question that counts them; by the keyboard ⇧↓ and ⇧↑ choose, and Delete asks of them all", async ({
  page,
  press,
  mouseWorks,
}) => {
  await scratch(page, press);
  const window = await openFiles(page, press);
  await folder(page, press, "drafts");
  await folder(page, press, "old");
  // Two files in a folder, and a folder that holds nothing.
  await pressWith(row(page, "scripts/instruments.zeff"), mouseWorks, "Command");
  await pressWith(row(page, "scripts/plots.zeff"), mouseWorks, "Command");
  await press(bar(page).getByRole("button", { name: "Move to", exact: true }));
  await bar(page).getByRole("combobox").selectOption("old");
  await press(bar(page).getByRole("button", { name: "Move", exact: true }));
  await expect(line(page, "old/plots.zeff")).toBeVisible();

  // Two files and an empty folder: one question, which counts them.
  await pressWith(row(page, "old/instruments.zeff"), mouseWorks, "Command");
  await pressWith(row(page, "old/plots.zeff"), mouseWorks, "Command");
  await pressWith(row(page, "drafts"), mouseWorks, "Command");
  await expect(bar(page).getByRole("status")).toHaveText("3 chosen");
  await press(bar(page).getByRole("button", { name: "Delete", exact: true }));
  const asked = bar(page).getByRole("group", { name: "Delete the 3 chosen?" });
  await expect(asked).toContainText(
    "Delete 2 files and 1 folder, which is empty? They go to Recently deleted for 30 days.",
  );
  await expect(asked.getByRole("button", { name: "Keep" })).toBeFocused();
  // Keep keeps them all, and they stay chosen.
  await press(asked.getByRole("button", { name: "Keep" }));
  await expect(asked).toHaveCount(0);
  await expect(line(page, "old/plots.zeff")).toBeVisible();
  await expect(bar(page).getByRole("status")).toHaveText("3 chosen");
  // A folder chosen with what lies in it counts the folder, and what it holds once.
  await pressWith(row(page, "drafts"), mouseWorks, "Command");
  await pressWith(row(page, "old"), mouseWorks, "Command");
  await expect(bar(page).getByRole("status")).toHaveText("3 chosen");
  await press(bar(page).getByRole("button", { name: "Delete", exact: true }));
  await expect(asked).toContainText(
    "Delete 1 folder with the 2 files in it? It goes to Recently deleted for 30 days.",
  );
  await page.keyboard.press("Escape");
  await expect(asked).toHaveCount(0);
  await expect(window).toBeVisible();
  await press(bar(page).getByRole("button", { name: "Clear", exact: true }));
  await expect(bar(page)).toHaveCount(0);
  await expect(chosen(page)).toHaveCount(0);

  // By the keyboard: ⇧↓ chooses from the row the keyboard is on, ⇧↑ takes the last out again.
  await row(page, "old/instruments.zeff").focus();
  await page.keyboard.press("Shift+ArrowDown");
  await expect(chosen(page)).toHaveText(["instruments.zeff", "plots.zeff"]);
  await expect(row(page, "old/plots.zeff")).toBeFocused();
  await page.keyboard.press("Shift+ArrowDown");
  await expect(bar(page).getByRole("status")).toHaveText("3 chosen");
  await page.keyboard.press("Shift+ArrowUp");
  await expect(chosen(page)).toHaveText(["instruments.zeff", "plots.zeff"]);
  // Delete on one of them asks of them all, once; the answer that deletes takes them all.
  await page.keyboard.press("Delete");
  const two = bar(page).getByRole("group", { name: "Delete the 2 chosen?" });
  await expect(two).toContainText("Delete 2 files? They go to Recently deleted for 30 days.");
  await expect(two.getByRole("button", { name: "Keep" })).toBeFocused();
  await expect(line(page, "old/instruments.zeff")).toBeVisible();
  await two.getByRole("button", { name: "Delete" }).focus();
  await page.keyboard.press("Enter");
  await expect(line(page, "old/instruments.zeff")).toHaveCount(0);
  await expect(line(page, "old/plots.zeff")).toHaveCount(0);
  await expect(line(page, "old")).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
  // ↓ alone moves on, and nothing stays chosen.
  await row(page, "scripts/main.zeff").focus();
  await page.keyboard.press("Shift+ArrowDown");
  await expect(chosen(page)).toHaveCount(2);
  await page.keyboard.press("ArrowDown");
  await expect(chosen(page)).toHaveCount(0);

  // None is deleted where one of them is what the engine opens by name.
  await pressWith(row(page, "zeff.toml"), mouseWorks, "Command");
  await pressWith(row(page, "old"), mouseWorks, "Command");
  await press(bar(page).getByRole("button", { name: "Delete", exact: true }));
  await press(
    bar(page)
      .getByRole("group", { name: "Delete the 2 chosen?" })
      .getByRole("button", { name: "Delete" }),
  );
  await expect(window.getByRole("alert")).toHaveText(
    "Nothing was deleted. `zeff.toml` is not deleted: without it this is no project.",
  );
  await expect(line(page, "zeff.toml")).toBeVisible();
  await expect(line(page, "old")).toBeVisible();
});

test("where scripts name files that are moved together, one note lists every line, and the scripts are left as they are", async ({
  page,
  press,
  mouseWorks,
}) => {
  await scratch(page, press);
  const window = await openFiles(page, press);
  await folder(page, press, "old");
  // Two data files, and a script that names both.
  await dropFiles(page, line(page, "old"), [
    { name: "a.csv", text: "x\n1\n" },
    { name: "b.csv", text: "x\n2\n" },
  ]);
  await expect(line(page, "old/b.csv")).toBeVisible();
  await cancelPreview(page, press);
  await press(row(page, "scripts/main.zeff"));
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type('let a = import("old/a.csv")\nlet b = import("old/b.csv")\n');
  await expect(page.getByTestId("shown-file")).toHaveText("main.zeff saved");
  await openFiles(page, press);
  await folder(page, press, "kept");
  await pressWith(row(page, "old/a.csv"), mouseWorks, "Command");
  await pressWith(row(page, "old/b.csv"), mouseWorks, "Command");
  await press(bar(page).getByRole("button", { name: "Move to", exact: true }));
  await bar(page).getByRole("combobox").selectOption("kept");
  await press(bar(page).getByRole("button", { name: "Move", exact: true }));
  await expect(line(page, "kept/a.csv")).toBeVisible();
  await expect(line(page, "kept/b.csv")).toBeVisible();
  // The note is the one a single move gives, for both paths.
  const note = window.getByTestId("named");
  await expect(note).toContainText(
    "old/a.csv, old/b.csv are named in 2 lines of the project's scripts, which are not changed:",
  );
  await expect(note.getByRole("button", { name: /^scripts\/main\.zeff, line / })).toHaveText([
    "scripts/main.zeff, line 1",
    "scripts/main.zeff, line 2",
  ]);
  await press(note.getByRole("button", { name: "scripts/main.zeff, line 2" }));
  await expect(window).toHaveCount(0);
  await expect(page.locator(".cm-content")).toContainText('import("old/b.csv")');
});
