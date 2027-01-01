// The list of completions as it looks, the panel beside it, and taking a name (release 0.3.2,
// step 7; open decision #262, as amended on 1 December 2026 from the mockup). A row is the
// name in the code's face, the letters typed in the accent, and one faint word for its kind,
// a variable's type with it; no usage in the row. The list is about 300 pixels wide, with
// eight rows of 26 pixels in view, and a foot that says how many are found and the keys.
// Beside it, for the row marked alone: a function's usage and its line; a binding's line,
// type and size; a variable's frame, type and counts; a value's argument and meaning. Tab or
// Return takes the row: a function with its brackets, the cursor inside them and its usage
// at the script's foot; a variable or a value alone.
import type { Locator, Page } from "@playwright/test";
import {
  editor,
  expect,
  faintText,
  scriptText,
  smallestText,
  test,
  write,
  ownProject,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

/** The script of the mockup: a frame, a part of it, and one result. */
const SCRIPT =
  "let wages = dataset(wages)\nlet recent = wages.where(year >= 2019)\nrecent.describe()";

const list = (page: Page) => page.locator(".cm-tooltip-autocomplete");
const rows = (page: Page) => list(page).getByRole("option");
const names = (page: Page) => list(page).locator(".cm-completionLabel");
const kinds = (page: Page) => list(page).locator(".cm-zemp-kind");
const foot = (page: Page) => page.getByTestId("completion-foot");
const told = (page: Page) => page.getByTestId("completion-told");
const usage = (page: Page) => page.getByTestId("usage");

/** The mockup's script in the tests' own project, run, with the cursor on a new line at its end. */
async function moments(page: Page, press: Press, usageAs = "card"): Promise<void> {
  // (The strip at the foot, for the tests that look at it: Zemp Lite starts with the card.)
  await page.addInitScript((kept) => localStorage.setItem("zemp-call-usage", kept), usageAs);
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, SCRIPT);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(page.getByRole("button", { name: "Fold all", exact: true }));
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.press("Enter");
}

/** The line the cursor is on, emptied, with nothing open over it. */
async function emptyLine(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  // (A letter first, so that there is something on the line to take away: Backspace on an
  // empty line would take the line itself.)
  await page.keyboard.type("x");
  await page.keyboard.press("End");
  await page.keyboard.press("Shift+Home");
  await page.keyboard.press("Backspace");
}

const lastLine = async (page: Page): Promise<string> => {
  const lines = (await scriptText(page)).split("\n");
  return lines[lines.length - 1] ?? "";
};

/** A key that takes a row, pressed as a person presses it: not in the list's first moments. */
async function take(page: Page, key: "Tab" | "Enter"): Promise<void> {
  await page.waitForTimeout(200);
  await page.keyboard.press(key);
}

/** The arrow that moves the mark, pressed as a person presses it (see `take`). */
async function down(page: Page): Promise<void> {
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowDown");
}

