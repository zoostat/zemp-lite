// Errors on the line (release 0.4, step 12; open decision #377, rules 1 to 3, 5, 6 and 8). A
// line with an error of the engine's check is tinted faint red, with a red dot by its number
// and a wavy underline at the engine's place; **Show error** stands in the notes column, and
// opens the engine's message and help under the line, with the error's page in Help as a
// link. Nothing opens by itself, after Check, a refused Run or while typing. A line being
// edited fades, its dot and link step aside, and it is checked again when typing pauses. The
// run key is not shown on a red line.
import type { Locator, Page } from "@playwright/test";
import { cursorTo, editor, expect, scriptText, test, write, ownProject } from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

/** The owner's example of #377: a method misspelt, on the second line. */
const WRONG = "let d = dataset(wages)\nd.discribe()\nd.mean(wage)\n";

const red = (page: Page) => page.locator(".cm-line.cm-zemp-error-line");
const faded = (page: Page) => page.locator(".cm-line.cm-zemp-error-editing");
const link = (page: Page) => page.getByTestId("show-error");
const block = (page: Page) => page.getByTestId("error-block");
const underlined = (page: Page) => page.locator(".cm-zemp-error-span");
const key = (page: Page) => page.locator(".cm-zemp-runkey");
const list = (page: Page) => page.locator(".cm-tooltip-autocomplete");
const foot = (page: Page) => page.getByTestId("foot-run");

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** The script made `text`, with no list of names open. */
async function from(page: Page, text: string): Promise<void> {
  await write(page, text);
  await expect.poll(() => scriptText(page)).toBe(text);
  await page.keyboard.press("Escape");
}

/** The cursor at the end of a line of the script. */
async function endOf(page: Page, line: number): Promise<void> {
  await cursorTo(page, line);
  await page.keyboard.press("End");
}

/** The colour behind an element, as the browser draws it. */
const ground = (target: Locator) =>
  target.evaluate((element) => getComputedStyle(element).backgroundColor);

/** The dot before a line's number: whether it is drawn, and its colour. */
const dot = (page: Page, line: number) =>
  page
    .locator(".cm-lineNumbers .cm-gutterElement", { hasText: new RegExp(`^${line}$`) })
    .evaluate((element) => {
      const drawn = getComputedStyle(element, "::before");
      return drawn.content === "none" || drawn.display === "none" ? null : drawn.backgroundColor;
    });

test("`d.discribe()` checked, run and corrected: the line turns red, nothing opens by itself, and the red goes when the name is right", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await from(page, WRONG);
  // Typing has paused: the engine's check finds the error, and the line turns red.
  await expect(red(page)).toHaveCount(1);
  await expect(red(page)).toContainText("d.discribe()");
  // The underline is under the place the engine names, and nothing else.
  await expect(underlined(page)).toHaveText("discribe");
  expect(
    await underlined(page).evaluate((element) => getComputedStyle(element).textDecorationStyle),
  ).toBe("wavy");
  // A red dot stands before the line's number, and before no other.
  expect(await dot(page, 2)).not.toBeNull();
  expect(await dot(page, 1)).toBeNull();
  expect(await dot(page, 3)).toBeNull();
  // **Show error** stands in the notes column, in the note's place, to the right of the code.
  await expect(link(page)).toHaveText("Show error");
  const code = (await red(page).boundingBox())!;
  const shown = (await link(page).boundingBox())!;
  expect(shown.x).toBeGreaterThanOrEqual(code.x + code.width - 1);
  await expect(red(page).getByTestId("note")).toBeHidden();
  // Nothing opened by itself.
  await expect(block(page)).toHaveCount(0);

  // Check: the foot says what the engine found; the line is red; nothing opens.
  await press(page.getByRole("button", { name: "Check" }));
  await expect(foot(page)).toHaveText("Checked, scripts/main.zeff: 1 error, 0 warnings");
  await expect(red(page)).toHaveCount(1);
  await expect(block(page)).toHaveCount(0);
  await expect(page.getByTestId("block")).toHaveCount(0);

  // Run: the check refuses the script; the line is red; nothing opens.
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(foot(page)).toContainText("1 error");
  await expect(page.getByRole("status")).not.toHaveText("running");
  await expect(red(page)).toHaveCount(1);
  await expect(link(page)).toHaveText("Show error");
  await expect(block(page)).toHaveCount(0);
  await expect(page.getByTestId("block")).toHaveCount(0);

  // Corrected: the line fades while it is typed in, and is not red once the check has read it.
  await endOf(page, 2);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  for (let at = 0; at < "iscribe".length; at += 1) await page.keyboard.press("Backspace");
  await page.keyboard.type("escribe");
  await page.keyboard.press("Escape");
  await expect.poll(() => scriptText(page)).toBe(WRONG.replace("discribe", "describe"));
  await expect(red(page)).toHaveCount(0);
  await expect(link(page)).toHaveCount(0);
  await expect(underlined(page)).toHaveCount(0);
  expect(await dot(page, 2)).toBeNull();
  // The script runs.
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(foot(page)).toHaveAttribute("data-state", "in sync");
  await expect(red(page)).toHaveCount(0);
});

