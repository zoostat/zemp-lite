// The column of Help beside the script (release 0.5, step 13; open decision #387, point 3):
// F1 opens it at the right of the editor, and closes it. It follows the cursor: an error or
// a warning on the cursor's line first, with its message, its meaning and its fix; otherwise
// the name under the cursor, with its usage, its one line, its options, those the reader's
// call sets marked "yours" with what the call gives them, and its first example; and on a
// blank line what it showed last. ⇧F1, or **Open the page**, opens the whole page in Help.
// Its state and its width are kept for each project. Where the engine gives one sure
// replacement for an error, **Change to …** writes it into the line (#377, the fix link).
import type { Locator, Page } from "@playwright/test";
import {
  cursorTo,
  editor,
  expect,
  AMBIGUOUS,
  ambiguousProject,
  ownProject,
  projectButton,
  scriptText,
  test,
  write,
} from "./support";

type Press = (target: Locator) => Promise<void>;

const READY = "engine Zeff 0.11.0 ready";
// Six statements and a loop. The fifth has an error (Z0406), which the check finds.
const SCRIPT = [
  "let wages = dataset(wages)",
  "let young = wages.where(age < 30)",
  "let m = young.reg(log(wage) ~ educ + exper, se: robust)",
  "young.mean(wage)",
  "young.mean()",
  "",
  "for k in 1..3 {",
  "    print(k)",
  "}",
  "",
].join("\n");

const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const row = (page: Page) =>
  page.getByRole("toolbar", { name: "Script: its panes and its controls" });
const helpButton = (page: Page) => row(page).getByRole("button", { name: "Help", exact: true });
const column = (page: Page) => page.getByTestId("help-beside");
const named = (page: Page) => column(page).getByTestId("beside-name");
const does = (page: Page) => column(page).getByTestId("beside-does");
const yours = (page: Page) => column(page).getByTestId("beside-yours");
const option = (page: Page, name: string) => column(page).locator(`[data-option="${name}"]`);
const edge = (page: Page) =>
  page.getByRole("separator", { name: "The width of Help beside the script" });
const title = (page: Page) => page.getByTestId("help-title");
const came = (page: Page) => page.getByTestId("help-came");
const width = async (page: Page) => Math.round((await column(page).boundingBox())?.width ?? 0);

/** The tests' own project with a script in it, kept. */
async function scratch(page: Page, press: Press, script = SCRIPT) {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, script);
  await expect.poll(() => scriptText(page)).toBe(script);
  await expect(page.getByText("saving")).toHaveCount(0);
}

/** The cursor before a column of a line, both counted from 1. */
async function cursorAt(page: Page, line: number, at: number) {
  await cursorTo(page, line);
  for (let now = 1; now < at; now++) await page.keyboard.press("ArrowRight");
}

test("F1 opens Help beside the script on the name under the cursor, and F1 again closes it", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await expect(column(page)).toHaveCount(0);
  await expect(helpButton(page)).toHaveAttribute("aria-pressed", "false");
  await expect(helpButton(page)).toHaveAttribute(
    "title",
    "Show or hide Help beside the script, on what the cursor is on: F1 in the script",
  );
  // The cursor in `reg`, in the third line.
  await cursorAt(page, 3, 16);
  await page.keyboard.press("F1");
  await expect(column(page)).toBeVisible();
  await expect(column(page)).toHaveAttribute("aria-label", "Help beside the script");
  await expect(helpButton(page)).toHaveAttribute("aria-pressed", "true");
  // Help is no place gone to: the script stands where it stood, and the keyboard is in it.
  await expect(page.getByTestId("help")).toHaveCount(0);
  await expect(editor(page)).toBeFocused();
  // The function: its name, its one line and its usage, in the engine's words.
  await expect(named(page)).toHaveText("reg");
  await expect(column(page).getByRole("heading", { level: 2 })).toHaveText("Help: reg");
  await expect(column(page).getByRole("heading", { level: 3 })).toHaveText("reg");
  await expect(does(page)).toHaveText("Linear regression by least squares, with fixed effects");
  await expect(column(page).getByTestId("beside-usage")).toHaveText(
    "data.reg(formula, fe: Terms, se: classical | robust | hc2 | hc3, cluster: Var, weights: Var, weight_type: frequency | analytic | sampling = sampling, level: Float = 0.95)",
  );
  // The reader's call: where it is and what it is called on, and the option it sets.
  await expect(column(page).getByRole("heading", { level: 4 })).toHaveText([
    "Your call",
    "Example",
  ]);
  await expect(column(page).getByTestId("beside-call")).toHaveText(
    "Line 3, on young. The option it sets is marked.",
  );
  // Its first example, the code and what the engine prints for it.
  const example = column(page).getByTestId("beside-example");
  await expect(example).toContainText("> let wages = dataset(wages)");
  await expect(example).toContainText("standard errors: classical");
  // Nothing of it is wider than the column: a long line wraps.
  expect(
    await column(page)
      .locator(".body")
      .evaluate((body) => body.scrollWidth <= body.clientWidth),
  ).toBe(true);
  // F1 again closes it, and the keyboard stays in the script.
  await page.keyboard.press("F1");
  await expect(column(page)).toHaveCount(0);
  await expect(helpButton(page)).toHaveAttribute("aria-pressed", "false");
  await expect(editor(page)).toBeFocused();
  // **Help**, in the row, opens it as F1 does, on what the cursor is on, and its cross closes it.
  await press(helpButton(page));
  await expect(named(page)).toHaveText("reg");
  await press(column(page).getByRole("button", { name: "Close Help" }));
  await expect(column(page)).toHaveCount(0);
  await expect(editor(page)).toBeFocused();
  // F1 with the keyboard in the column closes it too, and gives the keyboard back to the script.
  await page.keyboard.press("F1");
  await expect(column(page)).toBeVisible();
  await column(page).getByRole("region", { name: "What Help says" }).focus();
  await page.keyboard.press("F1");
  await expect(column(page)).toHaveCount(0);
  await expect(editor(page)).toBeFocused();
});

