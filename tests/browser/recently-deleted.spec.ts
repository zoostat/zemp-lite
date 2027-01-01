// A delete undone, and Recently deleted (release 0.5, step 34; open decision #394, point 7),
// on the tests' own project: a file and a folder deleted and undone, byte for byte; what is
// deleted listed with its room, put back to its place or beside what has taken its name, and
// deleted for good; several deleted together; the 30 days, by the tests' clock; Settings'
// row and its Empty; a project exported holds nothing deleted; what cannot be kept. That a
// thing is still there after the page is loaded again is tested where projects are kept
// (`kept.spec.ts`).
import type { Download, Locator, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { readZip } from "../../src/project/zip";
import { closeFiles, expect, filesWindow, midday, openFiles, ownProject, test } from "./support";

const READY = "engine Zeff 0.11.0 ready";
const LIMITS = { whole: 50_000_000, entries: 1_000 };
// The list says at what time of today a thing was deleted.
test.use({ timezoneId: midday() });
type Press = (target: Locator) => Promise<void>;
const mac = process.platform === "darwin";

const line = (page: Page, path: string) => filesWindow(page).locator(`[data-row="${path}"]`);
const row = (page: Page, path: string) => line(page, path).locator(".row");
const more = (page: Page, path: string) =>
  filesWindow(page).getByRole("button", { name: `Actions for ${path}`, exact: true });
const menu = (page: Page, path: string) =>
  page.getByRole("menu", { name: `Actions for ${path}`, exact: true });
const foot = (page: Page, name: string) =>
  filesWindow(page).locator("footer").getByRole("button", { name, exact: true });
const note = (page: Page) => filesWindow(page).getByTestId("deleted-note");
const said = (page: Page) => filesWindow(page).getByTestId("deleted-said");
const room = (page: Page) => filesWindow(page).getByTestId("deleted-room");
/** A thing listed in Recently deleted, by the path it had. */
const was = (page: Page, path: string) => filesWindow(page).locator(`[data-deleted="${path}"]`);
const listed = (page: Page) => filesWindow(page).locator("[data-deleted] .name");

/** Every byte there is, in order: a file no reading as text leaves as it was. */
const BYTES = Array.from({ length: 256 }, (_, at) => at);
const PAY = "id,wage\n1,23.5\n2,19.25\n";

async function opened(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** Files of the computer dropped on a folder's row, each with its bytes. */
async function dropInto(
  page: Page,
  folder: string,
  files: { name: string; bytes: number[] }[],
): Promise<void> {
  const carried = await page.evaluateHandle((given) => {
    const data = new DataTransfer();
    for (const one of given) data.items.add(new File([new Uint8Array(one.bytes)], one.name));
    return data;
  }, files);
  await line(page, folder).dispatchEvent("dragover", { dataTransfer: carried });
  await line(page, folder).dispatchEvent("drop", { dataTransfer: carried });
  for (const one of files) await expect(line(page, `${folder}/${one.name}`)).toBeVisible();
}

/** A folder made at the project's top, from the foot of the window. */
async function folder(page: Page, press: Press, name: string): Promise<void> {
  await press(foot(page, "New folder"));
  const field = filesWindow(page).getByRole("textbox", { name: "The name of the new folder" });
  await field.fill(name);
  await field.press("Enter");
  await expect(line(page, name)).toBeVisible();
}

/**
 * The tests' own project with more in it: a file of every byte and a folder that holds two
 * files and an empty folder. The window of the files is left open, as a tree.
 */
async function filled(page: Page, press: Press): Promise<void> {
  await opened(page, press);
  await openFiles(page, press);
  await folder(page, press, "drafts");
  await dropInto(page, "data", [{ name: "bytes.bin", bytes: BYTES }]);
  await dropInto(page, "drafts", [
    { name: "pay.dat", bytes: [...Buffer.from(PAY)] },
    { name: "reverse.bin", bytes: [...BYTES].reverse() },
  ]);
  await press(more(page, "drafts"));
  await press(menu(page, "drafts").getByRole("menuitem", { name: "New folder" }));
  const field = filesWindow(page).getByRole("textbox", { name: "The name of the new folder" });
  await field.fill("inner");
  await field.press("Enter");
  await expect(line(page, "drafts/inner")).toBeVisible();
}

/**
 * The project as **Export project** gives it now: every file by its path with its bytes in
 * base 64, and every folder that holds nothing. The window of the files is closed for it.
 */
async function exported(page: Page, press: Press): Promise<Record<string, string>> {
  await closeFiles(page, press);
  const [download]: [Download, unknown] = await Promise.all([
    page.waitForEvent("download"),
    (async () => {
      await page.keyboard.press("ControlOrMeta+k");
      await page.getByRole("combobox", { name: "Type a command" }).fill("Project: export");
      await page.keyboard.press("Enter");
    })(),
  ]);
  const zip = await readZip(new Uint8Array(readFileSync(await download.path())), LIMITS);
  return {
    ...Object.fromEntries(zip.folders.map((path) => [`${path}/`, ""])),
    ...Object.fromEntries(
      zip.files.map((file) => [file.path, Buffer.from(file.bytes).toString("base64")]),
    ),
  };
}

/** Delete a row by its menu and the question in its row. */
async function remove(page: Page, press: Press, path: string, asks: string): Promise<void> {
  await press(more(page, path));
  await press(menu(page, path).getByRole("menuitem", { name: "Delete" }));
  const name = path.slice(path.lastIndexOf("/") + 1);
  const asked = filesWindow(page).getByRole("group", { name: `Delete ${name}?` });
  await expect(asked).toHaveText(new RegExp(`^\\s*${asks.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  await press(asked.getByRole("button", { name: "Delete", exact: true }));
  await expect(line(page, path)).toHaveCount(0);
}

test("a file and a folder deleted are undone by Undo in the note, byte for byte, and an export in between holds nothing deleted", async ({
  page,
  press,
}) => {
  await filled(page, press);
  const before = await exported(page, press);
  expect(Object.keys(before).sort()).toEqual([
    "Sandbox/data/bytes.bin",
    "Sandbox/drafts/inner/",
    "Sandbox/drafts/pay.dat",
    "Sandbox/drafts/reverse.bin",
    "Sandbox/scripts/instruments.zeff",
    "Sandbox/scripts/main.zeff",
    "Sandbox/scripts/plots.zeff",
    "Sandbox/zeff.toml",
  ]);
  expect(before["Sandbox/data/bytes.bin"]).toBe(Buffer.from(BYTES).toString("base64"));

  // A file: the question says where it goes, and the note after it has Undo.
  await openFiles(page, press);
  await remove(
    page,
    press,
    "data/bytes.bin",
    "Delete bytes.bin? It goes to Recently deleted for 30 days.",
  );
  await expect(page.getByRole("status")).toHaveText("deleted bytes.bin");
  await expect(note(page)).toHaveText(
    /^\s*bytes\.bin is in Recently deleted for 30 days\.\s*Undo\s*$/,
  );
  await press(note(page).getByRole("button", { name: "Undo", exact: true }));
  await expect(line(page, "data/bytes.bin")).toBeVisible();
  await expect(note(page)).toHaveCount(0);
  await expect(said(page)).toHaveText("data/bytes.bin was put back.");
  await expect(page.getByRole("status")).toHaveText("put back bytes.bin");
  expect(await exported(page, press)).toEqual(before);

  // A folder, with its two files and the empty folder in it.
  await openFiles(page, press);
  await remove(
    page,
    press,
    "drafts",
    "Delete drafts and the 2 files in it? It goes to Recently deleted for 30 days.",
  );
  await expect(page.getByRole("status")).toHaveText("deleted drafts and the 2 files in it");
  await expect(note(page)).toContainText("drafts is in Recently deleted for 30 days.");
  await expect(line(page, "drafts/pay.dat")).toHaveCount(0);
  await press(note(page).getByRole("button", { name: "Undo", exact: true }));
  await expect(line(page, "drafts/pay.dat")).toBeVisible();
  await expect(line(page, "drafts/inner")).toBeVisible();
  await expect(said(page)).toHaveText("drafts was put back.");
  expect(await exported(page, press)).toEqual(before);

  // Deleted, and the window closed: the note is gone with the window, the files are still
  // in Recently deleted, and a project exported now holds nothing of them.
  await openFiles(page, press);
  await remove(
    page,
    press,
    "drafts",
    "Delete drafts and the 2 files in it? It goes to Recently deleted for 30 days.",
  );
  const without = await exported(page, press);
  expect(Object.keys(without).sort()).toEqual([
    "Sandbox/data/bytes.bin",
    "Sandbox/scripts/instruments.zeff",
    "Sandbox/scripts/main.zeff",
    "Sandbox/scripts/plots.zeff",
    "Sandbox/zeff.toml",
  ]);
  await openFiles(page, press);
  await expect(note(page)).toHaveCount(0);
  await press(foot(page, "Recently deleted"));
  await expect(listed(page)).toHaveText(["drafts"]);
  await press(was(page, "drafts").getByRole("button", { name: "Put back drafts", exact: true }));
  await expect(listed(page)).toHaveCount(0);
  await expect(said(page)).toHaveText("drafts was put back.");
  expect(await exported(page, press)).toEqual(before);
});

test("Recently deleted lists what was deleted with its room, puts a file back beside what has taken its name, and deletes for good after a question", async ({
  page,
  press,
}) => {
  await filled(page, press);
  await expect(foot(page, "Recently deleted")).toHaveAttribute(
    "title",
    "Files and folders deleted in the last 30 days: none now",
  );
  await remove(
    page,
    press,
    "data/bytes.bin",
    "Delete bytes.bin? It goes to Recently deleted for 30 days.",
  );
  await remove(
    page,
    press,
    "drafts",
    "Delete drafts and the 2 files in it? It goes to Recently deleted for 30 days.",
  );
  await expect(foot(page, "Recently deleted")).toHaveAttribute(
    "title",
    "Files and folders deleted in the last 30 days: 2 now",
  );

  // The list takes the place of the files: the last deleted first, each with what it was.
  await press(foot(page, "Recently deleted"));
  const window = filesWindow(page);
  await expect(window.getByRole("heading", { level: 2 })).toHaveText("Recently deleted");
  await expect(window.getByRole("button", { name: "Back to the files" })).toBeFocused();
  await expect(room(page)).toHaveText(
    "2 files and folders, 535 bytes. Each stays for 30 days from the day it was deleted.",
  );
  await expect(listed(page)).toHaveText(["drafts", "data/bytes.bin"]);
  await expect(was(page, "drafts").locator("em")).toHaveText([
    "folder with 2 files, 279 bytes",
    /^deleted at \d{1,2}:\d\d, 30 days left$/,
  ]);
  await expect(was(page, "data/bytes.bin").locator("em")).toHaveText([
    "file, 256 bytes",
    /^deleted at \d{1,2}:\d\d, 30 days left$/,
  ]);

  // Escape closes one thing at a time: the list, then the window.
  await page.keyboard.press("Escape");
  await expect(window.getByRole("heading", { level: 2 })).toHaveText("Sandbox");
  await expect(window).toBeVisible();

  // A name taken since: another file of the name is added, and the old one is put back
  // beside it, each with its own bytes.
  await dropInto(page, "data", [{ name: "bytes.bin", bytes: [1, 2, 3] }]);
  await press(foot(page, "Recently deleted"));
  await press(was(page, "data/bytes.bin").getByRole("button", { name: "Put back data/bytes.bin" }));
  await expect(said(page)).toHaveText(
    "data/bytes.bin was put back as data/bytes restored.bin, beside what has its name now.",
  );
  await expect(page.getByRole("status")).toHaveText("put back as data/bytes restored.bin");
  await expect(listed(page)).toHaveText(["drafts"]);
  await expect(room(page)).toHaveText(
    "1 file or folder, 279 bytes. Each stays for 30 days from the day it was deleted.",
  );
  const now = await exported(page, press);
  expect(now["Sandbox/data/bytes.bin"]).toBe(Buffer.from([1, 2, 3]).toString("base64"));
  expect(now["Sandbox/data/bytes restored.bin"]).toBe(Buffer.from(BYTES).toString("base64"));

  // Delete for good asks once, in the row, and the safe answer has the keyboard.
  await openFiles(page, press);
  await press(foot(page, "Recently deleted"));
  await press(was(page, "drafts").getByRole("button", { name: "Delete drafts for good" }));
  const asked = window.getByRole("group", { name: "Delete drafts for good?" });
  await expect(asked).toContainText("Delete drafts for good? It cannot be brought back.");
  await expect(asked.getByRole("button")).toHaveText(["Delete for good", "Keep"]);
  await expect(asked.getByRole("button", { name: "Keep" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(asked).toHaveCount(0);
  await expect(listed(page)).toHaveText(["drafts"]);
  await press(was(page, "drafts").getByRole("button", { name: "Delete drafts for good" }));
  await press(asked.getByRole("button", { name: "Delete for good", exact: true }));
  await expect(listed(page)).toHaveCount(0);
  await expect(said(page)).toHaveText("drafts was deleted for good.");
  await expect(room(page)).toHaveText("Nothing is in Recently deleted.");
  // Empty is grey, and says why.
  await expect(foot(page, "Empty")).toBeDisabled();
  await expect(foot(page, "Empty")).toHaveAttribute("title", "Nothing is in Recently deleted");
  await press(window.getByRole("button", { name: "Back to the files" }));
  await expect(line(page, "drafts")).toHaveCount(0);
  await expect(line(page, "data/bytes restored.bin")).toBeVisible();
});

test("a file of the name of one just deleted is added though the deletion has not yet answered", async ({
  page,
  press,
}) => {
  await filled(page, press);
  await press(more(page, "data/bytes.bin"));
  await press(menu(page, "data/bytes.bin").getByRole("menuitem", { name: "Delete" }));
  const asked = filesWindow(page).getByRole("group", { name: "Delete bytes.bin?" });
  await expect(asked).toBeVisible();
  // The deletion asked for and, in the same moment, a file of its name dropped on the folder:
  // the deletion is still on its way when the file comes (on a slow machine a reader's own
  // hands are quick enough, as a test of the cache was on GitHub's).
  await asked.getByRole("button", { name: "Delete", exact: true }).evaluate((button) => {
    (button as HTMLButtonElement).click();
    const folder = document.querySelector('[data-row="data"]');
    if (folder === null) throw new Error("the window shows no folder data");
    const carried = new DataTransfer();
    carried.items.add(new File([new Uint8Array([1, 2, 3])], "bytes.bin"));
    for (const kind of ["dragover", "drop"]) {
      folder.dispatchEvent(
        new DragEvent(kind, { dataTransfer: carried, bubbles: true, cancelable: true }),
      );
    }
  });
  // The one deleted is in Recently deleted, and the new one stands under its name.
  await expect(note(page)).toContainText("bytes.bin is in Recently deleted for 30 days.");
  await expect(line(page, "data/bytes.bin")).toContainText("3 B");
  await expect(filesWindow(page).getByRole("alert")).toHaveCount(0);
  await press(foot(page, "Recently deleted"));
  await expect(listed(page)).toHaveText(["data/bytes.bin"]);
  await expect(was(page, "data/bytes.bin")).toContainText("file, 256 bytes");
});

test("several rows deleted together are undone together, and Empty deletes for good all that is in Recently deleted", async ({
  page,
  press,
  mouseWorks,
}) => {
  await filled(page, press);
  const before = await exported(page, press);
  await openFiles(page, press);
  const withCommand = async (target: Locator) => {
    if (mouseWorks) await target.click({ modifiers: ["ControlOrMeta"] });
    else await target.dispatchEvent("click", mac ? { metaKey: true } : { ctrlKey: true });
  };
  await withCommand(row(page, "data/bytes.bin"));
  await withCommand(row(page, "drafts"));
  await withCommand(row(page, "scripts/plots.zeff"));
  const bar = filesWindow(page).getByTestId("several");
  await press(bar.getByRole("button", { name: "Delete", exact: true }));
  await expect(bar.getByRole("group", { name: "Delete the 3 chosen?" })).toContainText(
    "Delete 2 files and 1 folder with the 2 files in it? They go to Recently deleted for 30 days.",
  );
  await press(bar.getByRole("button", { name: "Delete", exact: true }));
  await expect(page.getByRole("status")).toHaveText("deleted 3 files and folders");
  await expect(note(page)).toContainText(
    "3 files and folders are in Recently deleted for 30 days.",
  );
  for (const path of ["data/bytes.bin", "drafts", "scripts/plots.zeff"]) {
    await expect(line(page, path)).toHaveCount(0);
  }
  // Undo puts back all three.
  await press(note(page).getByRole("button", { name: "Undo", exact: true }));
  for (const path of ["data/bytes.bin", "drafts/reverse.bin", "scripts/plots.zeff"]) {
    await expect(line(page, path)).toBeVisible();
  }
  await expect(page.getByRole("status")).toHaveText("put back 3 files and folders");
  expect(await exported(page, press)).toEqual(before);

  // Two deleted one after the other: Undo is of the last, and the first stays listed.
  await openFiles(page, press);
  await remove(
    page,
    press,
    "data/bytes.bin",
    "Delete bytes.bin? It goes to Recently deleted for 30 days.",
  );
  await remove(
    page,
    press,
    "scripts/plots.zeff",
    "Delete plots.zeff? It goes to Recently deleted for 30 days.",
  );
  await press(note(page).getByRole("button", { name: "Undo", exact: true }));
  await expect(line(page, "scripts/plots.zeff")).toBeVisible();
  await expect(line(page, "data/bytes.bin")).toHaveCount(0);
  await remove(
    page,
    press,
    "drafts",
    "Delete drafts and the 2 files in it? It goes to Recently deleted for 30 days.",
  );

  // Empty asks once, counts what goes, and then nothing is listed.
  await press(foot(page, "Recently deleted"));
  await expect(listed(page)).toHaveText(["drafts", "data/bytes.bin"]);
  await press(foot(page, "Empty"));
  const asked = filesWindow(page).getByRole("group", { name: "Empty Recently deleted?" });
  await expect(asked).toContainText(
    "Delete all 2 files and folders in Recently deleted for good? They cannot be brought back.",
  );
  await expect(asked.getByRole("button", { name: "Keep" })).toBeFocused();
  await press(asked.getByRole("button", { name: "Keep" }));
  await expect(listed(page)).toHaveCount(2);
  await press(foot(page, "Empty"));
  await press(asked.getByRole("button", { name: "Empty", exact: true }));
  await expect(listed(page)).toHaveCount(0);
  await expect(said(page)).toHaveText(
    "Recently deleted was emptied: 2 files and folders deleted for good.",
  );
  const after = await exported(page, press);
  expect(Object.keys(after).sort()).toEqual([
    "Sandbox/data/",
    "Sandbox/scripts/instruments.zeff",
    "Sandbox/scripts/main.zeff",
    "Sandbox/scripts/plots.zeff",
    "Sandbox/zeff.toml",
  ]);
});

test("a thing deleted stays for 30 days by the clock, counted down in the list, and is then gone", async ({
  page,
  press,
}) => {
  await filled(page, press);
  await remove(
    page,
    press,
    "data/bytes.bin",
    "Delete bytes.bin? It goes to Recently deleted for 30 days.",
  );
  const DAY = 86_400_000;
  const deleted = await page.evaluate(() => Date.now());
  await press(foot(page, "Recently deleted"));
  await expect(was(page, "data/bytes.bin").locator("em").nth(1)).toHaveText(
    /^deleted at \d{1,2}:\d\d, 30 days left$/,
  );
  // A day later it was deleted yesterday, and has 29 days.
  await closeFiles(page, press);
  await page.clock.setFixedTime(new Date(deleted + DAY + 60_000));
  await openFiles(page, press);
  await press(foot(page, "Recently deleted"));
  await expect(was(page, "data/bytes.bin").locator("em").nth(1)).toHaveText(
    "deleted yesterday, 29 days left",
  );
  // On its last day it has one.
  await closeFiles(page, press);
  await page.clock.setFixedTime(new Date(deleted + 30 * DAY - 60_000));
  await openFiles(page, press);
  await press(foot(page, "Recently deleted"));
  await expect(was(page, "data/bytes.bin").locator("em").nth(1)).toHaveText(
    /^deleted on \d{1,2} [A-Z][a-z]{2}(?: \d{4})?, 1 day left$/,
  );
  // Thirty days after the delete it is gone.
  await closeFiles(page, press);
  await page.clock.setFixedTime(new Date(deleted + 30 * DAY + 60_000));
  await openFiles(page, press);
  await expect(foot(page, "Recently deleted")).toHaveAttribute(
    "title",
    "Files and folders deleted in the last 30 days: none now",
  );
  await press(foot(page, "Recently deleted"));
  await expect(room(page)).toHaveText("Nothing is in Recently deleted.");
  await expect(listed(page)).toHaveCount(0);
});

test("Settings says the room Recently deleted takes, and its Empty deletes it for good after a question", async ({
  page,
  press,
}) => {
  await filled(page, press);
  await closeFiles(page, press);
  const places = page.getByRole("navigation", { name: "Places" });
  await press(places.getByRole("button", { name: "Settings", exact: true }));
  const row = page.getByTestId("settings-deleted");
  const empty = page.getByTestId("empty-deleted");
  await expect(row).toHaveText("nothing");
  await expect(empty).toBeDisabled();
  await expect(empty).toHaveAttribute("title", "Nothing is in Recently deleted");

  await press(places.getByRole("button", { name: "Script", exact: true }));
  await openFiles(page, press);
  await remove(
    page,
    press,
    "data/bytes.bin",
    "Delete bytes.bin? It goes to Recently deleted for 30 days.",
  );
  await remove(
    page,
    press,
    "drafts",
    "Delete drafts and the 2 files in it? It goes to Recently deleted for 30 days.",
  );
  await closeFiles(page, press);
  await press(places.getByRole("button", { name: "Settings", exact: true }));
  await expect(row).toHaveText("2 files and folders in 1 project, 535 bytes");
  await expect(empty).toBeEnabled();
  await press(empty);
  await expect(page.getByTestId("empty-asked")).toHaveText(
    "Delete all 2 files and folders for good? They cannot be brought back.",
  );
  const section = page.locator('[data-setting="browser"]');
  await press(section.getByRole("button", { name: "Keep", exact: true }));
  await expect(page.getByTestId("empty-asked")).toHaveCount(0);
  await expect(row).toHaveText("2 files and folders in 1 project, 535 bytes");
  await press(empty);
  await press(section.getByRole("button", { name: "Empty", exact: true }));
  await expect(section).toContainText("2 files and folders were deleted for good.");
  await expect(row).toHaveText("nothing");
  // The project's own list has let them go too.
  await press(places.getByRole("button", { name: "Script", exact: true }));
  await openFiles(page, press);
  await press(foot(page, "Recently deleted"));
  await expect(room(page)).toHaveText("Nothing is in Recently deleted.");
});

test("what the engine and Zemp open by name is still not deleted, and the window fits 1,024 by 768 with the list and a question open", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await filled(page, press);
  // Their menus have no Delete, as before.
  for (const path of ["zeff.toml", "scripts", "data", "scripts/main.zeff"]) {
    await press(more(page, path));
    await expect(menu(page, path).getByRole("menuitem", { name: "Delete" })).toHaveCount(0);
    await page.keyboard.press("Escape");
  }
  await remove(
    page,
    press,
    "drafts",
    "Delete drafts and the 2 files in it? It goes to Recently deleted for 30 days.",
  );
  const window = filesWindow(page);
  const inside = async (target: Locator) => {
    const [box, outer] = [await target.boundingBox(), await window.boundingBox()];
    expect(box).not.toBeNull();
    expect(outer).not.toBeNull();
    if (box === null || outer === null) return;
    expect(box.x).toBeGreaterThanOrEqual(outer.x);
    expect(box.x + box.width).toBeLessThanOrEqual(outer.x + outer.width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(outer.y + outer.height + 0.5);
  };
  await inside(note(page).getByRole("button", { name: "Undo" }));
  await inside(foot(page, "Recently deleted"));
  await press(foot(page, "Recently deleted"));
  await inside(was(page, "drafts").getByRole("button", { name: "Delete drafts for good" }));
  await press(was(page, "drafts").getByRole("button", { name: "Delete drafts for good" }));
  await inside(window.getByRole("group", { name: "Delete drafts for good?" }));
  await page.keyboard.press("Escape");
  await press(foot(page, "Empty"));
  await inside(window.getByRole("group", { name: "Empty Recently deleted?" }));
});

test("a file that cannot be kept in Recently deleted is where it was, and may be deleted for good", async ({
  page,
  press,
  browserName,
}) => {
  // The browser's private file system is made to refuse the store. WebKit gives a test's
  // short-lived profile none, and keeps a project in memory there, where nothing refuses.
  test.skip(browserName === "webkit", "WebKit's test profile has no private file system");
  await page.addInitScript(() => {
    const find = FileSystemDirectoryHandle.prototype.getDirectoryHandle;
    FileSystemDirectoryHandle.prototype.getDirectoryHandle = async function (
      name: string,
      options?: FileSystemGetDirectoryOptions,
    ) {
      if (name === "deleted" && options?.create === true && this.name === "kept") {
        throw new DOMException("the storage is full", "QuotaExceededError");
      }
      return find.call(this, name, options);
    };
  });
  await filled(page, press);
  const before = await exported(page, press);
  await openFiles(page, press);
  await press(more(page, "data/bytes.bin"));
  await press(menu(page, "data/bytes.bin").getByRole("menuitem", { name: "Delete" }));
  const asked = filesWindow(page).getByRole("group", { name: "Delete bytes.bin?" });
  await press(asked.getByRole("button", { name: "Delete", exact: true }));
  await expect(filesWindow(page).getByRole("alert")).toHaveText(
    /^`data\/bytes\.bin` could not be kept in Recently deleted, and is where it was: .+\.$/,
  );
  await expect(line(page, "data/bytes.bin")).toBeVisible();
  // It is offered to be deleted for good; Keep leaves everything as it was.
  const instead = filesWindow(page).getByTestId("unkept");
  await expect(instead).toContainText(
    "Delete data/bytes.bin for good instead? It then cannot be brought back.",
  );
  await press(asked.getByRole("button", { name: "Keep", exact: true }));
  expect(await exported(page, press)).toEqual(before);
  await openFiles(page, press);
  await press(more(page, "data/bytes.bin"));
  await press(menu(page, "data/bytes.bin").getByRole("menuitem", { name: "Delete" }));
  await press(asked.getByRole("button", { name: "Delete", exact: true }));
  await press(instead.getByRole("button", { name: "Delete for good", exact: true }));
  await expect(line(page, "data/bytes.bin")).toHaveCount(0);
  await expect(instead).toHaveCount(0);
  await expect(note(page)).toHaveCount(0);
  await press(foot(page, "Recently deleted"));
  await expect(room(page)).toHaveText("Nothing is in Recently deleted.");
});
