// A replication package opened (release 0.5, step 30; open decision #117; the Zemp
// Specification, section 5). A package, as `zeff export replication` writes one, is chosen
// with **Open project**, dropped on the screen of projects, or chosen from ⌘K in a project:
// it is unpacked into a new project, its first page is shown once, and the project is one
// like any other. What cannot be opened is refused in a sentence, with nothing made. The
// packages are those of `tests/packages/`, made by the command line of the released engine.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import {
  closeFiles,
  editor,
  expect,
  filesWindow,
  openFiles,
  ownProject,
  ownZip,
  projectButton,
  projectsOf,
  scriptText,
  test,
  wholeScript,
} from "./support";

const READY = "engine Zeff 0.11.0 ready";
const PACKAGES = fileURLToPath(new URL("../packages/", import.meta.url));
const packageOf = (name: string) => join(PACKAGES, `${name}.zip`);
/** A file of a package, as the reference's unzip reads it. */
const inPackage = (name: string, path: string) =>
  spawnSync("unzip", ["-p", packageOf(name), path], { encoding: "utf8" }).stdout;

const folder = mkdtempSync(join(tmpdir(), "zemp-package-"));
test.afterAll(() => rmSync(folder, { recursive: true, force: true }));

/** A copy of a package with a file added that would be written outside the project. */
function leaving(): string {
  mkdirSync(folder, { recursive: true });
  const path = join(folder, `leaves-${Math.random().toString(36).slice(2)}.zip`);
  writeFileSync(path, readFileSync(packageOf("sample-panel")));
  const ran = spawnSync(
    "python3",
    [
      "-I",
      "-c",
      "import sys, zipfile\nz = zipfile.ZipFile(sys.argv[1], 'a')\ni = zipfile.ZipInfo('ok.txt')\ni.filename = '../evil.txt'\nz.writestr(i, b'x')\nz.close()",
      path,
    ],
    { encoding: "utf8" },
  );
  if (ran.status !== 0) throw new Error(`the reference failed: ${ran.stderr}`);
  return path;
}

const chooser = (page: Page) => page.getByLabel("A project's zip to open");
const firstPage = (page: Page): Locator =>
  page.getByRole("dialog", { name: "Replication package" });

/** Drop files on the screen: dragged over it first, as a hand does. */
async function drop(page: Page, files: { path: string; name: string }[]): Promise<void> {
  const given = files.map((file) => ({
    name: file.name,
    bytes: readFileSync(file.path).toString("base64"),
  }));
  const transfer = await page.evaluateHandle((every) => {
    const carried = new DataTransfer();
    for (const one of every) {
      const raw = Uint8Array.from(atob(one.bytes), (letter) => letter.charCodeAt(0));
      carried.items.add(new File([raw], one.name));
    }
    return carried;
  }, given);
  // The drag comes over the page, passes from one part of it to another, and is let go.
  await page.dispatchEvent("main", "dragenter", { dataTransfer: transfer });
  await page.dispatchEvent("main section", "dragenter", { dataTransfer: transfer });
  await page.dispatchEvent("main", "dragleave", { dataTransfer: transfer });
  await page.dispatchEvent("main section", "dragover", { dataTransfer: transfer });
  await expect(page.locator("main.dropping")).toBeVisible();
  await page.dispatchEvent("main section", "drop", { dataTransfer: transfer });
  await expect(page.locator("main.dropping")).toHaveCount(0);
}

const SECTIONS = [
  "Engine",
  "How to run",
  "Scripts",
  "Data",
  "External steps",
  "Silenced warnings",
  "Time and memory",
  "Git",
  "What is left out",
];

