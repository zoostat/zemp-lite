// The console, a pane of the window (release 0.5, step 32; open decision #435, points 1, 2, 4,
// 6 and 10 to 12): it opens under the place shown or beside it, its edge dragged, and stands
// open in every place; a line that grows; each statement with its answer under it; a slip put
// right by a button; the names at the right; and its plots listed apart in Plots.
import type { Locator, Page } from "@playwright/test";
import {
  consoleClosed,
  consoleEntries,
  consoleText,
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
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const place = (page: Page, name: string) => places(page).getByRole("button", { name, exact: true });
const edge = (page: Page) => page.getByRole("separator", { name: /of the console$/ });

async function begun(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, SCRIPT);
  await expect.poll(() => scriptText(page)).toBe(SCRIPT);
  await page.keyboard.press("Escape");
}

async function ran(page: Page, press: Press): Promise<void> {
  await begun(page, press);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run 1 at /);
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

/** A line of the console's own **View ▾**. */
async function view(page: Page, press: Press, name: string | RegExp): Promise<void> {
  await press(pane(page).getByRole("button", { name: "View: the console" }));
  await press(page.getByRole("menu").getByText(name, { exact: true }));
}

test("the pane opens from the foot and by its key, is dragged and moved beside the place, and stands in every place", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ran(page, press);
  await expect(pane(page)).toHaveCount(0);
  await press(consoleClosed(page));
  await expect(page.getByRole("textbox", { name: /^Console: a statement/ })).toBeFocused();
  await expect(consoleClosed(page)).toHaveCount(0);
  await expect(page.getByTestId("console-after")).toHaveText("after main.zeff, run 1");

  // Under the script, 300 pixels high; its edge is dragged by the pointer and by the arrows.
  const height = async () => Math.round((await pane(page).boundingBox())!.height);
  expect(await height()).toBe(300);
  const at = (await edge(page).boundingBox())!;
  await page.mouse.move(at.x + 200, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x + 200, at.y + at.height / 2 - 100, { steps: 4 });
  await page.mouse.up();
  await expect.poll(height).toBeGreaterThanOrEqual(396);
  await expect.poll(height).toBeLessThanOrEqual(404);
  const dragged = await height();
  await edge(page).focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(height).toBe(dragged - 20);

  // Esc closes it; ⌃` opens it as it was left, and moves between it and the script.
  await (await toConsole(page)).focus();
  await page.keyboard.press("Escape");
  await expect(pane(page)).toHaveCount(0);
  await editor(page).focus();
  await page.keyboard.press("Control+Backquote");
  const line = page.getByRole("textbox", { name: /^Console: a statement/ });
  await expect(line).toBeFocused();
  expect(await height()).toBe(dragged - 20);
  await page.keyboard.press("Control+Backquote");
  await expect(editor(page)).toBeFocused();
  await expect(pane(page)).toBeVisible();

  // It stays open from place to place, with what was asked in it.
  await ask(page, "print(top)");
  for (const name of ["Data", "Plots", "Paper", "Script"]) {
    await press(place(page, name));
    await expect(pane(page), name).toBeVisible();
    await expect(consoleEntries(page), name).toHaveCount(1);
  }

  // Beside the script: a column of the window's whole height, the names under the answers.
  await view(page, press, "Beside the script");
  const beside = (await pane(page).boundingBox())!;
  expect(Math.round(beside.width)).toBe(470);
  expect(beside.height).toBeGreaterThan(700);
  expect(Math.round(beside.x + beside.width)).toBe(1440);
  // In a window too narrow for it, it is under the place, and its line in View says why.
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect.poll(async () => (await pane(page).boundingBox())!.width).toBeGreaterThan(700);
  await press(pane(page).getByRole("button", { name: "View: the console" }));
  await expect(page.getByRole("menu")).toContainText("Beside the script");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(async () => Math.round((await pane(page).boundingBox())!.width)).toBe(470);
});

