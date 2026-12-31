// What the console does besides answering (release 0.5, step 33; open decision #435, points 3, 5
// and 7 to 9): the answer before ↵, and nothing that writes a file worked out before it; a
// statement put into the script with what it needs, and taken back; an answer kept in view
// from run to run; the answers from before a run marked, and asked again; and ⌥↵ in the script.
import type { Locator, Page } from "@playwright/test";
import {
  consoleEntries,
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

const SCRIPT =
  "let pay = frame(wage = [3.0, 5.0, 8.0, 9.0], educ = [8, 10, 12, 16])\nlet top = pay.max(wage)\n";

const pane = (page: Page) => page.getByTestId("console");
const peek = (page: Page) => page.getByTestId("console-peek");
const button = (at: Page | Locator, name: string | RegExp) =>
  at.getByRole("button", { name, ...(typeof name === "string" ? { exact: true } : {}) });

async function ran(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, SCRIPT);
  await expect.poll(() => scriptText(page)).toBe(SCRIPT);
  await page.keyboard.press("Escape");
  await again(page, press, 1);
}

async function again(page: Page, press: Press, run: number): Promise<void> {
  await press(button(page, "Run"));
  await expect(page.getByTestId("foot-run")).toHaveText(new RegExp(`^Run ${run} at `));
}

/** Ask a statement on the line, and wait until it is answered. */
async function ask(page: Page, statement: string): Promise<Locator> {
  const line = await toConsole(page);
  const before = await consoleEntries(page).count();
  await line.fill(statement);
  await line.press("Enter");
  await expect(consoleEntries(page)).toHaveCount(before + 1);
  const entry = consoleEntries(page).nth(before);
  await expect(entry).not.toHaveClass(/running/);
  return entry;
}

test("one line says what a statement would give before ↵, and a file is written only by ↵", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ran(page, press);
  const line = await toConsole(page);
  const says = async (typed: string, words: string | RegExp) => {
    await line.fill(typed);
    await expect(peek(page)).toHaveText(words);
  };
  await says("pay.mean(wage)", "6.25");
  await says("let older = pay.where(educ > 8)", "older Frame 3 × 2");
  await says("pay.where(educ > 8)", "Frame 3 × 2");
  await says("pay.mean(wagee) ", /Did you mean wage\?$/);
  await says("pay.mean(", /mean\(/);
  await says(":vars", /:save/);
  await says('pay.save("data/pay.csv")', "It writes a file once it is asked");
  // Nothing was asked, no name was made, and no file is there.
  await expect(consoleEntries(page)).toHaveCount(0);
  await expect(page.getByTestId("console-names")).toHaveCount(0);
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run 1 at /);
  await line.press("Enter");
  await expect(consoleEntries(page)).toHaveCount(1);
  await expect(consoleEntries(page).first()).not.toHaveClass(/running/);
  await expect(peek(page)).toHaveText("");
});

test("Into the script writes a statement with what it needs, under the names it reads, and ⌘Z or Undo takes it back", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ran(page, press);
  await cursorTo(page, 1);
  await ask(page, "let top = pay.where(educ > 8)");
  await ask(page, "let spare = 1");
  const last = await ask(page, "top.mean(wage)");
  await press(button(last, "Into the script"));
  const written = `let pay = frame(wage = [3.0, 5.0, 8.0, 9.0], educ = [8, 10, 12, 16])
let top_2 = pay.where(educ > 8)
top_2.mean(wage)
let top = pay.max(wage)
`;
  await expect.poll(() => scriptText(page)).toBe(written);
  await expect(peek(page)).toContainText(
    "Written at lines 2 to 3, with top_2, which it needs. The script has top already, so this one is top_2. It has not run yet.",
  );
  await expect(last).toContainText("in the script, line 3");
  await press(button(peek(page), "Undo"));
  await expect.poll(() => scriptText(page)).toBe(SCRIPT);
  await expect(button(last, "Into the script")).toBeVisible();

  // Two chosen at the left go in together, and ⌘Z in the script takes both back.
  for (const name of ["let spare = 1", "top.mean(wage)"]) {
    const box = page.getByRole("checkbox", { name: `Choose ${name}` });
    await box.focus();
    await page.keyboard.press("Space");
    await expect(box).toBeChecked();
  }
  await press(button(pane(page), "Put 2 into the script"));
  await expect
    .poll(() => scriptText(page))
    .toBe(written.replace("top_2.mean", "let spare = 1\ntop_2.mean"));
  await expect(button(pane(page), "Choose none")).toHaveCount(0);
  await editor(page).press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(SCRIPT);

  // ⌘↵ on the line writes without asking.
  const line = await toConsole(page);
  await line.fill("print(top)");
  await line.press("ControlOrMeta+Enter");
  await expect.poll(() => scriptText(page)).toContain("print(top");
  await expect(consoleEntries(page)).toHaveCount(3);
});

test("an answer kept in view is asked again after each run, the old value beside the new, and the answers from before a run are asked again", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ran(page, press);
  const first = await ask(page, "pay.mean(wage)");
  await ask(page, "pay.n_rows()");
  await first.hover();
  await press(button(first, "Keep in view"));
  const kept = page.getByTestId("kept-answer");
  await expect(kept).toHaveCount(1);
  await expect(kept).toContainText("6.25");
  await expect(button(first, "Keep in view")).toBeDisabled();
  await expect(page.getByTestId("console-turn")).toHaveCount(0);

  // The script changed and run: the answer in view is the new one, with the old beside it.
  await write(page, SCRIPT.replace("3.0", "7.0"));
  await page.keyboard.press("Escape");
  await again(page, press, 2);
  await expect(kept).toContainText("7.25");
  await expect(kept).toContainText("was 6.25, before run 2");
  const turn = page.getByTestId("console-turn");
  await expect(turn).toContainText(/^Run 2, .*The answers above are from before it\./);
  await expect(first).toContainText("6.25");

  await press(button(turn, "Ask them again"));
  await expect(first.getByTestId("console-changed")).toHaveText("Changed by run 2.");
  await expect(first).toContainText("7.25");
  await expect(turn).toHaveCount(0);
  await expect(page.getByTestId("console-changed")).toHaveCount(1);
  await expect(consoleEntries(page)).toHaveCount(2);

  // A run that changes nothing: the old value goes.
  await again(page, press, 3);
  await expect(kept).not.toContainText("was");
  await expect(kept).toContainText("7.25");
  await press(button(kept, /^No longer keep/));
  await expect(kept).toHaveCount(0);
});

test("⌥↵ in the script asks the selection, and with none the name the statement makes", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ran(page, press);
  await cursorTo(page, 2);
  await page.keyboard.press("Alt+Enter");
  await expect(consoleEntries(page)).toHaveCount(1);
  await expect(consoleEntries(page).first()).toContainText("9");
  await expect(consoleEntries(page).first().locator(".asked")).toHaveText("top");
  await cursorTo(page, 2);
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  await page.keyboard.press("Alt+Enter");
  await expect(consoleEntries(page)).toHaveCount(2);
  await expect(consoleEntries(page).nth(1).locator(".asked")).toHaveText("pay.max(wage)");
  // The script is as it was, and the line of the console empty.
  expect(await scriptText(page)).toBe(SCRIPT);
  await expect.poll(() => consoleText(page)).toBe("");
});
