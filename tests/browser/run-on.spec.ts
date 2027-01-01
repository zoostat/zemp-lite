// After a statement is run alone the cursor moves on, and the view follows the result
// (release 0.3.2, step 5; open decision #257, amended on 30 November 2026). After ⌘↵, and
// after a click on the run key, the cursor goes to the start of the next statement, past
// blank lines and comments, so that the keys pressed again and again run a script one
// statement at a time; after the last statement it goes to an empty line under it, which is
// added where there is none (amended on 3 December 2026: until then it stayed, between the
// brackets of `d.variables()` closed as typed). **Run the statement and stay**, in ⌘K, leaves it. The view shows the result of the statement run: it scrolls just enough when
// the result fits, puts the statement near the top when the result is taller than the place,
// and does not move when the result is in view; **Run** of the whole script does not move it.
import type { Locator, Page } from "@playwright/test";
import { editor, expect, scriptText, test, write, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

/** The owner's script of 29 November 2026, with a comment and blank lines among its statements. */
const SCRIPT = [
  "let f = frame(x = [2,5,7])",
  "type_of(f)",
  "",
  "// the mean, then the spread",
  "f.mean(x)",
  "f.sd(x)",
  "let xs = [3, 1, 4, 1, 5, 9]",
  "xs[1]",
  "// the end",
  "",
].join("\n");

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

const active = (page: Page) => page.locator(".cm-lineNumbers .cm-activeLineGutter");
const block = (page: Page, line: number) =>
  editor(page).locator(`[data-testid="block"][data-line="${line}"]`);
const pane = (page: Page) => page.getByRole("region", { name: "Script with its notes and output" });
const key = (page: Page) => editor(page).getByTestId("run-key");

/** The cursor at the start of the script's first line, by the keyboard. */
async function toTop(page: Page): Promise<void> {
  await editor(page).focus();
  const mac = await page.evaluate(() => /Mac|iPhone|iPad/.test(navigator.platform));
  await page.keyboard.press(mac ? "Meta+ArrowUp" : "Control+Home");
  await expect(active(page)).toHaveText("1");
}

/**
 * The statement's keys, and the run they start seen to its end: the foot's sentence becomes
 * that of another run. (Waiting for the page's "done" is not enough: it is still there from
 * the run before for the moment the keys take to begin, and keys pressed while a run goes do
 * nothing.)
 */
async function runHere(page: Page): Promise<void> {
  const foot = page.getByTestId("foot-run");
  const before = (await foot.textContent()) ?? "";
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(foot).not.toHaveText(before);
  await expect(foot).not.toHaveAttribute("data-state", "running");
  await expect(foot).toHaveText(/^Run \d+ at /);
}

/** Where the place stands, and where a statement and its result stand in it. */
async function seen(page: Page, line: number) {
  return pane(page).evaluate((scroller, at) => {
    const within = scroller.getBoundingClientRect();
    const rows = [...scroller.querySelectorAll<HTMLElement>(".cm-content > .cm-line")];
    const statement = rows[at - 1]!.getBoundingClientRect();
    const result = scroller
      .querySelector(`[data-testid="block"][data-line="${at}"]`)
      ?.getBoundingClientRect();
    return {
      scrolled: Math.round(scroller.scrollTop),
      high: Math.round(within.height),
      // From the top of the place.
      statement: Math.round(statement.top - within.top),
      resultTop: result === undefined ? null : Math.round(result.top - within.top),
      // From the bottom of the place: negative when it is in view.
      resultBelow: result === undefined ? null : Math.round(result.bottom - within.bottom),
      resultHigh: result === undefined ? null : Math.round(result.height),
    };
  }, line);
}

test("the keys pressed again and again run a script one statement at a time, past blank lines and comments; after the last the cursor is on a new empty line under it", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(page, SCRIPT);
  await toTop(page);
  // Line 1 binds a frame: the cursor goes on to line 2.
  await runHere(page);
  await expect(active(page)).toHaveText("2");
  await expect(editor(page)).toBeFocused();
  // Line 2 prints; then the blank line and the comment are passed over, to line 5.
  await runHere(page);
  await expect(block(page, 2).getByTestId("printed")).toHaveText("Frame");
  await expect(active(page)).toHaveText("5");
  await runHere(page);
  await expect(block(page, 5).getByTestId("printed")).toHaveText("4.666667");
  await expect(active(page)).toHaveText("6");
  await runHere(page);
  await expect(block(page, 6).getByTestId("printed")).toHaveText("2.516611");
  await expect(active(page)).toHaveText("7");
  await runHere(page);
  await expect(active(page)).toHaveText("8");
  // The last statement (open decision #257, as amended on 3 December 2026): it runs, and the
  // cursor goes to a new empty line under it. A comment stood under it: the line is added
  // between the two.
  await runHere(page);
  await expect(block(page, 8).getByTestId("printed")).toHaveText("3");
  await expect(active(page)).toHaveText("9");
  const added = SCRIPT.replace("xs[1]\n", "xs[1]\n\n");
  await expect.poll(() => scriptText(page)).toBe(added);
  // The result stays with its statement: it is over the new line, not under it.
  const tops = await editor(page).evaluate((content) => {
    const top = (found: Element | null | undefined) => found?.getBoundingClientRect().top ?? -1;
    const rows = [...content.querySelectorAll(":scope > .cm-line")];
    return {
      statement: top(rows[7]),
      result: top(content.querySelector('[data-testid="block"][data-line="8"]')),
      line: top(rows[8]),
    };
  });
  expect(tops.result).toBeGreaterThan(tops.statement);
  expect(tops.line).toBeGreaterThan(tops.result);
  // The run was of the script with that line: the page is not "edited since" its run.
  await expect(page.getByTestId("foot-run")).not.toHaveAttribute("data-state", "edited");
  // On the empty line the keys move nothing and add no line, however often they are pressed.
  await page.keyboard.press("ControlOrMeta+Enter");
  await page.keyboard.press("ControlOrMeta+Enter");
  await page.waitForTimeout(600);
  await expect(page.getByTestId("foot-run")).not.toHaveAttribute("data-state", "running");
  await expect(active(page)).toHaveText("9");
  expect(await scriptText(page)).toBe(added);
  // What is typed there is the next statement, which runs in its turn, and the cursor goes on.
  await page.keyboard.type("xs[2]");
  await runHere(page);
  await expect(block(page, 9).getByTestId("printed")).toHaveText("1");
  await expect(active(page)).toHaveText("10");
  await expect.poll(() => scriptText(page)).toBe(SCRIPT.replace("xs[1]\n", "xs[1]\nxs[2]\n\n"));
  // The line added is an edit as typing is: ⌘Z takes it away, and the cursor is back.
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toBe(SCRIPT.replace("xs[1]\n", "xs[1]\nxs[2]\n"));
  await expect(active(page)).toHaveText("9");
  // The cursor stands at the start of the line it went to: what is typed begins the line.
  await toTop(page);
  await runHere(page);
  await page.keyboard.type("// ");
  await expect.poll(async () => (await scriptText(page)).split("\n")[1]).toBe("// type_of(f)");
});

