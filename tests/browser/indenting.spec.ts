// Indenting as one types (release 0.4, step 11; open decision #376, rule 10). After Return, a
// new line is one level deeper than its statement when the line above ends with an opening
// bracket, a comma, an operator or `=`, and when the new line begins with a dot; a closing
// bracket typed at a line's start goes back to the indentation of the line that opened it;
// otherwise a new line keeps the indentation of the one above. Nothing formats the script by
// itself: only the line being typed is indented.
import type { Locator, Page } from "@playwright/test";
import { editor, expect, scriptText, test, write } from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** The script made `text`, with the cursor at its end and no list of completions open. */
async function from(page: Page, text: string): Promise<void> {
  await write(page, text);
  await expect.poll(() => scriptText(page)).toBe(text);
  await page.keyboard.press("Escape");
  await editor(page).focus();
}

/** Return, as typed, once any list of completions is closed (it would take the key). */
async function enter(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
}

test("a chain: after `let tz = import(…)` and Return, `.add(…)` is indented one level, and so is the next step", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await from(page, "");
  await page.keyboard.type('let tz = import("data/tazaa_survey.csv")');
  await enter(page);
  // Return keeps the left edge; the dot typed at the line's start indents it.
  await expect.poll(() => scriptText(page)).toBe('let tz = import("data/tazaa_survey.csv")\n');
  await page.keyboard.type(".add(x = 1)");
  await expect
    .poll(() => scriptText(page))
    .toBe('let tz = import("data/tazaa_survey.csv")\n    .add(x = 1)');
  await enter(page);
  await page.keyboard.type(".where(x > 0)");
  await expect
    .poll(() => scriptText(page))
    .toBe('let tz = import("data/tazaa_survey.csv")\n    .add(x = 1)\n    .where(x > 0)');
});

test("a call's arguments on lines of their own: one level in after the bracket and after each comma, the closing bracket at the left", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await from(page, "");
  // The bracket is closed as it is typed; Return between the two halves puts the closing one on
  // a line of its own, at the indentation of the line that opened it.
  await page.keyboard.type("let m = reg(");
  await enter(page);
  await page.keyboard.type("lwage ~ educ +");
  await enter(page);
  await page.keyboard.type("exper,");
  await enter(page);
  await page.keyboard.type("data: wages,");
  await enter(page);
  await page.keyboard.type("se: robust(");
  await enter(page);
  await page.keyboard.type("cluster: firm,");
  await expect
    .poll(() => scriptText(page))
    .toBe(
      [
        "let m = reg(",
        "    lwage ~ educ +",
        "        exper,",
        "    data: wages,",
        "    se: robust(",
        "        cluster: firm,",
        "    )",
        ")",
      ].join("\n"),
    );
});

test("a closing bracket typed at a line's start goes back to the line that opened it; an operator or `=` at a line's end indents the next", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await from(page, "let xs = [\n    1,\n    2,");
  await enter(page);
  await expect.poll(() => scriptText(page)).toBe("let xs = [\n    1,\n    2,\n    ");
  await page.keyboard.type("]");
  await expect.poll(() => scriptText(page)).toBe("let xs = [\n    1,\n    2,\n]");

  await from(page, "fn twice(x) {\n    let y = x +\n        x");
  await enter(page);
  // Inside the braces, a line that asks for nothing keeps the one above's indentation.
  await page.keyboard.type("y");
  await enter(page);
  await page.keyboard.type("}");
  await expect
    .poll(() => scriptText(page))
    .toBe("fn twice(x) {\n    let y = x +\n        x\n        y\n}");

  await from(page, "let total =");
  await enter(page);
  await page.keyboard.type("wage * hours");
  await enter(page);
  await expect.poll(() => scriptText(page)).toBe("let total =\n    wage * hours\n    ");
});

test("nothing formats the script by itself: the lines above stay as written, a comment line keeps its indentation, and a pasted text is not re-indented", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const odd = "let a   =  1\n      print(a)\n  // a note, ending with a comma,";
  await from(page, odd);
  await enter(page);
  await page.keyboard.type("print(a)");
  await expect.poll(() => scriptText(page)).toBe(`${odd}\n  print(a)`);
  // A text pasted at a line's start, though it begins with a dot or a bracket, stays as pasted.
  // (Typed, the dot would put the line six spaces in, under the statement above.)
  await enter(page);
  await page.keyboard.press("Backspace");
  await expect.poll(() => scriptText(page)).toBe(`${odd}\n  print(a)\n`);
  await page.keyboard.insertText(".add(x = 1)");
  await expect.poll(() => scriptText(page)).toBe(`${odd}\n  print(a)\n.add(x = 1)`);
  // Undo takes back the indentation a dot gave, with the dot.
  await from(page, "let d = w");
  await enter(page);
  await page.keyboard.type(".");
  await expect.poll(() => scriptText(page)).toBe("let d = w\n    .");
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scriptText(page)).toMatch(/^let d = w\n?$/);
});
