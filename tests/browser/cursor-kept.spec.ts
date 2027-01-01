// The script shown again from another place, as the reader left it (release 0.5, step 38;
// placed there by the owner on 30 December 2026, from the decisions of step 14, point 15). The
// editor is made anew each time the Script place is shown. Until this step it then did once
// more the last thing it had been asked: the cursor went to the line last asked for, by a
// section of the outline or by **Back to the script**, or to the statement after the one last
// run; and an edit of the console taken back was taken back again, with what was typed since.
import type { Locator, Page } from "@playwright/test";
import {
  cursorTo,
  editor,
  expect,
  ownProject,
  scriptText,
  test,
  toConsole,
  write,
} from "./support";

type Press = (target: Locator) => Promise<void>;
// The Outline button is off as Zemp Lite starts.
test.use({ outlineButtons: true });

const SCRIPT = "// # One\nlet a = 1\nlet b = 2\n// # Two\nlet c = 3\nprint(a + b + c)\n";

async function begun(page: Page, press: Press, text = SCRIPT): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText("engine Zeff 0.11.0 ready");
  await write(page, text);
}
const place = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Places" }).getByRole("button", { name, exact: true });
const section = (page: Page, name: string) =>
  page
    .getByRole("complementary", { name: "Script: the left pane" })
    .locator("button.go")
    .filter({ hasText: name });
const line = (page: Page) => page.locator(".cm-lineNumbers .cm-activeLineGutter");

test("the script shown again has its cursor where it was left, not on the line last asked for nor after the statement last run", async ({
  page,
  press,
}) => {
  await begun(page, press);
  await press(
    page
      .getByRole("toolbar", { name: "Script: its panes and its controls" })
      .getByRole("button", { name: "Outline", exact: true }),
  );
  // A section of the outline puts the cursor on its heading; the reader then goes elsewhere.
  await press(section(page, "Two"));
  await expect(line(page)).toHaveText("4");
  await cursorTo(page, 2);
  await page.keyboard.press("End");
  await press(place(page, "Data"));
  await expect(editor(page)).toHaveCount(0);
  await press(place(page, "Script"));
  await expect(line(page)).toHaveText("2");
  await editor(page).focus();
  await page.keyboard.type("0");
  await expect.poll(() => scriptText(page)).toContain("let a = 10\n");

  // A statement run moves the cursor to the next one; the reader then goes elsewhere.
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(line(page)).toHaveText("3");
  await cursorTo(page, 5);
  await press(place(page, "Help"));
  await expect(editor(page)).toHaveCount(0);
  await press(place(page, "Script"));
  await expect(line(page)).toHaveText("5");

  // A line asked for from another place is still gone to.
  await press(section(page, "One"));
  await expect(line(page)).toHaveText("1");
});

test("the script left after Back to the script had gone to another line is shown again where it was left", async ({
  page,
  press,
}) => {
  await begun(page, press);
  await cursorTo(page, 6);
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+F1");
  await press(page.getByTestId("help-came").getByRole("button", { name: "Back to the script" }));
  await expect(line(page)).toHaveText("6");
  await cursorTo(page, 3);
  await press(place(page, "Data"));
  await expect(editor(page)).toHaveCount(0);
  await press(place(page, "Script"));
  await expect(line(page)).toHaveText("3");
});

test("what was typed after an edit of the console was taken back stays when the script is shown again", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await begun(page, press, "let a = 1\n");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await toConsole(page);
  await page.keyboard.type("let b = a + 1");
  await page.keyboard.press("Enter");
  await press(page.getByRole("button", { name: "Into the script", exact: true }));
  await expect.poll(() => scriptText(page)).toContain("let b = a + 1");
  await press(page.getByRole("button", { name: "Undo", exact: true }));
  await expect.poll(() => scriptText(page)).toBe("let a = 1\n");
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("let mine = 7");
  await press(place(page, "Data"));
  await expect(editor(page)).toHaveCount(0);
  await press(place(page, "Script"));
  await expect.poll(() => scriptText(page)).toBe("let a = 1\nlet mine = 7");
});
