// The run key (release 0.3.2, step 4; open decision #255): on the line the cursor is on, and
// on no other, at the right end of the code's column just before the notes, the key itself,
// ⌘↵ (Ctrl+↵ on Windows and Linux), in a small outlined box in the accent. A blank line or a
// comment shows none. Resting on it says Run this statement, its key and what it runs; a
// click does exactly what ⌘↵ does there; while a statement runs the key gives way.
import type { Locator, Page } from "@playwright/test";
import { editor, expect, faintText, scriptText, smallestText, test, write } from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

/** The owner's script of 29 November 2026, with a comment and a long line added. */
const SCRIPT = [
  "let f = frame(x = [2,5,7])",
  "type_of(f)",
  "f.mean(x)",
  "f.sd(x)",
  "// a comment",
  "",
  "let xs = [3, 1, 4, 1, 5, 9]",
  "xs[1]",
  "let long = [1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014, 1015, 1016, 1017, 1018, 1019, 1020, 1021, 1022, 1023, 1024, 1025, 1026, 1027, 1028, 1029, 1030, 1031, 1032, 1033, 1034, 1035, 1036, 1037, 1038, 1039, 1040]",
  "",
].join("\n");
const LINES = SCRIPT.split("\n").length;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

const key = (page: Page) => editor(page).getByTestId("run-key");
/** What the key says, which is put on the page itself only while the pointer rests on the key. */
const tip = (page: Page) => page.getByTestId("run-key-tip");
const active = (page: Page) => page.locator(".cm-lineNumbers .cm-activeLineGutter");
const block = (page: Page, line: number) =>
  editor(page).locator(`[data-testid="block"][data-line="${line}"]`);

/**
 * The cursor taken to a line by the keyboard: to the script's first line, then down. (A line
 * that wraps is passed over row by row, so this serves for the lines up to the first such.)
 */
async function toLine(page: Page, line: number): Promise<void> {
  await editor(page).focus();
  const mac = await page.evaluate(() => /Mac|iPhone|iPad/.test(navigator.platform));
  await page.keyboard.press(mac ? "Meta+ArrowUp" : "Control+Home");
  await expect(active(page)).toHaveText("1");
  for (let step = 1; step < line; step += 1) await page.keyboard.press("ArrowDown");
  await expect(active(page)).toHaveText(String(line));
}

/** The key as it is written on this machine. */
const written = (page: Page) =>
  page.evaluate(() => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘↵" : "Ctrl+↵"));

/** Where the key stands against its line, the code's column and the notes. */
async function standing(page: Page) {
  return editor(page).evaluate((content) => {
    const button = content.querySelector('[data-testid="run-key"]') as HTMLElement;
    const row = button.closest(".cm-line") as HTMLElement;
    const note = row.querySelector('[data-testid="note"]');
    const at = button.getBoundingClientRect();
    const line = row.getBoundingClientRect();
    // The last of the line's own words: the end of its text.
    const range = document.createRange();
    let last: DOMRect | null = null;
    const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node !== null; node = walk.nextNode()) {
      const own = node.parentElement as HTMLElement;
      if (own.closest('[data-testid="note"], .cm-zemp-runkey, [data-testid="note-go"]')) continue;
      range.selectNodeContents(node);
      for (const box of range.getClientRects()) {
        if (box.width > 0 && box.top < line.top + 10) last = box;
      }
    }
    return {
      right: Math.round(at.right),
      left: Math.round(at.left),
      // From the right end of the code's column, which is the line's own right edge.
      fromEnd: Math.round(line.right - at.right),
      onFirstRow: at.top >= line.top - 1 && at.bottom <= line.top + 32,
      beforeNote: note === null || at.right <= note.getBoundingClientRect().left + 1,
      afterText: last === null || last.right <= at.left + 1,
      inWindow: at.right <= innerWidth && at.left >= 0,
    };
  });
}

