// The pages of Using Zemp Lite held to the running app and the engine it carries (release
// 0.2.3, step 9d; open decision #211, item 12). A page quotes from the screen what a note
// says, how a result stands to the script, a condition typed in the Data place; and it names
// commands of ⌘K. Here each scene a page quotes from is made in the app, and every piece
// listed for it (`src/using/held.ts`) is read on the screen; every command a page names is
// found in the list of commands. A page that says what this engine, in this app, does not
// show fails the build.
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { HELD, type Scene } from "../../src/using/held";
import {
  cancelPreview,
  closeFiles,
  cursorTo,
  editor,
  expect,
  test,
  write,
  openFiles,
  ownPaper,
  ownProject,
} from "./support";

// The Outline button is off as Zemp Lite starts (release 0.4.1, step 15; open decision #403,
// point 8). These tests press it, as a reader who has switched it on in Settings → Bars.
test.use({ outlineButtons: true });

const READY = "engine Zeff 0.11.0 ready";
type Press = (target: Locator) => Promise<void>;

async function scratch(page: Page, press: Press): Promise<void> {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
}
async function run(page: Page, press: Press): Promise<void> {
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
}
const places = (page: Page) => page.getByRole("navigation", { name: "Places" });
const bar = (page: Page, place: string) =>
  page.getByRole("toolbar", { name: `${place}: its panes and its controls` });

/**
 * A piece is on the screen as it is written in the page: among the words the window shows,
 * read as a reader reads them (a note's name and its type are set apart, and read as one line).
 */
const shown = async (page: Page, quoted: string) =>
  expect
    .poll(() => page.evaluate(() => document.body.innerText.replace(/\s+/g, " ")), {
      message: quoted,
    })
    .toContain(quoted);

/** A command is in the list of commands under the name the page gives it, once that is typed. */
async function listed(page: Page, quoted: string): Promise<void> {
  await page.getByRole("combobox", { name: "Type a command" }).fill(quoted);
  const names = page
    .getByRole("dialog", { name: "Commands" })
    .getByRole("option")
    .locator("span")
    .first();
  await expect(names).toHaveText(quoted);
}

/**
 * The scenes: how the app is brought to each, as a reader would, and how a piece quoted from
 * it is looked for. Most pieces are read on the screen as written; where a piece is what the
 * reader types, the scene types it and looks at what the engine answers.
 */
const SCENES: Record<
  Scene,
  (page: Page, press: Press) => Promise<(quoted: string) => Promise<void>>