test("how the console stands is kept with the project", async ({ page, press, browserName }) => {
  // The WebKit of these tests keeps no project over a reload.
  test.skip(browserName === "webkit", "WebKit's tests keep nothing over a reload");
  await page.setViewportSize({ width: 1440, height: 900 });
  await begun(page, press);
  await toConsole(page);
  await edge(page).focus();
  for (let at = 0; at < 3; at += 1) await page.keyboard.press("ArrowUp");
  await expect.poll(async () => Math.round((await pane(page).boundingBox())!.height)).toBe(360);
  // The view is written a moment after it changes.
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(pane(page)).toBeVisible();
  expect(Math.round((await pane(page).boundingBox())!.height)).toBe(360);
});

test("three statements keep their answers under them: a value, a name made, and a long one cut to 13 lines", async ({
  page,
  press,
}) => {
  await ran(page, press);
  const first = await ask(page, "pay.mean(wage)");
  await expect(first.getByTestId("console-printed")).toHaveText("6.25");
  const second = await ask(page, "let gap = top - pay.min(wage)");
  await expect(second.getByTestId("console-made")).toHaveText(/^gap\s+Float$/);
  const third = await ask(page, "for i in 1..41 { print(i) }");
  const printed = third.getByTestId("console-printed");
  const lines = async () => (await printed.innerText()).trimEnd().split("\n").length;
  expect(await lines()).toBe(13);
  const all = third.getByRole("button", { name: /^All \d+ lines$/ });
  const of = Number(/\d+/.exec(await all.innerText())![0]);
  await press(all);
  expect(await lines()).toBe(of);
  await press(third.getByRole("button", { name: "The first 13 lines" }));
  expect(await lines()).toBe(13);
  // The script is as it was: nothing was written into it.
  expect(await scriptText(page)).toBe(SCRIPT);
  // ⌃L clears the answers, and what was made stays.
  await (await toConsole(page)).focus();
  await page.keyboard.press("Control+l");
  await expect(consoleEntries(page)).toHaveCount(0);
  const fourth = await ask(page, "print(gap)");
  await expect(fourth.getByTestId("console-printed")).toHaveText("6");
});

test("the line grows: ↵ in an open bracket and ⇧↵ start a line, and several statements are asked in turn", async ({
  page,
  press,
}) => {
  await ran(page, press);
  const line = await toConsole(page);
  await line.focus();
  await page.keyboard.type("pay.mean(");
  await page.keyboard.press("Escape");
  await toConsole(page);
  await line.focus();
  // The bracket was closed as it was typed, so the statement is whole; its half is taken away.
  await line.fill("pay.mean(");
  await page.keyboard.press("Enter");
  await expect.poll(() => consoleText(page)).toBe("pay.mean(\n    ");
  await expect(consoleEntries(page)).toHaveCount(0);
  // A list typed with its brackets closed for it: ↵ after `[` and after a comma starts a line.
  await line.fill("");
  await page.keyboard.type("sum([");
  await page.keyboard.press("Enter");
  await page.keyboard.type("1,");
  await page.keyboard.press("Enter");
  await page.keyboard.type("2");
  await expect.poll(() => consoleText(page)).toBe("sum([\n    1,\n    2\n])");
  await expect(consoleEntries(page)).toHaveCount(0);
  await line.fill("pay.mean(\n    wage)");
  await page.keyboard.press("Enter");
  await expect(consoleEntries(page).last().getByTestId("console-printed")).toHaveText("6.25");
  // ⇧↵ after a whole statement: a second one under it, and ↵ asks both.
  await line.fill("print(1)");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.insertText("print(2)");
  await expect.poll(() => consoleText(page)).toBe("print(1)\nprint(2)");
  await page.keyboard.press("Enter");
  await expect(consoleEntries(page)).toHaveCount(3);
  await expect(consoleEntries(page).nth(1).getByTestId("console-printed")).toHaveText("1");
  await expect(consoleEntries(page).nth(2).getByTestId("console-printed")).toHaveText("2");
});