test("the column follows the cursor: a call, a word of the language, a dataset, and an error first of all", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await cursorTo(page, 6);
  await page.keyboard.press("F1");
  // On a blank line, with nothing shown yet, it says what it is for.
  await expect(column(page)).toHaveAttribute("data-shows", "nothing");
  await expect(column(page).getByTestId("beside-none")).toHaveText(
    "Put the cursor on a function's name, or on a line with an error or a warning, and what Help says of it stands here. It follows the cursor.",
  );
  await expect(column(page).getByRole("button", { name: "Open the page" })).toHaveCount(0);
  // A function's name.
  await cursorAt(page, 2, 20);
  await expect(named(page)).toHaveText("where");
  await expect(column(page).getByTestId("beside-call")).toHaveText(
    "Line 2, on wages. It sets no option.",
  );
  // Inside a call, on a variable: the function called. `log`, within it, is its own function.
  await cursorAt(page, 3, 32);
  await expect(named(page)).toHaveText("reg");
  await expect(column(page).getByTestId("beside-call")).toHaveText(
    "Line 3, on young. The option it sets is marked.",
  );
  await cursorAt(page, 3, 20);
  await expect(named(page)).toHaveText("log");
  // A dataset, where `dataset` is given its name; and `dataset` itself.
  await cursorAt(page, 1, 24);
  await expect(named(page)).toHaveText("wages");
  await expect(column(page)).toHaveAttribute("data-shows", "word");
  await expect(does(page)).toHaveText(
    "Synthetic hourly wages of 3,911 workers in 397 firms, 2010 to 2021",
  );
  await cursorAt(page, 1, 16);
  await expect(named(page)).toHaveText("dataset");
  await expect(column(page)).toHaveAttribute("data-shows", "function");
  // The same word as a frame of the script, outside every call, is no dataset and has no
  // page: the column keeps what it showed. (One line down from `dataset`: gone to from the
  // start of its line, the column may have followed the cursor over `let` on the way.)
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("2");
  await page.waitForTimeout(400);
  await expect(named(page)).toHaveText("dataset");
  // A word of the language.
  await cursorAt(page, 7, 2);
  await expect(named(page)).toHaveText("for loops");
  await expect(column(page)).toHaveAttribute("data-shows", "word");
  await expect(does(page)).toHaveText(
    "One loop, over a list, a range or a list of variables. In brackets it collects its results.",
  );
  // A blank line: what it showed last.
  await cursorTo(page, 6);
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("6");
  await page.waitForTimeout(400);
  await expect(named(page)).toHaveText("for loops");
  // A line with an error: the error first, though the cursor is on a function's name.
  await cursorAt(page, 5, 9);
  await expect(named(page)).toHaveText("Z0406");
  await expect(column(page)).toHaveAttribute("data-shows", "message");
  await expect(does(page)).toHaveText("a required argument is missing");
  await expect(column(page).getByRole("heading", { level: 4 })).toHaveText([
    "On line 5",
    "Meaning",
    "Fix",
  ]);
  const said = column(page).getByTestId("beside-said");
  await expect(said).toContainText("> young.mean()");
  await expect(said).toContainText("error[Z0406]: `mean` needs `var`: `var` is missing");
  await expect(column(page).getByTestId("beside-meaning")).toHaveText(
    "The function needs an argument that was not given: the frame, a variable, or at least one definition.",
  );
  await expect(column(page).getByTestId("beside-fix-words")).toHaveText(
    "Give the argument the usage line names.",
  );
  // The engine gives no sure replacement for it: the fix stands in words, with no button.
  await expect(column(page).getByTestId("beside-fix")).toHaveCount(0);
  // The same function on a line with no error: the function.
  await cursorAt(page, 4, 9);
  await expect(named(page)).toHaveText("mean");
  await expect(column(page).getByTestId("beside-call")).toHaveText(
    "Line 4, on young. It sets no option.",
  );
  // The error put right as one types: the column is on the function again.
  await cursorAt(page, 5, 12);
  await expect(named(page)).toHaveText("Z0406");
  await page.keyboard.insertText("wage");
  await expect(named(page)).toHaveText("mean");
  await expect(column(page).getByTestId("beside-call")).toHaveText(
    "Line 5, on young. It sets no option.",
  );
});