test("the key stands on the cursor's line alone, at the right end of the code's column, and on no blank line or comment", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(page, SCRIPT);
  // On the last line, which is blank: none.
  await expect(active(page)).toHaveText(String(LINES));
  await expect(key(page)).toHaveCount(0);
  // On a statement: one, on that line, saying the key.
  await toLine(page, 4);
  await expect(key(page)).toHaveCount(1);
  await expect(key(page)).toHaveAttribute("data-line", "4");
  // Drawn from an attribute: the line holds no word that is not the script's own.
  await expect(key(page).locator("kbd")).toHaveAttribute("data-key", await written(page));
  await expect(key(page)).toHaveText("");
  expect((await scriptText(page)).split("\n")[3]).toBe("f.sd(x)");
  await expect(key(page)).toHaveAccessibleName(`Run this statement, ${await written(page)}`);
  const short = await standing(page);
  expect(short).toMatchObject({
    onFirstRow: true,
    beforeNote: true,
    afterText: true,
    inWindow: true,
  });
  expect(short.fromEnd).toBeGreaterThanOrEqual(0);
  expect(short.fromEnd).toBeLessThanOrEqual(12);
  // On a comment and on a blank line: none.
  await toLine(page, 5);
  await expect(key(page)).toHaveCount(0);
  await toLine(page, 6);
  await expect(key(page)).toHaveCount(0);
  // On another line it is in the same place, whatever the line's length.
  await toLine(page, 8);
  await expect(key(page)).toHaveAttribute("data-line", "8");
  expect((await standing(page)).right).toBe(short.right);
  // A line longer than the column is wrapped before the key, never run under it.
  await toLine(page, 9);
  await expect(key(page)).toHaveAttribute("data-line", "9");
  const long = await standing(page);
  expect(long.right).toBe(short.right);
  expect(long).toMatchObject({ onFirstRow: true, afterText: true, beforeNote: true });
  // Typing on a line keeps its key; emptying the line takes it away.
  await toLine(page, 8);
  await page.keyboard.press("End");
  await page.keyboard.type(" + 1");
  await expect(key(page)).toHaveCount(1);
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  await page.keyboard.press("Backspace");
  await expect(key(page)).toHaveCount(0);
});

test("resting on the key says what it runs, naming the lines; on a statement of several lines, its lines", async ({
  page,
  press,
  mouseWorks,
}) => {
  await scratch(page, press);
  await write(page, SCRIPT);
  await toLine(page, 4);
  const said = tip(page);
  await expect(said).toHaveCount(0);
  if (mouseWorks) await key(page).hover();
  else await key(page).dispatchEvent("pointerenter");
  // What it says is the key's own description, for a screen reader too.
  await expect(key(page)).toHaveAttribute("aria-describedby", (await said.getAttribute("id"))!);
  // The statements it reads are asked of the engine, and named: `f` is made on line 1.
  await expect(said).toHaveText(
    `Run this statement · ${await written(page)}Runs line 4; first, the statement it reads (line 1).`,
    { useInnerText: false },
  );
  if (mouseWorks) {
    await expect(said).toBeVisible();
    // Under the key, inside the window, and readable.
    const boxes = await page.evaluate(() => {
      const at = document.querySelector('[data-testid="run-key"]')!.getBoundingClientRect();
      const box = document.querySelector('[data-testid="run-key-tip"]')!.getBoundingClientRect();
      return { under: box.top >= at.bottom, inside: box.left >= 0 && box.right <= innerWidth };
    });
    expect(boxes).toEqual({ under: true, inside: true });
    expect(await faintText(said)).toEqual([]);
    await page.mouse.move(0, 0);
    await expect(said).toHaveCount(0);
  } else {
    await key(page).dispatchEvent("pointerleave");
    await expect(said).toHaveCount(0);
  }
  // A statement that reads nothing names itself alone.
  await toLine(page, 1);
  await key(page).dispatchEvent("pointerenter");
  await expect(tip(page)).toContainText("Runs line 1.");
  await key(page).dispatchEvent("pointerleave");
  // A statement written on three lines: the key is on the cursor's line, and names them all.
  await write(
    page,
    "let w = dataset(wages)\n    .where(year >= 2019)\n    .add(l = log(wage))\nw.n_rows()\n",
  );
  await toLine(page, 2);
  await expect(key(page)).toHaveAttribute("data-line", "2");
  await key(page).dispatchEvent("pointerenter");
  await expect(tip(page)).toContainText("Runs lines 1 to 3.");
  // The cursor moved to another line takes the key, and what it said, away.
  await toLine(page, 4);
  await expect(tip(page)).toHaveCount(0);
  await key(page).dispatchEvent("pointerenter");
  await expect(tip(page)).toContainText("Runs line 4; first, the statement it reads (line 1).");
});

test("a press on the key does exactly what the key's own keys do there", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(page, "let a = 6\nprint(a)\nprint(a + 1)\n");
  // By the key drawn on the line: the statement runs, with the one it reads, and no other.
  await toLine(page, 2);
  await press(key(page));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(block(page, 2).getByTestId("printed")).toHaveText("6");
  await expect(block(page, 3)).toHaveCount(0);
  await expect(page.getByTestId("foot-run")).toContainText("2 statements");
  // The cursor has not left the script: the keys still go to it.
  await expect(editor(page)).toBeFocused();
  // By the keyboard, on the next line: the same kind of run.
  await toLine(page, 3);
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(block(page, 3).getByTestId("printed")).toHaveText("7");
  // The result of the line above is as it was.
  await expect(block(page, 2).getByTestId("printed")).toHaveText("6");
});

