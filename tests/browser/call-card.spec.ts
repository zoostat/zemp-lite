// The call's card (release 0.5, step 39; open decision #404, points 4, 6 and 8): while the
// cursor is inside a call, the notes' column shows every argument of the call's usage, each
// marked as written, not written, needed, being written or wrong; a wrong one is mended by a
// press; a faint bar stands along the call's lines; the card lies over the notes of later
// statements only, and they are back when it goes; the strip at the foot ticks what is written.
import type { Locator, Page } from "@playwright/test";
import { cursorTo, editor, expect, ownProject, scriptText, test, write } from "./support";

type Press = (target: Locator) => Promise<void>;
const FRAME = "let wages = dataset(wages)\n";

const card = (page: Page) => page.getByTestId("call-card");
const strip = (page: Page) => page.getByTestId("usage");
const list = (page: Page) => page.locator(".cm-tooltip-autocomplete");
/** The lines the bar stands along, by their numbers. */
const barred = (page: Page) => page.locator(".cm-lineNumbers .cm-zemp-call-gutter");

async function begun(page: Page, press: Press, text = FRAME): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText("engine Zeff 0.11.0 ready");
  await write(page, text);
}

/** The rows of the card: how each argument stands, its name, and what is beside it. */
const rows = (page: Page) =>
  card(page)
    .getByTestId("card-row")
    .evaluateAll((all) =>
      all.map((row) => {
        const words = (part: string) =>
          (row.querySelector(part)?.textContent ?? "").replace(/\s+/g, " ").trim();
        return `${row.getAttribute("data-state")} ${words(".arg")}: ${words(".beside")}`;
      }),
    );

/** Whether the card lies over the note of a line of the script (counted from 1). */
const overNote = (page: Page, line: number) =>
  editor(page).evaluate((content, at) => {
    const row = content.querySelectorAll(":scope > .cm-line").item(at - 1) as Element | null;
    const note = row?.querySelector('[data-testid="note"]');
    if (note === null || note === undefined) throw new Error(`line ${at} has no note`);
    const box = note.getBoundingClientRect();
    const top = document.elementFromPoint(box.left + 30, (box.top + box.bottom) / 2);
    return top?.closest('[data-testid="call-card"]') !== null;
  }, line);

const REG_EMPTY = [
  "left fe: Terms",
  "left se: classical | robust | hc2 | hc3",
  "left cluster: Var",
  "left weights: Var",
  "left weight_type: sampling, the default",
  "left level: 0.95, the default",
];

test("the card follows a call of reg as it is typed, beside the line and never over it, and the strip ticks what is written", async ({
  page,
  press,
}) => {
  await begun(page, press);
  await page.keyboard.type("let m = wages.reg(");
  await expect(card(page)).toBeVisible();
  await expect(card(page)).toHaveAttribute("aria-label", "The call's card");
  await expect(page.getByTestId("card-name")).toHaveText("reg");
  await expect(card(page)).toContainText("Linear regression by least squares, with fixed effects");
  await expect.poll(() => rows(page)).toEqual(["now formula: being written", ...REG_EMPTY]);
  await expect(page.getByTestId("card-count")).toHaveText("0 of 7 written");
  await expect(card(page)).toContainText("Esc hides this");
  // It begins at the line the call begins on, in the notes' column: the line is clear of it.
  const line = (await page.locator(".cm-activeLine").boundingBox())!;
  const stood = (await card(page).boundingBox())!;
  expect(Math.abs(stood.y - line.y)).toBeLessThanOrEqual(2);
  const cursor = (await page.locator(".cm-cursor-primary").boundingBox())!;
  expect(stood.x).toBeGreaterThan(cursor.x + 100);

  await page.keyboard.type("wage ~ educ, ");
  await expect
    .poll(() => rows(page))
    .toEqual(["written formula: wage ~ educ", "now fe: being written", ...REG_EMPTY.slice(1)]);
  // What the engine says of the argument being written stands under it.
  await expect(card(page).locator('[data-state="now"] .says')).toContainText(
    "The fixed effects to absorb",
  );
  // The strip says the same: the one being written underlined, the one written ticked. Where
  // the line is too short for the whole usage the strip is cut between its arguments, so a
  // tick is looked for beside the argument being written, which is in view at any width.
  await expect(page.getByTestId("usage-now")).toHaveText("fe: Terms");
  await expect(strip(page)).toContainText("formula ✓, fe: Terms");
  await expect(strip(page).locator('.tick[data-tick="written"]')).toHaveCount(1);
  await page.keyboard.type("se: ");
  await expect
    .poll(() => rows(page))
    .toEqual([
      "written formula: wage ~ educ",
      "left fe: Terms",
      "now se: being written",
      ...REG_EMPTY.slice(2),
    ]);
  await page.keyboard.type("robust, level: 0.9");
  await expect
    .poll(() => rows(page))
    .toEqual([
      "written formula: wage ~ educ",
      "left fe: Terms",
      "written se: robust",
      ...REG_EMPTY.slice(2, 5),
      "now level: 0.9",
    ]);
  await expect(page.getByTestId("card-count")).toHaveText("3 of 7 written");
  await expect(page.getByTestId("usage-now")).toHaveText("level: Float = 0.95");
  // A call inside it has its own card, and the outer one is back when that is left.
  await page.keyboard.type(", weights: log(");
  await expect(page.getByTestId("card-name")).toHaveText("log");
  await expect
    .poll(() => rows(page))
    .toEqual(["now x: being written", "left base: E, the default"]);
  await page.keyboard.type("hours");
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("card-name")).toHaveText("reg");
  await expect.poll(async () => (await rows(page))[4]).toBe("now weights: log(hours)");
  // Past the closing bracket the call is left, and the card goes.
  await page.keyboard.press("ArrowRight");
  await expect(card(page)).toHaveCount(0);
  await expect(strip(page)).toHaveCount(0);
});