test("Show error opens the engine's message and help under the line, with the error's page as a link, and reads Fold while open", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await from(page, WRONG);
  await expect(link(page)).toHaveText("Show error");
  await expect(link(page)).toHaveAttribute("aria-expanded", "false");
  await press(link(page));
  // The engine's message and its help, without its copy of the line and its marks.
  await expect(block(page)).toHaveCount(1);
  await expect(block(page)).toHaveAttribute("data-line", "2");
  await expect(block(page).getByTestId("error-message")).toHaveText(
    "error[Z0103] no function is called discribe: not a function of Zeff",
  );
  await expect(block(page).getByTestId("error-help")).toHaveText("help: did you mean describe?");
  await expect(block(page)).not.toContainText("-->");
  await expect(block(page)).not.toContainText("^^^");
  await expect(block(page)).not.toContainText("d.discribe()");
  // Under the line it speaks of, above the next.
  const line = (await red(page).boundingBox())!;
  const opened = (await block(page).boundingBox())!;
  const next = (await page.locator(".cm-line", { hasText: "d.mean(wage)" }).boundingBox())!;
  expect(opened.y).toBeGreaterThanOrEqual(line.y + line.height - 1);
  expect(next.y).toBeGreaterThanOrEqual(opened.y + opened.height - 1);
  // Links, never buttons; no fix is offered (finding 9.4); the block has no control of its own.
  await expect(block(page).getByRole("button")).toHaveCount(0);
  await expect(block(page).getByRole("link")).toHaveText(["Page of Z0103"]);
  // While open the link on the line reads Fold.
  await expect(link(page)).toHaveText("Fold");
  await expect(link(page)).toHaveAttribute("aria-expanded", "true");
  // Check and Run leave it open, and open nothing more.
  await press(page.getByRole("button", { name: "Check" }));
  await expect(foot(page)).toHaveText("Checked, scripts/main.zeff: 1 error, 0 warnings");
  await expect(block(page)).toHaveCount(1);
  await press(link(page));
  await expect(block(page)).toHaveCount(0);
  await expect(link(page)).toHaveText("Show error");

  // The error's page in Help, and the way back to the line.
  await press(link(page));
  await press(block(page).getByRole("link", { name: "Page of Z0103" }));
  const help = page.getByTestId("help");
  await expect(help.getByTestId("help-title")).toHaveText("Z0103");
  await expect(help.getByTestId("help-came").locator(".from")).toHaveText(
    "Opened from main.zeff, line 2: d.discribe()",
  );
  // The page gives the line first, with what the check said of it.
  const yours = (await help.getByTestId("help-yours").locator("pre").innerText()).split("\n");
  expect(yours.slice(0, 3)).toEqual([
    "> d.discribe()",
    "error[Z0103]: no function is called `discribe`",
    "  = help: did you mean `describe`?",
  ]);
  await press(help.getByTestId("help-came").getByRole("button", { name: "Back to the script" }));
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("2");
  await expect(red(page)).toHaveCount(1);
});