test("writing at the foot of a script: after each statement the cursor is on an empty line under it, from inside brackets closed as typed too", async ({
  page,
  press,
}) => {
  // The owner's case (open decision #257, as amended on 3 December 2026): `d.variables()` typed
  // at the foot of a script, its brackets closed as typed, left the cursor between them.
  await scratch(page, press);
  await write(page, "let d = dataset(wages)");
  await page.keyboard.press("Enter");
  await page.keyboard.type("d.variables(");
  await page.keyboard.press("Escape");
  await expect.poll(() => scriptText(page)).toBe("let d = dataset(wages)\nd.variables()");
  await expect(active(page)).toHaveText("2");
  // The keys, with the cursor between the brackets: the statement runs, a line is added under
  // it where the script ended, and the cursor is at its start.
  await runHere(page);
  await expect(block(page, 2).getByTestId("printed")).toContainText("worker");
  await expect(active(page)).toHaveText("3");
  await expect.poll(() => scriptText(page)).toBe("let d = dataset(wages)\nd.variables()\n");
  // The next statement is typed there and run, and so on down the script.
  await page.keyboard.type("d.n_rows(");
  await page.keyboard.press("Escape");
  await runHere(page);
  await expect(block(page, 3).getByTestId("printed")).toHaveText("18412");
  await expect(active(page)).toHaveText("4");
  await expect
    .poll(() => scriptText(page))
    .toBe("let d = dataset(wages)\nd.variables()\nd.n_rows()\n");
  // Where an empty line is already under the last statement, the cursor goes there and no
  // line is added.
  await page.keyboard.press("ArrowUp");
  await expect(active(page)).toHaveText("3");
  await runHere(page);
  await expect(active(page)).toHaveText("4");
  expect(await scriptText(page)).toBe("let d = dataset(wages)\nd.variables()\nd.n_rows()\n");
  // A click on the run key does the same as the keys.
  await write(page, "let a = 6\nprint(a)");
  await expect(active(page)).toHaveText("2");
  await press(key(page));
  await expect(block(page, 2).getByTestId("printed")).toHaveText("6");
  await expect(active(page)).toHaveText("3");
  await expect.poll(() => scriptText(page)).toBe("let a = 6\nprint(a)\n");
  // Run the statement and stay, from ⌘K, leaves the cursor and adds nothing; so does Run of
  // the whole script.
  await write(page, "let a = 7\nprint(a)");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("Run the statement and stay");
  await expect(page.getByRole("option").first()).toContainText("Run the statement and stay");
  await page.keyboard.press("Enter");
  await expect(block(page, 2).getByTestId("printed")).toHaveText("7");
  await expect(active(page)).toHaveText("2");
  expect(await scriptText(page)).toBe("let a = 7\nprint(a)");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "in sync");
  await expect(active(page)).toHaveText("2");
  expect(await scriptText(page)).toBe("let a = 7\nprint(a)");
});

