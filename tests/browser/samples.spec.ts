// The pre-release routine (testing handbook, section 2.4, item 3): sample projects of the
// released Zeff engine run through the interface itself, and what the page shows under the
// statements held to what the Zeff repository expects `zeff run` to print for them. The samples are those of
// the engine's own source at the pinned commit, which cargo fetched to build the worker;
// `tools/check-samples.mjs` runs all eleven through the worker alone.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  asOnLines,
  errorsOnLines,
  expect,
  onPage,
  placeOf,
  printed,
  saidOnPage,
  test,
  wholeScript,
  write,
} from "./support";

const READY = "engine Zeff 0.10.0 ready";

/** The folder of the engine's sample projects. */
function samples(): string {
  const worker = fileURLToPath(new URL("../../worker", import.meta.url));
  const metadata = spawnSync("cargo", ["metadata", "--format-version", "1", "--locked"], {
    cwd: worker,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const packages = (
    JSON.parse(metadata.stdout) as { packages: { name: string; manifest_path: string }[] }
  ).packages;
  const crate = packages.find((one) => one.name === "zeff-web");
  if (crate === undefined) throw new Error("the engine's source was not found");
  return path.resolve(crate.manifest_path, "..", "..", "..", "samples");
}

// Five projects that need no file of their own: they run on the data shipped with the engine.
// `binary` is the sample of Zeff 0.9.0: logit and probit, odds ratios, marginal effects, two
// tests, the ROC curve, the classification table, and a separated fit caught with `attempt`.
// `causal_graph` is the sample of Zeff 0.10.0: a causal graph written as a `dag { }` block,
// what it implies, a model held against it, the graph drawn, and the reliability of a scale.
for (const name of ["regression", "simulation", "plots", "binary", "causal_graph"]) {
  test(`the sample project "${name}" of Zeff 0.10.0 reads in the prototype as \`zeff run\` prints it`, async ({
    page,
    press,
  }) => {
    test.setTimeout(120_000);
    const folder = path.join(samples(), name);
    const read = (file: string) => readFileSync(path.join(folder, file), "utf8");
    // The interface prints at the width of its place, and `zeff run` at 118 characters: the
    // window is given the width at which the place is 118 characters wide, and that is held
    // before anything is compared.
    await page.setViewportSize({ width: 1100, height: 3200 });
    await page.goto("/");
    await press(page.getByRole("button", { name: /^Scratch project/ }));
    await expect(page.getByRole("status")).toHaveText(READY);
    await placeOf(page, 118);
    await expect(page.locator(".sheet")).toHaveAttribute("data-width", "118");
    await write(page, read("scripts/main.zeff"));
    await expect(page.locator("header.top")).toContainText("· saved");
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText("done", { timeout: 60_000 });
    // The run unfolded every output under its statement: the window is made tall enough to
    // hold them all, and the place is still 118 characters wide.
    await wholeScript(page);
    await expect(page.locator(".sheet")).toHaveAttribute("data-width", "118");
    expect(await printed(page)).toBe(read("expected/stdout.txt"));
    expect(await saidOnPage(page, press)).toBe(onPage(read("expected/stderr.txt")));
    // A plot of the sample is drawn under its statement, by the engine. (`causal_graph`
    // saves its drawing with `export` in the statement that makes it, so it leaves no plot
    // under a statement; a graph drawn under its statement is held in `figure.spec.ts`.)
    if (name === "plots") {
      await expect(page.locator('[data-testid="figure"] img').first()).toBeVisible({
        timeout: 30_000,
      });
    }
  });
}

test("the specification's sample script, written for Zeff 1.0, is refused as `zeff run` 0.10.0 refuses it", async ({
  page,
  press,
}) => {
  const file = (name: string) => readFileSync(new URL(`../../${name}`, import.meta.url), "utf8");
  await page.goto("/");
  await press(page.getByRole("button", { name: /^Scratch project/ }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, file("docs/spec/zeff_samples.zeff"));
  await expect(page.locator("header.top")).toContainText("· saved");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("ended with exit code 1");
  await wholeScript(page);
  // Nothing runs, and the engine's finding is on the line it names, in its words (from
  // release 0.4, step 12, on the line itself and without its copy of the line: #377).
  expect(await printed(page)).toBe("");
  // The run stops at the first thing it cannot accept and says that one; the check of the
  // lines goes on, and marks the two lines more that Zeff 0.10.0 cannot accept either.
  const shown = await errorsOnLines(page, press);
  expect(shown.startsWith(asOnLines(file("tests/scripts/specification-sample.stderr")))).toBe(true);
  expect(shown.match(/^line \d+ /gm)).toEqual(["line 17 ", "line 50 ", "line 145 "]);
});
