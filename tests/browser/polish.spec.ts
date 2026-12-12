// The polish, first part (release 0.3.2, step 12; open decision #232, P2 to P4). A wrapped
// comment is continued under its own text, and a single last word is carried with the one
// before it. In the Data place's grid each column of numbers is drawn with one count of
// decimals, in figures of one width, so that the points stand in line, the values themselves
// unchanged; and a heading is aligned as its column, right over numbers and left over text.
import type { Locator, Page } from "@playwright/test";
import { mostDecimals, withDecimals } from "../../src/data/decimals";
import { editor, expect, scriptText, test, useExample, write } from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

test.beforeEach(async ({ browserName, context }) => {
  // Copying asks the browser for the clipboard; Chromium under test grants it only when told.
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  }
});

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** The rows a line of the script is drawn on: each with where it begins and the words it holds. */
async function rowsOf(page: Page, line: number) {
  return editor(page).evaluate((content, at) => {
    const row = [...content.querySelectorAll(":scope > .cm-line")][at - 1] as HTMLElement;
    const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    const found: { top: number; left: number; text: string }[] = [];
    while (walk.nextNode()) {
      const node = walk.currentNode;
      if (node.parentElement?.closest('[contenteditable="false"]') !== null) continue;
      const text = node.textContent ?? "";
      for (let index = 0; index < text.length; index += 1) {
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + 1);
        const box = range.getClientRects()[0];
        if (box === undefined) continue;
        const last = found[found.length - 1];
        if (last !== undefined && Math.abs(last.top - box.top) < 4) last.text += text[index];
        else found.push({ top: box.top, left: box.left, text: text[index] as string });
      }
    }
    return found.map((one) => ({ left: Math.round(one.left), text: one.text }));
  }, line);
}

const LONG =
  "// A first look at the wages that ship with Zeff, in which the hourly wage of every worker of the panel is set against schooling and experience";

test("a comment that wraps is continued under its own text, and its last word is never alone on a row", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await scratch(page, press);
  const script = `${LONG}\nlet a = 1\n    // set in: a comment inside a block is continued under its words too, however long it may be, to the end of it\nlet b = 2  // a comment after code is left as it was\n`;
  await write(page, script);
  await expect.poll(() => scriptText(page)).toBe(script);
  // The first line wraps; every row after the first begins where the comment's words begin.
  const rows = await rowsOf(page, 1);
  expect(rows.length).toBeGreaterThan(1);
  expect(rows[0]?.text.startsWith("// A first look")).toBe(true);
  const strokes = rows[0]!.left;
  /** Where the first line's words begin: its fourth character, after the strokes and their space. */
  const wordsAt = () =>
    editor(page).evaluate((content) => {
      const row = content.querySelector(":scope > .cm-line") as HTMLElement;
      const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
      walk.nextNode();
      const range = document.createRange();
      range.setStart(walk.currentNode, 3);
      range.setEnd(walk.currentNode, 4);
      return Math.round(range.getClientRects()[0]!.left);
    });
  const words = await wordsAt();
  expect(words).toBeGreaterThan(strokes);
  for (const row of rows.slice(1)) expect(Math.abs(row.left - words)).toBeLessThanOrEqual(1);
  // The last row holds two words or more, and they are the comment's last two.
  const last = rows[rows.length - 1]!.text.trim();
  expect(last.split(/\s+/).length).toBeGreaterThanOrEqual(2);
  expect(last.endsWith("and experience")).toBe(true);
  // A comment set in: continued under its own words, further in.
  const inner = await rowsOf(page, 3);
  expect(inner.length).toBeGreaterThan(1);
  for (const row of inner.slice(1)) expect(row.left).toBeGreaterThan(words);
  expect(new Set(inner.slice(1).map((row) => row.left)).size).toBe(1);
  expect(inner[inner.length - 1]!.text.trim().split(/\s+/).length).toBeGreaterThanOrEqual(2);
  // At every width from a tablet's to a wide window's the last row is never one word.
  for (const width of [1024, 1100, 1180, 1280, 1366, 1440]) {
    await page.setViewportSize({ width, height: 768 });
    const drawn = await rowsOf(page, 1);
    if (drawn.length > 1) {
      expect(
        drawn[drawn.length - 1]!.text.trim().split(/\s+/).length,
        `${width}`,
      ).toBeGreaterThanOrEqual(2);
    }
  }
  // Nothing of the script changed, and a comment is written in as any line is.
  expect(await scriptText(page)).toBe(script);
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+Home");
  for (let right = 0; right < 3; right += 1) await page.keyboard.press("ArrowRight");
  await page.keyboard.type("Here: ");
  await expect
    .poll(async () => (await scriptText(page)).split("\n")[0])
    .toBe(LONG.replace("// ", "// Here: "));
  // And the rows after the first still begin under its words.
  const [after, now] = [await rowsOf(page, 1), await wordsAt()];
  expect(after.length).toBeGreaterThan(1);
  for (const row of after.slice(1)) expect(Math.abs(row.left - now)).toBeLessThanOrEqual(1);
});

