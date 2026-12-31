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
