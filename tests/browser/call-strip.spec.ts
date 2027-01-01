// Writing a call (release 0.5, step 38; open decision #404, points 1 to 3, 6 and 8): nothing
// covers the line being written; ↵ after a comma is a new line; the panel stands at the list's
// right or under it; the call's usage stands in a strip at the foot of the script, which gives
// way so that the line stays two lines above it; Esc closes one thing at a time. From step 40
// the strip is a choice of Settings, made here before the app is opened: the card, as Zemp
// Lite starts, has its own tests in `call-card.spec.ts` and `card-write.spec.ts`.
import type { Locator, Page } from "@playwright/test";
import { cursorTo, editor, expect, ownProject, scriptText, test, write } from "./support";

type Press = (target: Locator) => Promise<void>;
const FRAME = "let wages = dataset(wages)\n";

const list = (page: Page) => page.locator(".cm-tooltip-autocomplete");
const names = (page: Page) => list(page).locator(".cm-completionLabel");
const panel = (page: Page) => page.locator(".cm-completionInfo");
const strip = (page: Page) => page.getByTestId("usage");
const now = (page: Page) => page.getByTestId("usage-now");

async function begun(page: Page, press: Press, text = FRAME): Promise<void> {
  await page.addInitScript(() => localStorage.setItem("zemp-call-usage", "strip"));
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText("engine Zeff 0.11.0 ready");
  await write(page, text);
}

/** What lies over the line the cursor is on: none of what opens while one writes may. */
const over = (page: Page) =>
  page.evaluate(() => {
    const cursor = document.querySelector(".cm-editor .cm-cursor-primary")?.getBoundingClientRect();
    if (cursor === undefined) return ["no cursor"];
    const middle = (cursor.top + cursor.bottom) / 2;
    return [...document.querySelectorAll('.cm-tooltip, [data-testid="usage"]')]
      .filter((one) => {
        const box = one.getBoundingClientRect();
        return box.height > 0 && box.top < middle && middle < box.bottom;
      })
      .map((one) => one.className);
  });
/** The same at a moment when everything has been placed. */
const clear = (page: Page) => expect.poll(() => over(page)).toEqual([]);

test("↵ after a comma is a new line; the strip at the foot follows a call over its lines, and nothing covers the line being written", async ({
  page,
  press,
}) => {
  await begun(page, press);
  const typed = async (text: string) => {
    for (const key of text) {
      await page.keyboard.type(key);
      expect(await over(page), `${text} at ${key}`).toEqual([]);
    }
    await clear(page);
  };
  await typed("let m = wages.reg(");
  await expect(strip(page)).toContainText("data.reg(formula, fe: Terms");
  await expect(page.getByTestId("usage-summary")).toHaveText(
    "Linear regression by least squares, with fixed effects",
  );
  await expect(strip(page)).toContainText("Esc hides this");
  await expect(now(page)).toHaveText("formula");
  await typed("lwage ~ educ,");
  await expect(now(page)).toHaveText("fe: Terms");
  // (Long enough for a list that opened by itself to be there.)
  await page.waitForTimeout(400);
  await expect(list(page)).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect.poll(() => scriptText(page)).toBe(`${FRAME}let m = wages.reg(lwage ~ educ,\n    )`);
  await expect(strip(page)).toBeVisible();
  await clear(page);
  await typed("se:");
  await expect(now(page)).toHaveText("se: classical | robust | hc2 | hc3");
  await expect(names(page)).toHaveText(["classical", "robust", "hc2", "hc3"]);
  await clear(page);
  await typed(" robust, weights: ");
  await expect(now(page)).toHaveText("weights: Var");
  // A call inside it has its own usage, and its own is back when that is closed.
  await typed("log(");
  await expect(strip(page)).toContainText("log(x");
  await typed("hours");
  await page.keyboard.press("Escape");
  await typed(")");
  await expect(strip(page)).toContainText("data.reg(");
  await expect(now(page)).toHaveText("weights: Var");
  // Up to the call's first line it stays; out of the call it goes.
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("End");
  await expect(now(page)).toHaveText("fe: Terms");
  await page.keyboard.press("ArrowUp");
  await expect(strip(page)).toHaveCount(0);
  // Moving through a call that is written shows nothing; writing in it does.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("End");
  await page.waitForTimeout(300);
  await expect(strip(page)).toHaveCount(0);
  await page.keyboard.type(" ");
  await expect(strip(page)).toBeVisible();
  // Closed, it goes.
  await cursorTo(page, 3);
  await page.keyboard.press("End");
  await expect(strip(page)).toHaveCount(0);
});