test("a line with two errors shows both under it, each with its page; an error on a later line of a statement is on that line", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await from(
    page,
    "let d = dataset(wages)\nlet m = d.reg(wage ~ educ,\n    se: robustt)\nprint(d.mean(edu), nosuch(1))\n",
  );
  await expect(red(page)).toHaveCount(2);
  await expect(underlined(page)).toHaveText(["robustt", "edu", "nosuch"]);
  expect(await dot(page, 2)).toBeNull();
  expect(await dot(page, 3)).not.toBeNull();
  expect(await dot(page, 4)).not.toBeNull();
  await expect(link(page)).toHaveCount(2);
  await press(link(page).last());
  await expect(block(page).getByTestId("error-message")).toHaveText([
    "error[Z0101] no variable edu in d: not a variable of d",
    "error[Z0103] no function is called nosuch: not a function of Zeff",
  ]);
  await expect(block(page).getByRole("link")).toHaveText(["Page of Z0101", "Page of Z0103"]);
  await press(link(page).first());
  await expect(block(page)).toHaveCount(2);
  await expect(block(page).first().getByTestId("error-message")).toHaveText(
    "error[Z0402] robustt is not one of the allowed words: expected one of classical, robust, hc2, hc3",
  );
});

test("a red line being edited fades, its dot and link step aside and its block closes, under the list of names; it turns red again only if still wrong", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await from(page, WRONG);
  await expect(red(page)).toHaveCount(1);
  const tint = await ground(red(page));
  await press(link(page));
  await expect(block(page)).toHaveCount(1);

  // Typing in the line: the method's name is taken back to `d.de`, and the list of names opens.
  await endOf(page, 2);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  for (let at = 0; at < "iscribe".length; at += 1) await page.keyboard.press("Backspace");
  await page.keyboard.type("e");
  await expect(list(page)).toBeVisible();
  await expect(list(page)).toContainText("describe");
  // The line is faded: nearly white, not the red; no dot, no underline, no link, no block.
  await expect(faded(page)).toHaveCount(1);
  const quiet = await ground(faded(page));
  expect(quiet).not.toBe(tint);
  expect(await dot(page, 2)).toBeNull();
  await expect(underlined(page)).toHaveCount(0);
  await expect(link(page)).toHaveCount(0);
  await expect(block(page)).toHaveCount(0);
  // The pause passes with the list still open, and `d.de()` is still wrong: the line stays
  // quiet under the list.
  await page.waitForTimeout(1_800);
  await expect(list(page)).toBeVisible();
  await expect(faded(page)).toHaveCount(1);
  await expect(link(page)).toHaveCount(0);
  // The list is closed with the name still wrong: the line is red again, and stays folded.
  await page.keyboard.press("Escape");
  await expect(list(page)).toBeHidden();
  await expect(faded(page)).toHaveCount(0);
  await expect(red(page)).toHaveCount(1);
  expect(await ground(red(page))).toBe(tint);
  await expect(link(page)).toHaveText("Show error");
  await expect(block(page)).toHaveCount(0);
  await press(link(page));
  await expect(block(page).getByTestId("error-message")).toContainText("no function is called de");

  // Typed again, and a name taken from the list: the line is right, and is not red.
  await endOf(page, 2);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("s");
  await expect(list(page)).toContainText("describe");
  await expect(faded(page)).toHaveCount(1);
  // The list takes a key a moment after it opens (the editor's delay), not before.
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect.poll(() => scriptText(page)).toContain("d.describe(");
  await expect(red(page)).toHaveCount(0);
  await expect(link(page)).toHaveCount(0);
});

