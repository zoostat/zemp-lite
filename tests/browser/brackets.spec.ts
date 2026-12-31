// Brackets and quotes closed as they are typed (release 0.3.2, step 3; open decision #254),
// in the script and in the console line: `(`, `[`, `{`, `"` and the backtick are closed after
// the cursor; the closing half is stepped over when it is typed; Backspace in an empty pair
// deletes both; a selection is wrapped; a quote straight after a letter is one character. It
// is on by default, and **Close brackets and quotes as typed** in ⌘K switches it, remembered
// between visits.
import type { Locator, Page } from "@playwright/test";
import {
  beginPaper,
  consoleText,
  toConsole,
  editor,
  expect,
  scriptText,
  test,
  write,
  ownProject,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}

const line = (page: Page) => page.getByRole("textbox", { name: /^Console: a statement/ });

/** Where the selection of the console's line begins and ends, the line being one row of text. */
const selected = (page: Page): Promise<number[]> =>
  line(page).evaluate((content) => {
    const chosen = getSelection()!.getRangeAt(0);
    const at = (node: Node, offset: number) => {
      const before = document.createRange();
      before.setStart(content, 0);
      before.setEnd(node, offset);
      return before.toString().length;
    };
    return [
      at(chosen.startContainer, chosen.startOffset),
      at(chosen.endContainer, chosen.endOffset),
    ];
  });

/** The script emptied, with the cursor in it. */
async function emptied(page: Page): Promise<void> {
  await write(page, "");
  await expect.poll(() => scriptText(page)).toBe("");
  // A list of completions, if one is open, is closed: it would take the keys typed next.
  await page.keyboard.press("Escape");
  await editor(page).focus();
}

/** Each row of the ruling's table, as keys typed and what then stands. */
const ROWS: { what: string; typed: string[]; gives: string }[] = [
  {
    what: "a round bracket is closed, and typing goes on inside it",
    typed: ["mean(", "x"],
    gives: "mean(x)",
  },
  { what: "a square bracket", typed: ["xs[", "1"], gives: "xs[1]" },
  { what: "a curly bracket", typed: ["{", " a "], gives: "{ a }" },
  { what: "a quote", typed: ['print("', "a"], gives: 'print("a")' },
  { what: "a backtick", typed: ["`", "a b"], gives: "`a b`" },
  {
    what: "each closing half is stepped over, and nothing is doubled",
    typed: ['print(mean([1, 2]), "a")'],
    gives: 'print(mean([1, 2]), "a")',
  },
  { what: "a quote straight after a letter is one character", typed: ['don"'], gives: 'don"' },
];

test("in the script, brackets and quotes are closed as they are typed, by every row of the table", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  for (const row of ROWS) {
    await emptied(page);
    for (const part of row.typed) await page.keyboard.type(part);
    await expect.poll(() => scriptText(page), row.what).toBe(row.gives);
  }
  // Backspace between the two halves of an empty pair deletes both.
  await emptied(page);
  await page.keyboard.type("xs[");
  await expect.poll(() => scriptText(page)).toBe("xs[]");
  await page.keyboard.press("Backspace");
  await expect.poll(() => scriptText(page)).toBe("xs");
  // With something between them, Backspace deletes one character.
  await page.keyboard.type("(1");
  await page.keyboard.press("Backspace");
  await expect.poll(() => scriptText(page)).toBe("xs()");
  // An opening character typed on a selection wraps it.
  await write(page, "wage");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type('"');
  await expect.poll(() => scriptText(page)).toBe('"wage"');
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("(");
  await expect.poll(() => scriptText(page)).toBe('("wage")');
  // A statement typed whole, as one writes it, runs as written.
  await emptied(page);
  await page.keyboard.type("print(len([2, 5, 7]))");
  await expect.poll(() => scriptText(page)).toBe("print(len([2, 5, 7]))");
  await page.keyboard.press("Escape");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(editor(page).getByTestId("printed")).toHaveText("3");
});

