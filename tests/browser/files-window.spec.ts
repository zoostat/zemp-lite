// The clean top bar, Files under Projects ▾, and the window of all the project's files
// (release 0.4.1, step 6; open decision #403, points 1 to 4): each way to the window; a file
// found by a part of its name and opened by the keys alone; the tree and the latest first;
// the list beside Files; what is made and added; the top bar in every place; 1,024 by 768.
import type { Locator, Page } from "@playwright/test";
import {
  cancelPreview,
  closeFiles,
  expect,
  filesWindow,
  midday,
  openFiles,
  ownProject,
  scriptText,
  test,
  toConsole,
  write,
  restOn,
  toldOf,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
// The window gives the time of today's changes.
test.use({ timezoneId: midday() });
type Press = (target: Locator) => Promise<void>;

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const top = (page: Page) => page.getByRole("banner");
const name = (page: Page) => page.getByRole("heading", { level: 1 }).getByRole("button");
const find = (page: Page) => filesWindow(page).getByRole("textbox", { name: "Find a file" });
/** The rows of the window that are files, as they are drawn, each by its name. */
const files = (page: Page) => filesWindow(page).locator("#files-list .row.file .name");
/** The file the arrow keys are on. */
const at = (page: Page) => filesWindow(page).locator("#files-list .row[data-at] .name");
const projects = (page: Page) => page.getByRole("button", { name: "Projects ▾" });
const list = (page: Page) => page.getByRole("menu", { name: "Projects", exact: true });
const beside = (page: Page) => page.getByRole("menu", { name: "Files", exact: true });
const shownFile = (page: Page) => page.getByTestId("shown-file");

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

test("the top bar holds Projects ▾, the project's name, the file with saved, the search and the theme, and nothing else, in every place", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const controls = top(page).locator("button, a, input, select, [role='button']");
  for (const place of ["Script", "Data", "Plots", "Paper", "Help", "Settings"]) {
    await press(places(page).getByRole("button", { name: place, exact: true }));
    await expect(controls, place).toHaveText([
      "Projects ▾",
      "Sandbox",
      "Search or run a command",
      // (The switch of the theme, a sun and a moon with no words.)
      "",
    ]);
    // No pane of the project's files, and no button for one, in any place.
    await expect(page.getByRole("region", { name: "Project", exact: true }), place).toHaveCount(0);
    await expect(
      page.getByRole("toolbar").getByRole("button", { name: "Project", exact: true }),
      place,
    ).toHaveCount(0);
  }
  // The file open stands after the name, with whether it is saved.
  await press(places(page).getByRole("button", { name: "Script", exact: true }));
  await expect(shownFile(page)).toHaveText("main.zeff saved");
  // And ⌘K has no command for the pane that is gone.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("show");
  const commands = page.getByRole("listbox", { name: "Commands" }).getByRole("option");
  await expect(commands.filter({ hasText: "Script: show Outline" })).toHaveCount(1);
  await expect(commands.filter({ hasText: /(show|hide) Project/ })).toHaveCount(0);
});