test("the options the reader's call sets are marked yours with what it gives them, and a default left is not", async ({
  page,
  press,
}) => {
  const script = [
    "let wages = dataset(wages)",
    "let m = wages.reg(log(wage) ~ educ + exper,",
    "    se: hc3, cluster: worker,",
    "    level: 0.9)",
    "let n = wages.reg(log(wage) ~ educ)",
    "",
  ].join("\n");
  await scratch(page, press, script);
  await cursorAt(page, 2, 16);
  await page.keyboard.press("F1");
  await expect(named(page)).toHaveText("reg");
  await expect(column(page).getByTestId("beside-call")).toHaveText(
    "Line 2, on wages. The options it sets are marked.",
  );
  // Three options set, over three lines of the script: each marked, with what was given.
  await expect(yours(page)).toHaveText(["yours: hc3", "yours: worker", "yours: 0.9"]);
  await expect(option(page, "se:").getByTestId("beside-yours")).toHaveText("yours: hc3");
  await expect(option(page, "cluster:").getByTestId("beside-yours")).toHaveText("yours: worker");
  await expect(option(page, "level:").getByTestId("beside-yours")).toHaveText("yours: 0.9");
  // What the call leaves out is not marked, and says what it is where it is left out.
  await expect(option(page, "fe:").getByTestId("beside-yours")).toHaveCount(0);
  await expect(option(page, "weight_type:")).toContainText("default sampling");
  await expect(option(page, "level:")).toContainText("default 0.95");
  // Every option of the usage has its row, in the usage's order, with the page's words.
  await expect(column(page).locator("[data-option]")).toHaveCount(8);
  await expect(option(page, "se:")).toContainText("Standard-error type");
  // The mark is no colour alone: it is the word, and it is in the accent, bold.
  const mark = option(page, "se:").getByTestId("beside-yours");
  expect(await mark.evaluate((node) => Number(getComputedStyle(node).fontWeight))).toBe(600);
  // From within the call, on a later line of it: the same call.
  await cursorAt(page, 4, 8);
  await expect(named(page)).toHaveText("reg");
  await expect(yours(page)).toHaveCount(3);
  // The other call of the same function sets none.
  await cursorAt(page, 5, 16);
  await expect(column(page).getByTestId("beside-call")).toHaveText(
    "Line 5, on wages. It sets no option.",
  );
  await expect(yours(page)).toHaveCount(0);
  // An option typed is marked as soon as it is there.
  await cursorAt(page, 5, 35);
  await page.keyboard.insertText(", se: robust");
  await expect(yours(page)).toHaveText(["yours: robust"]);
});

