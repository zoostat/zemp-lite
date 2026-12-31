// Change these lines too (release 0.5, step 35; open decision #394, point 8): after a rename
// or a move, the note lists the lines that name the old path and offers to change them. A
// data file is renamed that two scripts and a paper name; the lines are shown as they would
// stand before anything is changed; they are changed, the path and nothing else; each file's
// change is one step of undo, in the file that was open and in one opened afterwards; and
// **Undo** in the note puts back what is still changed. A line the app cannot be sure of is
// listed with its reason, and left; a file edited between the showing and the change is left.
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

const NAME = "Lines";
const MAIN =
  '// The pay of three workers.\nlet pay = import("data/pay.csv")\nprint(pay.mean(wage))\n';
const SECOND = [
  "// Once more data/pay.csv, counted.",
  'let again = import("data/pay.csv")',
  'let other = "data/pay.csv.bak"',
  'let note = "read from data/pay.csv today"',
  "print(again.n_rows())",
  "",
].join("\n");
const PAPER = [
  "= The pay",
  "",
  '#let rows = csv("../data/pay.csv")',
  "There are #rows.len() lines in data/pay.csv, its heading among them.",
  "",
].join("\n");
const FILES: Record<string, string> = {
  "zeff.toml": manifestFor(NAME),
  "data/pay.csv": "id,wage\n1,23.5\n2,19\n3,31.25\n",
  "scripts/main.zeff": MAIN,
  "scripts/second.zeff": SECOND,
  "paper/paper.typ": PAPER,
};
const renamed = (text: string, lines: number[]): string =>
  text
    .split("\n")
    .map((line, at) =>
      lines.includes(at + 1) ? line.replace("data/pay.csv", "data/wages.csv") : line,
    )
    .join("\n");

const more = (page: Page, path: string) =>
  filesWindow(page).getByRole("button", { name: `Actions for ${path}`, exact: true });
const menu = (page: Page, path: string) =>
  page.getByRole("menu", { name: `Actions for ${path}`, exact: true });
const note = (page: Page) => filesWindow(page).getByTestId("named");
const shown = (page: Page) => note(page).getByTestId("lines-shown").locator("li");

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

