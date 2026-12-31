// A searchable history of the statements run (release 0.4, step 14; open decision #302): ⌃R in
// the console line lists the statements run in this window, from the console and from the
// script by ⌘↵ or Run, the newest first and none twice; letters typed narrow it by the matching
// of the completion (#262); ↵ puts the one chosen on the line, ⌘↵ copies it into the script,
// Esc closes the list. **History** in ⌘K opens it too. Kept with the project in this browser,
// never in its export.
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { readZip } from "../../src/project/zip";
import {
  OWN,
  consoleText,
  cursorTo,
  editor,
  expect,
  ownProject,
  scriptText,
  test,
  toConsole,
  write,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

/** A script of three statements, the second over two lines. */
const SCRIPT = "let a = 6\nlet m = max(a,\n    3)\nprint(m)\n";

const line = (page: Page) => page.getByRole("textbox", { name: /^Console: a statement/ });
/** The field that stands in the line's place while the list is open. */
const search = (page: Page) =>
  page.getByRole("textbox", { name: "Console: search the statements run" });
const list = (page: Page) => page.getByTestId("ranlist");
const rows = (page: Page) => page.getByTestId("ran-row");
const chosen = (page: Page) => page.locator('[data-testid="ran-row"][aria-selected="true"]');

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** Statements run three ways: the script by Run, one by ⌘↵, and one typed in the console. */
async function ranThreeWays(page: Page, press: Press): Promise<void> {
  await write(page, SCRIPT);
  await expect.poll(() => scriptText(page)).toBe(SCRIPT);
  await page.keyboard.press("Escape");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  // ⌘↵ on the first statement: it runs again, with nothing it needs, and goes to the top.
  await cursorTo(page, 1);
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByRole("status")).toHaveText("done");
  await (await toConsole(page)).fill("print(a * 2)");
  await line(page).press("Enter");
  await expect(page.getByTestId("console-printed").last()).toHaveText("12");
}

test("⌃R lists the statements run three ways, the newest first, none twice, one of several lines on its first", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await ranThreeWays(page, press);
  await line(page).focus();
  await line(page).fill("print(1");
  await page.keyboard.press("Control+r");
  await expect(list(page)).toBeVisible();
  await expect(search(page)).toHaveValue("");
  await expect(search(page)).toHaveAttribute("placeholder", "Search the statements run");
  await expect(rows(page)).toHaveText([
    "print(a * 2)",
    "let a = 6",
    "print(m)",
    "let m = max(a,+1 line",
  ]);
  await expect(rows(page).nth(3).locator(".more")).toHaveText("+1 line");
  await expect(list(page)).toContainText("4 of 4 statements run");
  await expect(chosen(page)).toHaveText("print(a * 2)");
  await expect(search(page)).toHaveAttribute("aria-activedescendant", "ran-0");
  // ↓ and ⌃R again go down the list; ↑ back.
  await page.keyboard.press("ArrowDown");
  await expect(chosen(page)).toHaveText("let a = 6");
  await page.keyboard.press("Control+r");
  await expect(chosen(page)).toHaveText("print(m)");
  await page.keyboard.press("ArrowUp");
  await expect(chosen(page)).toHaveText("let a = 6");
  // Esc closes the list and leaves the line as it was.
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect.poll(() => consoleText(page)).toBe("print(1");
  // ↑ in the console line still brings back the last statement typed there.
  await line(page).fill("");
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => consoleText(page)).toBe("print(a * 2)");
});

test("typing narrows the list by the completion's matching; ↵ puts the statement on the line, ⌘↵ into the script", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await ranThreeWays(page, press);
  await line(page).focus();
  await page.keyboard.press("Control+r");
  // `pr`: the two that begin so; `su`: a word of the statement of two lines begins so.
  await page.keyboard.type("pr");
  await expect(rows(page)).toHaveText(["print(a * 2)", "print(m)"]);
  await expect(rows(page).first().locator("mark")).toHaveText("pr");
  await expect(list(page)).toContainText("2 of 4 statements run");
  await search(page).fill("");
  await page.keyboard.type("lm");
  await expect(rows(page)).toHaveText(["let m = max(a,+1 line"]);
  await expect(rows(page).first().locator("mark")).toHaveText(["l", "m"]);
  await page.keyboard.type("zz");
  await expect(rows(page)).toHaveCount(0);
  await expect(list(page)).toContainText("No statement run matches these letters.");
  // ↵: the statement on the line, as it was written, to be run or changed first.
  await search(page).fill("lm");
  await page.keyboard.press("Enter");
  await expect(list(page)).toHaveCount(0);
  await expect.poll(() => consoleText(page)).toBe("let m = max(a,\n    3)");
  await expect(line(page)).toBeFocused();
  // Run from the line, it is the newest.
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("entry").last()).not.toHaveClass(/running/);
  // ⌘↵: written into the script at the cursor, and the line as it was. The script has the name
  // already, so this one has a number after it (release 0.5, step 33; #435, point 5).
  await cursorTo(page, 5);
  await line(page).focus();
  await line(page).fill("kept");
  await page.keyboard.press("Control+r");
  // The statement run from the line is the one the script holds, listed once, the newest.
  await expect(rows(page).first()).toHaveText("let m = max(a,+1 line");
  await page.keyboard.type("lm");
  await expect(rows(page)).toHaveText(["let m = max(a,+1 line"]);
  await expect(chosen(page)).toHaveText("let m = max(a,+1 line");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(list(page)).toHaveCount(0);
  await expect.poll(() => consoleText(page)).toBe("kept");
  await expect.poll(() => scriptText(page)).toBe(`${SCRIPT}let m_2 = max(a,\n    3)`);
});

test("History in ⌘K opens the same list; the project opened again keeps it, and its export does not carry it", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await ranThreeWays(page, press);
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("history");
  await page.keyboard.press("Enter");
  await expect(list(page)).toBeVisible();
  await expect(search(page)).toBeFocused();
  await expect(rows(page)).toHaveCount(4);
  await page.keyboard.press("Escape");

  // Closed and opened again: the history is the project's.
  await press(page.getByRole("button", { name: "All projects" }));
  await expect(page.getByText("No project open")).toBeVisible();
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await (await toConsole(page)).focus();
  await page.keyboard.press("Control+r");
  await expect(rows(page)).toHaveText([
    "print(a * 2)",
    "let a = 6",
    "print(m)",
    "let m = max(a,+1 line",
  ]);
  await page.keyboard.press("Escape");

  // The export: the project's files, and nothing of the interface's own state.
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("Project: export");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.keyboard.press("Enter"),
  ]);
  const zip = await readZip(new Uint8Array(readFileSync(await download.path())), {
    whole: 50_000_000,
    entries: 1_000,
  });
  const names = zip.files.map((file) => file.path);
  expect(names.some((name) => name.includes(".zemp"))).toBe(false);
  expect(names).toContain(`${OWN}/scripts/main.zeff`);
});