test("⇧F1 and Open the page open the whole page in Help, with the way back to the line", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // With the column closed, ⇧F1 opens the page of the name under the cursor.
  await cursorAt(page, 3, 16);
  await page.keyboard.press("Shift+F1");
  await expect(title(page)).toHaveText("reg");
  await expect(came(page).locator(".from")).toHaveText(
    "Opened from main.zeff, line 3: let m = young.reg(log(wage) ~ educ + exper, se: robust)",
  );
  await press(came(page).getByRole("button", { name: "Back to the script" }));
  await expect(page.getByTestId("help")).toHaveCount(0);
  // The cursor is at the start of the line it came from, on `let`, a word of the language.
  await page.keyboard.press("F1");
  await expect(named(page)).toHaveText("Names and let");
  // With the column open, **Open the page** opens the page of what it shows.
  await cursorAt(page, 3, 16);
  await expect(named(page)).toHaveText("reg");
  const open = column(page).getByRole("button", { name: "Open the page" });
  await expect(open).toHaveAttribute(
    "title",
    "Open the whole page in the Help place: ⇧F1 in the script",
  );
  await press(open);
  await expect(title(page)).toHaveText("reg");
  await expect(came(page)).toBeVisible();
  await press(came(page).getByRole("button", { name: "Back to the script" }));
  // Back in the script the column is open as it was left.
  await expect(column(page)).toBeVisible();
  // Inside a call, on a variable: ⇧F1 opens the function called, from the call's line.
  await cursorAt(page, 3, 32);
  await page.keyboard.press("Shift+F1");
  await expect(title(page)).toHaveText("reg");
  await press(came(page).getByRole("button", { name: "Back to the script" }));
  // On a line with an error: the page of its code, with the reader's line first.
  await cursorAt(page, 5, 9);
  await expect(named(page)).toHaveText("Z0406");
  await page.keyboard.press("Shift+F1");
  await expect(title(page)).toHaveText("Z0406");
  await expect(page.getByTestId("help-page")).toContainText("young.mean()");
  await press(places(page).getByRole("button", { name: "Script" }));
  // A word of the language: its page.
  await cursorAt(page, 7, 2);
  await expect(named(page)).toHaveText("for loops");
  await page.keyboard.press("Shift+F1");
  await expect(title(page)).toHaveText("for loops");
  await press(places(page).getByRole("button", { name: "Script" }));
  // On a blank line the column shows what it showed last, and ⇧F1 opens that page. (Shown
  // again from the side menu, the script has its cursor on the line last asked for, the third,
  // on a `let`, and the column follows it there: so the word is gone to first.)
  await cursorAt(page, 7, 2);
  await expect(named(page)).toHaveText("for loops");
  await cursorTo(page, 6);
  await expect(named(page)).toHaveText("for loops");
  await page.keyboard.press("Shift+F1");
  await expect(title(page)).toHaveText("for loops");
});

test("the column is 450 pixels wide, its edge moves it, and its state and width are the project's", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await scratch(page, press);
  await cursorAt(page, 3, 16);
  await page.keyboard.press("F1");
  await expect(named(page)).toHaveText("reg");
  expect(await width(page)).toBe(450);
  // It stands at the right of the editor, to the window's edge, under the row.
  const box = (await column(page).boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
  expect(Math.round(box.x + box.width)).toBe(1280);
  const sheet = (await page.locator(".sheet").boundingBox()) ?? { x: 0, width: 0 };
  expect(sheet.x + sheet.width).toBeLessThanOrEqual(box.x + 1);
  // The edge says where it stands, and the arrow keys move it by 16 pixels.
  await expect(edge(page)).toHaveAttribute("aria-valuenow", "450");
  await expect(edge(page)).toHaveAttribute("aria-valuemin", "300");
  await expect(edge(page)).toHaveAttribute("aria-valuemax", "640");
  await edge(page).focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => width(page)).toBe(482);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => width(page)).toBe(466);
  // Dragged by the pointer: the column's left edge goes where the pointer is.
  const at = (await edge(page).boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };
  await page.mouse.move(at.x + at.width / 2, at.y + 200);
  await page.mouse.down();
  await page.mouse.move(880, at.y + 220, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => width(page)).toBe(400);
  // No narrower than 300 pixels and no wider than 640, less what the window must keep.
  for (let step = 0; step < 10; step++) {
    await edge(page).focus();
    await page.keyboard.press("ArrowRight");
  }
  await expect.poll(() => width(page)).toBe(300);
  for (let step = 0; step < 4; step++) await page.keyboard.press("ArrowLeft");
  await expect.poll(() => width(page)).toBe(364);
  await expect(page.getByText("saving")).toHaveCount(0);
  // Left and come back to, the project has its column open, at the width it was given.
  await press(page.getByRole("button", { name: "All projects" }));
  await press(projectButton(page, "Sandbox"));
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(column(page)).toBeVisible();
  expect(await width(page)).toBe(364);
  await expect(helpButton(page)).toHaveAttribute("aria-pressed", "true");
});