test("a replication package chosen with Open project becomes a project, and its first page is shown once", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Open project" })).toHaveText(
    /A project's zip or a replication package: choose it, or drop it on this page/,
  );
  await chooser(page).setInputFiles(packageOf("sample-panel"));
  await expect(page).toHaveURL(/#\/p\/panel$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("panel");
  // The first page, in a window: what was done with the zip, then the page as it is written.
  const shown = firstPage(page);
  await expect(shown).toBeVisible();
  await expect(shown.getByTestId("package-about")).toHaveText(
    "sample-panel.zip was unpacked into this project, in this browser. Nothing was run. Below is the first page of the package, as its author's Zeff wrote it.",
  );
  const written = shown.getByTestId("package-page");
  await expect(written.getByRole("heading", { level: 3 })).toHaveText(
    "Replication package of panel",
  );
  await expect(written.getByRole("heading", { level: 4 })).toHaveText(SECTIONS);
  // The engine it names, how to run it, its scripts, its data and its external steps.
  await expect(written.locator("p").nth(1)).toHaveText(
    "Zeff 0.11.0, edition preview. The project file zeff.toml pins this version, and the zeff command installs it beside any other version where it is missing.",
  );
  await expect(written.locator("pre")).toHaveText([
    "zeff verify <this file>",
    "zeff run scripts/main.zeff",
  ]);
  await expect(written.locator("ol > li")).toHaveText([
    /^scripts\/main\.zeff, run by its author on 31 December 2026 at .* The script has 26 statements, and the run read 3 files, wrote 1 file and gave 4 warnings\.$/,
  ]);
  await expect(written.locator("ul").first().locator("li")).toHaveText([
    /^data\/counties\.csv, 2\.9 kB, in the package\. blake3:[0-9a-f]{64}$/,
    /^data\/policy\.csv, 11\.8 kB, in the package\. blake3:[0-9a-f]{64}$/,
    /^data\/sales_wide\.csv, 10\.7 kB, in the package\. blake3:[0-9a-f]{64}$/,
  ]);
  await expect(written.getByText("None. The engine computes every result itself.")).toBeVisible();
  // The words stressed and the code of the page are set as such, and nothing of it is markup.
  await expect(written.locator("em")).toHaveText([
    "identical",
    "identical, external steps not verified",
    "partly verified, data not available",
    "differs",
  ]);
  await expect(written.locator("code").first()).toHaveText("panel");
  expect(await written.evaluate((page) => page.textContent)).not.toMatch(/[`*#]/);
  // Nothing was run, and the window is put away by its button.
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(shown.getByRole("button", { name: "Close" }));
  await expect(shown).toHaveCount(0);
  // The project is one like any other: its script is the package's, and its files are there.
  await wholeScript(page);
  await expect.poll(() => scriptText(page)).toBe(inPackage("sample-panel", "scripts/main.zeff"));
  await openFiles(page, press);
  for (const name of ["REPLICATION.md", "main.zeff", "counties.csv", "policy.csv", "zeff.toml"]) {
    await expect(
      filesWindow(page).getByRole("listitem").filter({ hasText: name }).last(),
    ).toBeVisible();
  }
  await expect(filesWindow(page).getByText("package.json")).toHaveCount(0);
  await expect(filesWindow(page).getByText("run.json")).toHaveCount(0);
  await closeFiles(page, press);
  // It runs, to its end.
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run \d+ at /);
  await expect(page.getByRole("status")).toHaveText("done");
  // Opened again, the page is not shown a second time; the list of commands shows it.
  // (Left for the list of projects and opened from its row: the WebKit of these tests keeps
  // nothing over a page loaded again.)
  await press(page.getByRole("button", { name: "All projects" }));
  await press(projectButton(page, "panel"));
  await expect(page).toHaveURL(/#\/p\/panel$/);
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(editor(page)).toContainText("let wages = wages.add(");
  await expect(firstPage(page)).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("first page");
  await expect(page.getByRole("option").first()).toContainText(
    "Replication package: its first page",
  );
  await page.keyboard.press("Enter");
  await expect(firstPage(page).getByRole("heading", { level: 3 })).toHaveText(
    "Replication package of panel",
  );
  // Escape puts the window away, and the project stays.
  await page.keyboard.press("Escape");
  await expect(firstPage(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("panel");
});

test("a replication package dropped on the screen of projects is opened, with its first page", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Open project" })).toBeVisible();
  await drop(page, [{ path: packageOf("study-star"), name: "star-replication.zip" }]);
  await expect(page).toHaveURL(/#\/p\/star$/);
  const shown = firstPage(page);
  await expect(shown.getByTestId("package-about")).toContainText(
    "star-replication.zip was unpacked into this project, in this browser.",
  );
  await expect(shown.getByRole("heading", { level: 3 })).toHaveText("Replication package of star");
  await expect(shown.getByRole("heading", { level: 4 })).toHaveText(SECTIONS);
  // Its four scripts, in the order they are to be run in.
  await expect(shown.locator("pre").nth(1)).toHaveText(
    [
      "zeff run scripts/1_the_experiment.zeff",
      "zeff run scripts/2_the_scores.zeff",
      "zeff run scripts/3_class_size.zeff",
      "zeff run scripts/4_afterwards.zeff",
    ].join("\n"),
  );
  await expect(shown.locator("ol > li")).toHaveCount(4);
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(shown.getByRole("button", { name: "Close" }));
  // It is in the list of projects, as any project is.
  await press(page.getByRole("button", { name: "All projects" }));
  await expect(projectButton(page, "star")).toBeVisible();
});

test("files dragged over the screen of projects and away again leave it as it was", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Open project" })).toBeVisible();
  const transfer = await page.evaluateHandle(() => {
    const carried = new DataTransfer();
    carried.items.add(new File(["x"], "a.zip"));
    return carried;
  });
  await page.dispatchEvent("main", "dragenter", { dataTransfer: transfer });
  await expect(page.locator("main.dropping")).toBeVisible();
  await page.dispatchEvent("main", "dragleave", { dataTransfer: transfer });
  await expect(page.locator("main.dropping")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  // A drag that carries no file, such as words dragged within the page, is not taken.
  const words = await page.evaluateHandle(() => {
    const carried = new DataTransfer();
    carried.setData("text/plain", "words");
    return carried;
  });
  await page.dispatchEvent("main", "dragenter", { dataTransfer: words });
  await expect(page.locator("main.dropping")).toHaveCount(0);
});

test("what is dropped and cannot be opened is refused in a sentence, and nothing is made", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Open project" })).toBeVisible();
  const rows = projectsOf(page).getByRole("row");
  const before = await rows.count();
  // A file that is no zip.
  const notes = join(folder, "notes.txt");
  mkdirSync(folder, { recursive: true });
  writeFileSync(notes, "not a zip\n");
  await drop(page, [{ path: notes, name: "notes.txt" }]);
  await expect(page.getByRole("alert")).toHaveText(
    "What is dropped here is opened as a project, so it must be a zip: a project's zip or a replication package. notes.txt is not one.",
  );
  // A package with a file that would leave the project.
  await drop(page, [{ path: leaving(), name: "leaves.zip" }]);
  await expect(page.getByRole("alert")).toHaveText(
    /would be written outside the project\. It is not opened\.$/,
  );
  await expect(page).toHaveURL(/\/(#\/?)?$/);
  await expect(rows).toHaveCount(before);
  // Nothing was left behind: the package as its author made it then takes the folder of its
  // own name, which a project half written would have taken.
  await drop(page, [
    { path: notes, name: "notes.txt" },
    { path: packageOf("sample-panel"), name: "sample-panel.zip" },
  ]);
  await expect(page).toHaveURL(/#\/p\/panel$/);
  await expect(firstPage(page)).toBeVisible();
});

test("Open a replication package, in the list of commands of a project, opens one in its place", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  // A project that came from no package has no first page to show.
  await expect(firstPage(page)).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+k");
  const typed = page.getByRole("combobox", { name: "Type a command" });
  await typed.fill("replication package");
  await expect(page.getByRole("option")).toHaveText([/^Open a replication package/]);
  // What cannot be opened is said at the foot, and the project stays.
  const [refusing] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.keyboard.press("Enter"),
  ]);
  await refusing.setFiles(leaving());
  await expect(page.getByRole("status")).toHaveText(
    /would be written outside the project\. It is not opened\.$/,
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sandbox");
  // A package is opened in the place of the project.
  await page.keyboard.press("ControlOrMeta+k");
  await typed.fill("replication package");
  const [choosing] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.keyboard.press("Enter"),
  ]);
  await choosing.setFiles(packageOf("sample-binary"));
  await expect(page).toHaveURL(/#\/p\/binary$/);
  await expect(firstPage(page).getByRole("heading", { level: 3 })).toHaveText(
    "Replication package of binary",
  );
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(firstPage(page).getByRole("button", { name: "Close" }));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("binary");
  // Both projects are in the list.
  await press(page.getByRole("button", { name: "All projects" }));
  await expect(projectButton(page, "binary")).toBeVisible();
  await expect(projectButton(page, "Sandbox")).toBeVisible();
});

test("a zip that is a plain exported project opens as it did, with no first page", async ({
  page,
}) => {
  await page.goto("/");
  await chooser(page).setInputFiles({
    name: "Sandbox.zip",
    mimeType: "application/zip",
    buffer: await ownZip(),
  });
  await expect(page).toHaveURL(/#\/p\/sandbox$/);
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(firstPage(page)).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("replication package");
  await expect(page.getByRole("option")).toHaveText([/^Open a replication package/]);
});

// Verify (release 0.5, step 31; open decision #117): the button on the package's first page
// has the engine run every script of the package again from nothing, and the answer is what
// the released `zeff verify` said of the same package (`tests/packages/verified/`).

/** What the released command line printed of a package. */
const releasedOf = (name: string) =>
  (
    JSON.parse(readFileSync(join(PACKAGES, "verified", `${name}.json`), "utf8")) as {
      stdout: string;
    }
  ).stdout;

/** Open a package from the screen of projects, to its first page with the engine ready. */
async function openPackage(page: Page, path: string): Promise<Locator> {
  await page.goto("/");
  await chooser(page).setInputFiles(path);
  const shown = firstPage(page);
  await expect(shown).toBeVisible();
  await expect(page.getByRole("status")).toHaveText(READY);
  return shown;
}

/** The answer on the page, as the command line prints it: the verdict, then each line under its word. */
async function answered(shown: Locator): Promise<string> {
  const answer = shown.getByTestId("verdict");
  await expect(answer).toBeVisible({ timeout: 150_000 });
  return answer.evaluate((shown) => {
    // What the page sets as code is what the engine wrote between backticks.
    const node = shown.cloneNode(true) as Element;
    for (const code of node.querySelectorAll("code")) code.textContent = `\`${code.textContent}\``;
    const words = (one: Element | null) => (one?.textContent ?? "").replace(/\s+/g, " ").trim();
    const lines = [words(node.querySelector("[data-testid=verdict-words]"))];
    for (const entry of node.querySelectorAll(".lines > li")) {
      const word = words(entry.querySelector(".word"));
      lines.push(`  ${word.padEnd(9)}${words(entry.querySelector(".said"))}`);
      for (const under of entry.querySelectorAll(".under > li")) lines.push(`    ${words(under)}`);
    }
    return `${lines.join("\n")}\n`;
  });
}