test("in the Data grid a column of numbers has one count of decimals and its points in line; a heading is aligned as its column; a cell copied is the engine's own figure", async ({
  page,
  press,
  browserName,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await scratch(page, press);
  await useExample(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
  );
  const grid = page.getByRole("grid");
  await expect(grid.getByTestId("data-row").first()).toBeVisible();
  // The columns, by their headings.
  const heads = await grid
    .getByRole("columnheader")
    .evaluateAll((all) => all.map((one) => one.getAttribute("aria-label") ?? ""));
  const column = (name: string) => heads.indexOf(name) - 1;
  expect(column("wage")).toBeGreaterThan(-1);
  /** What each row draws in a column, with where its point stands. */
  const drawn = (name: string) =>
    grid.getByTestId("data-row").evaluateAll((rows, at) => {
      return rows.map((row) => {
        const cell = row.querySelectorAll('[role="gridcell"]')[at] as HTMLElement | undefined;
        const text = cell?.textContent ?? "";
        const node = cell?.firstChild ?? null;
        const dot = text.indexOf(".");
        let point: number | null = null;
        if (node !== null && dot >= 0) {
          const range = document.createRange();
          range.setStart(node, dot);
          range.setEnd(node, dot + 1);
          point = Math.round(range.getClientRects()[0]!.left * 2) / 2;
        }
        return { text, point, numbers: getComputedStyle(cell!).fontVariantNumeric };
      });
    }, column(name));
  for (const name of ["wage", "hours"]) {
    const cells = (await drawn(name)).filter((one) => one.text !== "");
    expect(cells.length, name).toBeGreaterThan(20);
    const numbers = cells.filter((one) => /^-?\d/.test(one.text));
    // One count of decimals in the column, and every point at the same place.
    const counts = new Set(numbers.map((one) => (one.text.split(".")[1] ?? "").length));
    expect([...counts], name).toHaveLength(1);
    expect([...counts][0], name).toBeGreaterThan(0);
    expect(new Set(numbers.map((one) => one.point)).size, name).toBe(1);
    // In figures of one width.
    expect(new Set(cells.map((one) => one.numbers)), name).toEqual(new Set(["tabular-nums"]));
  }
  // A column of whole numbers has none added; a missing value is drawn as the engine writes it.
  const years = (await drawn("year")).filter((one) => one.text !== "");
  expect(years.every((one) => /^\d{4}$/.test(one.text))).toBe(true);

  // A heading is aligned as its column: right over numbers, left over text.
  const aligned = await grid.getByRole("columnheader").evaluateAll((all) =>
    all.slice(1).map((head) => ({
      name: head.getAttribute("aria-label") ?? "",
      align: getComputedStyle(head.querySelector(".vname") as Element).textAlign,
    })),
  );
  const by = Object.fromEntries(aligned.map((one) => [one.name, one.align]));
  for (const name of ["worker", "year", "wage", "educ", "hours"])
    expect(by[name], name).toBe("right");
  for (const name of ["industry"]) expect(by[name], name).toMatch(/^(left|start)$/);
  // The heading's name ends where its column's numbers end, and begins where its text begins.
  const edges = await grid.evaluate((sheet) => {
    const head = (name: string) =>
      sheet.querySelector(`[role="columnheader"][aria-label="${name}"] .vname`) as HTMLElement;
    const index = (name: string) =>
      [...sheet.querySelectorAll('[role="columnheader"]')].findIndex(
        (one) => one.getAttribute("aria-label") === name,
      ) - 1;
    const cell = (name: string) =>
      sheet.querySelector('[data-testid="data-row"]')!.querySelectorAll('[role="gridcell"]')[
        index(name)
      ] as HTMLElement;
    const text = (within: HTMLElement) => {
      const range = document.createRange();
      range.selectNodeContents(within);
      return range.getBoundingClientRect();
    };
    return {
      wageHead: text(head("wage")).right,
      wageCell: text(cell("wage")).right,
      industryHead: text(head("industry")).left,
      industryCell: text(cell("industry")).left,
    };
  });
  expect(Math.abs(edges.wageHead - edges.wageCell)).toBeLessThan(40);
  expect(Math.abs(edges.industryHead - edges.industryCell)).toBeLessThanOrEqual(1);

  // A cell copied is the engine's own figure: a value drawn with a zero added is copied without it.
  const wages = await drawn("wage");
  const filled = wages.findIndex((one) => /\.\d*0$/.test(one.text));
  expect(filled).toBeGreaterThan(-1);
  const cell = grid.getByTestId("data-row").nth(filled).getByRole("gridcell").nth(column("wage"));
  await cell.click();
  await grid.press("ControlOrMeta+c");
  await expect(page.getByTestId("data-copied")).toHaveText("copied 1 row × 1 column of cells");
  if (browserName === "chromium") {
    const copied = (await page.evaluate(() => navigator.clipboard.readText())).trim();
    const shown = wages[filled]!.text;
    expect(copied).not.toBe(shown);
    expect(Number(copied)).toBe(Number(shown));
    expect(withDecimals(copied, mostDecimals(wages.map((one) => one.text)))).toBe(shown);
  }
});
