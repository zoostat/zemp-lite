// The note's dot, and the favicon (release 0.3.2, step 14; open decision #247, K5 and K3). A
// small dot stands before each note in a colour for the kind of what its statement made: a
// frame, a table, a fit, a plot. The note's words stay, so the kind is never told by colour
// alone. The favicon is the mark in cobalt: the page names it, and each file of it is served.
import type { Locator, Page } from "@playwright/test";
import { expect, test, write } from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

const note = (page: Page, line: number) =>
  page.locator(`[data-testid="note"][data-line="${line}"]`);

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

/** A script that makes one of each kind, and three things that are none of them. */
const SCRIPT = [
  "let wages = dataset(wages)",
  // Schooling, which has no missing values: a summary that warns would show **Show warning**
  // in its note's place (release 0.4, step 13).
  "wages.summary([educ])",
  "let fit = wages.reg(log(wage) ~ educ)",
  "let shape = wages.plot(x: wage).histogram(bins: 30)",
  "wages.mean(educ)",
  "print(1)",
  // (A name that hides no function of Zeff: `n` would be warned of, and amber on its line.)
  "let rows = wages.n_rows()",
  "",
].join("\n");
const KINDS: [number, string, RegExp][] = [
  [1, "frame", /^wages\s*Frame/],
  [2, "table", /^summary\s*Table/],
  [3, "fit", /^fit\s*RegFit/],
  [4, "plot", /^shape\s*Plot/],
];

test("a dot stands before each note in the colour of its kind, a frame, a table, a fit and a plot, and the words still say the kind", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(page, SCRIPT);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "in sync");
  await press(page.getByRole("button", { name: "Fold all", exact: true }));
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") await press(page.getByRole("switch", { name: "Dark" }));
    const seen: string[] = [];
    for (const [line, kind, words] of KINDS) {
      const dot = note(page, line).getByTestId("note-dot");
      await expect(dot, `${theme}, ${kind}`).toHaveCount(1);
      await expect(dot).toHaveAttribute("data-kind", kind);
      // A small round mark, in its kind's colour, before the note's words.
      const drawn = await dot.evaluate((one) => {
        const box = one.getBoundingClientRect();
        const style = getComputedStyle(one);
        const words = one.nextElementSibling?.getBoundingClientRect();
        return {
          size: [Math.round(box.width), Math.round(box.height)],
          round: style.borderRadius,
          colour: style.backgroundColor,
          before: words !== undefined && box.right <= words.left + 1,
          middle: Math.abs(
            box.top + box.height / 2 - ((words?.top ?? 0) + (words?.height ?? 0) / 2),
          ),
        };
      });
      expect(drawn.size, `${theme}, ${kind}`).toEqual([7, 7]);
      expect(drawn.round).toBe("50%");
      expect(drawn.colour, `${theme}, ${kind}`).toBe(await token(page, `--dot-${kind}`));
      expect(drawn.before).toBe(true);
      expect(drawn.middle).toBeLessThan(4);
      seen.push(drawn.colour);
      // The words still say the kind: the dot adds no word, and is not read aloud.
      await expect(note(page, line)).toHaveText(words);
      await expect(dot).toHaveAttribute("aria-hidden", "true");
      await expect(dot).toHaveText("");
    }
    // Four kinds, four colours; none is the accent, the teal of a function's name or a colour of state.
    expect(new Set(seen).size, theme).toBe(4);
    for (const other of ["--accent", "--code-function", "--ok", "--warning", "--error"]) {
      expect(seen, `${theme}, ${other}`).not.toContain(await token(page, other));
    }
    // What is none of the four has no dot: a number, a line printed, a count bound.
    for (const line of [5, 6, 7]) {
      await expect(note(page, line), `${theme}, line ${line}`).toBeVisible();
      await expect(note(page, line).getByTestId("note-dot")).toHaveCount(0);
    }
  }
});

test("the dots of the Scratch project's own script: its frames, its table, its fits and its plots", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "in sync");
  await press(page.getByRole("button", { name: "Fold all", exact: true }));
  const kinds = await page
    .locator('[data-testid="note"]')
    .evaluateAll((notes) =>
      notes.map((one) => [
        (one.querySelector(".cm-zemp-note-main")?.textContent ?? "").trim(),
        one.querySelector('[data-testid="note-dot"]')?.getAttribute("data-kind") ?? "none",
      ]),
    );
  const by = Object.fromEntries(kinds);
  expect(by["wages"]).toBe("frame");
  expect(by["summary"]).toBe("table");
  expect(by["shape"]).toBe("plot");
  expect(by["m1"]).toBe("fit");
  expect(by["m2"]).toBe("fit");
  expect(by["m3"]).toBe("fit");
  expect(by["y2019"]).toBe("frame");
  expect(by["schooling"]).toBe("plot");
});

test("the page names the favicon, the mark in cobalt, and each file of it is served", async ({
  page,
}) => {
  await page.goto("/");
  const named = await page
    .locator('link[rel="icon"]')
    .evaluateAll((links) =>
      links.map((link) => [
        link.getAttribute("href"),
        link.getAttribute("sizes"),
        link.getAttribute("type"),
      ]),
    );
  expect(named).toEqual([
    ["/favicon-32.png", "32x32", "image/png"],
    ["/favicon-16.png", "16x16", "image/png"],
    ["/favicon.svg", "any", "image/svg+xml"],
  ]);
  // Each file is served, as the kind of file the page says it is.
  for (const [href, , type] of named) {
    const answer = await page.request.get(href as string);
    expect(answer.status(), href as string).toBe(200);
    expect(answer.headers()["content-type"], href as string).toContain(type as string);
    expect((await answer.body()).length).toBeGreaterThan(300);
  }
  // The scalable picture is the mark in cobalt, with its dark colours where the browser asks;
  // drawn by the browser, it is a picture of the size asked for.
  const mark = await (await page.request.get("/favicon.svg")).text();
  expect(mark).toContain("#2448a8");
  expect(mark).toContain("prefers-color-scheme: dark");
  expect(mark).toContain("#9db2ff");
  const sizes = await page.evaluate(async () => {
    const size = async (address: string) => {
      const picture = new Image();
      picture.src = address;
      await picture.decode();
      return [picture.naturalWidth, picture.naturalHeight];
    };
    return { small: await size("/favicon-16.png"), large: await size("/favicon-32.png") };
  });
  expect(sizes).toEqual({ small: [16, 16], large: [32, 32] });
  // The page of what is counted names it too.
  await page.goto("/counted.html");
  await expect(page.locator('link[rel="icon"]')).toHaveCount(3);
});
