// Writing a call from its card (release 0.5, step 40; open decision #404, points 5, 7, 8 and
// 9): a press on a row writes the argument's name at the cursor, or chooses what is written; a
// fixed list's values are buttons; ⌃⇧Space moves the keyboard into the card; a long card shows
// seven rows and "+ N more". And the two settings: the card or the strip, and when the list of
// names opens by itself.
import type { Locator, Page } from "@playwright/test";
import { cursorTo, editor, expect, ownProject, scriptText, test, write } from "./support";

type Press = (target: Locator) => Promise<void>;
const FRAME = "let wages = dataset(wages)\n";

const card = (page: Page) => page.getByTestId("call-card");
const strip = (page: Page) => page.getByTestId("usage");
const list = (page: Page) => page.locator(".cm-tooltip-autocomplete");
const names = (page: Page) => list(page).locator(".cm-completionLabel");
/** The press of a row, by the argument's name. */
const row = (page: Page, name: string) =>
  card(page)
    .locator("button.press")
    .filter({ has: page.locator(".arg").getByText(name, { exact: true }) });
const values = (page: Page) => card(page).getByTestId("card-value");
const value = (page: Page, name: string) => values(page).filter({ hasText: name });
const states = (page: Page) =>
  card(page)
    .getByTestId("card-row")
    .evaluateAll((all) =>
      all.map(
        (one) => `${one.getAttribute("data-state")} ${one.querySelector(".arg")?.textContent}`,
      ),
    );

async function begun(page: Page, press: Press, text = FRAME): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText("engine Zeff 0.11.0 ready");
  await write(page, text);
}
/** The pointer over a thing; where the tests' browser has none, what it would say. */
async function pointAt(target: Locator, mouseWorks: boolean): Promise<void> {
  if (mouseWorks) await target.hover();
  else await target.dispatchEvent("pointerenter");
}
/** The script's last line. */
const last = async (page: Page) => (await scriptText(page)).split("\n").at(-1);
const chosen = (page: Page) => page.evaluate(() => getSelection()?.toString() ?? "");

test("a call is written by the pointer: a press on a row writes its name at the cursor, a press on a value writes it, and each is undone by itself", async ({
  page,
  press,
  mouseWorks,
}) => {
  await begun(page, press);
  await page.keyboard.type("wages.reg(");
  await expect.poll(async () => (await states(page))[0]).toBe("now formula");
  await press(row(page, "formula"));
  await expect.poll(() => last(page)).toBe("wages.reg(formula: )");
  // The script has the keyboard still, and the cursor is where the value goes.
  await expect(editor(page)).toBeFocused();
  await page.keyboard.insertText("wage ~ educ");
  await expect.poll(() => last(page)).toBe("wages.reg(formula: wage ~ educ)");

  // After the argument the cursor is in, with its comma; its values stand as buttons, and in
  // the list, which opens as it does when the name is typed.
  await expect(values(page)).toHaveCount(0);
  await press(row(page, "se"));
  await expect.poll(() => last(page)).toBe("wages.reg(formula: wage ~ educ, se: )");
  await expect(values(page)).toHaveText(["classical", "robust", "hc2", "hc3"]);
  await expect(names(page)).toHaveText(["classical", "robust", "hc2", "hc3"]);
  // What the list says of its marked row keeps clear of the card.
  const panel = page.locator(".cm-completionInfo");
  await expect(panel).toBeVisible();
  const stood = (await card(page).boundingBox())!;
  await expect
    .poll(async () => {
      const box = (await panel.boundingBox())!;
      return box.y > 0 && box.x + box.width <= stood.x;
    })
    .toBe(true);
  // The engine's sentence, the value pointed at marked in it.
  const marked = card(page).locator('[data-state="now"] .says .marked');
  await expect(marked).toHaveCount(0);
  await pointAt(value(page, "robust"), mouseWorks);
  await expect(marked.first()).toHaveText("robust");
  await press(value(page, "robust"));
  await expect.poll(() => last(page)).toBe("wages.reg(formula: wage ~ educ, se: robust)");
  await expect(list(page)).toHaveCount(0);
  await expect(editor(page)).toBeFocused();
  await expect(value(page, "robust")).toHaveAttribute("aria-pressed", "true");
  // Another value takes its place.
  await press(value(page, "hc3"));
  await expect.poll(() => last(page)).toBe("wages.reg(formula: wage ~ educ, se: hc3)");
  await expect(value(page, "robust")).toHaveAttribute("aria-pressed", "false");
  await expect(value(page, "hc3")).toHaveAttribute("aria-pressed", "true");

  // A row that is written: what it has is chosen, and nothing changes until it is typed over.
  await press(row(page, "formula"));
  await expect.poll(() => chosen(page)).toBe("wage ~ educ");
  expect(await last(page)).toBe("wages.reg(formula: wage ~ educ, se: hc3)");
  await page.keyboard.insertText("hours ~ educ");
  await expect.poll(() => last(page)).toBe("wages.reg(formula: hours ~ educ, se: hc3)");

  // Each press is one step of undo.
  const back = [
    "wages.reg(formula: wage ~ educ, se: hc3)",
    "wages.reg(formula: wage ~ educ, se: robust)",
    "wages.reg(formula: wage ~ educ, se: )",
    "wages.reg(formula: wage ~ educ)",
  ];
  for (const line of back) {
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => last(page)).toBe(line);
  }
});