test("a click on the run key moves the cursor on as the keys do, and Run the statement and stay leaves it", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(page, SCRIPT);
  await toTop(page);
  await page.keyboard.press("ArrowDown");
  await expect(active(page)).toHaveText("2");
  // By the key drawn on the line.
  await press(key(page));
  await expect(block(page, 2).getByTestId("printed")).toHaveText("Frame");
  await expect(active(page)).toHaveText("5");
  // The key is then on the line the cursor went to.
  await expect(key(page)).toHaveAttribute("data-line", "5");
  // From ⌘K, the statement at the cursor is run and the cursor moves on, as by the keys.
  const command = async (name: string) => {
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByRole("combobox", { name: "Type a command" }).fill(name);
    await expect(page.getByRole("option").first()).toContainText(name);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Commands" })).toHaveCount(0);
    await expect(page.getByTestId("foot-run")).not.toHaveAttribute("data-state", "running");
  };
  await command("Run the statement at the cursor");
  await expect(block(page, 5).getByTestId("printed")).toHaveText("4.666667");
  await expect(active(page)).toHaveText("6");
  // Run the statement and stay: it runs, and the cursor is where it was.
  await command("Run the statement and stay");
  await expect(block(page, 6).getByTestId("printed")).toHaveText("2.516611");
  await expect(active(page)).toHaveText("6");
});

test("while a statement runs the keys run nothing more and the cursor does not move: no statement is passed over unrun", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(
    page,
    "for i in 1..2000000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint(1)\nprint(2)\n",
  );
  await toTop(page);
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "running");
  // The cursor went on to the statement after the loop, once.
  await expect(active(page)).toHaveText("4");
  await page.keyboard.press("ControlOrMeta+Enter");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(active(page)).toHaveText("4");
  await press(page.getByRole("button", { name: /^Stop/ }));
  await expect(page.getByTestId("foot-run")).not.toHaveAttribute("data-state", "running", {
    timeout: 20_000,
  });
  await expect(active(page)).toHaveText("4");
});