test("Verify answers identical for a package as its author made it, in the words of `zeff verify`", async ({
  page,
  press,
}) => {
  test.setTimeout(180_000);
  const shown = await openPackage(page, packageOf("sample-panel"));
  await expect(shown.getByTestId("verify")).toHaveText("Verify");
  await expect(shown.getByTestId("verdict")).toHaveCount(0);
  await press(shown.getByTestId("verify"));
  expect(await answered(shown)).toBe(releasedOf("sample-panel"));
  await expect(shown.getByTestId("verdict-words")).toHaveText("identical");
  await expect(shown.getByTestId("verdict")).toContainText(
    "Run again in this browser by Zeff 0.11.0, with no network.",
  );
  // Nothing of the project was changed: no run is recorded but the author's, and the foot
  // still says that nothing was run here.
  await expect(shown.getByTestId("verify")).toHaveText("Verify again");
  await press(shown.getByRole("button", { name: "Close" }));
  await expect(page.getByTestId("foot-run")).toHaveText("Not run yet");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("Past runs");
  await page.keyboard.press("Enter");
  const past = page.getByRole("dialog", { name: "Past runs" });
  await expect(past.getByText("scripts/main.zeff")).toHaveCount(1);
  await page.keyboard.press("Escape");
  // The answer is still on the first page when it is shown again, and the project runs.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("first page");
  await page.keyboard.press("Enter");
  await expect(firstPage(page).getByTestId("verdict-words")).toHaveText("identical");
  await press(firstPage(page).getByRole("button", { name: "Close" }));
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run 1 at /, { timeout: 60_000 });
  await expect(page.getByRole("status")).toHaveText("done");
});

