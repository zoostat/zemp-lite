// Text typed over a selection of several lines (`src/editor/typed-over.ts`; found on
// 14 December 2026). The editor's library reads the page to learn what was typed, and where
// the selection's last line carries something that is no text of the script it trusts the
// browser's own word for the text only within 50 milliseconds of it. Read later, as on a slow
// machine, WebKit's page gave it one empty line too many. The editor now takes such text from
// the browser's word at once, so that the script is the same however late the page is read.
import type { Locator, Page } from "@playwright/test";
import { editor, expect, scriptText, test, write } from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

/** Four lines, the last of them the end of a statement. */
const LIST = "let xs = [\n    1,\n    2,\n]";

/**
 * The Scratch project with `LIST` for its script, the cursor at its end: the last line then
 * carries the key that runs its statement, which is no text of the script.
 */
async function listed(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, LIST);
  await expect.poll(() => scriptText(page)).toBe(LIST);
  await expect(editor(page).getByTestId("run-key")).toHaveAttribute("data-line", "4");
}

/**
 * From here on the page is read late: once the browser has announced an insertion the clock
 * is 60 milliseconds on, as it is on a slow machine by the time the editor reads the page.
 */
async function readLate(page: Page): Promise<void> {
  await page.evaluate(() => {
    const real = Date.now.bind(Date);
    let late = 0;
    Date.now = () => real() + late;
    // Heard after the editor's own listener, which notes the time of the announcement.
    document.addEventListener("beforeinput", () => {
      late += 60;
    });
  });
}

test("a letter typed over all the lines takes their place and leaves no line behind, however late the page is read", async ({
  page,
  press,
}) => {
  await listed(page, press);
  await readLate(page);
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("a");
  await expect.poll(() => scriptText(page)).toBe("a");
  // What is typed next goes after it, on the same line.
  await page.keyboard.type("b");
  await expect.poll(() => scriptText(page)).toBe("ab");
});

test("a text of several lines written over all the lines is the script, and nothing more, however late the page is read", async ({
  page,
  press,
}) => {
  await listed(page, press);
  await readLate(page);
  const text = "fn twice(x) {\n    let y = x +\n        x";
  await write(page, text);
  await expect.poll(() => scriptText(page)).toBe(text);
  // It stays so: nothing that comes after adds a line.
  await page.waitForTimeout(300);
  expect(await scriptText(page)).toBe(text);
  // It went in as one step of typing: one undo puts back the four lines it took the place of.
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(LIST);
});

test("typed over several lines, a bracket still wraps them and a closing bracket is still indented", async ({
  page,
  press,
}) => {
  await listed(page, press);
  await readLate(page);
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+a");
  // An opening bracket typed over a selection goes round it (release 0.3.2, step 3).
  await page.keyboard.type("(");
  await expect.poll(() => scriptText(page)).toBe(`(${LIST})`);
  // And text typed over two lines is typed text as any other: a closing bracket that comes to
  // stand first on its line goes back to the line that opened it (release 0.4, step 11). The
  // selection is made with the keyboard, from the script's end back to before the `2`.
  await write(page, "let ys = [\n    1,\n    2,\n    3,");
  await expect.poll(() => scriptText(page)).toBe("let ys = [\n    1,\n    2,\n    3,");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.type("]");
  await expect.poll(() => scriptText(page)).toBe("let ys = [\n    1,\n]");
});