for (const [wide, high, drawn] of [
  [1024, 768, 360],
  [1100, 768, 436],
  [1180, 640, 450],
  [1440, 900, 450],
] as const) {
  test(`in a window of ${wide} pixels the column is ${drawn} wide, and nothing runs off the window`, async ({
    page,
    press,
  }) => {
    await page.setViewportSize({ width: wide, height: high });
    await scratch(page, press);
    await cursorAt(page, 3, 16);
    await page.keyboard.press("F1");
    await expect(named(page)).toHaveText("reg");
    expect(await width(page)).toBe(drawn);
    // The window does not scroll sideways, and the column's words stay within it.
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
    expect(
      await column(page)
        .locator(".body")
        .evaluate((body) => body.scrollWidth <= body.clientWidth),
    ).toBe(true);
    // The script keeps the rest, and can still be typed in.
    const sheet = (await page.locator(".sheet").boundingBox()) ?? { x: 0, width: 0 };
    expect(sheet.width).toBeGreaterThanOrEqual(wide - drawn - 60);
    // On an error, too.
    await cursorAt(page, 5, 9);
    await expect(named(page)).toHaveText("Z0406");
    expect(
      await column(page)
        .locator(".body")
        .evaluate((body) => body.scrollWidth <= body.clientWidth),
    ).toBe(true);
  });
}

test("Change to … in the column writes the engine's one sure replacement into the line, and undo takes it back", async ({
  page,
  press,
}) => {
  await ambiguousProject(page);
  await cursorAt(page, 2, 10);
  await page.keyboard.press("F1");
  await expect(named(page)).toHaveText("Z0109");
  await expect(column(page).getByTestId("beside-said")).toContainText("> let a = mean(2.0)");
  // The button names what it writes, and the note beside it says where, and how it is undone.
  const change = column(page).getByTestId("beside-fix");
  await expect(change).toHaveText("Change to helpers::mean");
  await expect(change).toHaveAttribute("data-kind", "form");
  await expect(column(page).locator(".fix .note")).toHaveText(
    /^Writes it into line 2\. (⌘Z|Ctrl Z) takes it back\.$/,
  );
  // The fix in words stands under it, as for any message.
  await expect(column(page).getByTestId("beside-fix-words")).not.toHaveText("");
  await press(change);
  await expect
    .poll(() => scriptText(page))
    .toBe(AMBIGUOUS.replace("let a = mean(2.0)", "let a = helpers::mean(2.0)"));
  // The keyboard is in the script, after what was written, and the line's error goes.
  await expect(editor(page)).toBeFocused();
  await expect(named(page)).not.toHaveText("Z0109");
  // Undo takes it back, in one step, and the error is on the line again.
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(AMBIGUOUS);
  await cursorAt(page, 2, 10);
  await expect(named(page)).toHaveText("Z0109");
  await expect(change).toHaveText("Change to helpers::mean");
  // The other line with the same error has its own: written there, where the name stands.
  await cursorAt(page, 3, 14);
  await expect(column(page).getByTestId("beside-said")).toContainText("> let b = 3.0.mean()");
  await expect(column(page).locator(".fix .note")).toHaveText(/^Writes it into line 3\./);
  await press(change);
  await expect
    .poll(() => scriptText(page))
    .toBe(AMBIGUOUS.replace("3.0.mean()", "3.0.helpers::mean()"));
});

test("Change to … under an error's line is a link that writes the same replacement", async ({
  page,
  press,
}) => {
  await ambiguousProject(page);
  // What is said of the line, unfolded under it.
  await press(page.getByText("Show error").first());
  const block = page.locator(".cm-zemp-error-block").first();
  await expect(block).toContainText("Z0109");
  const change = block.getByTestId("error-fix");
  await expect(change).toHaveText("Change to helpers::mean");
  await expect(change).toHaveAttribute("data-kind", "link");
  await expect(change).toHaveAttribute("role", "link");
  // Before the link to the code's page.
  await expect(block.locator(".cm-zemp-error-links").getByRole("link")).toHaveText([
    "Change to helpers::mean",
    "Page of Z0109",
  ]);
  await press(change);
  await expect
    .poll(() => scriptText(page))
    .toBe(AMBIGUOUS.replace("let a = mean(2.0)", "let a = helpers::mean(2.0)"));
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(AMBIGUOUS);
});
