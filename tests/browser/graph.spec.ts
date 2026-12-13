// What Zeff 0.10.0 adds, in the app (release 0.4, step 3): a causal graph written as a
// `dag { }` block, coloured as a block of its own and run; the warning of a fit held against
// it, at the line of the check; its drawing in Plots, saved as any plot is; the list of
// completions inside the block and after the graph's name; and a page of the package
// `identify`, its example run in the page.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { editor, expect, scriptText, test, write } from "./support";

const READY = "engine Zeff 0.10.0 ready";
type Press = (target: Locator) => Promise<void>;

/** The step's script, kept with the figures the released command line saves of it. */
const GRAPH = readFileSync(new URL("../scripts/figures/graph.zeff", import.meta.url), "utf8");
const kept = (name: string) => readFileSync(new URL(`../scripts/figures/${name}`, import.meta.url));
/** The SHA-256 of a file the released command line wrote in the theme `screen`, by its name. */
const digestOf = (name: string) =>
  kept("screen-figures.sha256")
    .toString("utf8")
    .split("\n")
    .map((line) => line.split(/\s+/))
    .find(([, file]) => file === name)?.[0];

async function scratch(page: Page, press: Press): Promise<void> {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** The colour a word of the code is drawn in, on a line of the editor counted from 1. */
async function colourOf(page: Page, line: number, word: string): Promise<string> {
  const span = editor(page)
    .locator(".cm-line")
    .nth(line - 1)
    .locator("span", { hasText: new RegExp(`^${word}$`) })
    .first();
  return span.evaluate((node) => getComputedStyle(node).color);
}

// The light theme's colours of code (the design guide, section 2), as `editor.spec.ts` has them.
const KEYWORD = "rgb(123, 79, 214)";
const OPERATOR = "rgb(93, 107, 130)";
const VARIABLE = "rgb(58, 58, 66)";

const list = (page: Page) => page.locator(".cm-tooltip-autocomplete");
const names = (page: Page) => list(page).locator(".cm-completionLabel");

/** Return, pressed as a person presses it, after the list's first moments. */
async function take(page: Page): Promise<void> {
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
}

const lastLine = async (page: Page): Promise<string> => {
  const lines = (await scriptText(page)).split("\n");
  return lines[lines.length - 1] ?? "";
};

test("a causal graph typed is coloured as a block of its own and runs: the check's warning at its line, the drawing under its statement", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  await write(page, GRAPH);
  await expect.poll(() => scriptText(page)).toBe(GRAPH);
  // The block's words: `dag` and `latent` as keywords, its links as operators, its nodes in
  // the main ink of code, and after the block `latent` would be a name again.
  expect(await colourOf(page, 2, "dag")).toBe(KEYWORD);
  expect(await colourOf(page, 3, "->")).toBe(OPERATOR);
  expect(await colourOf(page, 3, "ability")).toBe(VARIABLE);
  expect(await colourOf(page, 7, "latent")).toBe(KEYWORD);
  expect(await colourOf(page, 7, "ability")).toBe(VARIABLE);

  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(page.getByRole("button", { name: "Unfold all", exact: true }));
  // The graph is a value of the run, named in the margin by its type.
  await expect(page.locator('[data-testid="note"][data-line="2"]')).toContainText("Dag");
  // The check of the fit against the graph: its two warnings on its line, amber (release 0.4,
  // step 13), the first that tenure lies on the path the effect takes, as the engine says it.
  const link = page.locator('[data-testid="show-warning"][data-line="11"]');
  await expect(link).toHaveText("Show warning");
  await press(link);
  const said = page
    .locator('[data-testid="warning-block"][data-line="11"]')
    .getByTestId("error-message");
  await expect(said).toHaveCount(2);
  await expect(said.first()).toHaveText(
    "warning[W0510] tenure lies on the path training → tenure → productivity",
  );
  await expect(said.nth(1)).toContainText("warning[W0511] no sufficient adjustment set exists");
  await expect(page.getByTestId("foot-count")).toHaveText("2 warnings ›");
  // The graph drawn by the engine under the statement that draws it.
  const drawn = page.locator('[data-testid="block"][data-line="12"] [data-testid="figure"] img');
  await expect(drawn).toBeVisible();
  // Nothing of it is written into the script.
  expect(await scriptText(page)).toBe(GRAPH);
});