test("a slip is said in one sentence with its word underlined, and a button asks with the word put right", async ({
  page,
  press,
}) => {
  await ran(page, press);
  const entry = await ask(page, "pay.mean(wagge)");
  await expect(entry).toHaveClass(/failed/);
  await expect(entry.getByTestId("slip")).toHaveText(
    "no variable wagge in pay. Did you mean wage?",
  );
  await expect(entry.getByTestId("wrong")).toHaveText("wagge");
  await press(entry.getByRole("button", { name: "Ask with wage" }));
  await expect(consoleEntries(page)).toHaveCount(2);
  await expect(consoleEntries(page).last().getByTestId("console-printed")).toHaveText("6.25");
  await expect(page.getByRole("textbox", { name: /^Console: a statement/ })).toBeFocused();
  // Its page of Help is one press away.
  await press(entry.getByRole("button", { name: "Explain" }));
  await expect(page.getByTestId("help-page")).toBeVisible();
  await expect(pane(page)).toBeVisible();
});

test("the names made here and the script's stand at the right: onto the line by a press, and forgotten with what rests on them", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ran(page, press);
  await toConsole(page);
  const made = page.getByTestId("console-names").getByRole("listitem");
  const own = page.getByTestId("console-own").getByRole("button");
  await expect(own).toHaveText(["pay", "top"]);
  await expect(made).toHaveCount(0);
  await ask(page, "let half = top / 2");
  await ask(page, "let quarter = half / 2");
  await ask(page, "let top = 1");
  await expect(made).toHaveCount(3);
  await expect(made.nth(2)).toContainText("in place of the script’s top, here only");
  const line = await toConsole(page);
  await line.fill("");
  await press(own.first());
  await expect.poll(() => consoleText(page)).toBe("pay");
  await expect(line).toBeFocused();
  // × on `half` takes `quarter`, made from it, and leaves `top`.
  await press(page.getByRole("button", { name: "Forget half" }));
  await expect(made).toHaveCount(1);
  await expect(made.first()).toContainText("top");
  const gone = await ask(page, "print(quarter)");
  await expect(gone).toHaveClass(/failed/);
  // Forget the names made here: the console starts afresh, and the script's `top` is seen again.
  await view(page, press, "Forget the names made here");
  await expect(made).toHaveCount(0);
  const back = await ask(page, "print(top)");
  await expect(back.getByTestId("console-printed")).toHaveText("9");
  // The names are hidden from View.
  await view(page, press, "Names and kept answers");
  await expect(own).toHaveCount(0);
});

test("a name made in the console that the script no longer allows is let go, and the console goes on answering", async ({
  page,
  press,
}) => {
  await ran(page, press);
  await ask(page, "let half = top / 2");
  await write(page, "let other = 4\n");
  await expect.poll(() => scriptText(page)).toBe("let other = 4\n");
  // Until the script runs again the console asks after the script as it last ran.
  const before = await ask(page, "print(half)");
  await expect(before.getByTestId("console-printed")).toHaveText("4.5");
  await expect(page.getByTestId("console-after")).toHaveText(
    "after main.zeff, run 1, edited since",
  );
  await page.keyboard.press("Escape");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run 2 at /);
  const after = await ask(page, "print(other)");
  await expect(after.getByTestId("console-printed")).toHaveText("4");
  await expect(after).toContainText("let half = top / 2 and print(half) no longer run");
});

test("a plot asked in the console is drawn small in its answer, and listed apart in Plots", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ran(page, press);
  const entry = await ask(page, "pay.plot(x: educ, y: wage).points()");
  await expect(entry).toHaveClass(/done/);
  await expect(entry.getByTestId("console-plot").getByRole("img").first()).toBeVisible({
    timeout: 20_000,
  });
  await press(entry.getByRole("button", { name: "Open in Plots" }));
  await expect(place(page, "Plots")).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Asked in the console").first()).toBeVisible();
  await expect(page.getByRole("complementary", { name: "The plot" })).toContainText(
    "in the console, after scripts/main.zeff",
  );
});