test("a press made before the card has caught up with the typing is of the call as it stands by then", async ({
  page,
  press,
}) => {
  // What is sent to the workers can be held up by the test, as a slower machine does.
  await page.addInitScript(() => {
    const held = window as unknown as { hold?: number };
    const post = Worker.prototype.postMessage as (this: Worker, ...sent: unknown[]) => void;
    Worker.prototype.postMessage = function (this: Worker, ...sent: unknown[]): void {
      const hold = held.hold ?? 0;
      if (hold === 0) post.apply(this, sent);
      else setTimeout(() => post.apply(this, sent), hold);
    };
  });
  const hold = (time: number) =>
    page.evaluate((most) => {
      (window as unknown as { hold: number }).hold = most;
    }, time);
  await begun(page, press);
  await page.keyboard.type("wages.reg(");
  await expect.poll(async () => (await states(page))[0]).toBe("now formula");
  await hold(3000);
  await page.keyboard.insertText("wage ~ educ");
  await press(row(page, "se"));
  await expect.poll(() => last(page)).toBe("wages.reg(wage ~ educ, se: )");
  await hold(0);
  await expect(value(page, "robust")).toBeVisible();
});

test("the default of a fixed list is outlined and said, and of an argument that is on or off the values are true and false", async ({
  page,
  press,
}) => {
  await begun(page, press);
  await page.keyboard.insertText("wages.histogram(wage, )");
  await page.keyboard.press("ArrowLeft");
  await press(row(page, "scale"));
  await expect(names(page)).toHaveCount(4);
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(values(page)).toHaveText(["count", "density", "fraction", "percent"]);
  await expect(value(page, "count")).toHaveAccessibleName("count, the default");
  const edge = (name: string) =>
    value(page, name).evaluate((one) => getComputedStyle(one).borderTopColor);
  expect(await edge("count")).not.toBe("rgba(0, 0, 0, 0)");
  expect(await edge("density")).toBe("rgba(0, 0, 0, 0)");
  // With none written and none pointed at the default is the one spoken of.
  await expect(card(page).locator(".says .marked")).toHaveText("count");
  // None of them is written yet, and none is pressed.
  await expect(card(page).locator('[aria-pressed="true"]')).toHaveCount(0);

  await write(page, FRAME);
  await page.keyboard.insertText("wages.sort(wage, desc: )");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("card-name")).toHaveText("sort");
  await expect(values(page)).toHaveText(["true", "false"]);
  await press(value(page, "true"));
  await expect.poll(() => last(page)).toBe("wages.sort(wage, desc: true)");
});