test("in the console line, the same: by every row of the table, and a statement typed whole runs", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await toConsole(page);
  for (const row of ROWS) {
    await line(page).fill("");
    await line(page).focus();
    for (const part of row.typed) await page.keyboard.type(part);
    await expect.poll(() => consoleText(page), row.what).toBe(row.gives);
  }
  // Backspace in an empty pair, and with something in it.
  await line(page).fill("");
  await page.keyboard.type("xs[");
  await expect.poll(() => consoleText(page)).toBe("xs[]");
  await page.keyboard.press("Backspace");
  await expect.poll(() => consoleText(page)).toBe("xs");
  await page.keyboard.type("(1");
  await page.keyboard.press("Backspace");
  await expect.poll(() => consoleText(page)).toBe("xs()");
  // A selection wrapped, and still selected inside its pair.
  await line(page).fill("wage");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type('"');
  await expect.poll(() => consoleText(page)).toBe('"wage"');
  expect(await selected(page)).toEqual([1, 5]);
  // The cursor stands between the halves of a new pair.
  await line(page).fill("");
  await page.keyboard.type("mean(");
  expect(await selected(page)).toEqual([5, 5]);
  // Typed whole and entered, a statement runs as written.
  await line(page).fill("");
  await page.keyboard.type("print(len([2, 5, 7]))");
  await expect.poll(() => consoleText(page)).toBe("print(len([2, 5, 7]))");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("log", { name: "Console output" }).getByTestId("console-printed"),
  ).toHaveText("3");
  // What was entered is recalled as it was written.
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => consoleText(page)).toBe("print(len([2, 5, 7]))");
});

test("Close brackets and quotes as typed, in ⌘K, switches it in the script and the console, and is remembered", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  const command = async (expected: string) => {
    await page.keyboard.press("ControlOrMeta+k");
    const box = page.getByRole("combobox", { name: "Type a command" });
    await box.fill("close brackets");
    const found = page
      .getByRole("option")
      .filter({ hasText: "Close brackets and quotes as typed" });
    await expect(found).toHaveCount(1);
    await expect(found).toContainText(expected);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Commands" })).toHaveCount(0);
  };
  // On as the app first opens; the command says so, and switches it off.
  await command("now on");
  await emptied(page);
  await page.keyboard.type("mean(");
  await expect.poll(() => scriptText(page)).toBe("mean(");
  await (await toConsole(page)).fill("");
  await line(page).focus();
  await page.keyboard.type('xs["');
  await expect.poll(() => consoleText(page)).toBe('xs["');
  expect(await page.evaluate(() => localStorage.getItem("zemp-close-brackets"))).toBe("off");
  // Off at the next visit too.
  await line(page).fill("");
  // (The page is loaded again from its first screen: the WebKit these tests drive keeps no
  // project between two loads, and what is remembered here is the browser's, not a project's.)
  await scratch(page, press);
  await emptied(page);
  await page.keyboard.type("xs[");
  await expect.poll(() => scriptText(page)).toBe("xs[");
  // Switched on again, without the page being loaded again.
  await command("now off");
  await emptied(page);
  await page.keyboard.type("xs[");
  await expect.poll(() => scriptText(page)).toBe("xs[]");
  await (await toConsole(page)).focus();
  await page.keyboard.type("f(");
  await expect.poll(() => consoleText(page)).toBe("f()");
  expect(await page.evaluate(() => localStorage.getItem("zemp-close-brackets"))).toBe("on");
});

test("a paper's source is written as before: nothing is closed for it", async ({ page, press }) => {
  // The ruling is of the script and the console line; a paper is Typst's, where a quote and a
  // bracket are words of the text.
  await scratch(page, press);
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Paper" }),
  );
  // A new paper, made by the keyboard in its field.
  await beginPaper(page, press);
  const name = page.getByRole("textbox", { name: "The new paper's name" });
  await expect(name).toBeFocused();
  await name.press("Enter");
  const source = page.getByRole("textbox", { name: "The paper's source" });
  await expect(source).toBeVisible();
  await source.focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("\n(a");
  await expect(source).toContainText("(a");
  expect(await source.evaluate((node) => (node.textContent ?? "").endsWith("(a)"))).toBe(false);
});