test("the keys pressed in the instant a run has ended run their statement once it has done, and are not passed over", async ({
  page,
  press,
}) => {
  // Release 0.5, step 39, seen on GitHub's slower machine. A run that has ended in the engine
  // still keeps its files and its record for a moment, and the foot says it has ended from
  // the first of that moment. ⌘↵ pressed then ran nothing, though ⌘⇧↵ was obeyed (step 28).
  // Here the keys are pressed by the page itself, at the very change of the foot, which no
  // press from outside can time.
  await scratch(page, press);
  await write(page, "print(1)\nprint(2)\n");
  await toTop(page);
  const ran = page.getByTestId("foot-run");
  await expect(ran).toHaveText("Not run yet");
  await page.evaluate(() => {
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    const watch = new MutationObserver(() => {
      const foot = document.querySelector('[data-testid="foot-run"]');
      if (!/^\s*Run 1 at /.test(foot?.textContent ?? "")) return;
      watch.disconnect();
      document.body.dataset.pressedAsItEnded = "yes";
      document.querySelector(".cm-content")!.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          ctrlKey: !mac,
          metaKey: mac,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    watch.observe(document.body, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  await page.keyboard.press("ControlOrMeta+Shift+Enter");
  // The statement of the first line ran alone, as the window's second run (the foot counts
  // it with the statement the first run left), and the cursor went on to the next.
  await expect(ran).toHaveText(/^Run 2 at \d+:\d\d, 2 statements in /);
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(active(page)).toHaveText("2");
  await expect(page.locator("body")).toHaveAttribute("data-pressed-as-it-ended", "yes");
});

/**
 * Where a line of the script stands in the place: its top from the top of the place, and its
 * bottom from the bottom of the place, which is negative or nothing when the line is in view.
 */
async function lineIn(page: Page, line: number) {
  return pane(page).evaluate((scroller, at) => {
    const within = scroller.getBoundingClientRect();
    const rows = [...scroller.querySelectorAll<HTMLElement>(".cm-content > .cm-line")];
    const row = rows[at - 1]!.getBoundingClientRect();
    return {
      top: Math.round(row.top - within.top),
      below: Math.round(row.bottom - within.bottom),
    };
  }, line);
}

test("the view shows the result and the line the cursor moved on to: enough to show both, the cursor's line near the foot where they do not fit, and not at all where they are in view", async ({
  page,
  press,
}) => {
  // The owner's case of 30 November 2026: a window of 1,280 by 800, `d.summary()` and then
  // `d.describe()` run in turn by the keys; the second result was drawn at the foot of the
  // window, most of it below, and the view did not move.
  await page.setViewportSize({ width: 1280, height: 800 });
  await scratch(page, press);
  await write(page, "let d = dataset(wages)\nd.summary()\nd.describe()\nd.n_rows()\n");
  await toTop(page);
  // A binding prints nothing: the view is where it was.
  await runHere(page);
  expect((await seen(page, 1)).scrolled).toBe(0);
  // `d.summary()`: its result is under it, in view whole, and so is the line the cursor went
  // on to, under the result.
  await runHere(page);
  await expect(block(page, 2)).toBeVisible();
  await expect(active(page)).toHaveText("3");
  await expect.poll(async () => (await lineIn(page, 3)).below).toBeLessThanOrEqual(0);
  const second = await seen(page, 2);
  expect(second.statement).toBeGreaterThanOrEqual(0);
  expect(second.resultBelow).toBeLessThanOrEqual(0);
  // `d.describe()`: its statement stands under the first result, near the foot of the place.
  // (As amended on 3 December 2026.) The cursor goes on to line 4, and that line is in view
  // with the result's end over it: with the statement too where all of it fits, and near the
  // foot of the place where it does not.
  await runHere(page);
  await expect(block(page, 3)).toBeVisible();
  await expect(active(page)).toHaveText("4");
  await expect
    .poll(async () => {
      const result = await seen(page, 3);
      const cursor = await lineIn(page, 4);
      if (cursor.below > 0 || cursor.top < 0) return "the cursor's line is out of view";
      if (result.resultBelow === null || result.resultBelow > 0)
        return "the result's end is not shown";
      const fits = cursor.top + 22 - result.statement + 24 <= result.high;
      if (fits)
        return result.statement >= 0 ? "ok" : "the statement is out of view though all fits";
      return cursor.below >= -40 ? "ok" : "the cursor's line is not near the foot";
    })
    .toBe("ok");
  const third = await seen(page, 3);
  expect(third.scrolled).toBeGreaterThan(second.scrolled);
  // The last statement: its result, and the new empty line under it for the cursor, in view.
  await runHere(page);
  await expect(block(page, 4)).toBeVisible();
  await expect(active(page)).toHaveText("5");
  await expect.poll(async () => (await lineIn(page, 5)).below).toBeLessThanOrEqual(0);
  expect((await seen(page, 4)).resultBelow).toBeLessThanOrEqual(0);
  // Run again where the statement, its result and the next line are in view: no move.
  await page.keyboard.press("ArrowUp");
  await expect(active(page)).toHaveText("4");
  // (The arrow may have moved the view: the place is read after it.)
  const before = await seen(page, 4);
  expect(before.statement).toBeGreaterThanOrEqual(0);
  await runHere(page);
  await expect(active(page)).toHaveText("5");
  expect((await seen(page, 4)).scrolled).toBe(before.scrolled);
});

test("under a result taller than the place the cursor's line is near the foot, its end over it; Run the statement and stay shows it from its start; and the whole script run leaves the view where it was", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await scratch(page, press);
  // Thirty lines printed by one statement: taller than a place of some 500 pixels.
  await write(
    page,
    `print(1)\nprint(2)\nprint(3)\nprint(4)\nprint(5)\nprint(6)\nfor i in 1..30 {\n    print(i)\n}\nprint(7)\n`,
  );
  await toTop(page);
  for (let down = 0; down < 6; down += 1) await page.keyboard.press("ArrowDown");
  await expect(active(page)).toHaveText("7");
  await runHere(page);
  await expect(block(page, 7)).toBeVisible();
  // The cursor has gone on to line 10, under the result: that line is near the foot of the
  // place, the result's last lines over it, and its start above the window, read by scrolling.
  await expect(active(page)).toHaveText("10");
  await expect
    .poll(async () => {
      const cursor = await lineIn(page, 10);
      return cursor.below <= 0 && cursor.below >= -40;
    })
    .toBe(true);
  const tall = await seen(page, 7);
  expect(tall.resultHigh).toBeGreaterThan(tall.high);
  expect(tall.resultBelow).toBeLessThanOrEqual(0);
  expect(tall.resultTop).toBeLessThan(0);
  // Run the statement and stay: the cursor is left on the statement, and the view shows the
  // result as before the amendment, the statement near the top and the start of the result.
  for (let up = 0; up < 3; up += 1) await page.keyboard.press("ArrowUp");
  await expect(active(page)).toHaveText("7");
  // (The arrows brought the statement to the top of the place: the view is put where the
  // statement stands lower, so that what the run then does to it is seen.)
  await pane(page).evaluate((scroller) => (scroller.scrollTop -= 200));
  expect((await seen(page, 7)).statement).toBeGreaterThan(100);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("Run the statement and stay");
  await expect(page.getByRole("option").first()).toContainText("Run the statement and stay");
  const foot = page.getByTestId("foot-run");
  const sentence = (await foot.textContent()) ?? "";
  await page.keyboard.press("Enter");
  await expect(foot).not.toHaveText(sentence);
  await expect(foot).toHaveText(/^Run \d+ at /);
  await expect(active(page)).toHaveText("7");
  await expect
    .poll(async () => {
      const now = await seen(page, 7);
      return now.statement >= 0 && now.statement <= 40;
    })
    .toBe(true);
  const stayed = await seen(page, 7);
  expect(stayed.resultTop).toBeGreaterThan(stayed.statement);
  expect(stayed.resultBelow).toBeGreaterThan(0);
  // Run of the whole script does not move the view.
  await pane(page).evaluate((scroller) => (scroller.scrollTop = 0));
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(block(page, 10)).toHaveCount(1);
  expect((await seen(page, 1)).scrolled).toBe(0);
});