for (const format of ["svg", "pdf", "png"] as const) {
  test(`a causal graph is a plot of Plots, saved as ${format.toUpperCase()} at one-column size as \`zeff run\` 0.10.0 writes it, byte for byte`, async ({
    page,
    press,
  }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await scratch(page, press);
    await write(page, GRAPH);
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText("done");
    await press(
      page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Plots" }),
    );
    const plots = page.getByTestId("plots");
    await expect(plots.locator(".stage img")).toBeVisible();
    await expect(plots.locator(".stage").getByRole("heading", { level: 2 })).toHaveText(
      // The heading names the script too, from release 0.4 (open decision #298, point 5).
      /^main\.zeff · line 12\s+drawn$/,
    );
    await press(
      plots.getByRole("group", { name: "Size" }).getByRole("button", { name: "One column" }),
    );
    await plots.getByLabel("Save as").selectOption(format);
    // The look on the screen first (open decision #349, point 5): the graph in the theme
    // `screen`, as the released command line writes it for that statement
    // (`tests/scripts/figures/screen-figures.sha256`); then `journal`, with no theme named.
    await expect(plots.getByTestId("export-statement")).toHaveText(
      `drawn.theme(screen).export("output/drawn.${format}", size: one_column)`,
    );
    const save = async () => {
      const download = page.waitForEvent("download");
      await press(plots.getByRole("button", { name: "Save" }));
      const saved = await download;
      expect(saved.suggestedFilename()).toBe(`drawn.${format}`);
      return readFileSync(await saved.path());
    };
    expect(
      createHash("sha256")
        .update(await save())
        .digest("hex"),
    ).toBe(digestOf(`screen-graph-one-column.${format}`));
    await plots.getByRole("combobox", { name: "In the theme" }).selectOption("journal");
    await expect(plots.getByTestId("export-statement")).toHaveText(
      `drawn.export("output/drawn.${format}", size: one_column)`,
    );
    expect((await save()).equals(kept(`graph-one-column.${format}`))).toBe(true);
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
}

test("inside a graph's block the list offers its nodes and its two words, no function; after the graph's name, its methods", async ({
  page,
  press,
}) => {
  await scratch(page, press);
  // A block still being written: the cursor at the start of a new line of it.
  await write(page, "let g = dag {\n    ability -> training\n    training -> productivity\n    ");
  // Asked for with nothing typed: the graph's nodes in the order written, then the two words.
  await page.keyboard.press("Control+Space");
  await expect(names(page)).toHaveText([
    "ability",
    "training",
    "productivity",
    "latent",
    "selected",
  ]);
  await expect(page.getByTestId("completion-foot")).toContainText("5 names");
  await page.keyboard.press("Escape");
  // Two characters of a function's name find nothing here: no function stands in a graph.
  await page.keyboard.type("me");
  await page.waitForTimeout(700);
  await expect(list(page)).toHaveCount(0);
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  // `la` finds the block's word, which the panel beside the list explains.
  await page.keyboard.type("la");
  await expect(names(page)).toHaveText(["latent"]);
  const told = page.getByTestId("completion-told");
  await expect(told).toHaveAttribute("data-kind", "keyword");
  await expect(told.locator(".told-head")).toHaveText("latent a, b");
  await expect(told).toContainText("never proposed for adjustment");
  await take(page);
  await expect.poll(() => lastLine(page)).toBe("    latent");
  // After the word, the nodes alone.
  await page.keyboard.type(" ab");
  await expect(names(page)).toHaveText(["ability"]);
  await expect(page.getByTestId("completion-told")).toHaveAttribute("data-kind", "node");
  await take(page);
  await expect.poll(() => lastLine(page)).toBe("    latent ability");
  // The block closed, the graph's name and a dot: the methods of a graph, from the engine.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  // (The new line keeps the block's indent: setting it back as `}` is typed is step 11's.)
  await page.keyboard.type("}");
  await expect.poll(async () => (await lastLine(page)).trim()).toBe("}");
  await page.keyboard.press("Enter");
  await page.keyboard.type("g.");
  await expect(list(page)).toBeVisible();
  const methods = await names(page).allTextContents();
  for (const method of ["adjustment_sets", "implied_independencies", "instruments", "plot"]) {
    expect(methods).toContain(method);
  }
  expect(methods).not.toContain("latent");
  // The usage under the line, once a method is taken.
  await page.keyboard.type("adj");
  await expect(names(page).first()).toHaveText("adjustment_sets");
  await take(page);
  await expect.poll(async () => (await lastLine(page)).trim()).toBe("g.adjustment_sets()");
  await expect(page.getByTestId("usage")).toContainText("adjustment_sets(exposure:");
});

test("a page of identify, reached from its package, runs its example in the page, the graph's words coloured as in the editor", async ({
  page,
  press,
}) => {
  await page.goto("/#/help/package/identify");
  await expect(page.getByTestId("help-title")).toHaveText("identify");
  await expect(page.getByRole("status")).toHaveText(READY);
  const shown = page.getByTestId("help-page");
  await press(shown.getByRole("button", { name: "check", exact: true }));
  await expect(page.getByTestId("help-title")).toHaveText("check");
  const examples = shown
    .getByRole("region", { name: "Examples", exact: true })
    .getByTestId("example");
  const first = examples.first();
  await expect(first.getByTestId("example-status")).toHaveText(
    /^run by the engine in [\d.]+ m?s$/,
    { timeout: 20_000 },
  );
  // What this engine gave is what the page says: the check, and its warning at its line.
  const output = first.getByTestId("example-output");
  await expect(output).toContainText("check · m · the effect of training on productivity");
  await expect(output).toContainText(
    "warning[W0510]: tenure lies on the path training → tenure → productivity (line 10)",
  );
  // The statements are in the editor's colours, the block's word among them.
  const latent = first.locator('[data-testid="code"] span', { hasText: /^latent$/ });
  await expect(latent).toHaveCount(1);
  await expect(latent).toHaveClass(/(^|\s)keyword(\s|$)/);
  // The code of the warning opens its page.
  await press(output.getByRole("button", { name: "W0510" }));
  await expect(page.getByTestId("help-title")).toHaveText("W0510");
});
