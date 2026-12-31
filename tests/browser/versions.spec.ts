// Earlier versions of a file (release 0.5, step 36; open decision #400). A script typed over
// twenty minutes of the tests' clock keeps a version at most every five minutes; **Versions**
// in its menu lists them by time; **Compare** sets one beside the file as it is, the lines
// that differ marked; **Restore** puts one back, what the file was until then kept as a
// version, and is undone by **Undo** in its note and by the editor's own undo. A file that
// **Change these lines too** changes is kept as it was first; a file's versions go with it
// when it is renamed, and go after 30 days; Settings says the room they take, and clears them.
import type { Download, Locator, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { readZip, writeZip } from "../../src/project/zip";
import {
  closeFiles,
  expect,
  filesWindow,
  manifestFor,
  openFiles,
  scriptText,
  test,
  write,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
const LIMITS = { whole: 50_000_000, entries: 1_000 };
type Press = (target: Locator) => Promise<void>;

const NAME = "Earlier";
const MAIN_PATH = "scripts/main.zeff";
const MAIN =
  '// The pay of three workers.\nlet pay = import("data/pay.csv")\nprint(pay.mean(wage))\n';
const SECOND = [
  "// Once more data/pay.csv, counted.",
  'let again = import("data/pay.csv")',
  "print(again.n_rows())",
  "",
].join("\n");
const FILES: Record<string, string> = {
  "zeff.toml": manifestFor(NAME),
  "data/pay.csv": "id,wage\n1,23.5\n2,19\n3,31.25\n",
  [MAIN_PATH]: MAIN,
  "scripts/second.zeff": SECOND,
};
// The script as it is typed, each text a little on from the last.
const W1 = `${MAIN}print(1)\n`;
const W2 = `${W1}print(2)\n`;
const W3 = `${W2}print(3)\n`;
const W4 = `${W3}print(4)\n`;
const W5 = `${W4}print(5)\n`;
const W6 = `${W5}print(6)\n`;
const W7 = [
  "// The pay of three workers, and more.",
  'let pay = import("data/pay.csv")',
  "print(pay.mean(wage))",
  "print(1)",
  "print(3)",
  "print(7)",
  "",
].join("\n");
const MINUTE = 60_000;
const DAY = 86_400_000;
const bytes = (text: string) => `${Buffer.byteLength(text)} bytes`;

const more = (page: Page, path: string) =>
  filesWindow(page).getByRole("button", { name: `Actions for ${path}`, exact: true });
const menu = (page: Page, path: string) =>
  page.getByRole("menu", { name: `Actions for ${path}`, exact: true });
const rows = (page: Page) => filesWindow(page).getByTestId("versions-list").locator("li");
const room = (page: Page) => filesWindow(page).getByTestId("versions-room");
const beside = (page: Page) => filesWindow(page).getByTestId("compared");
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });

/** The project of this test opened from a zip, its first script shown. */
async function opened(page: Page): Promise<void> {
  const encoder = new TextEncoder();
  const zip = await writeZip(
    {
      files: Object.entries(FILES).map(([path, text]) => ({
        path: `${NAME}/${path}`,
        bytes: encoder.encode(text),
      })),
      folders: [],
    },
    new Date(2026, 11, 24, 12),
  );
  await page.goto("/");
  await expect(page.getByTestId("project-count")).toHaveText(/\S/);
  await page.getByLabel("A project's zip to open").setInputFiles({
    name: `${NAME}.zip`,
    mimeType: "application/zip",
    buffer: Buffer.from(zip),
  });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NAME);
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect.poll(() => scriptText(page)).toBe(MAIN);
}

/** Ten o'clock of a morning where the page is, as the tests' clock counts it. */
const morning = (page: Page): Promise<number> =>
  page.evaluate(() => new Date(2027, 0, 4, 10, 0).getTime());

/** The script shown typed over at a moment of the tests' clock, and saved. */
async function typed(page: Page, moment: number, text: string): Promise<void> {
  await page.clock.setFixedTime(new Date(moment));
  await write(page, text);
  await expect.poll(() => scriptText(page)).toBe(text);
  await expect(page.getByTestId("shown-file")).toHaveText("main.zeff saved");
}