test("⌃⇧Space moves into the card, the arrows go over its rows and values, ↵ writes, and Esc goes back to the code first and hides the card next", async ({
  page,
  press,
}) => {
  await begun(page, press);
  await page.keyboard.type("wages.reg(wage ~ educ, ");
  await expect.poll(async () => (await states(page))[1]).toBe("now fe");
  await expect(card(page)).toContainText("Esc hides this");
  await page.keyboard.press("Control+Shift+Space");
  await expect(row(page, "fe")).toBeFocused();
  await expect(card(page)).toContainText("Esc goes back to the code");
  await page.keyboard.press("ArrowDown");
  await expect(row(page, "se")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(row(page, "formula")).toBeFocused();
  // The first is the first, and the last the last.
  await page.keyboard.press("ArrowUp");
  await expect(row(page, "formula")).toBeFocused();
  await page.keyboard.press("End");
  await expect(row(page, "level")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(row(page, "formula")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect.poll(() => last(page)).toBe("wages.reg(wage ~ educ, se: )");
  await expect(editor(page)).toBeFocused();
  // The list is open in the code; Esc closes it, and the card stays.
  await expect(names(page)).toHaveCount(4);
  await page.keyboard.press("Escape");
  await expect(list(page)).toHaveCount(0);
  await expect(card(page)).toBeVisible();
  // Into the card again: on the values of the argument being written.
  await page.keyboard.press("Control+Shift+Space");
  await expect(value(page, "classical")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(value(page, "robust")).toBeFocused();
  await expect(card(page).locator(".says .marked").first()).toHaveText("robust");
  // Esc goes back to the code, with nothing written, and the card is there still.
  await page.keyboard.press("Escape");
  await expect(editor(page)).toBeFocused();
  await expect(card(page)).toBeVisible();
  await expect(card(page)).toContainText("Esc hides this");
  expect(await last(page)).toBe("wages.reg(wage ~ educ, se: )");
  await page.keyboard.press("Control+Shift+Space");
  await page.keyboard.press("ArrowDown");
  await expect(value(page, "robust")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect.poll(() => last(page)).toBe("wages.reg(wage ~ educ, se: robust)");
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type(", level: 0.9");
  await expect.poll(() => last(page)).toBe("wages.reg(wage ~ educ, se: robust, level: 0.9)");

  // Esc in the code hides the card for this call; the key brings it back, and goes into it
  // when it is pressed once more.
  await page.keyboard.press("Escape");
  await expect(card(page)).toHaveCount(0);
  await page.keyboard.press("Control+Shift+Space");
  await expect(card(page)).toBeVisible();
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press("Control+Shift+Space");
  await expect(row(page, "level")).toBeFocused();
});

test("a long card shows seven rows, the written ones and the one being written among them, and + N more opens the rest", async ({
  page,
  press,
}) => {
  await begun(page, press);
  await page.keyboard.insertText("wages.glm(union ~ educ, )");
  await page.keyboard.press("ArrowLeft");
  const first = [
    "written formula",
    "now family",
    "left link",
    "left fe",
    "left se",
    "left cluster",
    "left weights",
  ];
  await expect.poll(() => states(page)).toEqual(first);
  const more = page.getByTestId("card-more");
  await expect(more).toHaveText("+ 2 more");
  await expect(page.getByTestId("card-count")).toHaveText("1 of 9 written");
  // One further down that is written stands among them, in the usage's order.
  await page.keyboard.insertText("level: 0.9");
  await expect
    .poll(() => states(page))
    .toEqual([
      "written formula",
      "left family",
      "left link",
      "left fe",
      "left se",
      "left cluster",
      "now level",
    ]);
  await expect(more).toHaveText("+ 2 more");
  await press(more);
  await expect(more).toHaveCount(0);
  await expect(card(page).getByTestId("card-row")).toHaveCount(9);
  await expect(editor(page)).toBeFocused();
  // Opened, it stays so while this call is written; another call has its own seven.
  await page.keyboard.type(", ");
  await expect(card(page).getByTestId("card-row")).toHaveCount(9);
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.insertText("wages.glm(union ~ educ, )");
  await page.keyboard.press("ArrowLeft");
  await expect(card(page).getByTestId("card-row")).toHaveCount(7);
  // By the keyboard: from the last row, and on to the first of those it opens.
  await page.keyboard.press("Control+Shift+Space");
  await expect(value(page, "binomial")).toBeFocused();
  await page.keyboard.press("End");
  await expect(more).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(card(page).getByTestId("card-row")).toHaveCount(9);
  await expect(row(page, "weight_type")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect.poll(() => last(page)).toBe("wages.glm(union ~ educ, level: )");
});

test("Usage of a call in Settings chooses the card or the strip, never both, and is kept", async ({
  page,
  press,
}) => {
  await begun(page, press);
  await page.keyboard.type("wages.reg(wage ~ educ, ");
  await expect(card(page)).toBeVisible();
  await expect(strip(page)).toHaveCount(0);
  const settings = page.getByRole("region", { name: "Settings", exact: true });
  await page.keyboard.press("ControlOrMeta+,");
  await expect(settings.getByRole("radio", { name: "A card in the margin" })).toBeChecked();
  await press(settings.getByText("A strip at the foot", { exact: true }));
  await expect(settings.getByRole("radio", { name: "A strip at the foot" })).toBeChecked();
  await page.keyboard.press("ControlOrMeta+1");
  await write(page, FRAME);
  await page.keyboard.type("wages.reg(wage ~ educ, ");
  await expect(strip(page)).toContainText("formula ✓");
  await expect(card(page)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("zemp-call-usage"))).toBe("strip");
  // And the card again.
  await page.keyboard.press("ControlOrMeta+,");
  await press(settings.getByText("A card in the margin", { exact: true }));
  await page.keyboard.press("ControlOrMeta+1");
  await write(page, FRAME);
  await page.keyboard.type("wages.reg(wage ~ educ, ");
  await expect(card(page)).toBeVisible();
  await expect(strip(page)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("zemp-call-usage"))).toBe("card");
});

test("where there is no margin the strip stands in the card's place, and ⌃⇧Space brings it back", async ({
  page,
  press,
}) => {
  await begun(page, press);
  await press(page.getByRole("button", { name: "Margin", exact: true }));
  await editor(page).focus();
  await page.keyboard.type("wages.reg(wage ~ educ, ");
  await expect(strip(page)).toContainText("formula ✓");
  await expect(card(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(strip(page)).toHaveCount(0);
  await page.keyboard.press("Control+Shift+Space");
  await expect(strip(page)).toBeVisible();
  await expect(editor(page)).toBeFocused();
  // A function whose arguments the engine does not list has no card with the margin either.
  await press(page.getByRole("button", { name: "Margin", exact: true }));
  await expect(card(page)).toBeVisible();
  await expect(strip(page)).toHaveCount(0);
  await write(page, "let s = [1, 2]\n");
  const rest = "), fn(j) j != 1)";
  await page.keyboard.insertText(`filter(1..len(s${rest}`);
  for (let left = 0; left < rest.length; left += 1) await page.keyboard.press("ArrowLeft");
  await page.keyboard.type(" ");
  await expect(strip(page)).toContainText("len(x)");
  await expect(card(page)).toHaveCount(0);
});

test("Show suggestions opens the list as one types, after three letters, or only on ⌃Space; and what 0.4.1 kept is read", async ({
  page,
  press,
}) => {
  await begun(page, press);
  const settings = page.getByRole("region", { name: "Settings", exact: true });
  const choose = async (name: string) => {
    await page.keyboard.press("ControlOrMeta+,");
    await press(settings.getByText(name, { exact: true }));
    await expect(settings.getByRole("radio", { name })).toBeChecked();
    await page.keyboard.press("ControlOrMeta+1");
    await write(page, FRAME);
  };
  // (Long enough for a list that opened by itself to be there.)
  const none = async () => {
    await page.waitForTimeout(400);
    await expect(list(page)).toHaveCount(0);
  };
  await page.keyboard.type("p");
  await expect(list(page)).toBeVisible();

  await choose("After 3 letters");
  await page.keyboard.type("pr");
  await none();
  await page.keyboard.type("i");
  await expect(names(page).first()).toHaveText("print");
  // At once after a dot, and after an option with a fixed list.
  await write(page, FRAME);
  await page.keyboard.type("wages.");
  await expect(list(page)).toBeVisible();
  await page.keyboard.type("reg(wage ~ educ, ");
  await none();
  await page.keyboard.type("se:");
  await expect(names(page)).toHaveText(["classical", "robust", "hc2", "hc3"]);

  await choose("Only on ⌃Space");
  await page.keyboard.type("print");
  await none();
  // A name written from the card opens no list either: its values are on the card.
  await write(page, FRAME);
  await page.keyboard.insertText("wages.reg(wage ~ educ, )");
  await page.keyboard.press("ArrowLeft");
  await press(row(page, "se"));
  await expect.poll(() => last(page)).toBe("wages.reg(wage ~ educ, se: )");
  await expect(values(page)).toHaveCount(4);
  await none();
  await page.keyboard.press("Control+Space");
  await expect(names(page)).toHaveText(["classical", "robust", "hc2", "hc3"]);

  // A browser of 0.4.1 that kept the list as one types, by that release's word for it.
  await page.evaluate(() => localStorage.setItem("zemp-completion", "two-letters"));
  // The page is loaded anew at Settings' own address. Loaded again where it stood, and then
  // sent to Settings, it was still opening its project, which overtook the address (seen in
  // the whole run of release 0.5, step 41a, and nine times in thirty under load).
  await page.goto("about:blank");
  await page.goto("/#/settings");
  await expect(settings.getByRole("radio", { name: "As I type" })).toBeChecked();
  await expect(settings.getByRole("radio", { name: "A card in the margin" })).toBeChecked();
});

test("a card that goes while the keyboard is in it gives the keyboard back to the code", async ({
  page,
  press,
}) => {
  await begun(page, press, `${FRAME}wages.reg(\n    wage ~ educ,\n    \n)\n`);
  await cursorTo(page, 4);
  await page.keyboard.press("End");
  await expect(card(page)).toBeVisible();
  await page.keyboard.press("Control+Shift+Space");
  await expect(row(page, "fe")).toBeFocused();
  // ⌘↵ runs the statement, as it does in the code, and a run takes the card away.
  await page.keyboard.press("ControlOrMeta+Shift+Enter");
  await expect(card(page)).toHaveCount(0);
  await expect(editor(page)).toBeFocused();
});