test("a wrong value and a wrong name are marked with the engine's words, and each is mended by a press", async ({
  page,
  press,
}) => {
  await begun(page, press);
  await page.keyboard.insertText(
    "let m = wages.reg(wage ~ educ, se: robus, clustr: worker, level: 0.9)",
  );
  await page.keyboard.press("ArrowLeft");
  // Once the engine has checked the script: the two are wrong, each in its row.
  await expect
    .poll(() => rows(page))
    .toEqual([
      "written formula: wage ~ educ",
      "left fe: Terms",
      "wrong se: robus",
      ...REG_EMPTY.slice(2, 5),
      "now level: 0.9",
      "wrong clustr: worker",
    ]);
  await expect(page.getByTestId("card-count")).toHaveText("3 of 7 written, 2 wrong");
  const wrong = card(page).locator('[data-state="wrong"]');
  await expect(wrong.nth(0)).toContainText(
    "robus is not one of the allowed words: expected one of classical, robust, hc2, hc3",
  );
  await expect(wrong.nth(1)).toContainText("reg has no argument called clustr");
  // The engine's question is not said twice: the press offers its word.
  await expect(card(page)).not.toContainText("did you mean");
  // The strip, brought by its key, has a cross after the wrong one where the card has its row.
  await expect(strip(page)).toHaveCount(0);
  await page.keyboard.press("Control+Shift+Space");
  await expect(strip(page)).toBeVisible();
  // With the cursor in the formula, the wrong one is near enough to be in view at any width.
  const back = ", se: robus, clustr: worker, level: 0.9".length;
  for (let left = 0; left < back; left += 1) await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("usage-now")).toHaveText("formula");
  await expect(strip(page).locator('.tick[data-tick="wrong"]')).toHaveCount(1);
  await expect(strip(page)).toContainText("hc3 ✕");

  await press(card(page).getByRole("button", { name: "Change to robust" }));
  await expect.poll(() => scriptText(page)).toContain("se: robust, clustr: worker");
  await expect(editor(page)).toBeFocused();
  await expect.poll(async () => (await rows(page))[2]).toBe("now se: robust");
  await press(card(page).getByRole("button", { name: "Change to cluster" }));
  await expect
    .poll(() => scriptText(page))
    .toBe(`${FRAME}let m = wages.reg(wage ~ educ, se: robust, cluster: worker, level: 0.9)`);
  await expect
    .poll(() => rows(page))
    .toEqual([
      "written formula: wage ~ educ",
      "left fe: Terms",
      "written se: robust",
      "now cluster: worker",
      ...REG_EMPTY.slice(3, 5),
      "written level: 0.9",
    ]);
  await expect(page.getByTestId("card-count")).toHaveText("4 of 7 written");
  await expect(card(page).getByTestId("card-fix")).toHaveCount(0);
  // Each press is one step, taken back by itself.
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toContain("se: robust, clustr: worker");
});

test("an argument a call needs is marked once the engine says so, and written it is needed no more", async ({
  page,
  press,
}) => {
  await begun(page, press);
  await page.keyboard.insertText("let m = wages.reg(se: robust)");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await rows(page))[0]).toBe("needed formula: needed");
  await expect.poll(async () => (await rows(page))[2]).toBe("now se: robust");
  for (let back = 0; back < "se: robust".length; back += 1) await page.keyboard.press("ArrowLeft");
  await page.keyboard.insertText("wage ~ educ, ");
  await expect.poll(async () => (await rows(page))[0]).toBe("written formula: wage ~ educ");
});