/** **Versions** chosen in a file's menu, in the window of the files. */
async function versionsOf(page: Page, press: Press, path: string): Promise<void> {
  await openFiles(page, press);
  await press(more(page, path));
  await press(menu(page, path).getByRole("menuitem", { name: "Versions", exact: true }));
  await expect(filesWindow(page).getByRole("heading", { name: "Versions" })).toBeVisible();
  await expect(filesWindow(page).locator("header .of")).toHaveText(path);
}

/** A file renamed where it stands, from its menu in the window of the files. */
async function rename(page: Page, press: Press, path: string, name: string): Promise<void> {
  const was = path.slice(path.lastIndexOf("/") + 1);
  await press(more(page, path));
  await press(menu(page, path).getByRole("menuitem", { name: "Rename", exact: true }));
  const field = filesWindow(page).getByRole("textbox", { name: `The new name of ${was}` });
  await field.fill(name);
  await field.press("Enter");
  await expect(page.getByRole("status")).toHaveText(`renamed to ${name}`);
}

/** The project's scripts as **Export project** gives them now, each by its path. */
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
  return Object.fromEntries(
    zip.files.map((file) => [
      file.path.replace(/^[^/]+\//, ""),
      new TextDecoder().decode(file.bytes),
    ]),
  ) as Record<string, string>;
}

/** The two texts compared, as the table shows them: each level's six cells. */
const levels = (page: Page): Promise<string[][]> =>
  beside(page)
    .locator("tbody tr")
    .evaluateAll((all) =>
      all.map((row) => [
        ...[...row.querySelectorAll("td")].map((cell) => cell.textContent ?? ""),
        row.hasAttribute("data-changed") ? "marked" : "",
      ]),
    );