/** A colour of the theme, as the browser writes a colour. */
async function token(page: Page, name: string): Promise<string> {
  return page.evaluate((of) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${of})`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  }, name);
}

/** What the panel says, as its parts. */
async function said(page: Page) {
  await expect(told(page)).toHaveCount(1);
  return told(page).evaluate((panel) => ({
    kind: panel.getAttribute("data-kind"),
    head: panel.querySelector(".told-head")?.textContent ?? "",
    says: panel.querySelector(".told-says")?.textContent ?? "",
    facts: [...panel.querySelectorAll(".told-facts dt")].map((term) => [
      term.textContent ?? "",
      term.nextElementSibling?.textContent ?? "",
    ]),
    code: panel.querySelector(".told-code")?.textContent ?? "",
  }));
}

test("a row is the name, the letters typed in the accent, and one word for its kind; the foot counts what is found", async ({
  page,
  press,
}) => {
  await moments(page, press);
  // After `recent.`: the methods the script calls, then the rest; each row a name and "method".
  await page.keyboard.type("recent.");
  await expect(names(page).first()).toHaveText("describe");
  await expect(names(page).nth(1)).toHaveText("where");
  await expect(names(page).nth(2)).toHaveText("add");
  const all = await rows(page).count();
  expect(all).toBeGreaterThan(40);
  await expect(foot(page).locator(".foot-count")).toHaveText(`${all} methods`);
  await expect(foot(page).locator(".foot-keys")).toHaveText("↑↓, Tab or ↵");
  expect(new Set(await kinds(page).allTextContents())).toEqual(new Set(["method"]));
  // A row holds the name and the word, and nothing else: no usage, no drawing before it.
  await expect(rows(page).first()).toHaveText("describemethod");
  await expect(list(page).locator(".cm-completionDetail, .cm-completionIcon")).toHaveCount(0);
  // About 300 pixels wide; rows of 26 pixels, eight of them in view; the first is marked.
  const box = await list(page)
    .locator("ul")
    .evaluate((ul) => ({
      wide: ul.getBoundingClientRect().width,
      high: ul.clientHeight,
      row: ul.querySelector("li")?.getBoundingClientRect().height ?? 0,
    }));
  expect(box.wide).toBeGreaterThanOrEqual(298);
  expect(box.wide).toBeLessThanOrEqual(304);
  expect(box.row).toBe(26);
  expect(box.high).toBe(208);
  await expect(rows(page).first()).toHaveAttribute("aria-selected", "true");
  // The name is in the code's face, the word in the interface's.
  expect(
    await names(page)
      .first()
      .evaluate((name) => getComputedStyle(name).fontFamily),
  ).toContain("JetBrains Mono");
  expect(
    await kinds(page)
      .first()
      .evaluate((word) => getComputedStyle(word).fontFamily),
  ).toContain("Atkinson");

  // After `s`: eleven of them (ten, until Zeff 0.11.0), the letter typed in the accent.
  await page.keyboard.type("s");
  await expect(names(page)).toHaveCount(11);
  await expect(foot(page).locator(".foot-count")).toHaveText(`11 match "s", ${all} methods in all`);
  const typed = rows(page).first().locator(".cm-completionMatchedText");
  await expect(typed).toHaveText("s");
  expect(await typed.evaluate((letter) => getComputedStyle(letter).color)).toBe(
    await token(page, "--accent"),
  );
  expect(await typed.evaluate((letter) => getComputedStyle(letter).textDecorationLine)).toBe(
    "none",
  );

  // One name left: the foot says its label in place of a count, and the keys that take it;
  // and there is no panel (open decision #404, point 3).
  await page.keyboard.press("Backspace");
  await page.keyboard.type("summ");
  await expect(names(page)).toHaveText(["summary"]);
  await expect(foot(page).locator(".foot-count")).toHaveText(/^Table of N, missing, mean/);
  await expect(foot(page).locator(".foot-keys")).toHaveText("Tab or ↵");
  await expect(told(page)).toHaveCount(0);
  for (let back = 0; back < "summ".length; back += 1) await page.keyboard.press("Backspace");
  await expect(names(page)).toHaveCount(all);
  await expect(told(page)).toHaveCount(1);

  // A longer word typed: the count says what was typed and is whole on its line; the keys,
  // for which the line then has no room, are out of sight and not drawn over.
  await page.keyboard.type("variance");
  await expect(names(page)).toHaveText(["variance", "variance_test"]);
  await expect(foot(page).locator(".foot-count")).toHaveText(
    `2 match "variance", ${all} methods in all`,
  );
  const stands = await foot(page).evaluate((line) => {
    const count = line.querySelector<HTMLElement>(".foot-count");
    const keys = line.querySelector<HTMLElement>(".foot-keys");
    if (count === null || keys === null) return null;
    const whole = line.getBoundingClientRect();
    const said = count.getBoundingClientRect();
    return {
      cut: count.scrollWidth > count.clientWidth,
      inside: said.left >= whole.left && said.right <= whole.right && said.bottom <= whole.bottom,
      keysInSight: keys.getBoundingClientRect().top < whole.bottom,
    };
  });
  expect(stands).toEqual({ cut: false, inside: true, keysInSight: false });

  // `re` at the start of a statement: the binding, then functions, counted as names.
  await emptyLine(page);
  await page.keyboard.type("re");
  await expect(names(page).first()).toHaveText("recent");
  const found = await rows(page).count();
  await expect(foot(page).locator(".foot-count")).toHaveText(`${found} names`);
  expect((await kinds(page).allTextContents()).slice(0, 2)).toEqual(["binding", "function"]);
  await expect(kinds(page).last()).toHaveText("template");

  // `ft`: one name, found by its two words, both letters in the accent.
  await emptyLine(page);
  await page.keyboard.type("ft");
  await expect(names(page)).toHaveText(["fisher_test"]);
  await expect(foot(page).locator(".foot-count")).toHaveText(/Fisher/);
  await expect(rows(page).first().locator(".cm-completionMatchedText")).toHaveText(["f", "t"]);

  // Inside a call: the variables with their types, then the options; counted in turn.
  await emptyLine(page);
  await page.keyboard.type("recent.mean(");
  await page.keyboard.press("Control+Space");
  await expect(names(page).first()).toHaveText("worker");
  await expect(kinds(page).first()).toHaveText("variable, Int");
  await expect(kinds(page).nth(2)).toHaveText("variable, Float");
  await expect(foot(page).locator(".foot-count")).toHaveText("11 variables, then 4 options");
  await expect(kinds(page).last()).toHaveText("option");

  // After `se:`: four values.
  await emptyLine(page);
  await page.keyboard.type("let m = recent.reg(log(wage) ~ educ, se:");
  await expect(names(page)).toHaveText(["classical", "robust", "hc2", "hc3"]);
  await expect(kinds(page)).toHaveText(["value", "value", "value", "value"]);
  await expect(foot(page).locator(".foot-count")).toHaveText("4 values");
});

test("the panel beside the list says of the row that is marked what it is, for each kind", async ({
  page,
  press,
}) => {
  await moments(page, press);
  // A method: its usage, and its one line.
  await page.keyboard.type("recent.s");
  await expect(names(page).first()).toHaveText("sample");
  expect(await said(page)).toEqual({
    kind: "method",
    head: "data.sample(n: Int, frac: Float, with_replacement: Bool = false, seed: Int)",
    says: "Random sample of rows. The seed is recorded",
    facts: [],
    code: "",
  });
  // Of the row marked alone: the arrow moves the mark, and the panel follows.
  await down(page);
  await expect(rows(page).nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(told(page).locator(".told-head")).toHaveText(/^data\.save\(/);
  await expect(told(page)).toHaveCount(1);
  // The panel stands beside the list, not over it, and is about 360 pixels wide.
  await expect
    .poll(async () => {
      const [listed, panel] = await Promise.all([
        list(page).locator("ul").boundingBox(),
        page.locator(".cm-completionInfo").boundingBox(),
      ]);
      if (listed === null || panel === null) return "not drawn";
      if (panel.x < listed.x + listed.width) return "over the list";
      return panel.width >= 340 && panel.width <= 362 ? "beside" : `${panel.width} wide`;
    })
    .toBe("beside");

  // A binding: that it is one, the line that made it, its type, and its size after the run.
  await emptyLine(page);
  await page.keyboard.type("re");
  await expect(names(page).first()).toHaveText("recent");
  expect(await said(page)).toEqual({
    kind: "binding",
    head: "recent",
    says: "A binding of this script, made on line 2.",
    facts: [
      ["Type", "Frame"],
      ["Size", "3,183 rows × 11 variables"],
    ],
    code: "",
  });

  // A variable: its frame, its label, its type, and how many of its values are missing.
  await emptyLine(page);
  await page.keyboard.type("wages.mean(");
  await page.keyboard.press("Control+Space");
  await expect(names(page).first()).toHaveText("worker");
  await down(page);
  await down(page);
  await expect(rows(page).nth(2)).toHaveAttribute("aria-selected", "true");
  const wage = await said(page);
  expect(wage.kind).toBe("variable");
  expect(wage.head).toBe("wage");
  expect(wage.says).toMatch(/^A variable of wages(, as the last run left it)?\.$/);
  expect(wage.facts).toContainEqual(["Label", "Hourly wage"]);
  expect(wage.facts).toContainEqual(["Type", "Float"]);
  expect(wage.facts).toContainEqual(["Missing", "211"]);
  // Present is said where the count is the last run's, with the frame's rows: 18,412 less 211.
  for (const [name, value] of wage.facts) if (name === "Present") expect(value).toBe("18,201");

  // An argument's name: its type, and its line of the function's page.
  await page.keyboard.type("b");
  await expect(names(page).first()).toHaveText("by");
  const by = await said(page);
  expect(by.kind).toBe("option");
  expect(by.head).toBe("by: Vars");
  expect(by.says).toContain("within each group");

  // A value of a fixed list: its argument, and what the argument is.
  await emptyLine(page);
  await page.keyboard.type("let m = recent.reg(log(wage) ~ educ, se:");
  await expect(names(page).first()).toHaveText("classical");
  await down(page);
  await expect(rows(page).nth(1)).toHaveAttribute("aria-selected", "true");
  const robust = await said(page);
  expect(robust.kind).toBe("value");
  expect(robust.head).toBe("se: robust");
  expect(robust.says).toContain("The kind of standard error");
  // What the engine writes between backticks is set as code.
  await expect(told(page).locator(".told-says code").first()).toHaveText("classical");

  // A value whose list has a default: the default is said.
  await emptyLine(page);
  await page.keyboard.type("recent.mean(wage, weight_type:");
  await expect(names(page)).toHaveText(["frequency", "analytic", "sampling"]);
  expect((await said(page)).facts).toEqual([["Default", "sampling"]]);

  // A dataset: its size and its line.
  await emptyLine(page);
  await page.keyboard.type("dataset(");
  await page.keyboard.press("Control+Space");
  // `engagement`, which came with Zeff 0.10.0, is the first of the five; `firms` the second.
  await expect(names(page).first()).toHaveText("engagement");
  expect((await said(page)).kind).toBe("dataset");
  await down(page);
  await expect(rows(page).nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(names(page).nth(1)).toHaveText("firms");
  const firms = await said(page);
  expect(firms.kind).toBe("dataset");
  expect(firms.facts).toEqual([["Size", "400 rows, 4 variables"]]);

  // A template: what it is, and the statements it writes.
  await emptyLine(page);
  await page.keyboard.type("re");
  await expect(names(page).last()).toHaveText("regression table");
  // (The last row, reached by the arrow up from the first.)
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowUp");
  await expect(rows(page).last()).toHaveAttribute("aria-selected", "true");
  const table = await said(page);
  expect(table.kind).toBe("template");
  expect(table.says).toContain("regressions");
  expect(table.code).toContain("report([m1, m2])");
});

test("Tab or Return takes the row marked: a function with its brackets and its usage at the foot, a variable alone", async ({
  page,
  press,
}) => {
  await moments(page, press, "strip");
  // Tab takes a method: its brackets, the cursor inside them, and no list.
  await page.keyboard.type("recent.summ");
  await expect(names(page)).toHaveText(["summary"]);
  await take(page, "Tab");
  await expect.poll(() => lastLine(page)).toBe("recent.summary()");
  await expect(list(page)).toHaveCount(0);
  // The usage is in the strip at the foot of the script, the argument being written underlined
  // in the accent, the description under it (release 0.5, step 38; open decision #404).
  await expect(usage(page)).toBeVisible();
  await expect(usage(page)).toContainText("data.summary(");
  await expect(usage(page)).toContainText("Table of N, missing, mean, SD, min and max");
  const now = page.getByTestId("usage-now");
  await expect(now).toHaveText("vars: Vars");
  expect(await now.evaluate((part) => getComputedStyle(part).textDecorationLine)).toBe("underline");
  expect(await now.evaluate((part) => getComputedStyle(part).color)).toBe(
    await token(page, "--accent"),
  );
  const stood = (await usage(page).boundingBox())!;
  const script = (await page.getByLabel("Script with its notes and output").boundingBox())!;
  expect(Math.abs(stood.y + stood.height - (script.y + script.height))).toBeLessThanOrEqual(1);
  expect(Math.abs(stood.x - script.x)).toBeLessThanOrEqual(1);
  // What is typed goes inside the brackets: the list opens under the line, and the strip
  // stays where it is.
  await page.keyboard.type("wa");
  await expect(names(page).first()).toHaveText("wage");
  expect(await usage(page).boundingBox()).toEqual(stood);
  // Tab takes the variable alone; the closing bracket typed is stepped over, not doubled.
  await take(page, "Tab");
  await expect.poll(() => lastLine(page)).toBe("recent.summary(wage)");
  await page.keyboard.type(")");
  await expect.poll(() => lastLine(page)).toBe("recent.summary(wage)");
  await page.keyboard.type(".n_r");
  await expect(names(page)).toHaveText(["n_rows"]);
  // Return takes a row as Tab does. A method that takes nothing comes with both brackets,
  // the cursor after them.
  await take(page, "Enter");
  await expect.poll(() => lastLine(page)).toBe("recent.summary(wage).n_rows()");
  await page.keyboard.type(" + 1");
  await expect.poll(() => lastLine(page)).toBe("recent.summary(wage).n_rows() + 1");

  // A name taken before a bracket already written comes alone, the cursor inside the bracket.
  await emptyLine(page);
  await page.keyboard.insertText("recent.(wage)");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Home");
  for (let right = 0; right < "recent.".length; right += 1) await page.keyboard.press("ArrowRight");
  await page.keyboard.type("medi");
  await expect(names(page)).toHaveText(["median"]);
  await take(page, "Tab");
  await expect.poll(() => lastLine(page)).toBe("recent.median(wage)");
  await page.keyboard.type("l");
  await expect.poll(() => lastLine(page)).toBe("recent.median(lwage)");

  // An argument's name comes as `name: `, and what it takes is offered at once.
  await emptyLine(page);
  await page.keyboard.type("recent.reg(wage ~ educ, ");
  await page.keyboard.type("se");
  await expect(names(page).first()).toHaveText("se");
  await take(page, "Enter");
  await expect.poll(() => lastLine(page)).toBe("recent.reg(wage ~ educ, se: )");
  await expect(names(page)).toHaveText(["classical", "robust", "hc2", "hc3"]);
  // A value is taken alone.
  await down(page);
  await take(page, "Tab");
  await expect.poll(() => lastLine(page)).toBe("recent.reg(wage ~ educ, se: robust)");

  // With no list open, Tab indents as before.
  await emptyLine(page);
  await page.keyboard.press("Tab");
  await expect.poll(() => lastLine(page)).toBe("    ");
});

test("the list opens under the cursor straight after a dot at a line's end, not where the run key or a note is drawn", async ({
  page,
  press,
}) => {
  // Found in the built app on 3 December 2026: after `y2019.` typed at the end of a line the
  // list opened at the far right of the code's column, under the run key, and came back under
  // the text when a letter followed. The key (and a statement's note) is drawn at the right
  // end of its row, though it belongs to the end of the line's text.
  await moments(page, press);
  const places_ = async () => {
    await expect(list(page)).toBeVisible();
    // The editor puts a new list on the page first and places it a moment after: until then
    // it is far above the window, at its left edge. Where it stands is read once it is placed.
    await expect
      .poll(() => list(page).evaluate((box) => box.getBoundingClientRect().top))
      .toBeGreaterThan(0);
    return page.evaluate(() => {
      const left = (found: Element | null) => Math.round(found?.getBoundingClientRect().left ?? -1);
      const box = document.querySelector(".cm-tooltip-autocomplete")!.getBoundingClientRect();
      const line = document.querySelector(".cm-activeLine")!.getBoundingClientRect();
      return {
        list: Math.round(box.left),
        cursor: left(document.querySelector(".cm-cursor")),
        key: left(document.querySelector('[data-testid="run-key"]')),
        under: Math.round(box.top - line.bottom),
      };
    });
  };
  // On a new line, with the run key at the row's right end.
  await page.keyboard.type("recent.");
  await expect(names(page).first()).toHaveText("describe");
  const dot = await places_();
  expect(dot.key).toBeGreaterThan(dot.cursor + 300);
  expect(Math.abs(dot.list - dot.cursor)).toBeLessThanOrEqual(12);
  expect(Math.abs(dot.under)).toBeLessThanOrEqual(8);
  // A letter on, the list stands where it stood: under the word, which begins after the dot.
  await page.keyboard.type("s");
  await expect(names(page).first()).toHaveText("sample");
  const letter = await places_();
  expect(Math.abs(letter.list - dot.list)).toBeLessThanOrEqual(2);
  // Asked for by ⌃Space after the dot alone: the same place.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Control+Space");
  expect(Math.abs((await places_()).list - dot.list)).toBeLessThanOrEqual(2);
  // At the end of a statement's line that has its note beside it: under the cursor too.
  await emptyLine(page);
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(".cm-lineNumbers .cm-activeLineGutter")).toHaveText("2");
  await expect(page.locator('[data-testid="note"][data-line="2"]')).toBeVisible();
  await page.keyboard.press("End");
  await page.keyboard.type(".");
  await expect(names(page).first()).toHaveText("describe");
  const noted = await places_();
  expect(Math.abs(noted.list - noted.cursor)).toBeLessThanOrEqual(12);
  expect(noted.list).toBeLessThan(700);
});

test("a run takes away the list of names and the usage of the call: by ⌘↵, by the run key, and by the whole script's keys", async ({
  page,
  press,
}) => {
  // Found in use on 3 December 2026: after `y2019.su`, Tab and ⌘↵, the usage stayed open over
  // the head of the new result until the cursor moved.
  await moments(page, press, "strip");
  const blocks = page.getByTestId("block");
  await page.keyboard.type("recent.summ");
  await expect(names(page)).toHaveText(["summary"]);
  await take(page, "Tab");
  await expect(usage(page)).toBeVisible();
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(usage(page)).toHaveCount(0);
  await expect(blocks.last()).toContainText("summary");
  await expect(usage(page)).toHaveCount(0);

  // The usage open again in a call, and the list open in it: the whole script's keys.
  await page.keyboard.type("recent.mean(w");
  await expect(usage(page)).toBeVisible();
  await expect(list(page)).toBeVisible();
  await page.keyboard.press("ControlOrMeta+Shift+Enter");
  await expect(list(page)).toHaveCount(0);
  await expect(usage(page)).toHaveCount(0);
  await expect(page.getByTestId("foot-run")).not.toHaveAttribute("data-state", "running");
  await expect(usage(page)).toHaveCount(0);

  // And a click on the run key, with the usage open on the key's own line.
  await emptyLine(page);
  await page.keyboard.type("recent.summ");
  await expect(names(page)).toHaveText(["summary"]);
  await take(page, "Tab");
  await expect(usage(page)).toBeVisible();
  await press(editor(page).getByTestId("run-key"));
  await expect(usage(page)).toHaveCount(0);
  await expect(page.getByTestId("foot-run")).not.toHaveAttribute("data-state", "running");
  await expect(usage(page)).toHaveCount(0);
});

test("where brackets are not closed as typed, a function taken comes with its opening bracket alone", async ({
  page,
  press,
}) => {
  await moments(page, press, "strip");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("close brackets");
  await expect(page.getByRole("option").first()).toContainText(
    "Close brackets and quotes as typed",
  );
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Commands" })).toHaveCount(0);
  await editor(page).focus();
  await page.keyboard.type("recent.summ");
  await expect(names(page)).toHaveText(["summary"]);
  await take(page, "Tab");
  await expect.poll(() => lastLine(page)).toBe("recent.summary(");
  await expect(usage(page)).toBeVisible();
  // What the reader types closes it, once.
  await page.keyboard.type("[wage])");
  await expect.poll(() => lastLine(page)).toBe("recent.summary([wage])");
});

test("at 1,024 by 768 the list, its panel and the usage are inside the window, no smaller than 12.5 pixels and no fainter than 4.5 to 1, in both themes", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await moments(page, press, "strip");
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") {
      await page.keyboard.press("Escape");
      await press(page.getByRole("switch", { name: "Dark" }));
      await editor(page).focus();
    }
    await emptyLine(page);
    // The list with a letter typed, and its second row marked: every colour of a row is there.
    await page.keyboard.type("recent.s");
    await expect(names(page)).toHaveCount(11);
    await down(page);
    // (Which name is second differs in the second round: a name taken once comes first.)
    await expect(rows(page).nth(1)).toHaveAttribute("aria-selected", "true");
    const second = await names(page).nth(1).innerText();
    await expect(told(page).locator(".told-head")).toContainText(`data.${second}(`);
    expect(await smallestText(page), theme).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(list(page)), theme).toEqual([]);
    for (const part of [list(page), page.locator(".cm-completionInfo")]) {
      const box = (await part.boundingBox())!;
      expect(box.x, theme).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, theme).toBeLessThanOrEqual(1024);
      expect(box.y + box.height, theme).toBeLessThanOrEqual(768);
    }
    // A variable's row and its panel, with their facts.
    await emptyLine(page);
    await page.keyboard.type("wages.mean(");
    await page.keyboard.press("Control+Space");
    await page.keyboard.press("Control+Space");
    await expect(names(page).first()).toHaveText("worker");
    await expect(told(page).locator(".told-facts dt").first()).toBeVisible();
    expect(await faintText(list(page)), theme).toEqual([]);
    // The usage at the script's foot after a name is taken.
    await emptyLine(page);
    await page.keyboard.type("recent.summ");
    await expect(names(page)).toHaveText(["summary"]);
    await take(page, "Tab");
    await expect(usage(page)).toBeVisible();
    expect(await smallestText(page), theme).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(usage(page)), theme).toEqual([]);
    const shown = (await usage(page).boundingBox())!;
    expect(shown.x + shown.width, theme).toBeLessThanOrEqual(1024);
  }
});

test("a dot typed while the engine is still asked about the name before it opens the list all the same", async ({
  page,
  press,
}) => {
  // What is sent to a worker can be held up by the test, each message as long as the last
  // and so in their order, and the questions about a place counted as they are sent.
  await page.addInitScript(() => {
    const held = window as unknown as { hold?: number; asked?: number };
    const post = Worker.prototype.postMessage as (this: Worker, ...sent: unknown[]) => void;
    Worker.prototype.postMessage = function (this: Worker, ...sent: unknown[]): void {
      const hold = held.hold ?? 0;
      if (hold === 0) {
        post.apply(this, sent);
        return;
      }
      if (JSON.stringify(sent[0])?.includes("textDocument/completion") === true)
        held.asked = (held.asked ?? 0) + 1;
      setTimeout(() => post.apply(this, sent), hold);
    };
  });
  const asked = () => page.evaluate(() => (window as unknown as { asked?: number }).asked ?? 0);
  await moments(page, press);
  // `recent`, the one name there is and written whole: the engine is asked, a moment after
  // the last letter, and there will be nothing to offer. Its answer is held up.
  await page.evaluate(() => ((window as unknown as { hold: number }).hold = 700));
  await page.keyboard.type("recent");
  await expect.poll(asked).toBe(1);
  await expect(list(page)).toHaveCount(0);
  // The dot, typed before the answer has come. The list of methods opens once it has.
  await page.keyboard.type(".");
  await page.evaluate(() => ((window as unknown as { hold: number }).hold = 0));
  await expect(names(page).first()).toHaveText("describe");
  await expect(foot(page).locator(".foot-count")).toHaveText(/^\d+ methods$/);
  // And a name written whole, with nothing typed after it, still offers nothing.
  await emptyLine(page);
  await page.keyboard.type("recent");
  await expect.poll(asked).toBe(1);
  await page.waitForTimeout(400);
  await expect(list(page)).toHaveCount(0);
});