/** The project's text files as **Export project** gives them now, each by its path. */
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
    zip.files
      .map((file) => [file.path.replace(/^[^/]+\//, ""), new TextDecoder().decode(file.bytes)])
      .filter(([path]) => /^(scripts|paper|data)\//.test(path as string)),
  ) as Record<string, string>;
}

/** A script opened from the window of the files, by a double press of its row. */
async function open(page: Page, press: Press, path: string): Promise<void> {
  await openFiles(page, press);
  await press(more(page, path));
  await press(menu(page, path).getByRole("menuitem", { name: "Open", exact: true }));
  await expect(filesWindow(page)).toHaveCount(0);
}

test("a data file renamed: the lines of two scripts and a paper are shown, changed, and undone", async ({
  page,
  press,
}) => {
  await opened(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(page.getByTestId("printed")).toHaveText("24.58333\n");
  await openFiles(page, press);
  await rename(page, press, "data/pay.csv", "wages.csv");

  // The note lists every line that names the old path, and changes none of them.
  await expect(note(page)).toContainText(
    "data/pay.csv is named in 6 lines of the project's files, which are not changed:",
  );
  await expect(note(page).getByTestId("lines-named").getByRole("button")).toHaveText([
    "paper/paper.typ, line 3",
    "paper/paper.typ, line 4",
    "scripts/main.zeff, line 2",
    "scripts/second.zeff, line 1",
    "scripts/second.zeff, line 2",
    "scripts/second.zeff, line 4",
  ]);
  expect(await scriptText(page)).toBe(MAIN);

  // Change these lines too shows each line as it is and as it would stand, and changes nothing.
  await press(note(page).getByRole("button", { name: "Change these lines too", exact: true }));
  await expect(note(page)).toContainText(
    "These 3 lines would be changed, the path and nothing else on each:",
  );
  await expect(shown(page).locator(".place")).toHaveText([
    "paper/paper.typ, line 3",
    "scripts/main.zeff, line 2",
    "scripts/second.zeff, line 2",
  ]);
  await expect(shown(page).locator("del")).toHaveText([
    '#let rows = csv("../data/pay.csv")',
    'let pay = import("data/pay.csv")',
    'let again = import("data/pay.csv")',
  ]);
  await expect(shown(page).locator("ins")).toHaveText([
    '#let rows = csv("../data/wages.csv")',
    'let pay = import("data/wages.csv")',
    'let again = import("data/wages.csv")',
  ]);
  // The path is what is marked, in the line as it is and as it would stand.
  await expect(shown(page).locator("del mark")).toHaveText([
    "../data/pay.csv",
    "data/pay.csv",
    "data/pay.csv",
  ]);
  await expect(shown(page).locator("ins mark")).toHaveText([
    "../data/wages.csv",
    "data/wages.csv",
    "data/wages.csv",
  ]);
  // What the app cannot be sure of is listed with its reason, and left.
  await expect(note(page)).toContainText("3 lines are left as they are:");
  await expect(note(page).getByTestId("lines-left").locator("li")).toHaveText([
    "paper/paper.typ, line 4: the path is not a text in quotes of the code",
    "scripts/second.zeff, line 1: the path is in a comment",
    "scripts/second.zeff, line 4: the path is part of a longer text",
  ]);
  expect(await scriptText(page)).toBe(MAIN);

  // Leave them: the note is as it was, and nothing is changed.
  await press(note(page).getByRole("button", { name: "Leave them", exact: true }));
  await expect(note(page).getByTestId("lines-shown")).toHaveCount(0);
  await expect(note(page).getByTestId("lines-named").getByRole("button")).toHaveCount(6);
  expect(await scriptText(page)).toBe(MAIN);

  // Shown again and changed: the three lines, and nothing else in any file.
  await press(note(page).getByRole("button", { name: "Change these lines too", exact: true }));
  await press(note(page).getByRole("button", { name: "Change 3 lines", exact: true }));
  await expect(page.getByRole("status")).toHaveText("changed 3 lines in 3 files");
  await expect(note(page).getByTestId("lines-changed")).toHaveText(
    "3 lines were changed in 3 files. Each file's change is one step of its undo.",
  );
  await expect(note(page)).toContainText("3 lines are left as they are:");
  await expect(note(page).getByTestId("lines-named").locator("li")).toHaveText([
    "paper/paper.typ, line 4: the path is not a text in quotes of the code",
    "scripts/second.zeff, line 1: the path is in a comment",
    "scripts/second.zeff, line 4: the path is part of a longer text",
  ]);
  // Nothing more can be changed, so nothing more is offered.
  await expect(
    note(page).getByRole("button", { name: "Change these lines too", exact: true }),
  ).toHaveCount(0);
  expect(await exported(page, press)).toEqual({
    "data/wages.csv": FILES["data/pay.csv"],
    "scripts/main.zeff": renamed(MAIN, [2]),
    "scripts/second.zeff": renamed(SECOND, [2]),
    "paper/paper.typ": renamed(PAPER, [3]),
  });

  // The script open in the editor follows the file, and runs as it did.
  expect(await scriptText(page)).toBe(renamed(MAIN, [2]));
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(page.getByTestId("printed")).toHaveText("24.58333\n");

  // The change is one step of undo in the script that was open, and of redo.
  // (Redo is pressed with the capital a keyboard sends while Shift is down: with a small
  // letter the editor reads the key as undo wherever the computer is not a Mac.)
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(MAIN);
  await page.keyboard.press("ControlOrMeta+Shift+Z");
  await expect.poll(() => scriptText(page)).toBe(renamed(MAIN, [2]));

  // And in a script opened afterwards, which has no step of its own to undo.
  await open(page, press, "scripts/second.zeff");
  await expect.poll(() => scriptText(page)).toBe(renamed(SECOND, [2]));
  await page.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(SECOND);
  // Undone once more, it stays as it was: there is one step, and it is taken. Redo makes
  // the change again, and undo takes it back.
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(SECOND);
  await page.keyboard.press("ControlOrMeta+Shift+Z");
  await expect.poll(() => scriptText(page)).toBe(renamed(SECOND, [2]));
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(SECOND);
  await expect(page.getByTestId("shown-file")).toHaveText("second.zeff saved");

  // Undo in the note puts back what is still changed, and leaves what was undone already.
  await openFiles(page, press);
  await press(note(page).getByRole("button", { name: "Undo", exact: true }));
  await expect(page.getByRole("status")).toHaveText("the 3 lines are as they were");
  await expect(note(page).getByTestId("lines-changed")).toHaveCount(0);
  await expect(note(page).getByTestId("lines-named").getByRole("button")).toHaveCount(6);
  expect(await exported(page, press)).toEqual({
    "data/wages.csv": FILES["data/pay.csv"],
    "scripts/main.zeff": MAIN,
    "scripts/second.zeff": SECOND,
    "paper/paper.typ": PAPER,
  });

  // Dismiss takes the note away.
  await openFiles(page, press);
  await press(note(page).getByRole("button", { name: "Dismiss", exact: true }));
  await expect(note(page)).toHaveCount(0);
});

test("a script edited between the showing and the change is left, and said", async ({
  page,
  press,
}) => {
  await opened(page);
  await openFiles(page, press);
  await rename(page, press, "data/pay.csv", "wages.csv");
  await press(note(page).getByRole("button", { name: "Change these lines too", exact: true }));
  await expect(shown(page)).toHaveCount(3);
  // A line that is left is a way to its place: the window closes, and the script is edited.
  await press(note(page).getByRole("button", { name: "scripts/second.zeff, line 1" }));
  await expect(filesWindow(page)).toHaveCount(0);
  await expect.poll(() => scriptText(page)).toBe(SECOND);
  const edited = SECOND.replace("counted.", "counted twice.");
  await write(page, edited);
  await expect(page.getByTestId("shown-file")).toHaveText("second.zeff saved");
  // The lines are still shown as they were read. The change leaves the script edited since.
  await openFiles(page, press);
  await expect(shown(page)).toHaveCount(3);
  await press(note(page).getByRole("button", { name: "Change 3 lines", exact: true }));
  await expect(page.getByRole("status")).toHaveText("changed 2 lines in 2 files");
  await expect(note(page).getByTestId("lines-changed")).toHaveText(
    "2 lines were changed in 2 files. Each file's change is one step of its undo. scripts/second.zeff was edited meanwhile, and is left as it is.",
  );
  // What was left can be shown again, as it now stands, and changed.
  await press(note(page).getByRole("button", { name: "Change these lines too", exact: true }));
  await expect(shown(page).locator("ins")).toHaveText(['let again = import("data/wages.csv")']);
  await press(note(page).getByRole("button", { name: "Change the line", exact: true }));
  await expect(page.getByRole("status")).toHaveText("changed a line in a file");
  await expect(note(page).getByTestId("lines-changed")).toHaveText(
    "A line was changed in scripts/second.zeff. The change is one step of the file's undo.",
  );
  expect(await exported(page, press)).toEqual({
    "data/wages.csv": FILES["data/pay.csv"],
    "scripts/main.zeff": renamed(MAIN, [2]),
    "scripts/second.zeff": renamed(edited, [2]),
    "paper/paper.typ": renamed(PAPER, [3]),
  });
});

test("a folder moved with what it holds: every path under it follows, in one note", async ({
  page,
  press,
}) => {
  await opened(page);
  await openFiles(page, press);
  // A folder of the paper's own, and the data file put in it: the paper then names it beside itself.
  await press(more(page, "paper"));
  await press(menu(page, "paper").getByRole("menuitem", { name: "New folder" }));
  const field = filesWindow(page).getByRole("textbox", { name: "The name of the new folder" });
  await field.fill("tables");
  await field.press("Enter");
  await press(more(page, "data/pay.csv"));
  await press(menu(page, "data/pay.csv").getByRole("menuitem", { name: "Move to" }));
  await filesWindow(page)
    .getByRole("combobox", { name: "The folder to move pay.csv into" })
    .selectOption("paper/tables");
  await press(filesWindow(page).getByRole("button", { name: "Move", exact: true }));
  await expect(page.getByRole("status")).toHaveText("moved to paper/tables/pay.csv");
  await press(note(page).getByRole("button", { name: "Change these lines too", exact: true }));
  await expect(shown(page).locator("ins")).toHaveText([
    '#let rows = csv("tables/pay.csv")',
    'let pay = import("paper/tables/pay.csv")',
    'let again = import("paper/tables/pay.csv")',
  ]);
  await press(note(page).getByRole("button", { name: "Change 3 lines", exact: true }));
  await expect(page.getByRole("status")).toHaveText("changed 3 lines in 3 files");
  // The folder renamed: every path under it follows, as each file writes it.
  await rename(page, press, "paper/tables", "kept");
  await expect(note(page)).toContainText(
    "paper/tables is named in 3 lines of the project's files, which are not changed:",
  );
  await press(note(page).getByRole("button", { name: "Change these lines too", exact: true }));
  await expect(shown(page).locator("ins")).toHaveText([
    '#let rows = csv("kept/pay.csv")',
    'let pay = import("paper/kept/pay.csv")',
    'let again = import("paper/kept/pay.csv")',
  ]);
});