test("Verify names each difference of a package with a figure changed, and of a script the reader changes", async ({
  page,
  press,
}) => {
  test.setTimeout(240_000);
  const shown = await openPackage(page, join(PACKAGES, "more", "panel-figure.zip"));
  await press(shown.getByTestId("verify"));
  expect(await answered(shown)).toBe(releasedOf("panel-figure"));
  await expect(shown.getByTestId("verdict-words")).toHaveText("differs");
  await expect(shown.locator(".under > li")).toHaveCount(5);
  await expect(shown.locator(".under > li").first()).toHaveText(
    /^data\/policy\.csv changed between the runs: 11\.8 kB \(blake3:e2c6a1463f63\), then 11\.8 kB \(blake3:ba934d3d2509\)\.$/,
  );
  // A name of the script is set as code, as the engine marks it.
  await expect(shown.locator(".under code").first()).toHaveText("policy");

  // A package as its author made it, whose reader changes its script and runs it: Verify
  // compares the script as it stands with the author's run, not with the reader's own.
  const whole = await openPackage(page, packageOf("sample-panel"));
  await press(whole.getByRole("button", { name: "Close" }));
  await editor(page).focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("\nprint(1 + 1)\n");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run 1 at /, { timeout: 60_000 });
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("first page");
  await page.keyboard.press("Enter");
  await press(firstPage(page).getByTestId("verify"));
  const said = await answered(firstPage(page));
  expect(said).toMatch(
    /^differs\n {2}package {2}sample-panel\.zip, pinned to Zeff 0\.11\.0\n {2}differs {2}scripts\/main\.zeff: the author's run 2026-12-31T20-30-08, then the new run\n {4}The script's text changed: /,
  );
  expect(said).toContain("is in the package's script alone.");
});