test("the run key is not shown on a red line, is shown beside it, and every line keeps room for it", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await from(page, WRONG);
  await expect(red(page)).toHaveCount(1);
  // On a line beside the red one, the key stands at the right of the code's column.
  await cursorTo(page, 3);
  await expect(key(page)).toHaveCount(1);
  const beside = (await key(page).boundingBox())!;
  await cursorTo(page, 1);
  await expect(key(page)).toHaveCount(1);
  expect((await key(page).boundingBox())!.x).toBe(beside.x);
  // On the red line there is no key; the link stands in the notes column, clear of its place.
  await cursorTo(page, 2);
  await expect(key(page)).toHaveCount(0);
  expect((await link(page).boundingBox())!.x).toBeGreaterThan(beside.x + beside.width);
  // Every line keeps the key's room, the red one too.
  const room = await editor(page)
    .locator(":scope > .cm-line")
    .evaluateAll((lines) => lines.map((line) => getComputedStyle(line).paddingRight));
  expect(new Set(room)).toEqual(new Set(["62px"]));
  // Faded, while it is typed in, the line still has no key.
  await page.keyboard.press("End");
  await page.keyboard.type(" ");
  await expect(faded(page)).toHaveCount(1);
  await expect(key(page)).toHaveCount(0);
  // Once it is right, the key is back on it.
  await from(page, WRONG.replace("discribe", "describe"));
  await expect(red(page)).toHaveCount(0);
  await cursorTo(page, 2);
  await expect(key(page)).toHaveCount(1);
});

test("with Margin off, Show error stands at the right end of the red line, and opens the same block", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await from(page, WRONG);
  await expect(red(page)).toHaveCount(1);
  await press(page.getByRole("button", { name: "Margin", exact: true }));
  await expect(link(page)).toHaveText("Show error");
  const line = (await red(page).boundingBox())!;
  const shown = (await link(page).boundingBox())!;
  expect(shown.x + shown.width).toBeLessThanOrEqual(line.x + line.width + 1);
  expect(shown.x).toBeGreaterThan(line.x + line.width - 120);
  await press(link(page));
  await expect(block(page).getByTestId("error-message")).toContainText("no function is called");
  await expect(link(page)).toHaveText("Fold");
});

for (const theme of ["light", "dark"] as const) {
  test(`in the ${theme} theme the red is faint: the code's colours, the link and the block's words keep 4.5 to 1 on it`, async ({
    page,
    press,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await scratch(page, press);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await from(page, 'let d = dataset(wages)\nprint("mean", d.discribe(wage, by: 2)) # said\n');
    await expect(red(page)).toHaveCount(1);
    await press(link(page));
    await expect(block(page)).toHaveCount(1);
    // The tint is the same across the line's width: its number, its code, the notes column.
    const tint = await ground(red(page));
    const number = page.locator(".cm-lineNumbers .cm-gutterElement.cm-zemp-error-gutter");
    expect(await ground(number)).toBe(tint);
    expect(
      await red(page).evaluate((line) => getComputedStyle(line, "::before").backgroundColor),
    ).toBe(tint);
    // Every colour written on the tint, and on the block, against it (WCAG 2).
    const weak = await page.evaluate(() => {
      const channel = (value: number) => {
        const part = value / 255;
        return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      };
      const light = (colour: string) => {
        const [r, g, b] = (colour.match(/[\d.]+/g) ?? []).map(Number) as [number, number, number];
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      };
      const found: string[] = [];
      const line = document.querySelector(".cm-line.cm-zemp-error-line")!;
      const under = document.querySelector('[data-testid="error-block"]')!;
      for (const [within, on] of [
        [line, getComputedStyle(line).backgroundColor],
        [under, getComputedStyle(under).backgroundColor],
      ] as const) {
        const walker = document.createTreeWalker(within, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
          const text = node.textContent ?? "";
          const parent = node.parentElement;
          if (text.trim() === "" || parent === null) continue;
          const [a, b] = [light(getComputedStyle(parent).color), light(on)].sort((x, y) => y - x);
          const ratio = (a! + 0.05) / (b! + 0.05);
          if (ratio < 4.5) found.push(`${text.trim()}: ${ratio.toFixed(2)}`);
        }
      }
      return found;
    });
    expect(weak).toEqual([]);
    // The red is faint: the tint is nearer the window's ground than the error's own colour.
    const strong = await link(page).evaluate((element) => getComputedStyle(element).color);
    expect(tint).not.toBe(strong);
  });
}

test("at 1,024 by 768 the red line, its link and its block are whole, and nothing runs off the window", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await scratch(page, press);
  await from(page, WRONG);
  await expect(red(page)).toHaveCount(1);
  await press(link(page));
  for (const part of [red(page), link(page), block(page)]) {
    const box = (await part.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1024);
  }
  // The link's words are whole in the notes column.
  expect(await link(page).evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
    true,
  );
  // The page does not scroll sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