test("Esc closes the list first and the strip next, for this call, and ⌃⇧Space brings it back", async ({
  page,
  press,
}) => {
  await begun(page, press);
  await page.keyboard.type("wages.reg(lwage ~ ed");
  await expect(names(page)).toHaveText(["educ"]);
  await expect(strip(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(strip(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(strip(page)).toHaveCount(0);
  // It stays away from this call, whatever is written in it.
  await page.keyboard.type("uc, level: 0.9");
  await page.waitForTimeout(300);
  await expect(strip(page)).toHaveCount(0);
  await page.keyboard.press("Control+Shift+Space");
  await expect(now(page)).toHaveText("level: Float = 0.95");
  await page.keyboard.press("Escape");
  await expect(strip(page)).toHaveCount(0);
  // Another call has its own.
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("wages.mean(");
  await expect(strip(page)).toContainText("data.mean(");
});

test("the strip ticks what is written and crosses what is wrong, and there is no card and no bar", async ({
  page,
  press,
}) => {
  await begun(page, press);
  // Where the line is too short for the whole usage the strip is cut between its arguments, so
  // a tick is looked for beside the argument being written, which is in view at any width.
  await page.keyboard.type("let m = wages.reg(wage ~ educ, ");
  await expect(now(page)).toHaveText("fe: Terms");
  await expect(strip(page)).toContainText("formula ✓, fe: Terms");
  await expect(strip(page).locator('.tick[data-tick="written"]')).toHaveCount(1);
  await expect(page.getByTestId("call-card")).toHaveCount(0);
  const bar = page.locator(".cm-lineNumbers .cm-zemp-call-gutter");
  await expect(bar).toHaveCount(1);

  await write(page, FRAME);
  await page.keyboard.insertText(
    "let m = wages.reg(wage ~ educ, se: robus, clustr: worker, level: 0.9)",
  );
  await page.keyboard.press("ArrowLeft");
  // Brought by its key, it has a cross after the wrong one.
  await expect(strip(page)).toHaveCount(0);
  await page.keyboard.press("Control+Shift+Space");
  await expect(strip(page)).toBeVisible();
  // With the cursor in the formula, the wrong one is near enough to be in view at any width.
  const back = ", se: robus, clustr: worker, level: 0.9".length;
  for (let left = 0; left < back; left += 1) await page.keyboard.press("ArrowLeft");
  await expect(now(page)).toHaveText("formula");
  await expect(strip(page).locator('.tick[data-tick="wrong"]')).toHaveCount(1);
  await expect(strip(page)).toContainText("hc3 ✕");
  await expect(page.getByTestId("call-card")).toHaveCount(0);
  // No bar along a call of several lines either: it says which lines a card is of.
  await write(page, `${FRAME}wages.reg(\n    wage ~ educ,\n)`);
  await cursorTo(page, 3);
  await page.keyboard.press("End");
  await expect(bar).toHaveCount(3);
  expect(await bar.first().evaluate((one) => getComputedStyle(one).boxShadow)).toContain(
    "rgba(0, 0, 0, 0)",
  );
});

/** Where the list and its panel stand, once both are placed. */
async function boxes(page: Page) {
  await expect(names(page).first()).toHaveText("sample");
  await expect(panel(page)).toBeVisible();
  await expect.poll(async () => (await panel(page).boundingBox())!.y).toBeGreaterThan(0);
  return [(await list(page).boundingBox())!, (await panel(page).boundingBox())!] as const;
}

for (const width of [1280, 1024]) {
  test(`at ${width} pixels the panel stands at the list's right, and under it at the window's edge; never at its left, and never over the line`, async ({
    page,
    press,
  }) => {
    await page.setViewportSize({ width, height: 768 });
    await begun(page, press);
    await page.keyboard.type("wages.s");
    const [near, beside] = await boxes(page);
    expect(beside.x).toBeGreaterThanOrEqual(near.x + near.width);
    await clear(page);
    // Far along a line, where the window has no room at the list's right: a line as long as
    // the page takes without folding it, whatever the width of this machine's letters.
    await page.keyboard.press("Escape");
    await write(page, FRAME);
    const letters = await page.evaluate(() => {
      const line = document.querySelector(".cm-content .cm-line")!;
      const range = document.createRange();
      range.selectNodeContents(line);
      const style = getComputedStyle(line);
      const room =
        line.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return Math.floor(room / (range.getBoundingClientRect().width / line.textContent.length));
    });
    await page.keyboard.insertText(`print("${"a".repeat(letters - 20)}", `);
    await page.keyboard.type("wages.s");
    const cursor = (await page.locator(".cm-cursor-primary").boundingBox())!;
    const first = (await page.locator(".cm-content .cm-line").nth(1).boundingBox())!;
    expect(cursor.y).toBeLessThan(first.y + cursor.height);
    const [far, under] = await boxes(page);
    expect(under.y).toBeGreaterThanOrEqual(far.y + far.height);
    expect(under.x + under.width).toBeLessThanOrEqual(width);
    expect(under.y + under.height).toBeLessThanOrEqual(768);
    await clear(page);
  });
}

test("at the foot of the window the list stays under the line, shortened, and the lines the call began on stay in view", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await begun(page, press, `${FRAME}${"// a line\n".repeat(40)}`);
  await page.keyboard.type("wages.reg(lwage ~ educ,");
  await page.keyboard.press("Enter");
  await page.keyboard.type("s");
  await expect(names(page).first()).toHaveText("se");
  await expect(strip(page)).toBeVisible();
  await clear(page);
  const cursor = (await page.locator(".cm-cursor-primary").boundingBox())!;
  const stood = (await list(page).boundingBox())!;
  const beside = (await panel(page).boundingBox())!;
  expect(stood.y).toBeGreaterThanOrEqual(cursor.y + cursor.height - 1);
  expect(stood.y + stood.height).toBeLessThanOrEqual(600);
  expect(beside.y).toBeGreaterThanOrEqual(cursor.y + cursor.height - 1);
  expect(beside.y + beside.height).toBeLessThanOrEqual(600);
  // Its foot is in view, and four rows or more.
  await expect(page.getByTestId("completion-foot")).toBeInViewport({ ratio: 1 });
  expect(
    await list(page)
      .locator("ul")
      .evaluate((ul) => ul.clientHeight),
  ).toBeGreaterThan(104);
  // The value marked explains itself beside the list, off the line too.
  await page.keyboard.type("e: ");
  await expect(names(page)).toHaveText(["classical", "robust", "hc2", "hc3"]);
  await clear(page);
});

test("at the foot of a long script the line being written stays two lines above the strip, and a usage too wide is cut round the argument", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await begun(page, press, `${FRAME}${"// a line\n".repeat(60)}`);
  const room = () =>
    page.evaluate(() => {
      const cursor = document.querySelector(".cm-cursor-primary")!.getBoundingClientRect();
      const foot = document.querySelector('[data-testid="usage"]')!.getBoundingClientRect();
      const line = document.querySelector(".cm-activeLine")!.getBoundingClientRect();
      return (foot.top - cursor.bottom) / line.height;
    });
  await page.keyboard.type("wages.glm(");
  await expect(strip(page)).toBeVisible();
  await expect.poll(room).toBeGreaterThanOrEqual(1.9);
  for (const one of ["union ~ educ,", "family: binomial,", "level: 0.9,"]) {
    await page.keyboard.press("Enter");
    await page.keyboard.type(one);
    await expect.poll(room).toBeGreaterThanOrEqual(1.9);
    await clear(page);
  }
  // The usage is wider than the script: cut, with the argument being written whole in view.
  await page.keyboard.press("Backspace");
  await expect(now(page)).toHaveText(/^level: Float/);
  await expect(strip(page)).toContainText("(…, ");
  const [whole, part] = [(await strip(page).boundingBox())!, (await now(page).boundingBox())!];
  expect(part.x).toBeGreaterThanOrEqual(whole.x);
  expect(part.x + part.width).toBeLessThanOrEqual(whole.x + whole.width);
});

test("↵ after a name written whole is a new line, though other names begin as it does", async ({
  page,
  press,
}) => {
  await begun(page, press, "let a = 1\nlet ab = 2\nlet c = ");
  await page.keyboard.type("a");
  await expect(names(page).first()).toHaveText("a");
  expect(await names(page).count()).toBeGreaterThan(1);
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
  await expect.poll(() => scriptText(page)).toBe("let a = 1\nlet ab = 2\nlet c = a\n");
  await expect(list(page)).toHaveCount(0);
  await expect(editor(page)).toBeFocused();
});
