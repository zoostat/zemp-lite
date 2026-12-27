// Two faults of 0.3.1 that the owner met in use, mended at release 0.3.2, step 2.
//
// A result's heading (open decision #255): it is the name the statement binds, else the
// function the statement calls last, else the statement itself; never what the statement
// printed. At 0.3.1 `f.mean(x)` showed 4.66667 in its heading and again under it.
//
// A result kept with its statement (open decision #257): Return at the end of a statement's
// last line opens the new line under its result, and the note stays beside the statement. At
// 0.3.1 the new line stood between the statement and its result, and the note went to it.
import type { Locator, Page } from "@playwright/test";
import {
  cursorTo,
  editor,
  expect,
  scriptText,
  test,
  wholeScript,
  write,
  ownProject,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

/** The owner's script of 29 November 2026. */
const OWNERS = [
  "let f = frame(x = [2,5,7])",
  "type_of(f)",
  "f.mean(x)",
  "f.sd(x)",
  "let xs = [3, 1, 4, 1, 5, 9]",
  "xs[1]",
  "xs[2..5]",
  'f["x"][3]',
  "",
].join("\n");

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

async function run(page: Page, press: Press): Promise<void> {
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
}

const blocks = (page: Page) => editor(page).getByTestId("block");
const block = (page: Page, line: number) =>
  editor(page).locator(`[data-testid="block"][data-line="${line}"]`);
const note = (page: Page, line: number) =>
  editor(page).locator(`[data-testid="note"][data-line="${line}"]`);

/**
 * Where a statement, its result and its note stand: the tops of the line that begins with
 * `starts`, of the first result under it, and of the note on its row, and the text of the
 * line of the script straight after that result.
 */
async function standing(page: Page, starts: string) {
  return editor(page).evaluate((content, begins) => {
    const parts = [...content.children] as HTMLElement[];
    const at = parts.findIndex(
      (one) => one.classList.contains("cm-line") && (one.textContent ?? "").startsWith(begins),
    );
    if (at < 0) return null;
    const line = parts[at] as HTMLElement;
    const next = parts[at + 1] as HTMLElement | undefined;
    const result = next?.querySelector('[data-testid="block"]') ?? null;
    const after = parts.slice(at + 1).find((one) => one.classList.contains("cm-line"));
    // The note, or on a line with a warning the link that stands in its place (release 0.4,
    // step 13: the tests' own project's summary warns of rows skipped).
    const noted = line.querySelector(
      '[data-testid="note"]:not(:is(.cm-zemp-problem-line *)), .cm-zemp-error-link',
    );
    // A line's own words, without the note that stands on its row.
    const words = (row: HTMLElement | undefined): string => {
      if (row === undefined) return "";
      const copy = row.cloneNode(true) as HTMLElement;
      for (const one of copy.querySelectorAll(
        '[data-testid="note"], [data-testid="note-go"], .cm-zemp-error-link',
      )) {
        one.remove();
      }
      return (copy.textContent ?? "").replace(/\u200b/g, "");
    };
    return {
      // The result is the very next thing after the statement's line: nothing stands between.
      resultNext: result !== null,
      resultUnder:
        result !== null &&
        result.getBoundingClientRect().top >= line.getBoundingClientRect().bottom - 1,
      noteOnLine:
        noted !== null &&
        Math.abs(noted.getBoundingClientRect().top - line.getBoundingClientRect().top) < 4,
      // The first line of the script after the statement, which is under the result.
      lineAfter: words(after),
      afterUnderResult:
        result !== null &&
        after !== undefined &&
        after.getBoundingClientRect().top >= result.getBoundingClientRect().bottom - 1,
    };
  }, starts);
}

test("a result is headed by its name, its function or its statement, and never shows its value twice", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(page, OWNERS);
  await run(page, press);
  await press(page.getByRole("button", { name: "Unfold all", exact: true }));
  // The six statements that print, each headed by what was called or written.
  await expect(blocks(page)).toHaveCount(6);
  await expect(blocks(page).getByTestId("block-name")).toHaveText([
    "type_of",
    "mean",
    "sd",
    "xs[1]",
    "xs[2..5]",
    'f["x"][3]',
  ]);
  // `f.mean(x)`: 4.666667 is under the heading, once, and not in it.
  const mean = block(page, 3);
  await expect(mean.getByTestId("printed")).toHaveText("4.666667");
  await expect(mean.getByTestId("block-name")).toHaveText("mean");
  expect(((await mean.innerText()).match(/4\.666667/g) ?? []).length).toBe(1);
  // No heading of the six is what its statement printed.
  for (const one of await blocks(page).all()) {
    const heading = (await one.getByTestId("block-name").innerText()).trim();
    const printed = (await one.getByTestId("printed").innerText()).trim();
    expect(heading).not.toBe(printed);
    expect(printed.split("\n")[0]).not.toBe(heading);
  }
  // The note beside the script keeps its form: the head of what was printed, and the type.
  await expect(note(page, 3)).toContainText("4.666667");
  await expect(note(page, 3)).toContainText("Float");
  // A statement that binds a name is headed by the name, as before.
  // (A fit, which notes its clusters: a statement that says only a warning has no block, its
  // warning being on its line, from release 0.4, step 13.)
  await write(page, "let fit = dataset(wages).reg(log(wage) ~ educ, cluster: worker)\nfit\n");
  await run(page, press);
  await press(page.getByRole("button", { name: "Unfold all", exact: true }));
  await expect(block(page, 1).getByTestId("block-name")).toHaveText("fit");
  // And a chain by its last method, written over several lines.
  await write(page, "dataset(wages)\n    .where(year >= 2019)\n    .summary([wage])\n");
  await run(page, press);
  await press(page.getByRole("button", { name: "Unfold all", exact: true }));
  await expect(blocks(page).first().getByTestId("block-name")).toHaveText("summary");
});