test("a script typed over twenty minutes keeps its versions, which are listed, compared, restored and undone", async ({
  page,
  press,
}) => {
  await opened(page);
  const ten = await morning(page);
  await page.clock.setFixedTime(new Date(ten));

  // A script has Versions in its menu, and none is kept before it is changed.
  await openFiles(page, press);
  await press(more(page, MAIN_PATH));
  await expect(menu(page, MAIN_PATH).getByRole("menuitem")).toHaveText([
    "Open",
    "Duplicate",
    "Copy",
    "Save a copy",
    "Versions",
  ]);
  await press(menu(page, MAIN_PATH).getByRole("menuitem", { name: "Versions", exact: true }));
  await expect(filesWindow(page).getByRole("heading", { name: "Versions" })).toBeVisible();
  await expect(room(page)).toHaveText(
    "No earlier version of scripts/main.zeff is kept. One is kept when the file is saved with changes, at most one every five minutes, and stays for 30 days.",
  );
  await expect(rows(page)).toHaveCount(0);
  // A data file is not the editor's to change, and has none.
  await press(filesWindow(page).getByRole("button", { name: "Back to the files", exact: true }));
  await press(more(page, "data/pay.csv"));
  await expect(
    menu(page, "data/pay.csv").getByRole("menuitem", { name: "Save a copy", exact: true }),
  ).toBeVisible();
  await expect(
    menu(page, "data/pay.csv").getByRole("menuitem", { name: "Versions", exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await closeFiles(page, press);

  // Typed at 10:00, 10:03, 10:05, 10:09, 10:10, 10:15 and 10:20: a version is kept of the
  // script as it was before a change, and none within five minutes of the last.
  await typed(page, ten, W1);
  await typed(page, ten + 3 * MINUTE, W2);
  await typed(page, ten + 5 * MINUTE, W3);
  await typed(page, ten + 9 * MINUTE, W4);
  await typed(page, ten + 10 * MINUTE, W5);
  await typed(page, ten + 15 * MINUTE, W6);
  await typed(page, ten + 20 * MINUTE, W7);
  await page.clock.setFixedTime(new Date(ten + 21 * MINUTE));
  await versionsOf(page, press, MAIN_PATH);
  await expect(room(page)).toHaveText(
    "scripts/main.zeff as it was, the latest first. Each version stays for 30 days.",
  );
  await expect(rows(page).locator(".name")).toHaveText([
    "Today at 10:20",
    "Today at 10:15",
    "Today at 10:10",
    "Today at 10:05",
    "Today at 10:00",
  ]);
  await expect(rows(page).locator("em")).toHaveText(
    [W6, W5, W4, W2, MAIN].map((text) => `${bytes(text)}, 30 days left`),
  );

  // Compare: the script as it was at 10:05 beside the script as it is, the lines that
  // differ marked and signed, the lines the two share level.
  await press(
    filesWindow(page).getByRole("button", {
      name: "Compare the version of today at 10:05",
      exact: true,
    }),
  );
  await expect(filesWindow(page).getByTestId("compared-said")).toHaveText(
    "scripts/main.zeff as it was today at 10:05, beside the file as it is. 3 lines differ, and are marked.",
  );
  await expect(beside(page).locator("thead th")).toHaveText([
    "As it was today at 10:05",
    "As it is",
  ]);
  expect(await levels(page)).toEqual([
    [
      "1",
      "−",
      "// The pay of three workers.",
      "1",
      "+",
      "// The pay of three workers, and more.",
      "marked",
    ],
    ["2", "", 'let pay = import("data/pay.csv")', "2", "", 'let pay = import("data/pay.csv")', ""],
    ["3", "", "print(pay.mean(wage))", "3", "", "print(pay.mean(wage))", ""],
    ["4", "", "print(1)", "4", "", "print(1)", ""],
    ["5", "−", "print(2)", "5", "+", "print(3)", "marked"],
    ["", "", "", "6", "+", "print(7)", "marked"],
  ]);
  // The window is as wide as two texts want, where the page has the room.
  const wide = (await filesWindow(page).boundingBox())!.width;
  expect(wide).toBeGreaterThan(700);
  // Escape goes back to the versions, and the window is as it was.
  await page.keyboard.press("Escape");
  await expect(beside(page)).toHaveCount(0);
  await expect(rows(page)).toHaveCount(5);
  expect((await filesWindow(page).boundingBox())!.width).toBeLessThan(wide);

  // Restore, from the comparing: the script is as it was at 10:05, and what it was until
  // now is kept as a version.
  await press(
    filesWindow(page).getByRole("button", {
      name: "Compare the version of today at 10:05",
      exact: true,
    }),
  );
  await press(filesWindow(page).getByRole("button", { name: "Restore this version", exact: true }));
  const restored = filesWindow(page).getByTestId("restored-note");
  await expect(restored.locator("p")).toHaveText(
    "scripts/main.zeff is as it was today at 10:05. What it was until now is kept as a version.",
  );
  await expect(page.getByRole("status")).toHaveText("restored main.zeff as it was today at 10:05");
  await expect.poll(() => scriptText(page)).toBe(W2);
  await expect(rows(page).locator(".name")).toHaveText([
    "Today at 10:21",
    "Today at 10:20",
    "Today at 10:15",
    "Today at 10:10",
    "Today at 10:05",
    "Today at 10:00",
  ]);
  await expect(rows(page).locator("em").first()).toHaveText(`${bytes(W7)}, 30 days left`);

  // Undo in the note takes the restore back at once.
  await press(restored.getByRole("button", { name: "Undo", exact: true }));
  await expect(filesWindow(page).getByTestId("versions-said")).toHaveText(
    "scripts/main.zeff is as it was before the restore.",
  );
  await expect(page.getByRole("status")).toHaveText("main.zeff is as it was before the restore");
  await expect(restored).toHaveCount(0);
  await expect.poll(() => scriptText(page)).toBe(W7);
  await expect(rows(page)).toHaveCount(6);

  // A version that says what the file says is not restored: nothing would change.
  await press(
    filesWindow(page).getByRole("button", {
      name: "Restore the version of today at 10:21",
      exact: true,
    }),
  );
  await expect(filesWindow(page).getByTestId("versions-said")).toHaveText(
    "scripts/main.zeff is now as it was today at 10:21. Nothing was changed.",
  );

  // Restore, from the list: the script as it was before anything was typed. No version is
  // kept twice: the script as it was until now is the version of 10:21.
  await press(
    filesWindow(page).getByRole("button", {
      name: "Restore the version of today at 10:00",
      exact: true,
    }),
  );
  await expect(restored.locator("p")).toHaveText(
    "scripts/main.zeff is as it was today at 10:00. What it was until now is kept as a version.",
  );
  await expect.poll(() => scriptText(page)).toBe(MAIN);
  await expect(rows(page)).toHaveCount(6);
  // The restore is one step of the editor's undo, and of its redo.
  await closeFiles(page, press);
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(W7);
  // The restore before it and that restore's undo were steps of their own: the undo of the
  // first restore is taken back, and the script is as that restore left it.
  // (Redo is pressed with the capital a keyboard sends while Shift is down: with a small
  // letter the editor reads the key as undo wherever the computer is not a Mac.)
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(W2);
  await page.keyboard.press("ControlOrMeta+Shift+Z");
  await expect.poll(() => scriptText(page)).toBe(W7);
  await page.keyboard.press("ControlOrMeta+Shift+Z");
  await expect.poll(() => scriptText(page)).toBe(MAIN);
  await expect(page.getByTestId("shown-file")).toHaveText("main.zeff saved");
  // And the script runs as it did at first.
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(page.getByTestId("printed")).toHaveText("24.58333\n");
  // A project exported holds no version: they are kept beside it, for a while.
  const all = Object.keys(await exported(page, press));
  expect(all).toContain("scripts/main.zeff");
  expect(all.filter((path) => path.includes("kept") || path.includes("/.v/"))).toEqual([]);
});

test("a file changed by Change these lines too is kept as it was, and its versions go with it and stay 30 days", async ({
  page,
  press,
}) => {
  await opened(page);
  const ten = await morning(page);
  await page.clock.setFixedTime(new Date(ten));
  await openFiles(page, press);
  await rename(page, press, "data/pay.csv", "wages.csv");
  const note = filesWindow(page).getByTestId("named");
  await press(note.getByRole("button", { name: "Change these lines too", exact: true }));
  await press(note.getByRole("button", { name: "Change 2 lines", exact: true }));
  await expect(page.getByRole("status")).toHaveText("changed 2 lines in 2 files");
  const changed = SECOND.replace('import("data/pay.csv")', 'import("data/wages.csv")');
  expect((await exported(page, press))["scripts/second.zeff"]).toBe(changed);

  // The script that was not open has a version: as it was before its line was changed.
  await versionsOf(page, press, "scripts/second.zeff");
  await expect(rows(page).locator(".name")).toHaveText(["Today at 10:00"]);
  await expect(rows(page).locator("em")).toHaveText([`${bytes(SECOND)}, 30 days left`]);
  await press(
    filesWindow(page).getByRole("button", {
      name: "Compare the version of today at 10:00",
      exact: true,
    }),
  );
  await expect(filesWindow(page).getByTestId("compared-said")).toHaveText(
    "scripts/second.zeff as it was today at 10:00, beside the file as it is. A line differs, and is marked.",
  );
  expect((await levels(page)).filter((level) => level[6] === "marked")).toEqual([
    [
      "2",
      "−",
      'let again = import("data/pay.csv")',
      "2",
      "+",
      'let again = import("data/wages.csv")',
      "marked",
    ],
  ]);
  // Restored while it is not open, it is written as it was.
  await press(filesWindow(page).getByRole("button", { name: "Restore this version", exact: true }));
  await expect(filesWindow(page).getByTestId("restored-note").locator("p")).toHaveText(
    "scripts/second.zeff is as it was today at 10:00. What it was until now is kept as a version.",
  );
  await expect(rows(page)).toHaveCount(2);
  expect((await exported(page, press))["scripts/second.zeff"]).toBe(SECOND);
  // Opened afterwards, the restore is the one step of its undo.
  await openFiles(page, press);
  await press(more(page, "scripts/second.zeff"));
  await press(
    menu(page, "scripts/second.zeff").getByRole("menuitem", { name: "Open", exact: true }),
  );
  await expect(filesWindow(page)).toHaveCount(0);
  await expect.poll(() => scriptText(page)).toBe(SECOND);
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(changed);
  await expect(page.getByTestId("shown-file")).toHaveText("second.zeff saved");

  // Renamed, the script has its versions still, and its old name has none.
  await openFiles(page, press);
  await rename(page, press, "scripts/second.zeff", "third.zeff");
  await versionsOf(page, press, "scripts/third.zeff");
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).locator("em")).toHaveText([
    `${bytes(changed)}, 30 days left`,
    `${bytes(SECOND)}, 30 days left`,
  ]);

  // On their last day they have one day left, and are named by their day.
  await closeFiles(page, press);
  await page.clock.setFixedTime(new Date(ten + 30 * DAY - MINUTE));
  await versionsOf(page, press, "scripts/third.zeff");
  await expect(rows(page).locator(".name")).toHaveText(["4 Jan at 10:00", "4 Jan at 10:00"]);
  await expect(rows(page).locator("em")).toHaveText([
    `${bytes(changed)}, 1 day left`,
    `${bytes(SECOND)}, 1 day left`,
  ]);
  // Thirty days after they were kept they are gone, and the script is as it was.
  await closeFiles(page, press);
  await page.clock.setFixedTime(new Date(ten + 30 * DAY + MINUTE));
  await versionsOf(page, press, "scripts/third.zeff");
  await expect(rows(page)).toHaveCount(0);
  await expect(room(page)).toContainText("No earlier version of scripts/third.zeff is kept.");
  expect((await exported(page, press))["scripts/third.zeff"]).toBe(changed);
});

test("Settings says the room the versions take, and Clear versions lets them go after a question", async ({
  page,
  press,
}) => {
  await opened(page);
  const ten = await morning(page);
  await page.clock.setFixedTime(new Date(ten));
  await press(places(page).getByRole("button", { name: "Settings", exact: true }));
  const row = page.getByTestId("settings-versions");
  const clear = page.getByTestId("clear-versions");
  await expect(row).toHaveText("none");
  await expect(clear).toBeDisabled();
  await expect(clear).toHaveAttribute("title", "No earlier version is kept");

  // Two versions of a script, typed six minutes apart.
  await press(places(page).getByRole("button", { name: "Script", exact: true }));
  await typed(page, ten, W1);
  await typed(page, ten + 6 * MINUTE, W2);
  await press(places(page).getByRole("button", { name: "Settings", exact: true }));
  await expect(row).toHaveText(
    `2 versions in 1 project, ${Buffer.byteLength(MAIN) + Buffer.byteLength(W1)} bytes`,
  );
  await expect(clear).toBeEnabled();
  await press(clear);
  await expect(page.getByTestId("versions-asked")).toHaveText(
    "Clear the 2 earlier versions of files, in every project? They cannot be brought back. The files stay as they are.",
  );
  const section = page.locator('[data-setting="browser"]');
  await press(section.getByRole("button", { name: "Keep", exact: true }));
  await expect(page.getByTestId("versions-asked")).toHaveCount(0);
  await expect(row).toContainText("2 versions in 1 project");
  await press(clear);
  await press(section.getByRole("button", { name: "Clear versions", exact: true }));
  await expect(section).toContainText("2 versions were cleared. The files are as they were.");
  await expect(row).toHaveText("none");
  await expect(clear).toBeDisabled();

  // The script is as it was typed, and has no version.
  await press(places(page).getByRole("button", { name: "Script", exact: true }));
  await expect.poll(() => scriptText(page)).toBe(W2);
  await versionsOf(page, press, MAIN_PATH);
  await expect(rows(page)).toHaveCount(0);
});