test("the card lies over the notes of later statements only, and they are back when it goes: on Esc, out of the call, and at a run", async ({
  page,
  press,
}) => {
  await begun(
    page,
    press,
    `${FRAME}let m1 = wages.reg(wage ~ educ)\nlet n = wages.n_rows()\nlet more = n + 1\nprint(more)\n`,
  );
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(editor(page).getByTestId("note")).toHaveCount(5);
  // Only moved into the call: the card is there, and no strip, since nothing is written.
  await cursorTo(page, 2);
  await page.keyboard.press("End");
  await expect(card(page)).toHaveCount(0);
  await page.keyboard.press("ArrowLeft");
  await expect(card(page)).toBeVisible();
  await expect.poll(async () => (await rows(page))[0]).toBe("now formula: wage ~ educ");
  await expect(strip(page)).toHaveCount(0);
  // The statement's own note stays, beside its line; the card begins under it.
  expect(await overNote(page, 2)).toBe(false);
  expect(await overNote(page, 3)).toBe(true);
  expect(await overNote(page, 4)).toBe(true);
  // Esc: the notes are back, and the card stays away from this call.
  await page.keyboard.press("Escape");
  await expect(card(page)).toHaveCount(0);
  expect(await overNote(page, 3)).toBe(false);
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(300);
  await expect(card(page)).toHaveCount(0);
  // ⌃⇧Space brings it back, with the strip.
  await page.keyboard.press("Control+Shift+Space");
  await expect(card(page)).toBeVisible();
  await expect(strip(page)).toBeVisible();
  // Out of the call it goes, and into it again it is there.
  await cursorTo(page, 4);
  await expect(card(page)).toHaveCount(0);
  expect(await overNote(page, 3)).toBe(false);
  await cursorTo(page, 2);
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowLeft");
  await expect(card(page)).toBeVisible();
  // A run takes it away: the results it would lie over are the run's.
  await page.keyboard.press("ControlOrMeta+Shift+Enter");
  await expect(card(page)).toHaveCount(0);
});

test("a faint bar stands along the lines of the call whose card is shown, and of no other", async ({
  page,
  press,
}) => {
  await begun(
    page,
    press,
    `${FRAME}let m = wages.reg(\n    log(wage) ~ educ,\n    se: robust,\n)\nprint(m)\n`,
  );
  await cursorTo(page, 4);
  await page.keyboard.press("End");
  await expect(page.getByTestId("card-name")).toHaveText("reg");
  await expect(barred(page)).toHaveText(["2", "3", "4", "5"]);
  // The bar is faint, at the left edge, where the cursor's line has its own in full.
  const shadow = (of: Locator) => of.evaluate((one) => getComputedStyle(one).boxShadow);
  expect(await shadow(barred(page).first())).toContain("inset");
  expect(await shadow(barred(page).first())).not.toBe(
    await shadow(page.locator(".cm-lineNumbers .cm-activeLineGutter")),
  );
  // Inside the call within it: that call's card, and its line alone.
  await cursorTo(page, 3);
  for (let right = 0; right < 8; right += 1) await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("card-name")).toHaveText("log");
  await expect(barred(page)).toHaveText(["3"]);
  // The card begins at the line its call begins on.
  const line = (await page.locator(".cm-activeLine").boundingBox())!;
  expect(Math.abs((await card(page).boundingBox())!.y - line.y)).toBeLessThanOrEqual(2);
  // Out of every call: no bar.
  await cursorTo(page, 6);
  await expect(card(page)).toHaveCount(0);
  await expect(barred(page)).toHaveCount(0);
});

test("with the notes hidden there is no card and the strip says it all, and the card is there when they are shown again", async ({
  page,
  press,
}) => {
  await begun(page, press);
  await press(page.getByRole("button", { name: "Margin", exact: true }));
  await editor(page).focus();
  await page.keyboard.type("let m = wages.reg(wage ~ educ, se: robust, ");
  await expect(strip(page)).toContainText("formula ✓");
  await expect(strip(page)).toContainText("hc3 ✓");
  await expect(card(page)).toHaveCount(0);
  await press(page.getByRole("button", { name: "Margin", exact: true }));
  await expect(card(page)).toBeVisible();
  await expect(page.getByTestId("card-count")).toHaveText("2 of 7 written");
});

test("at the foot of the window the card is kept in view, above the strip", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await begun(page, press, `${FRAME}${"// a line\n".repeat(40)}`);
  await page.keyboard.type("wages.reg(wage ~ educ, ");
  await expect(card(page)).toBeVisible();
  await expect(strip(page)).toBeVisible();
  await expect
    .poll(async () => {
      const stood = (await card(page).boundingBox())!;
      const foot = (await strip(page).boundingBox())!;
      return stood.y + stood.height <= foot.y && stood.y > 0;
    })
    .toBe(true);
  // The line being written is clear of it.
  const cursor = (await page.locator(".cm-cursor-primary").boundingBox())!;
  expect((await card(page).boundingBox())!.x).toBeGreaterThan(cursor.x);
});