test("Return at the end of a statement opens the new line under its result, the note staying beside the statement; undo puts it back", async ({
  page,
  press,
}) => {
  // The owner's case (open decision #257): the tests' own project's own script, after a run,
  // Return at the end of line 10, `wages.summary(...)`.
  await scratch(page, press);
  await run(page, press);
  // The window as tall as the page, so that the script is read whole, before and after.
  await wholeScript(page);
  const before = await scriptText(page);
  expect(before.split("\n")[9]).toMatch(/^wages\.summary\(/);
  await expect(block(page, 10)).toBeVisible();
  const was = await standing(page, "wages.summary(");
  expect(was).toMatchObject({ resultNext: true, resultUnder: true, noteOnLine: true });

  await cursorTo(page, 10);
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  // The new, empty line is under the result; the result and the note are with the statement.
  await expect
    .poll(() => standing(page, "wages.summary("))
    .toEqual({
      resultNext: true,
      resultUnder: true,
      noteOnLine: true,
      lineAfter: "",
      afterUnderResult: true,
    });
  expect((await scriptText(page)).split("\n").slice(9, 11)).toEqual([before.split("\n")[9], ""]);
  // What is typed goes on that line, under the result.
  await page.keyboard.type("print(1)");
  await expect
    .poll(async () => (await standing(page, "wages.summary("))?.lineAfter)
    .toBe("print(1)");
  expect((await standing(page, "wages.summary("))?.afterUnderResult).toBe(true);
  // Undo takes the typing and the line away, and everything is where it was. The editor
  // makes one step of what is typed within half a second, so the presses it takes follow the
  // machine: two here, the typing and then the line, and more where a letter came late. On
  // GitHub's machine two presses once left the line (27 December 2026, release 0.5, step
  // 13a). So undo is pressed until the script is as it was, eight letters and a line at most.
  // The editor draws only the lines near the window: the window is made as tall as the page
  // again before the script is read (a reading of part of it was seen in WebKit, step 13).
  let undone = 0;
  await expect(async () => {
    await wholeScript(page);
    if ((await scriptText(page)) !== before && undone < 9) {
      undone += 1;
      await page.keyboard.press("ControlOrMeta+z");
      await wholeScript(page);
    }
    expect(await scriptText(page)).toBe(before);
  }).toPass({ timeout: 15_000 });
  expect(undone).toBeGreaterThanOrEqual(2);
  expect(await standing(page, "wages.summary(")).toMatchObject({
    resultNext: true,
    resultUnder: true,
    noteOnLine: true,
  });
});

test("a line added above a statement moves the statement, its result and its note together; a letter typed at its end leaves them", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(page, "let a = 6\nprint(a)\nprint(a + 1)\n");
  // (A run unfolds what each statement printed.)
  await run(page, press);
  await expect(blocks(page)).toHaveCount(2);
  // A line above. (The cursor is at the script's end, on its fourth line, after the writing:
  // it is taken to the first line by the keyboard.)
  await editor(page).focus();
  for (let up = 0; up < 3; up += 1) await page.keyboard.press("ArrowUp");
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("1");
  await page.keyboard.press("Home");
  await page.keyboard.type("// first");
  await page.keyboard.press("Enter");
  await expect.poll(() => scriptText(page)).toBe("// first\nlet a = 6\nprint(a)\nprint(a + 1)\n");
  for (const starts of ["print(a)", "print(a + 1)"]) {
    expect(await standing(page, starts), starts).toMatchObject({
      resultNext: true,
      resultUnder: true,
      noteOnLine: true,
    });
  }
  // Written on at its end, a statement keeps its result under it and its note on its row.
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("3");
  await page.keyboard.press("End");
  await page.keyboard.type(" // six");
  await expect
    .poll(() => standing(page, "print(a) // six"))
    .toMatchObject({
      resultNext: true,
      resultUnder: true,
      noteOnLine: true,
      lineAfter: "print(a + 1)",
      afterUnderResult: true,
    });
  // Return in the middle of a statement: its result is under the statement's last part.
  await write(page, "print(6 +\n    1)\nprint(2)\n");
  await run(page, press);
  await expect(blocks(page)).toHaveCount(2);
  await editor(page).focus();
  for (let up = 0; up < 2; up += 1) await page.keyboard.press("ArrowUp");
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("2");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await standing(page, "    1)"))?.resultNext).toBe(true);
  // (The new line is set in as the statement's own lines are; it holds nothing else.)
  expect((await standing(page, "    1)"))?.lineAfter.trim()).toBe("");
});