test("Verify does not run a package pinned to another engine: the answer names it, and says that `zeff verify` chooses it", async ({
  page,
  press,
}) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await chooser(page).setInputFiles(join(PACKAGES, "more", "panel-pinned.zip"));
  const shown = firstPage(page);
  await expect(shown).toBeVisible();
  await press(shown.getByTestId("verify"));
  await expect(shown.getByTestId("verdict-words")).toHaveText("none: the package was not verified");
  await expect(shown.getByTestId("verify-refusal")).toHaveText(
    "This package is pinned to Zeff 0.10.0, and Zemp Lite carries Zeff 0.11.0, so nothing was run. On a computer, zeff verify chooses the engine a package pins, and verifies this one with Zeff 0.10.0.",
  );
  await expect(shown.locator(".lines")).toHaveCount(0);
});

test("Verify says what was not verified: a script on data the package leaves out, and a step made outside the engine", async ({
  page,
  press,
}) => {
  test.setTimeout(240_000);
  const pay = await openPackage(page, join(PACKAGES, "more", "pay.zip"));
  await press(pay.getByTestId("verify"));
  expect(await answered(pay)).toBe(releasedOf("pay"));
  await expect(pay.getByTestId("verdict-words")).toHaveText("partly verified, data not available");
  await expect(pay.locator(".lines > li .word")).toHaveText([
    "package",
    "not run",
    "not run",
    "same",
  ]);
  // External steps are not run, and the answer says so.
  const external = await openPackage(page, join(PACKAGES, "more", "panel-external.zip"));
  await press(external.getByTestId("verify"));
  expect(await answered(external)).toBe(releasedOf("panel-external"));
  await expect(external.getByTestId("verdict-words")).toHaveText(
    "identical, external steps not verified",
  );
  await expect(external.locator(".lines > li").last()).toHaveText(
    /^external\s+1 step was made outside the engine, which no rerun verifies\s*$/,
  );
});

test("Verify can be cancelled, and the project then runs and is verified as before", async ({
  page,
  press,
}) => {
  test.setTimeout(300_000);
  const shown = await openPackage(page, packageOf("study-star"));
  await press(shown.getByTestId("verify"));
  await expect(shown.getByTestId("verify-going")).toContainText("Verifying.");
  await press(shown.getByTestId("verify-cancel"));
  await expect(shown.getByTestId("verify-going")).toHaveCount(0);
  await expect(shown.getByTestId("verdict")).toHaveCount(0);
  await expect(shown.getByTestId("verify")).toHaveText("Verify");
  // Asked again, the four scripts are run, in the order their records give, and are the same.
  await press(shown.getByTestId("verify"));
  expect(await answered(shown)).toBe(releasedOf("study-star"));
  await expect(shown.locator(".lines > li .word")).toHaveText([
    "package",
    "same",
    "same",
    "same",
    "same",
  ]);
  // The window shut while a package is being verified stops the verifying too.
  await press(shown.getByTestId("verify"));
  await expect(shown.getByTestId("verify-cancel")).toBeVisible();
  await press(shown.getByRole("button", { name: "Close" }));
  await expect(firstPage(page)).toHaveCount(0);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run 1 at /, { timeout: 120_000 });
  await expect(page.getByRole("status")).toHaveText("done");
});