> = {
  // The example of the tests' own project, run: the notes, and the file's name with `saved`.
  "a run": async (page, press) => {
    await scratch(page, press);
    await run(page, press);
    return (quoted) => shown(page, quoted);
  },
  // The same with every output folded, so that the whole script and all its notes are on
  // the page: unfolded, the editor draws only the lines near its window.
  "a run, its outputs folded": async (page, press) => {
    await scratch(page, press);
    await run(page, press);
    await press(page.getByRole("button", { name: "Fold all", exact: true }));
    return (quoted) => shown(page, quoted);
  },
  // A statement changed after a run: it, and what stands under it.
  "an edit after a run": async (page, press) => {
    await scratch(page, press);
    await write(page, "let a = 6\nprint(a * 7)\nprint(1)\n");
    await run(page, press);
    // The first statement changed: a digit typed at the end of its line.
    await editor(page).focus();
    await page.keyboard.press("ControlOrMeta+Home");
    await page.keyboard.press("End");
    await page.keyboard.type("0");
    return (quoted) => shown(page, quoted);
  },
  // A data file put in again after a run, with another row: the script is as it ran, and
  // what read the file no longer stands (release 0.5, step 27).
  "a data file changed after a run": async (page, press) => {
    await scratch(page, press);
    const add = async (text: string) => {
      const files = await openFiles(page, press);
      await files
        .getByLabel("Data files to add")
        .setInputFiles({ name: "pay.csv", mimeType: "text/csv", buffer: Buffer.from(text) });
      await cancelPreview(page, press);
      await expect(
        files.getByRole("button", { name: "Actions for data/pay.csv", exact: true }),
      ).toBeVisible();
    };
    await add("pay\n1\n2\n");
    await closeFiles(page, press);
    await write(page, 'let pay = import("data/pay.csv")\nprint(pay.n_rows())\n');
    await run(page, press);
    const files = await openFiles(page, press);
    await press(files.getByRole("button", { name: "Actions for data/pay.csv", exact: true }));
    await press(
      page
        .getByRole("menu", { name: "Actions for data/pay.csv", exact: true })
        .getByRole("menuitem", { name: "Delete" }),
    );
    await press(
      files
        .getByRole("group", { name: "Delete pay.csv?" })
        .getByRole("button", { name: "Delete", exact: true }),
    );
    // It is gone before another of its name is added: until then the name is taken.
    await expect(page.getByRole("status")).toHaveText("deleted pay.csv");
    await expect(
      files.getByRole("button", { name: "Actions for data/pay.csv", exact: true }),
    ).toHaveCount(0);
    await add("pay\n1\n2\n3\n");
    await closeFiles(page, press);
    return (quoted) => shown(page, quoted);
  },
  // A script that stops at an error: the statement that failed, and those after it.
  "a run that fails": async (page, press) => {
    await scratch(page, press);
    await write(page, 'print("a")\nlet w = import("data/none.csv")\nprint("b")\n');
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText(/^ended with exit code \d$/);
    return (quoted) => shown(page, quoted);
  },
  // A script with an error the check finds: Run runs nothing, and the foot says so.
  "a run the check refuses": async (page, press) => {
    await scratch(page, press);
    await write(page, "let a = 1\nlet z = nosuch(3)\n");
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "refused");
    return (quoted) => shown(page, quoted);
  },
  // A run that takes long enough to be read while it goes: one statement running, one waiting.
  "a long run": async (page, press) => {
    await scratch(page, press);
    await write(
      page,
      'print("started")\nfor i in 1..200000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint("after")\n',
    );
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.locator('[data-testid="note"][data-line="2"]')).toContainText("running…");
    return async (quoted) => {
      await shown(page, quoted);
    };
  },
  "the files' window": async (page, press) => {
    await scratch(page, press);
    await openFiles(page, press);
    return (quoted) => shown(page, quoted);
  },
  // The example's own sections: the comment is in the script, and its section in the pane.
  "the Outline pane": async (page, press) => {
    await scratch(page, press);
    await press(bar(page, "Script").getByRole("button", { name: "Outline", exact: true }));
    const pane = page.getByRole("region", { name: "Outline" });
    await expect(pane).toBeVisible();
    return async (quoted) => {
      await shown(page, quoted);
      const title = quoted.replace(/^\/\/ #+ /, "");
      await expect(pane.getByRole("button", { name: new RegExp(`^${title}`) })).toBeVisible();
    };
  },
  // A subsection typed as the page writes it: it is listed under its section.
  "a subsection typed": async (page, press) => {
    await scratch(page, press);
    await press(bar(page, "Script").getByRole("button", { name: "Outline", exact: true }));
    const pane = page.getByRole("region", { name: "Outline" });
    return async (quoted) => {
      await write(page, `// # Describe\nlet a = 1\n${quoted}\nprint(a)\n`);
      const title = quoted.replace(/^\/\/ #+ /, "");
      await expect(
        pane.locator("li.sub").getByRole("button", { name: new RegExp(`^${title}`) }),
      ).toBeVisible();
    };
  },
  // What the page says to type in the list of commands: it lists the commands that run.
  "the commands, with run typed": async (page, press) => {
    await scratch(page, press);
    await cursorTo(page, 10);
    await page.keyboard.press("ControlOrMeta+k");
    return async (quoted) => {
      await page.getByRole("combobox", { name: "Type a command" }).fill(quoted);
      const options = page.getByRole("dialog", { name: "Commands" }).getByRole("option");
      await expect(options.first()).toContainText("Run the script");
      expect(await options.count()).toBeGreaterThanOrEqual(5);
    };
  },
  // A command that is listed only while a run goes: typed, it is there under its name.
  "the commands, while a run goes": async (page, press) => {
    await scratch(page, press);
    await write(
      page,
      'print("started")\nfor i in 1..200000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint("after")\n',
    );
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "running");
    await page.keyboard.press("ControlOrMeta+k");
    return (quoted) => listed(page, quoted);
  },
  // The commands of a run that has been made: what it said, and its facts.
  "the commands, after a run": async (page, press) => {
    await scratch(page, press);
    await run(page, press);
    await page.keyboard.press("ControlOrMeta+k");
    return (quoted) => listed(page, quoted);
  },
  // The commands of a paper, listed while one is open.
  "the commands, with a paper open": async (page, press) => {
    await page.goto("/");
    await ownProject(page, press, true);
    await expect(page.getByRole("status")).toHaveText(READY);
    await ownPaper(page, press);
    // The paper's page is set: until then Typst is being fetched and started, and the
    // commands of the page are not listed.
    await expect(page.getByRole("button", { name: "Show in page", exact: true })).toBeEnabled({
      timeout: 20_000,
    });
    await page.keyboard.press("ControlOrMeta+k");
    // (A command of a paper may end with the name of the file it is of.)
    return async (quoted) => {
      await page.getByRole("combobox", { name: "Type a command" }).fill(quoted);
      const first = page.getByRole("dialog", { name: "Commands" }).getByRole("option").first();
      await expect(first.locator("span").first()).toContainText(quoted);
    };
  },
  // A replication package opened as a project (release 0.5, step 30): its first page put
  // away, and the list of commands open.
  "the commands, in a project opened from a package": async (page, press) => {
    await page.goto("/");
    await page
      .getByLabel("A project's zip to open")
      .setInputFiles(fileURLToPath(new URL("../packages/sample-panel.zip", import.meta.url)));
    await expect(page.getByRole("status")).toHaveText(READY);
    await press(
      page.getByRole("dialog", { name: "Replication package" }).getByRole("button", {
        name: "Close",
      }),
    );
    await page.keyboard.press("ControlOrMeta+k");
    return async (quoted) => {
      await page.getByRole("combobox", { name: "Type a command" }).fill(quoted);
      const first = page.getByRole("dialog", { name: "Commands" }).getByRole("option").first();
      await expect(first.locator("span").first()).toHaveText(quoted);
    };
  },
  // A study of the example projects downloaded and opened (release 0.5, step 41): it came
  // with the record of its author's runs, so the first page of that package is a command.
  "the commands, in a study downloaded": async (page, press) => {
    await page.goto("/#/examples");
    const row = page.locator('tbody tr.study[data-study="orings"]');
    await press(row.getByRole("button", { name: /^Download / }));
    const open = row.getByRole("button", { name: /^Open / });
    await expect(open).toBeVisible({ timeout: 30_000 });
    await press(open);
    await expect(page.getByRole("status")).toHaveText(READY);
    await page.keyboard.press("ControlOrMeta+k");
    return async (quoted) => {
      await page.getByRole("combobox", { name: "Type a command" }).fill(quoted);
      const first = page.getByRole("dialog", { name: "Commands" }).getByRole("option").first();
      await expect(first.locator("span").first()).toHaveText(quoted);
    };
  },
  // A condition as the page writes it: the engine keeps the rows it holds for, and says how many.
  "the Data place, kept to a condition": async (page, press) => {
    await scratch(page, press);
    await run(page, press);
    await press(places(page).getByRole("button", { name: "Data" }));
    await expect(page.getByRole("grid")).toBeVisible();
    return async (quoted) => {
      const where = page.getByRole("textbox", { name: "Keep rows where" });
      await where.fill(quoted);
      await where.press("Enter");
      await expect(page.getByTestId("kept-count")).toHaveText(/^[\d,]+ of 15,571 rows$/);
    };
  },
  // The rows where a value is missing: the cell is written as the page says.
  "the Data place, kept to the missing": async (page, press) => {
    await scratch(page, press);
    await run(page, press);
    await press(places(page).getByRole("button", { name: "Data" }));
    await expect(page.getByRole("grid")).toBeVisible();
    const where = page.getByRole("textbox", { name: "Keep rows where" });
    await where.fill("is_missing(wage)");
    await where.press("Enter");
    await expect(page.getByTestId("kept-count")).toHaveText(/^188 of 15,571 rows$/);
    return async (quoted) => {
      await expect(page.getByRole("gridcell", { name: quoted, exact: true }).first()).toBeVisible();
    };
  },
};