test("the window opens by the project's name, from Files of Projects ▾ and from ⌘K, and closes by Escape, by Close and by a press beside it", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const window = filesWindow(page);

  // The project's name, a button of the top bar that says what it opens, and its keys.
  await expect(name(page)).toHaveText("Sandbox");
  await expect(name(page)).toHaveAttribute("title", /^All the files of Sandbox \((⌘O|Ctrl O)\)$/);
  await press(name(page));
  await expect(window).toBeVisible();
  await expect(window).toHaveAccessibleName("All the files of Sandbox");
  await expect(window.getByRole("heading", { name: "Sandbox" })).toBeVisible();
  // The cursor is in the field, and Escape closes the window.
  await expect(find(page)).toBeFocused();
  // Every control of the window is a stop of the Tab key, and has a name a screen reader says.
  const controls = await window.locator("button, input:not([hidden])").evaluateAll((nodes) =>
    nodes.map((node) => ({
      name: (node.getAttribute("aria-label") ?? node.textContent ?? "").trim(),
      stops: (node as HTMLElement).tabIndex >= 0,
    })),
  );
  expect(controls.length).toBeGreaterThan(12);
  expect(controls.filter((one) => !one.stops || one.name === "")).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(window).toHaveCount(0);
  // Opened from the keyboard, it gives the keyboard back to where it was.
  await name(page).focus();
  await page.keyboard.press("Enter");
  await expect(find(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(window).toHaveCount(0);
  await expect(name(page)).toBeFocused();

  // Files of Projects ▾: All files, at the foot of its list, with the keys beside it.
  await press(projects(page));
  await press(list(page).getByRole("menuitem", { name: "Files", exact: true }));
  const all = beside(page).getByRole("menuitem", { name: "All files", exact: true });
  await expect(all).toHaveAttribute("data-keys", /^(⌘O|Ctrl O)$/);
  await press(all);
  await expect(window).toBeVisible();
  await expect(list(page)).toHaveCount(0);
  await press(window.getByRole("button", { name: "Close", exact: true }));
  await expect(window).toHaveCount(0);

  // Find a file, at the head of that list: the window, the cursor in its field.
  await press(projects(page));
  await press(list(page).getByRole("menuitem", { name: "Files", exact: true }));
  await press(beside(page).getByRole("menuitem", { name: "Find a file", exact: true }));
  await expect(find(page)).toBeFocused();
  // A press beside the window closes it.
  await page.mouse.click(12, 400);
  await expect(window).toHaveCount(0);

  // And the list of commands.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("all files");
  await expect(page.getByRole("option").first()).toContainText("Project: all files");
  await page.keyboard.press("Enter");
  await expect(window).toBeVisible();
  await closeFiles(page, press);
});

test("⌘O opens the window of all the files from every place, and pressed again closes it", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const window = filesWindow(page);
  const toggles = async (where: string) => {
    await page.keyboard.press("ControlOrMeta+o");
    await expect(window, where).toBeVisible();
    await expect(find(page), where).toBeFocused();
    await page.keyboard.press("ControlOrMeta+o");
    await expect(window, where).toHaveCount(0);
  };

  // From inside the script, which is left as it was: the editor takes no part of the key.
  const before = await scriptText(page);
  await page.locator(".cm-content").click();
  await toggles("the script");
  expect(await scriptText(page)).toBe(before);
  // From a field.
  await (await toConsole(page)).click();
  await toggles("the console line");
  // From each other place.
  for (const place of ["Data", "Plots", "Paper", "Help", "Settings"]) {
    await press(places(page).getByRole("button", { name: place, exact: true }));
    await toggles(place);
  }
  // It closes the list of commands as it opens, and the list of commands closes it: one window
  // at a time. So does the key of a place.
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("dialog", { name: "Commands" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+o");
  await expect(page.getByRole("dialog", { name: "Commands" })).toHaveCount(0);
  await expect(window).toBeVisible();
  await page.keyboard.press("ControlOrMeta+k");
  await expect(window).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Commands" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("ControlOrMeta+o");
  await expect(window).toBeVisible();
  await page.keyboard.press("ControlOrMeta+1");
  await expect(window).toHaveCount(0);
  await expect(places(page).getByRole("button", { name: "Script", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("a file is found by a part of its name, in any folder, the part marked, and opened by the keys alone", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const window = filesWindow(page);

  // By a part from the middle of its name; capitals are not told from small letters.
  await page.keyboard.press("ControlOrMeta+o");
  await page.keyboard.type("LOT");
  await expect(files(page)).toHaveText(["plots.zeff"]);
  await expect(window.locator("mark")).toHaveText("lot");
  // Its row says the folder it is in, and it is the one Return opens.
  await expect(window.getByRole("button", { name: /^plots\.zeff scripts / })).toBeVisible();
  await expect(at(page)).toHaveText("plots.zeff");
  await page.keyboard.press("Enter");
  await expect(window).toHaveCount(0);
  await expect(shownFile(page)).toHaveText("plots.zeff saved");

  // A part that files of two folders have: one in scripts, one at the project's top.
  await page.keyboard.press("ControlOrMeta+o");
  await page.keyboard.type("e");
  await expect(files(page)).toContainText(["zeff.toml"]);
  await expect(files(page)).toContainText(["instruments.zeff"]);
  await expect(window.locator("mark").first()).toHaveText("e");
  // A part no name has: said in a line, and Return opens nothing.
  await find(page).fill("zzz");
  await expect(window.getByRole("status")).toHaveText("No file has zzz in its name.");
  await expect(files(page)).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(window).toBeVisible();
  await find(page).fill("");

  // With nothing typed, ↓ and ↑ move over the rows of the tree, and Return opens the one they
  // are on. The keyboard is on that row, for the keys of a row (step 7).
  await press(window.getByRole("button", { name: "Tree", exact: true }));
  await find(page).focus();
  await expect(files(page)).toHaveText([
    "instruments.zeff",
    "main.zeff",
    "plots.zeff",
    "zeff.toml",
  ]);
  await expect(at(page)).toHaveText("instruments.zeff");
  await page.keyboard.press("ArrowDown");
  await expect(at(page)).toHaveText("main.zeff");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(at(page)).toHaveText("zeff.toml");
  // (The last is the last: one more ↓ stays on it.)
  await page.keyboard.press("ArrowDown");
  await expect(at(page)).toHaveText("zeff.toml");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(at(page)).toHaveText("main.zeff");
  await expect(window.locator("#files-list .row[data-at]")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(window).toHaveCount(0);
  await expect(shownFile(page)).toHaveText("main.zeff saved");
});

test("the window lists the files as a tree or the latest first, each with its size and when it changed, and the way is kept with the project", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // A project opened for the first time lists the latest first.
  await press(name(page));
  const window = filesWindow(page);
  const tree = window.getByRole("button", { name: "Tree", exact: true });
  const latest = window.getByRole("button", { name: "Latest first", exact: true });
  await expect(latest).toHaveAttribute("aria-pressed", "true");
  await expect(tree).toHaveAttribute("aria-pressed", "false");
  await expect(files(page)).toHaveCount(4);
  // Every file has its size, and the time it was written, today.
  for (const row of await window.locator("#files-list .row.file").all()) {
    await expect(row.locator(".size")).toHaveText(/^\d+(\.\d)? (B|kB)$/);
    await expect(row.locator(".when")).toHaveText(/^\d{1,2}:\d\d$/);
    await expect(row.locator(".in")).toHaveText(/^(scripts)?$/);
  }
  // No folder is a row of this list.
  await expect(window.locator("#files-list button.row[aria-expanded]")).toHaveCount(0);
  await closeFiles(page, press);

  // A file written now is the latest: it stands first.
  await write(page, "let x = 1\n");
  await expect(shownFile(page)).toHaveText("main.zeff saved");
  await press(name(page));
  await expect(files(page).first()).toHaveText("main.zeff");
  await expect(window.locator("#files-list .row.file").first().locator(".size")).toHaveText("10 B");

  // The tree: the folders, each folded and unfolded by its row, an empty one saying so.
  await press(tree);
  await expect(tree).toHaveAttribute("aria-pressed", "true");
  const scripts = window.getByRole("button", { name: "scripts", exact: true });
  await expect(scripts).toHaveAttribute("aria-expanded", "true");
  await expect(window.getByRole("button", { name: "data empty", exact: true })).toBeVisible();
  await expect(files(page)).toHaveText([
    "instruments.zeff",
    "main.zeff",
    "plots.zeff",
    "zeff.toml",
  ]);
  // The file its place shows is marked.
  await expect(window.locator("#files-list .row[data-on] .name")).toHaveText("main.zeff");
  await press(scripts);
  await expect(scripts).toHaveAttribute("aria-expanded", "false");
  await expect(files(page)).toHaveText(["zeff.toml"]);
  await press(scripts);
  await expect(files(page)).toHaveCount(4);
  await closeFiles(page, press);

  // The way chosen is kept with the project: it is there when the project is opened again.
  // (After a reload too, in a browser that keeps projects: `kept.spec.ts`.)
  await press(places(page).getByRole("button", { name: "All projects" }));
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(name(page));
  await expect(tree).toHaveAttribute("aria-pressed", "true");
  await expect(scripts).toBeVisible();
});

test("Projects ▾ opens with Files, whose list is the project's tree: a folder folds, a file pressed opens, and the keys go in and out", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(projects(page));
  await expect(list(page).getByRole("menuitem")).toHaveText([
    "Files",
    "New script",
    "New folder",
    "Add files",
    "All projects",
    "Past runs",
    "Export project",
    "Rename project",
    "Report a problem",
  ]);
  const item = list(page).getByRole("menuitem", { name: "Files", exact: true });
  await expect(item).toHaveAttribute("aria-haspopup", "menu");
  await expect(item).toHaveAttribute("aria-expanded", "false");

  // Under the pointer its list opens beside it: Find a file, the tree, All files.
  await item.hover();
  await expect(beside(page)).toBeVisible();
  await expect(item).toHaveAttribute("aria-expanded", "true");
  await expect(beside(page).getByRole("menuitem")).toHaveText([
    "Find a file",
    "data",
    "scripts",
    "instruments.zeff",
    "main.zeff",
    "plots.zeff",
    "zeff.toml",
    "All files",
  ]);
  // The file its place shows is marked, and said to a screen reader.
  await expect(beside(page).locator('[aria-current="true"]')).toHaveText("main.zeff");
  // The list stands beside the first one, inside the window.
  const [first, second] = [await list(page).boundingBox(), await beside(page).boundingBox()];
  expect(second!.x).toBeGreaterThanOrEqual(first!.x + first!.width - 1);
  expect(second!.x + second!.width).toBeLessThanOrEqual(page.viewportSize()!.width);

  // A folder folds and unfolds, and both lists stay open.
  const scripts = beside(page).getByRole("menuitem", { name: "scripts", exact: true });
  await expect(scripts).toHaveAttribute("aria-expanded", "true");
  await press(scripts);
  await expect(scripts).toHaveAttribute("aria-expanded", "false");
  await expect(beside(page).getByRole("menuitem")).toHaveText([
    "Find a file",
    "data",
    "scripts",
    "zeff.toml",
    "All files",
  ]);
  await press(scripts);
  await expect(beside(page).getByRole("menuitem")).toHaveCount(8);

  // A file pressed opens in its place, and the lists close.
  await press(beside(page).getByRole("menuitem", { name: "plots.zeff", exact: true }));
  await expect(beside(page)).toHaveCount(0);
  await expect(list(page)).toHaveCount(0);
  await expect(shownFile(page)).toHaveText("plots.zeff saved");

  // By the keyboard alone: → goes into the list, ← and Escape come back out.
  await projects(page).focus();
  await page.keyboard.press("Enter");
  await expect(item).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(beside(page).getByRole("menuitem", { name: "Find a file" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(beside(page).getByRole("menuitem", { name: "data", exact: true })).toBeFocused();
  await page.keyboard.press("End");
  await expect(beside(page).getByRole("menuitem", { name: "All files" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(beside(page)).toHaveCount(0);
  await expect(item).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(beside(page).getByRole("menuitem", { name: "Find a file" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(beside(page)).toHaveCount(0);
  await expect(item).toBeFocused();
  // A file chosen by the keys opens.
  await page.keyboard.press("ArrowRight");
  for (let down = 0; down < 4; down += 1) await page.keyboard.press("ArrowDown");
  await expect(beside(page).getByRole("menuitem", { name: "main.zeff" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(list(page)).toHaveCount(0);
  await expect(shownFile(page)).toHaveText("main.zeff saved");
  // And Escape from the first list closes it, the keyboard on Projects ▾ again.
  await projects(page).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(projects(page)).toBeFocused();
});

test("Projects ▾ opened from the keyboard under a pointer at rest is the keys' alone, until the pointer moves", async ({
  page,
  press,
  mouseWorks,
}) => {
  test.skip(!mouseWorks, "this test browser does not deliver the mouse where it is aimed");
  await scratch(page, press);
  const item = (name: string) => list(page).getByRole("menuitem", { name, exact: true });
  const opened = async (name: string) => {
    await press(projects(page));
    const at = await restOn(page, item(name));
    await projects(page).focus();
    await page.keyboard.press("Enter");
    await expect(list(page)).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(item("Files")).toBeFocused();
    return at;
  };
  // Over an item with no list of its own: the list the keys went into stays open.
  let at = await opened("New folder");
  await page.keyboard.press("ArrowRight");
  const first = beside(page).getByRole("menuitem", { name: "Find a file" });
  await expect(first).toBeFocused();
  await toldOf(item("New folder"), at);
  // (A list goes a third of a second after the pointer has left its item.)
  await page.waitForTimeout(600);
  await expect(first).toBeFocused();
  // The hand moves, on the same item: now it is pointed at, and the other's list goes.
  await page.mouse.move(at.x + 3, at.y);
  await expect(beside(page)).toHaveCount(0);
  await projects(page).focus();
  await page.keyboard.press("Enter");
  await expect(list(page)).toHaveCount(0);

  // Over Files: its list does not open by itself, and does as the hand moves.
  at = await opened("Files");
  await toldOf(item("Files"), at);
  await page.waitForTimeout(200);
  await expect(beside(page)).toHaveCount(0);
  await page.mouse.move(at.x + 3, at.y);
  await expect(beside(page)).toBeVisible();
});

test("a script and a folder are made, and files added, from Projects ▾ and from the foot of the window; a file that is not text is listed and not opened", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const window = filesWindow(page);

  // New script, from Projects ▾: named in its row of the window, made in scripts, and opened.
  await press(projects(page));
  await press(list(page).getByRole("menuitem", { name: "New script", exact: true }));
  const script = window.getByRole("textbox", { name: "The name of the new script" });
  await expect(script).toBeFocused();
  // Escape gives the naming up, and the window stays.
  await page.keyboard.press("Escape");
  await expect(script).toHaveCount(0);
  await expect(window).toBeVisible();
  // From the foot of the window, the same.
  await press(window.getByRole("button", { name: "New script", exact: true }));
  await script.fill("second");
  await page.keyboard.press("Enter");
  await expect(window).toHaveCount(0);
  await expect(shownFile(page)).toHaveText("second.zeff saved");

  // New folder: named where it will stand, which the tree shows, and seen there once made.
  await press(name(page));
  await press(window.getByRole("button", { name: "Latest first", exact: true }));
  await press(window.getByRole("button", { name: "New folder", exact: true }));
  const folder = window.getByRole("textbox", { name: "The name of the new folder" });
  await expect(folder).toBeFocused();
  await expect(window.getByRole("button", { name: "Tree", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await folder.fill("notes");
  await page.keyboard.press("Enter");
  await expect(window.getByRole("button", { name: "notes empty", exact: true })).toBeVisible();
  // A name that cannot be one is refused in the row, in a sentence.
  await press(window.getByRole("button", { name: "New folder", exact: true }));
  await folder.fill("notes");
  await page.keyboard.press("Enter");
  await expect(window.getByRole("alert")).toBeVisible();
  await page.keyboard.press("Escape");
  await closeFiles(page, press);

  // Add files, from Projects ▾: chosen from the computer, and seen in the window, in data.
  const table = { name: "extra.csv", mimeType: "text/csv", buffer: Buffer.from("a,b\n1,2\n") };
  let choosing = page.waitForEvent("filechooser");
  await press(projects(page));
  await press(list(page).getByRole("menuitem", { name: "Add files", exact: true }));
  await (await choosing).setFiles(table);
  // A delimited file added opens the import preview (release 0.5, step 19), which is left.
  await cancelPreview(page, press);
  await expect(window).toBeVisible();
  await press(window.getByRole("button", { name: "Latest first", exact: true }));
  await expect(files(page).first()).toHaveText("extra.csv");
  await expect(window.getByRole("button", { name: /^extra\.csv data 8 B/ })).toBeVisible();
  // From the foot of the window: a file that is not text.
  choosing = page.waitForEvent("filechooser");
  await press(window.getByRole("button", { name: "Add files", exact: true }));
  await (
    await choosing
  ).setFiles({
    name: "blob.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([0, 1, 2, 255, 254, 0, 7]),
  });
  await expect(files(page).first()).toHaveText("blob.bin");
  // It is a row, with its size and its menu, and no button: it does not open.
  await expect(window.getByRole("button", { name: /^blob\.bin/ })).toHaveCount(0);
  await press(window.getByRole("button", { name: "Actions for data/blob.bin", exact: true }));
  await expect(
    page.getByRole("menu", { name: "Actions for data/blob.bin" }).getByRole("menuitem"),
  ).toHaveText(["Open", "Rename", "Move to", "Duplicate", "Copy", "Delete", "Save a copy"]);
  // Open is greyed for it, and says why.
  const open = page
    .getByRole("menu", { name: "Actions for data/blob.bin" })
    .getByRole("menuitem", { name: "Open", exact: true });
  await expect(open).toBeDisabled();
  await expect(open).toHaveAttribute("title", /^Not text, a paper or a picture/);
  await page.keyboard.press("Escape");
  // Return in the field opens the first file that opens, which this is not.
  await find(page).focus();
  await expect(at(page)).toHaveText("extra.csv");
  await closeFiles(page, press);
  // In the list beside Files it is greyed, and says why.
  await press(projects(page));
  await press(list(page).getByRole("menuitem", { name: "Files", exact: true }));
  const blob = beside(page).getByRole("menuitem", { name: "blob.bin", exact: true });
  await expect(blob).toHaveAttribute("aria-disabled", "true");
  await expect(blob).toHaveAttribute("title", /^Not text, a paper or a picture/);
});

test("at 1,024 by 768 the window and the list beside Files are inside the window, and nothing in them is cut", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await scratch(page, press);
  const inside = async (what: Locator) => {
    const box = (await what.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1024);
    expect(box.y + box.height).toBeLessThanOrEqual(768);
  };
  for (const view of ["Tree", "Latest first"] as const) {
    const window = await openFiles(page, press, view);
    await inside(window);
    // The list goes no wider than the window: nothing is scrolled sideways.
    const wide = await window
      .locator("#files-list")
      .evaluate((one) => one.scrollWidth - one.clientWidth);
    expect(wide).toBeLessThanOrEqual(0);
    // The three ways to make and add are whole, at the window's foot.
    for (const word of ["New script", "New folder", "Add files"]) {
      await inside(window.getByRole("button", { name: word, exact: true }));
    }
    // A row's menu opens inside the window too.
    await press(window.getByRole("button", { name: "Actions for scripts/plots.zeff" }));
    await inside(page.getByRole("menu", { name: "Actions for scripts/plots.zeff" }));
    await page.keyboard.press("Escape");
    await closeFiles(page, press);
  }
  await press(projects(page));
  await press(list(page).getByRole("menuitem", { name: "Files", exact: true }));
  await inside(list(page));
  await inside(beside(page));
});
