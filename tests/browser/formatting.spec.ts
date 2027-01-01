// Format the script (release 0.5, step 37; open decision #376): the whole script, or the
// statements selected in it, laid out as `zeff fmt` of the carried engine writes them, as one
// step of undo. A script the formatter refuses is left, with its reason. That the layout is
// the released formatter's, for every script, is held by `formatted.node.test.ts`.
import type { Locator, Page } from "@playwright/test";
import { cursorTo, editor, expect, ownProject, scriptText, test, write } from "./support";

const READY = "engine Zeff 0.11.0 ready";
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
type Press = (target: Locator) => Promise<void>;

const TYPED = "let  a=1\n// a note\nlet b   = 2\nprint( a,b )\n";
const WRITTEN = "let a = 1\n// a note\nlet b = 2\nprint(a, b)\n";

async function scratch(page: Page, press: Press, text: string): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, text);
  await expect.poll(() => scriptText(page)).toBe(text);
  await page.keyboard.press("Escape");
}

/** The command chosen from ⌘K; `hint` is what stands beside its name. */
async function format(page: Page, hint: string): Promise<void> {
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("format the script");
  await expect(page.getByRole("option")).toHaveCount(1);
  await expect(page.getByRole("option")).toContainText(hint);
  await page.keyboard.press("Enter");
}

test("the whole script is formatted as one step of undo, the cursor beside the same code, and a second time has nothing to do", async ({
  page,
  press,
}) => {
  await scratch(page, press, TYPED);
  // The cursor after the `b` of the third line.
  await cursorTo(page, 3);
  await page.keyboard.press("Home");
  for (let at = 0; at < 5; at += 1) await page.keyboard.press("ArrowRight");
  await format(page, "the whole of main.zeff");
  await expect(page.getByRole("status")).toHaveText("formatted");
  await expect.poll(() => scriptText(page)).toBe(WRITTEN);
  // The keyboard is the script's again, and what is typed goes in where the cursor was.
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type("2");
  await expect.poll(() => scriptText(page)).toBe(WRITTEN.replace("let b", "let b2"));
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(WRITTEN);
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(TYPED);
  await page.keyboard.press("ControlOrMeta+Shift+Z");
  await expect.poll(() => scriptText(page)).toBe(WRITTEN);
  // It is saved as typing is, and once formatted there is nothing to change.
  await expect(page.getByTestId("shown-file")).toHaveText("main.zeff saved");
  await format(page, "the whole of main.zeff");
  await expect(page.getByRole("status")).toHaveText("nothing to format");
  await expect.poll(() => scriptText(page)).toBe(WRITTEN);
});

test("a selection formats the statements it touches and no others, as one step of undo", async ({
  page,
  press,
}) => {
  await scratch(page, press, TYPED);
  // Lines 2 and 3 chosen whole, which ends at the start of line 4: line 4 is not chosen.
  await cursorTo(page, 2);
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Shift+ArrowDown");
  await format(page, "lines 2 to 3, which are selected");
  await expect(page.getByRole("status")).toHaveText("the selection is formatted");
  const some = TYPED.replace("let b   = 2", "let b = 2");
  await expect.poll(() => scriptText(page)).toBe(some);
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(TYPED);
  // A comment alone is no statement: nothing is changed, and it says so.
  await cursorTo(page, 2);
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  await format(page, "line 2, which is selected");
  await expect(page.getByRole("status")).toHaveText("nothing to format in the selection");
  await expect.poll(() => scriptText(page)).toBe(TYPED);
});

test("a script that does not parse is left as it is, with the line and the reason, and its line is shown", async ({
  page,
  press,
}) => {
  const broken = "let  a=1\nlet b = (1 +\n";
  await scratch(page, press, broken);
  await cursorTo(page, 1);
  await format(page, "the whole of main.zeff");
  const status = page.getByRole("status");
  const words = "not formatted, for line 2: this `(` is never closed";
  await expect(status).toHaveText(words);
  await expect(status).toHaveAttribute("title", words);
  await expect.poll(() => scriptText(page)).toBe(broken);
  // The cursor is on the line, and the line says the error in full.
  await expect(page.locator(".cm-activeLine").first()).toHaveText(/^let b = \(1 \+/);
  await expect(page.getByTestId("error-block")).toContainText("is never closed");
});

test("the command is there while a script is shown, and formats it from another place", async ({
  page,
  press,
}) => {
  await scratch(page, press, TYPED);
  await press(places(page).getByRole("button", { name: "Data" }));
  await format(page, "the whole of main.zeff");
  await expect(page.getByRole("status")).toHaveText("formatted");
  await press(places(page).getByRole("button", { name: "Script" }));
  await expect.poll(() => scriptText(page)).toBe(WRITTEN);
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(TYPED);
});

test("a run's results stay beside their statements where the lines around them are laid out anew", async ({
  page,
  press,
}) => {
  const long =
    'let a   = ["the first of them", "the second of them", "the third of them", "the fourth of them", "the fifth"]';
  await scratch(page, press, `${long}\nprint( 11+1 )\nlet c=3\nprint( 20+c )\n`);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(page.getByTestId("note").filter({ hasText: /^23/ })).toBeVisible();
  await format(page, "the whole of main.zeff");
  await expect(page.getByRole("status")).toHaveText("formatted");
  // The list is on lines of its own now, so each statement after it stands lower.
  await expect.poll(async () => (await scriptText(page)).split("\n").length).toBeGreaterThan(6);
  for (const [print, result] of [
    ["print(11 + 1)", /^12/],
    ["print(20 + c)", /^23/],
  ] as const) {
    await expect(async () => {
      const line = (await page.locator(".cm-line", { hasText: print }).boundingBox())!;
      const note = (await page.getByTestId("note").filter({ hasText: result }).boundingBox())!;
      const middle = note.y + note.height / 2;
      expect(middle).toBeGreaterThan(line.y);
      expect(middle).toBeLessThan(line.y + line.height);
    }).toPass({ timeout: 5_000 });
  }
});