/** What is quoted from each scene, by the pages: each piece with the page that gives it. */
const quotedFrom = new Map<Scene, { slug: string; quoted: string }[]>();
const commands: { slug: string; name: string }[] = [];
for (const [slug, listed] of Object.entries(HELD)) {
  for (const [code, held] of Object.entries(listed)) {
    if (held.by === "screen") {
      quotedFrom.set(held.scene, [...(quotedFrom.get(held.scene) ?? []), { slug, quoted: code }]);
    } else if (held.by === "command") {
      commands.push({ slug, name: code });
    }
  }
}

test("every scene a page quotes from is made here, and none is made for nothing", () => {
  expect([...quotedFrom.keys()].sort()).toEqual(Object.keys(SCENES).sort());
});

for (const [scene, pieces] of quotedFrom) {
  test(`what the pages quote from ${scene} is on the screen there`, async ({ page, press }) => {
    const read = await SCENES[scene](page, press);
    for (const { slug, quoted } of pieces) {
      await test.step(`${slug}: ${quoted}`, () => read(quoted));
    }
  });
}

test("every command a page names is a command of ⌘K, under that name", async ({ page, press }) => {
  await scratch(page, press);
  // After a run, so that the commands of a frame shown are there (release 0.4, step 27b:
  // Freeze columns and Unfreeze all); and with the cursor in a section of the script, so that
  // the commands of the cursor are there.
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await cursorTo(page, 10);
  await page.keyboard.press("ControlOrMeta+k");
  const dialog = page.getByRole("dialog", { name: "Commands" });
  await expect(dialog).toBeVisible();
  const listed = await dialog
    .getByRole("option")
    .evaluateAll((all) => all.map((one) => one.querySelector("span")?.textContent?.trim() ?? ""));
  expect(listed.length).toBeGreaterThan(20);
  expect(commands.length).toBeGreaterThanOrEqual(20);
  const missing = commands.filter(
    ({ name }) => !listed.some((command) => command === name || command.startsWith(name)),
  );
  expect(missing).toEqual([]);
});
