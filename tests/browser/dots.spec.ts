// The note without a dot, and the favicon (release 0.3.2, step 14; open decision #247, K5 and
// K3; release 0.4.1, step 4). A small dot stood before each note in a colour for the kind of
// what its statement made. The note's words said the kind already, and the plain style (#425,
// point 4) took the dot away. The favicon is the mark in cobalt: the page names it, and each
// file of it is served.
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

test("no dot stands before a note: its words say the kind, a frame, a table, a fit and a plot, in both themes", async ({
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
    for (const [line, kind, words] of KINDS) {
      // The words say the kind, and nothing is drawn before them.
      await expect(note(page, line), `${theme}, ${kind}`).toHaveText(words);
      await expect(note(page, line).getByTestId("note-dot")).toHaveCount(0);
      const marks = await note(page, line).evaluate(
        (one) =>
          [...one.querySelectorAll("*")].filter((part) => {
            const box = part.getBoundingClientRect();
            const style = getComputedStyle(part);
            return (
              (part.textContent ?? "").trim() === "" &&
              box.width > 0 &&
              box.width <= 12 &&
              parseFloat(style.borderRadius) > 0 &&
              style.backgroundColor !== "rgba(0, 0, 0, 0)"
            );
          }).length,
      );
      expect(marks, `${theme}, ${kind}`).toBe(0);
    }
    for (const line of [5, 6, 7]) {
      await expect(note(page, line), `${theme}, line ${line}`).toBeVisible();
    }
  }
  // The four colours kept for the dots have left the sheet.
  for (const kind of ["frame", "table", "fit", "plot"]) {
    const kept = await page.evaluate(
      (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim(),
      `--dot-${kind}`,
    );
    expect(kept, kind).toBe("");
  }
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