test("while a statement runs the key gives way, and comes back when the run ends", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(
    page,
    "for i in 1..2000000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint(1)\n",
  );
  await toLine(page, 4);
  await expect(key(page)).toHaveCount(1);
  await page.keyboard.press("ControlOrMeta+Shift+Enter");
  await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "running");
  await expect(key(page)).toHaveCount(0);
  await press(page.getByRole("button", { name: /^Stop/ }));
  await expect(page.getByTestId("foot-run")).not.toHaveAttribute("data-state", "running", {
    timeout: 20_000,
  });
  await expect(key(page)).toHaveCount(1);
});

test("Stop pressed in the instant after Run ends the run, though the engine has not yet been asked", async ({
  page,
  press,
}) => {
  // Found on 3 December 2026, where GitHub's machine was slow: Stop pressed while the run was
  // still being made ready (what was typed being stored, the engine brought in step with the
  // files) ended the engine's worker and stopped nothing: the run began in a new one.
  await scratch(page, press);
  await write(
    page,
    "for i in 1..2000000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint(1)\n",
  );
  // Run, and Stop as soon as the button reads so: in one turn of the page, before any answer
  // of the engine or of the browser's storage can have come.
  const stopped = await page.evaluate(async () => {
    const named = (name: string) =>
      [...document.querySelectorAll("button")].find(
        (one) => (one.getAttribute("aria-label") ?? one.textContent?.trim()) === name,
      );
    named("Run")?.click();
    let stop = named("Stop");
    for (let turn = 0; turn < 200 && stop === undefined; turn += 1) {
      await Promise.resolve();
      stop = named("Stop");
    }
    stop?.click();
    return stop !== undefined;
  });
  expect(stopped).toBe(true);
  await expect(page.getByTestId("foot-run")).not.toHaveAttribute("data-state", "running");
  await expect(page.getByRole("button", { name: "Run", exact: true })).toBeEnabled();
  await expect(page.getByTestId("block")).toHaveCount(0);
  // The engine is whole: the next run runs.
  await write(page, "print(6 * 7)\n");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "in sync");
  await expect(block(page, 1).getByTestId("printed")).toHaveText("42");
});

for (const theme of ["light", "dark"] as const) {
  test(`the key keeps to the sizes and the contrast at a tablet's width, and a paper has none (${theme})`, async ({
    page,
    press,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 1024, height: 768 });
    await scratch(page, press);
    await write(page, SCRIPT);
    await toLine(page, 4);
    await expect(key(page)).toHaveCount(1);
    expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(editor(page))).toEqual([]);
    expect(await standing(page)).toMatchObject({
      onFirstRow: true,
      beforeNote: true,
      afterText: true,
      inWindow: true,
    });
    // Quiet, like every toolbar button (from release 0.4.1, step 2: open decision #425; until
    // then in the accent, in an outlined box): the small print's grey, and no box round it.
    const drawn = await key(page).evaluate((button) => {
      const probe = document.createElement("i");
      probe.style.color = "var(--ink-3)";
      document.body.append(probe);
      const quiet = getComputedStyle(probe).color;
      probe.remove();
      const style = getComputedStyle(button);
      return {
        quiet: style.color === quiet,
        boxed: style.borderTopStyle !== "none" && style.borderTopColor !== "rgba(0, 0, 0, 0)",
      };
    });
    expect(drawn).toEqual({ quiet: true, boxed: false });
    // With the notes hidden the key is at the right end of the script itself.
    await press(
      page
        .getByRole("toolbar", { name: "Script: its panes and its controls" })
        .getByRole("button", { name: "Notes", exact: true }),
    );
    await expect(key(page)).toHaveCount(1);
    expect((await standing(page)).inWindow).toBe(true);
    // A paper is Typst's, and is not run a statement at a time: no key.
    await press(
      page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Paper" }),
    );
    await press(
      page
        .getByRole("toolbar", { name: "Paper: its panes and its controls" })
        .getByRole("button", { name: /^New paper/ }),
    );
    await page.getByRole("textbox", { name: "The new paper's name" }).press("Enter");
    await expect(page.getByRole("textbox", { name: "The paper's source" })).toBeVisible();
    await expect(page.getByTestId("run-key")).toHaveCount(0);
  });
}
