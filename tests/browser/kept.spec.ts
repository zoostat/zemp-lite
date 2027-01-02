// Projects that are kept: made, closed, and found again. In WebKit these tests have a browser
// profile on disk, whose private file system is one place shared by every test (see
// `support.ts`), so they run one after another and nowhere else is that storage used.
import {
  SCRATCH_AS_02_GAVE,
  SCRATCH_AS_04_GAVE,
  SCRATCH_OF_04,
  asHeld,
  beginPaper,
  closeFiles,
  cursorTo,
  expect,
  filesWindow,
  frameShown,
  heldIn,
  holdScratch,
  openFiles,
  ownProject,
  paperChoose,
  paperMenu,
  paperTicked,
  printed,
  projectButton,
  projectCells,
  scriptText,
  test,
  toConsole,
  useExample,
  write,
} from "./support";
import {
  anotherBuild,
  built,
  Host,
  keptIs,
  NEWER,
  now,
  releaseFrom,
  releasesKept,
  SHOWN,
  type Served,
} from "./release-host";
import type { Locator, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { readZip } from "../../src/project/zip";

// The Outline button is off as Zemp Lite starts (release 0.4.1, step 15; open decision #403,
// point 8). These tests press it, as a reader who has switched it on in Settings → Bars.
test.use({ outlineButtons: true });

test.use({ keptProfile: true });
test.describe.configure({ mode: "serial" });

const READY = "engine Zeff 0.11.0 ready";
/** What is said of an earlier release's Scratch project (release 0.5, step 6; #456, point 3). */
const REMOVED =
  "The Scratch project of an earlier version of Zemp Lite had nothing of yours in it, and has been removed.";
const EARLIER = "From an earlier version of Zemp Lite. It may be deleted.";

test("the projects screen says that projects are kept in this browser", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Kept in this browser.")).toBeVisible();
  // A first visit: no project, and none made for the visitor.
  await expect(page.getByTestId("project-count")).toHaveText(/^None yet\./);
});

test("a project is made, and is still there with its script after the page is reloaded", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Returns to schooling");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page).toHaveURL(/#\/p\/returns-to-schooling$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Returns to schooling");
  await expect.poll(() => scriptText(page)).toBe("// Returns to schooling\n");
  await write(page, '// Returns to schooling\nprint("kept")\n');
  await expect(page.getByText("saving")).toHaveCount(0);

  // The reload comes back to the same project, its script as it was left.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Returns to schooling");
  await expect.poll(() => scriptText(page)).toBe('// Returns to schooling\nprint("kept")\n');
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(page.getByRole("button", { name: "Unfold all", exact: true }));
  await expect.poll(() => printed(page)).toBe("kept\n");

  // Back on the welcome screen it is listed, opened today; and its name is taken, however the
  // capitals are typed: the refusal names the project as it is written in the list.
  await press(page.getByRole("button", { name: "All projects" }));
  await expect(page).toHaveURL(/\/#?$/);
  const listed = projectButton(page, "Returns to schooling");
  await expect(listed).toHaveText(/^\s*Returns to schooling\s*1 Zeff script\s*$/);
  // Its row says it was opened today, and how its run went.
  await expect(projectCells(page, "Returns to schooling").nth(2)).toHaveText(
    /^today, \d{1,2}:\d\d$/,
  );
  await expect(projectCells(page, "Returns to schooling").nth(0)).toHaveText("clean");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("returns to schooling");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page.getByRole("alert")).toHaveText(
    'A project called "Returns to schooling" is already here. Choose another name.',
  );
  await press(listed);
  await expect.poll(() => scriptText(page)).toBe('// Returns to schooling\nprint("kept")\n');
});

test("a browser that holds the Scratch project of Zemp Lite 0.4 finds it an ordinary project: every file as it was, to the byte, then renamed, exported and deleted", async ({
  page,
  press,
}) => {
  // Open decision #433, as amended, point 4. The browser as 0.4 left it: the Scratch project
  // with its three scripts and its sample paper, and what its reader did in it since: the
  // first script written over, a script and a data file of their own.
  const mine = 'print("what I wrote in the Scratch project")\n';
  const held: Record<string, string> = {
    ...SCRATCH_OF_04,
    "scripts/main.zeff": mine,
    "scripts/my second look.zeff": "let d = dataset(wages)\nd.variables()\n",
    "data/pay.csv": "id,pay\n1,10\n2,12\n",
  };
  await holdScratch(page, held);
  expect(await heldIn(page, "scratch")).toEqual(asHeld(held));

  // The new release is loaded. The project is listed under its name, among the reader's own,
  // with no button, row or card of the app's for it.
  await page.goto("/");
  await expect(page.getByTestId("project-count")).toHaveText(
    "1 project. Press its row to open it.",
  );
  await expect(projectButton(page, "Scratch")).toHaveText(/^\s*Scratch\s*5 Zeff scripts\s*$/);
  // Its row says in one line where it comes from (release 0.5, step 6; #456, point 3), and
  // nothing on the screen says that a project was removed.
  await expect(page.getByTestId("row-earlier")).toHaveText(EARLIER);
  await expect(page.getByRole("region", { name: "Your projects" }).getByRole("status")).toHaveText(
    "",
  );
  // Opened three days ago, as the browser's note of it says: a day of the month, not today.
  await expect(projectCells(page, "Scratch").nth(2)).toHaveText(/^\d{1,2} [A-Z][a-z]+( \d{4})?$/);
  await expect(page.getByRole("button", { name: /^Scratch project/ })).toHaveCount(0);
  await expect(page.getByTestId("first-visit")).toHaveCount(0);
  const recent = page.getByRole("region", { name: "Your projects" });
  await press(recent.getByRole("button", { name: "Actions for Scratch", exact: true }));
  await expect(
    page.getByRole("menu", { name: "Actions for Scratch" }).getByRole("menuitem"),
  ).toHaveText(["Rename", "Duplicate", "Export project", "Delete"]);
  await page.keyboard.press("Escape");
  // Listed, every file of it is as it was, to the byte, and none is added.
  expect(await heldIn(page, "scratch")).toEqual(asHeld(held));
  // The notes the app kept for a Scratch project of its own are forgotten.
  expect(
    await page.evaluate(() => [
      localStorage.getItem("zemp-scratch-examples"),
      localStorage.getItem("zemp-scratch-paper"),
    ]),
  ).toEqual([null, null]);

  // Opened: at its own address, on what its reader wrote, and it runs.
  await press(projectButton(page, "Scratch"));
  await expect(page).toHaveURL(/#\/p\/scratch$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Scratch");
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByTestId("engine-line")).toHaveCount(0);
  await expect.poll(() => scriptText(page)).toBe(mine);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(page.getByRole("button", { name: "Unfold all", exact: true }));
  await expect.poll(() => printed(page)).toBe("what I wrote in the Scratch project\n");
  // Its paper is there, and is not handed out again or written over: Paper lists it.
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Paper" }),
  );
  await expect(
    page
      .getByRole("region", { name: "No paper is open" })
      .getByRole("button", { name: "paper/paper.typ" }),
  ).toBeVisible();
  // Opened, run and looked at in Paper, every file is still as it was, to the byte.
  await press(page.getByRole("button", { name: "All projects" }));
  await expect(projectCells(page, "Scratch").nth(0)).toHaveText("clean");
  expect(await heldIn(page, "scratch")).toEqual(asHeld(held));

  // Renamed, as any project: the line of the name in its manifest, and no other byte.
  await press(recent.getByRole("button", { name: "Actions for Scratch", exact: true }));
  await press(page.getByRole("menuitem", { name: "Rename", exact: true }));
  const name = recent.getByRole("textbox", { name: "The new name of Scratch" });
  await name.fill("My first analyses");
  await name.press("Enter");
  await expect(recent.getByRole("status")).toHaveText("Scratch renamed to My first analyses");
  const renamed = {
    ...held,
    "zeff.toml": (held["zeff.toml"] ?? "").replace(
      /^name = "Scratch" +#/m,
      'name = "My first analyses" #',
    ),
  };
  expect(renamed["zeff.toml"]).toContain('name = "My first analyses" #');
  expect(await heldIn(page, "scratch")).toEqual(asHeld(renamed));

  // Exported, as any project: a zip under its name, of every file of it.
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    press(recent.getByRole("button", { name: "Export My first analyses", exact: true })),
  ]);
  // (WebKit on Linux hands the name on with each space as an underscore, which is that
  // browser's doing: an underscore is read as the space it stands for.)
  expect(download.suggestedFilename().replace(/_/g, " ")).toBe("My first analyses.zip");
  const zip = await readZip(new Uint8Array(readFileSync(await download.path())), {
    whole: 50_000_000,
    entries: 1_000,
  });
  const exported = Object.fromEntries(
    zip.files.map((file) => [
      file.path.replace(/^My first analyses\//, ""),
      Buffer.from(file.bytes).toString("base64"),
    ]),
  );
  expect(exported).toEqual(asHeld(renamed));

  // Deleted, as any project: after one question, and it is not made again.
  await press(recent.getByRole("button", { name: "Actions for My first analyses", exact: true }));
  await press(page.getByRole("menuitem", { name: "Delete", exact: true }));
  const asked = recent.getByRole("group", { name: "Delete My first analyses?" });
  await expect(asked).toContainText(
    "Delete My first analyses and the 12 files in it? It cannot be brought back.",
  );
  await press(asked.getByRole("button", { name: "Delete", exact: true }));
  await expect(recent.getByRole("status")).toHaveText("My first analyses deleted");
  await expect(page.getByTestId("project-count")).toHaveText(/^None yet\./);
  expect(await heldIn(page, "scratch")).toEqual({ "(no such project)": "" });
  await page.reload();
  await expect(page.getByTestId("project-count")).toHaveText(/^None yet\./);
  expect(await heldIn(page, "scratch")).toEqual({ "(no such project)": "" });
  // The name and the folder are free: a project of the reader's may take them.
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Scratch");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page).toHaveURL(/#\/p\/scratch$/);
  await expect.poll(() => scriptText(page)).toBe("// Scratch\n");
});

test("a Scratch project of an earlier release with nothing of its reader's in it is removed at the first start, which says so once; one put there later stays", async ({
  page,
  press,
}) => {
  // Open decision #456, point 3. The browser as 0.4 left it, the project opened and run but
  // nothing of its reader's in it: the interface's own notes, a table one of its scripts
  // exports, a figure the interface drew. Beside it, a project of the reader's own.
  const held: Record<string, string> = {
    ...SCRATCH_AS_04_GAVE,
    ".zemp/views.json": '{"tabs":["file:scripts/main.zeff"]}',
    "output/table_iv.tex": "\\begin{tabular}{lr}\n\\end{tabular}\n",
    "output/zemp-figure-1.svg": "<svg/>\n",
  };
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, 'print("mine, beside the Scratch project")\n');
  await expect(page.getByTestId("shown-file")).toContainText("saved");
  await press(page.getByRole("button", { name: "All projects" }));
  const mine = await heldIn(page, "sandbox");
  expect(Object.keys(mine)).toContain("scripts/main.zeff");
  // (The app has looked for a Scratch project once by now; the note of that is taken away,
  // so that the load below is the first start of this release in a browser that holds one.)
  await holdScratch(page, held);
  await page.evaluate(() => localStorage.removeItem("zemp-scratch-looked"));
  expect(Object.keys(await heldIn(page, "scratch")).sort()).toEqual(
    [...Object.keys(held).filter((path) => !path.startsWith(".zemp/")), "data/"].sort(),
  );

  await page.goto("/");
  const recent = page.getByRole("region", { name: "Your projects" });
  // It is gone, with every file of it, and one line says so; the other project is as it was.
  await expect(page.getByTestId("project-count")).toHaveText(
    "1 project. Press its row to open it.",
  );
  await expect(recent.getByRole("status")).toHaveText(REMOVED);
  await expect(projectButton(page, "Scratch")).toHaveCount(0);
  expect(await heldIn(page, "scratch")).toEqual({ "(no such project)": "" });
  expect(await heldIn(page, "sandbox")).toEqual(mine);
  expect(
    await page.evaluate(() => [
      localStorage.getItem("zemp-opened")?.includes('"scratch"'),
      localStorage.getItem("zemp-made")?.includes('"scratch"'),
    ]),
  ).toEqual([false, false]);
  // Said once: a page loaded again says nothing of it.
  await page.reload();
  await expect(page.getByTestId("project-count")).toHaveText(
    "1 project. Press its row to open it.",
  );
  await expect(recent.getByRole("status")).toHaveText("");

  // The same project put into the browser after that first start (as a zip of it opened
  // later would be) is its reader's: it stays, to the byte, and its row says where it comes from.
  await holdScratch(page, held);
  const before = await heldIn(page, "scratch");
  await page.goto("/");
  await expect(page.getByTestId("project-count")).toHaveText(/^2 projects, /);
  await expect(page.getByTestId("row-earlier")).toHaveText(EARLIER);
  await expect(recent.getByRole("status")).toHaveText("");
  expect(await heldIn(page, "scratch")).toEqual(before);
  expect(await heldIn(page, "sandbox")).toEqual(mine);
});

test.describe("at the first start of a release, on the Start screen", () => {
  test.use({ firstVisit: true });

  test("an untouched Scratch project of Zemp Lite 0.2 is removed, and the Start screen says so once", async ({
    page,
    press,
  }) => {
    await holdScratch(page, SCRATCH_AS_02_GAVE);
    await page.goto("/");
    await expect(page.getByTestId("start-note")).toHaveText(REMOVED);
    expect(await heldIn(page, "scratch")).toEqual({ "(no such project)": "" });
    // The line does not move the button it stands under.
    const start = page.getByRole("button", { name: "Start", exact: true });
    const button = (await start.boundingBox())!;
    const note = (await page.getByTestId("start-note").boundingBox())!;
    expect(note.y).toBeGreaterThan(button.y + button.height);
    await press(start);
    // The screen of projects has no project, and does not say the line again.
    await expect(page.getByTestId("project-count")).toHaveText(/^None yet\./);
    await expect(page.getByText(REMOVED)).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId("project-count")).toHaveText(/^None yet\./);
    await expect(page.getByText(REMOVED)).toHaveCount(0);
  });

  test("a Scratch project with one character of its reader's in it stays, to the byte: the Start screen says nothing, and its row says where it comes from", async ({
    page,
    press,
  }) => {
    const held = {
      ...SCRATCH_AS_04_GAVE,
      "scripts/main.zeff": `${SCRATCH_AS_04_GAVE["scripts/main.zeff"] ?? ""} `,
    };
    await holdScratch(page, held);
    await page.goto("/");
    const start = page.getByRole("button", { name: "Start", exact: true });
    await expect(start).toBeEnabled();
    await expect(page.getByTestId("start-note")).toHaveCount(0);
    await press(start);
    await expect(page.getByTestId("project-count")).toHaveText(
      "1 project. Press its row to open it.",
    );
    await expect(page.getByTestId("row-earlier")).toHaveText(EARLIER);
    expect(await heldIn(page, "scratch")).toEqual(asHeld(held));
    // Export project and Delete are in its menu, as for any project.
    const recent = page.getByRole("region", { name: "Your projects" });
    await press(recent.getByRole("button", { name: "Actions for Scratch", exact: true }));
    await expect(
      page.getByRole("menu", { name: "Actions for Scratch" }).getByRole("menuitem"),
    ).toHaveText(["Rename", "Duplicate", "Export project", "Delete"]);
  });
});

// **Load the newest version** (release 0.5, step 6; open decision #456, point 2), at a host
// of the tests' own, which serves this build and then a newer one. Each test holds a project
// of the reader's, with a setting and a note of theirs, and finds every byte of them after.
test.describe("Load the newest version, in Settings", () => {
  let host: Host | null = null;
  test.afterEach(async ({ page }) => {
    // What this test kept at its host's address is taken out of the browser with it.
    if (host !== null) {
      await page
        .evaluate(async () => {
          const root = await navigator.storage.getDirectory();
          const names: string[] = [];
          for await (const name of (root as unknown as { keys(): AsyncIterable<string> }).keys()) {
            names.push(name);
          }
          for (const name of names) await root.removeEntry(name, { recursive: true });
          for (const keeper of await navigator.serviceWorker.getRegistrations()) {
            await keeper.unregister();
          }
          for (const name of await caches.keys()) await caches.delete(name);
          localStorage.clear();
        })
        .catch(() => {});
    }
    await host?.close();
    host = null;
  });

  const link = (page: Page) => page.getByTestId("load-newest");
  /**
   * The release the page is of; "loading" while the page is being loaded again. It is read
   * from the page alone (release 0.5, step 41a): a wait that asked the keeper what it keeps
   * at every look put a question in the keeper's hand during the very handover it waited for.
   */
  const mineOf = (page: Page): Promise<string> =>
    page
      .evaluate(
        () => document.querySelector('meta[name="zemp-release"]')?.getAttribute("content") ?? "",
      )
      .then(
        (mine) => mine,
        () => "loading",
      );

  /** Where a handover stands, as the page can see it with nothing asked of a keeper. */
  const standing = (page: Page): Promise<string> =>
    page
      .evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const one = (keeper: ServiceWorker | null | undefined) => keeper?.state ?? "none";
        const link = document.querySelector('[data-testid="newest-said"]');
        return (
          `the page says "${link?.getAttribute("data-state") ?? "nothing"}" and is ` +
          `${navigator.serviceWorker.controller === null ? "not " : ""}answered for by a keeper; ` +
          `the keeper arriving is ${one(registration?.installing)}, the one waiting is ` +
          `${one(registration?.waiting)}, the one that answers is ${one(registration?.active)}`
        );
      })
      .catch(() => "the page is being loaded");

  /**
   * Wait for the page to have loaded again as this release. Where it has not, the failure
   * says where the handover stood (step 41a: GitHub's failures before it did not).
   */
  async function loadsAs(page: Page, release: string): Promise<void> {
    await expect
      .poll(
        async () => {
          const mine = await mineOf(page);
          return mine === release ? mine : `${mine}: ${await standing(page)}`;
        },
        { timeout: 60_000 },
      )
      .toBe(release);
  }
  const said = (page: Page) => page.getByTestId("newest-said");
  type Press = (target: Locator) => Promise<void>;

  /** What is the reader's in this browser: the project's files, and the settings and notes. */
  async function theirs(page: Page): Promise<{ files: Record<string, string>; notes: string }> {
    return {
      files: await heldIn(page, "sandbox"),
      // (The note that this release's Start screen was passed is the app's own, and is
      // written again as each release is first started.)
      notes: await page.evaluate(() =>
        JSON.stringify(
          Object.entries(localStorage)
            .filter(([key]) => key !== "zemp-started")
            .sort(),
        ),
      ),
    };
  }

  /**
   * A browser that keeps this build, at a host that serves it: a project of the reader's
   * with a line of theirs, the dark theme chosen, and Settings open.
   */
  async function kept(page: Page, press: Press): Promise<{ at: Host; older: Served }> {
    const older = releaseFrom(built());
    const at = await Host.start(older);
    host = at;
    await page.goto(at.address);
    await ownProject(page, press);
    await expect(page.getByRole("status")).toHaveText(READY);
    await write(page, 'print("mine, before the newest version was loaded")\n');
    await expect(page.getByTestId("shown-file")).toContainText("saved");
    await press(page.getByRole("switch", { name: "Dark" }));
    await press(page.getByRole("button", { name: "All projects" }));
    await expect(page.getByTestId("project-count")).toHaveText(
      "1 project. Press its row to open it.",
    );
    await keptIs(page, older);
    await page.evaluate(() => (window.location.hash = "#/settings"));
    await expect(link(page)).toBeEnabled();
    await expect(said(page)).toHaveText("");
    return { at, older };
  }

  /** After the page was loaded again: on from the Start screen of a newer release to the projects. */
  async function onwards(page: Page, press: Press): Promise<void> {
    const start = page.getByRole("button", { name: "Start", exact: true });
    await expect(start).toBeEnabled({ timeout: 30_000 });
    await press(start);
    await page.evaluate(() => (window.location.hash = ""));
    await expect(page.getByTestId("project-count")).toHaveText(
      "1 project. Press its row to open it.",
    );
  }

  test("with something newer at the host: the browser keeps it, the page loads again as the newer version, and the project, the setting and the notes are as they were", async ({
    page,
    press,
  }) => {
    // The newer version is waited for up to 60 seconds, which is more than a test's own
    // limit of 30: on GitHub's machine it was once still being fetched when that limit ended
    // the test (the check of release 0.5, step 11).
    test.slow();
    const { at, older } = await kept(page, press);
    const before = await theirs(page);
    expect(before.files["scripts/main.zeff"]).toBe(
      Buffer.from('print("mine, before the newest version was loaded")\n').toString("base64"),
    );
    expect(before.notes).toContain('["zeff-theme","dark"]');
    const newer = releaseFrom(anotherBuild(built(), NEWER), NEWER);
    at.served = newer;
    const asked = at.times("/sw.js");

    await press(link(page));
    // The page loads again, and is the newer release, which the browser keeps.
    await loadsAs(page, newer.release!.id);
    expect(at.times("/sw.js")).toBeGreaterThan(asked);
    await keptIs(page, newer);
    expect(await releasesKept(page)).toContain(newer.release!.id);
    // Every file of the project, the setting and the notes: as they were, to the byte.
    expect(await theirs(page)).toEqual(before);
    await onwards(page, press);
    expect(await theirs(page)).toEqual(before);
    // The newer version says its own version, and that it is the newest.
    await page.evaluate(() => (window.location.hash = "#/settings"));
    await expect(page.getByTestId("settings-version")).toHaveText(
      NEWER.replace(/^(\d+\.\d+)\.0(?=$|[-+])/, "$1"),
    );
    await press(link(page));
    await expect(said(page)).toHaveAttribute("data-state", "newest");
    expect((await now(page)).mine).toBe(newer.release!.id);
    expect(older.release!.id).not.toBe(newer.release!.id);
  });

  test("with a newer keeper that is slow to say what it keeps, as on a slow machine: it is asked again, the page loads again as the newer version, and no copy is removed", async ({
    page,
    press,
  }) => {
    // Release 0.5, step 41a (#456). On GitHub, in WebKit, the page had loaded afresh with no
    // keeper: the newer keeper's answer had waited behind a line of questions for longer than
    // the four seconds the page gave it, once, and a copy in good order was removed. Here the
    // newer keeper's first counting takes six seconds (Chromium lets a keeper begin it a
    // second before it has taken over).
    test.slow();
    const { at } = await kept(page, press);
    const before = await theirs(page);
    const newer = releaseFrom(anotherBuild(built(), NEWER), NEWER);
    const slow = `
;(() => {
  const count = self.state;
  let first = true;
  self.state = async function () {
    if (first) {
      first = false;
      await new Promise((done) => setTimeout(done, 6000));
    }
    return count();
  };
})();
`;
    at.served = { ...newer, keeper: `${newer.keeper ?? ""}\n${slow}` };

    await press(link(page));
    await loadsAs(page, newer.release!.id);
    // The newer keeper answers for the page, which is so only where nothing was removed.
    await keptIs(page, newer);
    expect(await releasesKept(page)).toContain(newer.release!.id);
    expect(await theirs(page)).toEqual(before);
    await onwards(page, press);
    expect(await theirs(page)).toEqual(before);
  });

  test("with a file still arriving through the keeper the browser has: the newer version is kept and waits, the page says so and is the reader's to use, and it loads again as the newer version when the file has come", async ({
    page,
    press,
  }) => {
    // Release 0.5, step 41a (#456). No browser lets a newer keeper take over while the one
    // before it has something in hand. On GitHub, in Chromium, the page went on saying for a
    // minute that the newer version was being fetched, which it no longer was. Here the file
    // is a study of the example projects, kept back by the host as long as the test likes.
    test.slow();
    const { at, older } = await kept(page, press);
    const before = await theirs(page);
    const study = older.release!.files.find((file) =>
      /^\/assets\/study-[^/]+\.zip$/.test(file.path),
    )!;
    at.slow.add(study.path);
    await page.evaluate((path) => {
      void fetch(path).then(
        (answer) => answer.arrayBuffer(),
        () => undefined,
      );
    }, study.path);
    await expect.poll(() => at.times(study.path)).toBe(1);
    const newer = releaseFrom(anotherBuild(built(), NEWER), NEWER);
    at.served = newer;

    await press(link(page));
    await expect(said(page)).toHaveAttribute("data-state", "waiting", { timeout: 30_000 });
    await expect(said(page)).toHaveText(
      `Zemp Lite ${NEWER.replace(/^(\d+\.\d+)\.0(?=$|[-+])/, "$1")} alpha is kept in this browser. The page loads again as soon as the browser changes over to it`,
    );
    await expect(link(page)).toBeDisabled();
    // The browser keeps both releases, whole, and the older keeper still answers.
    expect((await releasesKept(page)).sort()).toEqual(
      [older.release!.id, newer.release!.id].sort(),
    );
    expect(await standing(page)).toBe(
      'the page says "waiting" and is answered for by a keeper; the keeper arriving is none, the one waiting is installed, the one that answers is activated',
    );
    // The page is the reader's to use meanwhile: the projects are there, and on coming back
    // to Settings the wait is still said.
    await page.evaluate(() => (window.location.hash = ""));
    await expect(page.getByTestId("project-count")).toHaveText(
      "1 project. Press its row to open it.",
    );
    await page.evaluate(() => (window.location.hash = "#/settings"));
    await expect(said(page)).toHaveAttribute("data-state", "waiting");
    await expect(link(page)).toBeDisabled();
    expect(await mineOf(page)).toBe(older.release!.id);
    expect(await theirs(page)).toEqual(before);

    // The file's last bytes come, and the browser changes over.
    at.letGo();
    await loadsAs(page, newer.release!.id);
    await keptIs(page, newer);
    expect(await theirs(page)).toEqual(before);
    await onwards(page, press);
    expect(await theirs(page)).toEqual(before);
  });

  test("with nothing newer: it says so with the version, and nothing is loaded or changed; with no answer from the host it says that, and changes nothing", async ({
    page,
    press,
  }) => {
    const { at, older } = await kept(page, press);
    const before = await theirs(page);
    // (Which releases are kept: the files of one go on arriving, as Paper's are fetched ahead.)
    const keptBefore = Object.keys((await now(page)).kept);
    await page.evaluate(() => ((window as unknown as { stayed: boolean }).stayed = true));

    await press(link(page));
    await expect(said(page)).toHaveText(`This is the newest version: Zemp Lite ${SHOWN} alpha`);
    await expect(said(page)).toHaveAttribute("data-state", "newest");
    await expect(link(page)).toBeEnabled();
    // The host is cut off: the newest version is not known, and nothing is removed.
    at.cut();
    await press(link(page));
    await expect(said(page)).toHaveText(
      "The host did not answer, so the newest version is not known. Check the network, then try again",
    );
    await expect(link(page)).toBeEnabled();
    at.mend();
    // The page was not loaded again, and holds what it held: the release, the kept copy,
    // the project, the setting and the notes.
    expect(
      await page.evaluate(() => (window as unknown as { stayed?: boolean }).stayed === true),
    ).toBe(true);
    const after = await now(page);
    expect(after.mine).toBe(older.release!.id);
    expect(Object.keys(after.kept)).toEqual(keptBefore);
    expect(keptBefore).toEqual([older.release!.id]);
    expect(after.active).toBe("activated");
    expect(await theirs(page)).toEqual(before);
  });

  test("with a kept copy that will not move: the app's own copies are removed, the app loads afresh from the host, and the project, the setting and the notes are as they were", async ({
    page,
    press,
  }) => {
    const { at } = await kept(page, press);
    const before = await theirs(page);
    // A newer release whose keeper the browser will not take: the keeper's file names the
    // release, and then is no script a browser can run. The kept copy stays where it is.
    const newer = releaseFrom(anotherBuild(built(), NEWER), NEWER);
    at.served = { ...newer, keeper: `${newer.keeper ?? ""}\n}{ this is not a script\n` };

    await press(link(page));
    // The page loads again from the host, as the newer release, with no kept copy of the
    // older one left and no keeper of it answering.
    await loadsAs(page, newer.release!.id);
    expect((await now(page)).controlled).toBe(false);
    await expect.poll(() => releasesKept(page)).toEqual([]);
    // Every file of the project, the setting and the notes: as they were, to the byte.
    expect(await theirs(page)).toEqual(before);
    await onwards(page, press);
    expect(await theirs(page)).toEqual(before);
    // The project opens and runs in the version loaded afresh.
    await press(projectButton(page, "Sandbox"));
    await expect(page.getByRole("status")).toHaveText(READY);
    await expect
      .poll(() => scriptText(page))
      .toBe('print("mine, before the newest version was loaded")\n');
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText("done");
  });

  test("a file still arriving through the keeper when the copies are removed is not kept when it has come: no copy of the older release comes back", async ({
    page,
    press,
  }) => {
    // Seen on GitHub in WebKit, 27 December 2026: a large file was still on its way through
    // the keeper when the link removed the copies; it came after the page had loaded afresh,
    // the keeper kept it, and a store of the older release was there again. Here the file is
    // a study of the example projects, which nothing has asked for, kept back by the host.
    const { at, older } = await kept(page, press);
    const study = older.release!.files.find((file) =>
      /^\/assets\/study-[^/]+\.zip$/.test(file.path),
    )!;
    at.slow.add(study.path);
    await page.evaluate((path) => {
      void fetch(path).then(
        (answer) => answer.arrayBuffer(),
        () => undefined,
      );
    }, study.path);
    await expect.poll(() => at.times(study.path)).toBe(1);
    const newer = releaseFrom(anotherBuild(built(), NEWER), NEWER);
    at.served = { ...newer, keeper: `${newer.keeper ?? ""}\n}{ this is not a script\n` };

    await press(link(page));
    await loadsAs(page, newer.release!.id);
    await expect.poll(() => releasesKept(page)).toEqual([]);
    // The file's last bytes come now, to whoever still waits for them. Time is given for a
    // keeper to keep it, and nothing is kept.
    at.letGo();
    await expect.poll(() => at.sentLate).toBeGreaterThan(0);
    for (let look = 0; look < 6; look += 1) {
      await page.waitForTimeout(500);
      expect(await releasesKept(page), `look ${look}`).toEqual([]);
    }
  });
});

test("a file and a folder deleted are still in Recently deleted after the page is loaded again, and are put back byte for byte", async ({
  page,
  press,
}) => {
  // Release 0.5, step 34 (open decision #394, point 7), where the browser keeps projects.
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  const window = await openFiles(page, press);
  const line = (path: string) => window.locator(`[data-row="${path}"]`);
  // A folder with a file of every byte in it, beside the project's scripts.
  await press(window.locator("footer").getByRole("button", { name: "New folder" }));
  const field = window.getByRole("textbox", { name: "The name of the new folder" });
  await field.fill("drafts");
  await field.press("Enter");
  await expect(line("drafts")).toBeVisible();
  const carried = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(256).map((_, at) => at)], "bytes.bin"));
    return data;
  });
  await line("drafts").dispatchEvent("dragover", { dataTransfer: carried });
  await line("drafts").dispatchEvent("drop", { dataTransfer: carried });
  await expect(line("drafts/bytes.bin")).toBeVisible();
  const before = await heldIn(page, "sandbox");
  expect(before["drafts/bytes.bin"]).toBe(
    Buffer.from(Uint8Array.from({ length: 256 }, (_, at) => at)).toString("base64"),
  );

  for (const [path, name] of [
    ["scripts/plots.zeff", "plots.zeff"],
    ["drafts", "drafts"],
  ] as const) {
    await press(window.getByRole("button", { name: `Actions for ${path}`, exact: true }));
    await press(page.getByRole("menuitem", { name: "Delete", exact: true }));
    await press(
      window
        .getByRole("group", { name: `Delete ${name}?` })
        .getByRole("button", { name: "Delete" }),
    );
    await expect(line(path)).toHaveCount(0);
  }
  // In the browser's storage the two are gone from the project's own files.
  const without = await heldIn(page, "sandbox");
  expect(Object.keys(without).filter((path) => /plots|drafts/.test(path))).toEqual([]);

  // The page loaded again: the note is gone, and both are in Recently deleted.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sandbox");
  await expect(page.getByRole("status")).toHaveText(READY);
  await openFiles(page, press);
  await expect(window.getByTestId("deleted-note")).toHaveCount(0);
  await expect(line("drafts")).toHaveCount(0);
  await expect(
    window.getByRole("button", { name: "Recently deleted", exact: true }),
  ).toHaveAttribute("title", "Files and folders deleted in the last 30 days: 2 now");
  await press(window.getByRole("button", { name: "Recently deleted", exact: true }));
  await expect(window.locator("[data-deleted] .name")).toHaveText(["drafts", "scripts/plots.zeff"]);
  await press(window.getByRole("button", { name: "Put back drafts", exact: true }));
  await press(window.getByRole("button", { name: "Put back scripts/plots.zeff", exact: true }));
  await expect(window.getByTestId("deleted-room")).toHaveText("Nothing is in Recently deleted.");
  await press(window.getByRole("button", { name: "Back to the files" }));
  await expect(line("drafts/bytes.bin")).toBeVisible();
  // Every file is as it was before the two were deleted, to the byte.
  expect(await heldIn(page, "sandbox")).toEqual(before);
  // The script put back opens and runs: the engine has it again.
  await press(line("scripts/plots.zeff").locator(".row"));
  await expect(page.getByTestId("shown-file")).toContainText("plots.zeff");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  // (Its 35 statements draw plots: on a busy computer they take longer than a wait's usual time.)
  await expect(page.getByTestId("foot-run")).toContainText("Run 1", { timeout: 60_000 });
});

test("the file shown, a folder folded in the files' window and the way the window lists the files are kept with the project, and come back after a reload", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  // The window of all the files lists the latest first in a project not opened before. Shown
  // as a tree, a folder of it folded, and another file of the project shown in Script.
  const name = page.getByRole("heading", { level: 1 }).getByRole("button");
  const tree = filesWindow(page);
  const asTree = tree.getByRole("button", { name: "Tree", exact: true });
  await press(name);
  await expect(asTree).toHaveAttribute("aria-pressed", "false");
  await press(asTree);
  const data = tree.getByRole("button", { name: "data empty", exact: true });
  await press(data);
  await expect(data).toHaveAttribute("aria-expanded", "false");
  await press(tree.getByRole("button", { name: /^zeff\.toml/ }));
  await expect.poll(() => scriptText(page)).toMatch(/^\[project\]\nname = "Sandbox"/);
  // The view state is written a moment after the last change.
  await page.waitForTimeout(1500);

  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  // The file that was shown is the one shown, and the one marked in the tree.
  await expect(page.getByTestId("shown-file")).toContainText("zeff.toml saved");
  await expect.poll(() => scriptText(page)).toMatch(/^\[project\]\nname = "Sandbox"/);
  // The window is closed, as a page loaded opens; opened, it is the tree, as it was left.
  await expect(tree).toHaveCount(0);
  await press(name);
  await expect(asTree).toHaveAttribute("aria-pressed", "true");
  await expect(tree.getByRole("button", { name: /^zeff\.toml/ })).toHaveAttribute("data-on", "");
  await expect(tree.getByRole("button", { name: /^main\.zeff/ })).not.toHaveAttribute("data-on");
  await expect(data).toHaveAttribute("aria-expanded", "false");
  // The view state is the interface's own: it is in the project, and the engine is not given it.
  await press(tree.getByRole("button", { name: /^main\.zeff/ }));
  await expect
    .poll(() => scriptText(page))
    .toMatch(/^\/\/ Returns to schooling, in the wages panel/);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
});

test("which panes are open is each project's own: a new project opens with Outline closed and Margin open", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  const bar = page.getByRole("toolbar", { name: "Script: its panes and its controls" });
  const project = bar.getByRole("button", { name: "Outline", exact: true });
  const notes = bar.getByRole("button", { name: "Margin", exact: true });
  const left = page.getByRole("complementary", { name: "Script: the left pane" });
  await press(project);
  await press(notes);
  await expect(left).toBeVisible();
  // The view state is written a moment after the last change.
  await page.waitForTimeout(1500);
  // The choice is this project's: another project opens as a project does.
  await press(page.getByRole("button", { name: "All projects" }));
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Another");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Another");
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(project).toHaveAttribute("aria-pressed", "false");
  await expect(notes).toHaveAttribute("aria-pressed", "true");
  await expect(left).toHaveCount(0);
  // And the tests' own project is as it was left.
  await press(page.getByRole("button", { name: "All projects" }));
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(project).toHaveAttribute("aria-pressed", "true");
  await expect(notes).toHaveAttribute("aria-pressed", "false");
  await expect(left.getByRole("region", { name: "Outline" })).toBeVisible();
});

test("what is unfolded, and whether the notes are shown, are kept with the project", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  // Every output folded, then one unfolded: the fit's, on line 12.
  await press(page.getByRole("button", { name: "Fold all", exact: true }));
  await press(page.locator('[data-testid="note"][data-line="12"]'));
  await expect(page.locator(".cm-zemp-output")).toHaveCount(1);
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  // A run of one statement leaves what it did not ask for as it was. ⌘↵ on line 13, which
  // prints the fit, runs line 12 as well, because line 13 reads it: line 13's output opens,
  // as asked for, and line 12's is open because it was kept so; no other is.
  await cursorTo(page, 13);
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByRole("status")).toHaveText("done");
  const open = page.locator('.cm-zemp-output [data-testid="block"]');
  await expect(open).toHaveCount(2);
  await expect(open.nth(0)).toHaveAttribute("data-line", "12");
  await expect(open.nth(1)).toHaveAttribute("data-line", "13");
  await press(page.getByRole("button", { name: "Margin", exact: true }));
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(page.getByRole("button", { name: "Margin", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.getByTestId("note")).toHaveCount(0);
});

test("which panes of a place are open, and the left pane's width, are kept with the project", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  const bar = page.getByRole("toolbar", { name: "Script: its panes and its controls" });
  const project = bar.getByRole("button", { name: "Outline", exact: true });
  const notes = bar.getByRole("button", { name: "Margin", exact: true });
  // A project opens with Outline closed and Margin open (open decision #203).
  await expect(project).toHaveAttribute("aria-pressed", "false");
  await expect(notes).toHaveAttribute("aria-pressed", "true");
  await press(project);
  await press(notes);
  const edge = page.getByRole("separator", { name: "The width of the left pane" });
  await edge.focus();
  await page.keyboard.press("ArrowRight");
  // The view state is written a moment after the last change.
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(project).toHaveAttribute("aria-pressed", "true");
  await expect(notes).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByRole("complementary", { name: "Script: the left pane" }).getByRole("region", {
      name: "Outline",
    }),
  ).toBeVisible();
  await expect(edge).toHaveAttribute("aria-valuenow", "284");
  // Left as a project opens, for the tests that follow in this profile.
  await press(project);
  await press(notes);
  await page.waitForTimeout(1500);
});

// (The title names no sign outside plain letters: the folder of the browser's kept profile
// is made from it, and WebKit on Linux refuses to start with "▾" in that folder's name, as
// GitHub's checks of steps 9 and 10 of release 0.5 showed.)
test("the Open script menu says when a script last ran after the page is loaded again, the script's last output with it", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  // The view state is written a moment after the last change.
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  // Nothing has run in this visit. Until release 0.5, step 26 the page was empty and the
  // foot said "Not run yet": from that step it shows the script's last output, from the
  // project's record of the run (open decision #179).
  await expect(page.getByTestId("foot-run")).toHaveText(/^\s*Last run on /);
  await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "earlier");
  await press(page.getByRole("button", { name: "Open script ▾", exact: true }));
  const list = page.getByRole("menu", { name: "The scripts of the project" });
  await expect(
    list.getByRole("menuitem", { name: /^main\.zeff, run at \d{1,2}:\d\d$/ }),
  ).toHaveCount(1);
  await expect(list.getByRole("menuitem", { name: "plots.zeff, not run yet" })).toHaveCount(1);
  await page.keyboard.press("Escape");
});

test("the order of the strip, the plots pinned and the page chosen are kept with the project", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Plots" }),
  );
  const plots = page.getByTestId("plots");
  const strip = plots.getByRole("list", { name: "Plots of each script's latest run" });
  await strip.getByRole("button", { name: "Show the plot w2010, log(wage) against educ" }).focus();
  await page.keyboard.press("Alt+ArrowRight");
  await press(plots.getByRole("checkbox", { name: "Compare" }).nth(0));
  await press(plots.getByRole("checkbox", { name: "Compare" }).nth(1));
  await press(
    plots.getByRole("group", { name: "Size" }).getByRole("button", { name: "One column" }),
  );
  await page.waitForTimeout(1500);

  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  // A start opens on the Script place (open decision #220, item 8); the run is made again for
  // its plots, and the Plots place, gone to, is as it was left.
  await expect(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Script" }),
  ).toHaveAttribute("aria-current", "page");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Plots" }),
  );
  await expect
    .poll(() => strip.locator(".name").allTextContents())
    .toEqual(["w2010, log(wage)", "w2010, log(wage) against educ"]);
  await expect(plots.getByTestId("comparing")).toHaveText("comparing 2");
  await expect(plots.getByRole("button", { name: "One column" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("the script whose plots the Plots place shows alone is kept with the project", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  const toPlots = () =>
    press(page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Plots" }));
  await toPlots();
  const plots = page.getByTestId("plots");
  const which = plots.locator('button[aria-haspopup="menu"]').filter({ hasText: /▾$/ });
  const menu = page.getByRole("menu", { name: "The scripts whose plots are shown" });
  // A project opens on every script's plots (open decision #298, point 3).
  await expect(which).toHaveText("Every script ▾");
  await press(which);
  await press(menu.getByRole("menuitem", { name: /^main\.zeff, 2 plots, run at / }));
  await expect(which).toHaveText("main.zeff ▾");
  await page.waitForTimeout(1500);

  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  // The runs are the window's: before any, the place has no plot, and holds the choice.
  await toPlots();
  await expect(which).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+1");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await toPlots();
  await expect(which).toHaveText("main.zeff ▾");
  await expect(
    plots.getByRole("list", { name: "Plots of each script's latest run" }).getByRole("listitem"),
  ).toHaveCount(2);
  // Every script again, and that is kept in its turn.
  await press(which);
  await press(menu.getByRole("menuitem", { name: /^Every script, 2 plots$/ }));
  await expect(which).toHaveText("Every script ▾");
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await toPlots();
  await expect(which).toHaveText("Every script ▾");
});

test("the data viewer's sort and condition are kept with the project, and nothing else is", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Viewed");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page).toHaveURL(/#\/p\/viewed$/);
  await write(page, "let wages = dataset(wages)\n");
  await expect(page.getByText("saving")).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText(READY);
  const toData = async () => {
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText("done");
    await press(
      page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Data" }),
    );
  };
  await toData();
  const sort = page.getByRole("grid").getByRole("button", { name: "Sort by age" });
  await press(sort);
  await expect(sort).toHaveText("↑");
  const where = page.getByRole("textbox", { name: "Keep rows where" });
  await where.fill("year == 2012");
  await where.press("Enter");
  await expect(page.getByTestId("kept-count")).toHaveText(/^[\d,]+ of 18,412 rows$/);
  await page.waitForTimeout(1500);

  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await toData();
  await expect(page.getByRole("grid").getByRole("button", { name: "Sort by age" })).toHaveText("↑");
  await expect(page.getByRole("textbox", { name: "Keep rows where" })).toHaveValue("year == 2012");
  await expect(page.getByTestId("kept-count")).toHaveText(/^[\d,]+ of 18,412 rows$/);
  // The script is as it was: the viewer wrote nothing into it.
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Script" }),
  );
  await expect.poll(() => scriptText(page)).toBe("let wages = dataset(wages)\n");
});

test("a script kept with an error is red when the page is loaded again, with nothing opened", async ({
  page,
  press,
}) => {
  // (Release 0.4, step 12; open decision #377, rules 1 and 3.) The lines are checked when the
  // script is shown, not only when it is typed in.
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Red line");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page).toHaveURL(/#\/p\/red-line$/);
  await write(page, "let d = dataset(wages)\nd.discribe()\n");
  await expect(page.getByText("saving")).toHaveCount(0);
  const red = page.locator(".cm-line.cm-zemp-error-line");
  await expect(red).toHaveCount(1);
  await page.waitForTimeout(1500);

  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(red).toHaveCount(1);
  await expect(red).toContainText("d.discribe()");
  await expect(page.locator(".cm-zemp-error-span")).toHaveText("discribe");
  await expect(page.getByTestId("show-error")).toHaveText("Show error");
  await expect(page.getByTestId("error-block")).toHaveCount(0);
});

test("a suggested kind put off by Not now is kept with the project: after a reload and a run it is still put off, and the others stand", async ({
  page,
  press,
}) => {
  // (Release 0.4, step 10; open decision #305, point 3.) Two numbers of 0 and 1 made by the
  // script, which carry no labels: each is suggested as yes / no.
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Suggested");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page).toHaveURL(/#\/p\/suggested$/);
  const script = "let w = dataset(wages).add(member = union + 0, woman = female + 0)\n";
  await write(page, script);
  await expect(page.getByText("saving")).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText(READY);
  const places = page.getByRole("navigation", { name: "Places" });
  const pane = page.getByRole("region", { name: "Variables" });
  const kind = (name: string) =>
    pane
      .locator(`[data-testid="dictionary-row"][data-name="${name}"]`)
      .getByTestId("dictionary-suggested");
  const chip = pane.getByRole("button", { name: /^Suggestions/ });
  const toVariables = async () => {
    await press(page.getByRole("button", { name: "Run", exact: true }));
    await expect(page.getByRole("status")).toHaveText("done");
    await press(places.getByRole("button", { name: "Data" }));
    await frameShown(page);
    if (!(await pane.isVisible())) {
      await press(
        page
          .getByRole("toolbar", { name: "Data: its panes and its controls" })
          .getByRole("button", { name: "Variables", exact: true }),
      );
    }
    await expect(pane.getByTestId("dictionary-row")).toHaveCount(13, { timeout: 20_000 });
  };
  await toVariables();
  await expect(chip).toHaveText("Suggestions 2", { timeout: 30_000 });
  await expect(kind("member")).toHaveText("yes / no");
  await press(pane.getByRole("button", { name: "member", exact: true }));
  await press(
    page.getByTestId("variable-suggested").getByRole("button", { name: "Not now", exact: true }),
  );
  await expect(chip).toHaveText("Suggestions 1");
  await expect(kind("member")).toHaveText("—");
  await page.waitForTimeout(1500);

  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await toVariables();
  await expect(chip).toHaveText("Suggestions 1", { timeout: 30_000 });
  await expect(kind("member")).toHaveText("—");
  await expect(kind("woman")).toHaveText("yes / no");
  // The script is as it was: Not now wrote nothing into it.
  await press(places.getByRole("button", { name: "Script" }));
  await expect.poll(() => scriptText(page)).toBe(script);
});

test("what a run writes is brought into the project: in the window of its files, in the browser's storage, and there after a reload", async ({
  page,
  press,
}) => {
  // A script's `export` and `save` write under the project's folder (Engine Specification,
  // section 2). The engine writes into its own copy of the project; the interface brings each
  // file a run wrote into the project itself (release 0.2.2, step 2b).
  const script = (size: string) =>
    "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n" +
    `pay.plot(x: educ, y: wage).points().export("output/figure.svg", size: ${size})\n` +
    'pay.save("pay.csv")\n';
  /** A file of the project as the browser's own storage holds it, or `null` where it has none. */
  const stored = (path: string) =>
    page.evaluate(async (parts) => {
      try {
        let folder = await navigator.storage.getDirectory();
        for (const part of parts.slice(0, -1)) folder = await folder.getDirectoryHandle(part);
        const name = parts[parts.length - 1] as string;
        return await (await (await folder.getFileHandle(name)).getFile()).text();
      } catch {
        return null;
      }
    }, `projects/what-a-run-writes/${path}`.split("/"));
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("What a run writes");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page.getByRole("status")).toHaveText(READY);
  expect(await stored("output/figure.svg")).toBeNull();
  await write(page, script("[120, 80]"));
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  // Both files stand under `output/` in the window of the project's files, each with its size.
  const tree = await openFiles(page, press);
  await expect(tree.getByRole("button", { name: "output", exact: true })).toBeVisible();
  await expect(tree.getByRole("listitem").filter({ hasText: "figure.svg" }).last()).toContainText(
    /\d (B|kB)/,
  );
  await expect(tree.getByRole("listitem").filter({ hasText: "pay.csv" }).last()).toContainText(
    /\d (B|kB)/,
  );
  await closeFiles(page, press);
  // In the browser's storage each is what the engine wrote: the figure at 120 by 80 mm, which
  // is 340.157 by 226.772 points, and the frame as CSV.
  const figure = (await stored("output/figure.svg")) ?? "";
  expect(figure).toMatch(/^<\?xml[^>]*\?>\n<svg [^>]*width="340\.157pt" height="226\.772pt"/);
  expect(figure.trimEnd().endsWith("</svg>")).toBe(true);
  expect(await stored("output/pay.csv")).toBe(
    "educ,wage\n10.0,11.0\n12.0,14.0\n14.0,19.0\n16.0,26.0\n",
  );
  // A run that writes the figure afresh, at another size, replaces it.
  await write(page, script("[80, 120]"));
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect
    .poll(async () => (await stored("output/figure.svg")) ?? "")
    .toMatch(/<svg [^>]*width="226\.772pt" height="340\.157pt"/);
  // A statement of the console line that writes a file brings it too.
  const line = await toConsole(page);
  await line.fill('pay.save("from-the-console.csv")');
  await line.press("Enter");
  await expect.poll(() => stored("output/from-the-console.csv")).toMatch(/^educ,wage\n/);
  // After the page is loaded again the files are still the project's.
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await openFiles(page, press);
  await expect(tree.getByRole("listitem").filter({ hasText: "figure.svg" }).last()).toBeVisible();
  await expect(
    tree.getByRole("listitem").filter({ hasText: "from-the-console.csv" }).last(),
  ).toBeVisible();
  expect(await stored("output/pay.csv")).toBe(
    "educ,wage\n10.0,11.0\n12.0,14.0\n14.0,19.0\n16.0,26.0\n",
  );
});

test("a change of the view is kept though others follow it at once, and the page is loaded again in the middle of them", async ({
  page,
  press,
}) => {
  // The view state is written a fifth of a second after the first change not yet written.
  // It was once written after the last, each change putting it off: a reader who opened a
  // pane and went straight on working found it closed when the page was loaded again.
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Kept in the middle");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page.getByRole("status")).toHaveText(READY);
  const bar = page.getByRole("toolbar", { name: "Script: its panes and its controls" });
  const project = bar.getByRole("button", { name: "Outline", exact: true });
  await expect(project).toHaveAttribute("aria-pressed", "false");
  await press(project);
  // A second of changes, each well within a fifth of a second of the one before: the pane's
  // edge moved by the keyboard, a step at a time.
  const edge = page.getByRole("separator", { name: "The width of the left pane" });
  await edge.focus();
  for (let step = 0; step < 16; step += 1) {
    await page.keyboard.press(step % 2 === 0 ? "ArrowRight" : "ArrowLeft");
    await page.waitForTimeout(60);
  }
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(project).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("complementary", { name: "Script: the left pane" }).getByRole("region", {
      name: "Outline",
    }),
  ).toBeVisible();
});

test("a change of the view made as the page is left is kept: the page loaded again at once shows it", async ({
  page,
  press,
}) => {
  // The view state is written to the project a fifth of a second after a change, and a page
  // being left cannot be relied on to finish that writing. So as the page is left the view
  // state is noted in the browser's own record, written at once, and taken up at the next
  // opening (`src/app/left.ts`).
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Left at once");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page.getByRole("status")).toHaveText(READY);
  // The project is opened, which the engine being ready does not say: this test is of a page
  // left, and the two after it are of a pane pressed while the project is still being read.
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeEnabled();
  const bar = page.getByRole("toolbar", { name: "Script: its panes and its controls" });
  const notes = bar.getByRole("button", { name: "Margin", exact: true });
  const project = bar.getByRole("button", { name: "Outline", exact: true });
  await expect(notes).toHaveAttribute("aria-pressed", "true");
  // Closed, and the page loaded again in the same breath: closed.
  await press(notes);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(notes).toHaveAttribute("aria-pressed", "false");
  // Opened again with another pane, closed and opened in quick turns, the last of them as the
  // page is left: what stands is what the reader left, not a moment on the way.
  await press(project);
  await press(notes);
  await press(notes);
  await press(notes);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(notes).toHaveAttribute("aria-pressed", "true");
  await expect(project).toHaveAttribute("aria-pressed", "true");
  // And it is written to the project itself, not left in the browser's record alone.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        try {
          let folder = await navigator.storage.getDirectory();
          for (const part of ["projects", "left-at-once", ".zemp"]) {
            folder = await folder.getDirectoryHandle(part);
          }
          const text = await (await (await folder.getFileHandle("views.json")).getFile()).text();
          const script = (JSON.parse(text) as { panes: { script: Record<string, boolean> } }).panes
            .script;
          return `${script["notes"]} ${script["outline"]}`;
        } catch {
          return "not written";
        }
      }),
    )
    .toBe("true true");
});

// The engine may be ready, and the bars there to press, while the project is still being read
// (release 0.4.1, step 22). On a slow machine a pane pressed in that moment showed the press and
// was then put back as the project kept it, or was forgotten where the page was left at once:
// seen as the test above failing once in WebKit on GitHub's machine (24 December 2026). These
// two make the moment last: the page keeps back one reading of the project's files, the one
// named in the browser's record of the tab, until the test lets it go.
interface Held {
  asked: string[];
  waiting: (() => void)[];
}

/** Keep back the reading of the file named `zemp-test-hold`, from its second asking on. */
async function holdReads(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const real = FileSystemDirectoryHandle.prototype.getFileHandle;
    const held = window as unknown as Held;
    held.asked = [];
    held.waiting = [];
    FileSystemDirectoryHandle.prototype.getFileHandle = async function (name, options) {
      held.asked.push(name);
      const second = held.asked.filter((one) => one === name).length > 1;
      if (name === sessionStorage.getItem("zemp-test-hold") && options?.create !== true && second) {
        await new Promise<void>((go) => held.waiting.push(go));
      }
      return real.call(this, name, options);
    };
  });
}

/** A project made and opened, then the page loaded again with the reading of `file` kept back. */
async function reopenedHeld(
  page: Page,
  press: (target: Locator) => Promise<void>,
  name: string,
  file: string,
): Promise<Locator> {
  await holdReads(page);
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill(name);
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeEnabled();
  const notes = page
    .getByRole("toolbar", { name: "Script: its panes and its controls" })
    .getByRole("button", { name: "Margin", exact: true });
  await expect(notes).toHaveAttribute("aria-pressed", "true");
  await page.evaluate((held) => sessionStorage.setItem("zemp-test-hold", held), file);
  await page.reload();
  // The engine is ready and the bar is there, and the project is not yet opened.
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect.poll(() => page.evaluate(() => (window as unknown as Held).waiting.length)).toBe(1);
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeDisabled();
  await expect(notes).toHaveAttribute("aria-pressed", "true");
  return notes;
}

test("a pane closed before the project's kept view is read stays closed, and is kept so", async ({
  page,
  press,
}) => {
  // The project's own file is asked for a second time as its view is about to be read.
  const notes = await reopenedHeld(page, press, "Pressed early", "zeff.toml");
  await press(notes);
  await expect(notes).toHaveAttribute("aria-pressed", "false");
  await page.evaluate(() => {
    sessionStorage.removeItem("zemp-test-hold");
    for (const go of (window as unknown as Held).waiting.splice(0)) go();
  });
  // The view is read, and the project opened: the pane is as the reader set it.
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeEnabled();
  await expect(notes).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("saving")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeEnabled();
  await expect(notes).toHaveAttribute("aria-pressed", "false");
});

test("a pane closed while the project's script is still being read, and the page left at once, is kept", async ({
  page,
  press,
}) => {
  // The script is asked for a second time once the view is read, to be shown.
  const notes = await reopenedHeld(page, press, "Left early", "main.zeff");
  await press(notes);
  await expect(notes).toHaveAttribute("aria-pressed", "false");
  // The reading is never let go: the page is left with the project still being opened.
  await page.evaluate(() => sessionStorage.removeItem("zemp-test-hold"));
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeEnabled();
  await expect(notes).toHaveAttribute("aria-pressed", "false");
});

// Release 0.5, step 29: every change of the view made in that moment, not a pane's press
// alone. Before the project's kept view is read the reader closes the notes, opens Outline
// and drags its edge, opens Help beside the script, and has the files listed as a
// tree. (That is all the screen offers in that moment: the left pane's is the one edge
// drawn before the script is. Help's topics and their folds, which the plan names, left the
// view at step 12 of this release; a folder's fold is tested with the other kinds under
// `src/app/early.test.ts`, no folder being on the screen before the reading.)
const LEFT_EDGE = "The width of the left pane";

/** Returns the width the left pane was dragged to. */
async function changedEarly(
  page: Page,
  press: (target: Locator) => Promise<void>,
  notes: Locator,
): Promise<string> {
  const bar = page.getByRole("toolbar", { name: "Script: its panes and its controls" });
  await press(notes);
  await expect(notes).toHaveAttribute("aria-pressed", "false");
  await press(bar.getByRole("button", { name: "Outline", exact: true }));
  const edge = page.getByRole("separator", { name: LEFT_EDGE });
  await expect(edge).toHaveAttribute("aria-valuenow", "268");
  await edge.focus();
  for (let step = 0; step < 3; step++) await page.keyboard.press("ArrowRight");
  await expect(edge).not.toHaveAttribute("aria-valuenow", "268");
  const width = (await edge.getAttribute("aria-valuenow")) ?? "";
  expect(Number(width)).toBeGreaterThan(268);
  await press(bar.getByRole("button", { name: "Help", exact: true }));
  await expect(bar.getByRole("button", { name: "Help", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("ControlOrMeta+o");
  const files = page.getByTestId("files");
  // The files are listed the latest first in a project that has not said otherwise.
  await expect(files.getByRole("button", { name: "Latest first" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await press(files.getByRole("button", { name: "Tree" }));
  await expect(files.getByRole("button", { name: "Tree" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(files).toHaveCount(0);
  return width;
}

/** The view as `changedEarly` left it: on the screen, and in the project's own file. */
async function standsChanged(
  page: Page,
  notes: Locator,
  folder: string,
  width: string,
): Promise<void> {
  const bar = page.getByRole("toolbar", { name: "Script: its panes and its controls" });
  await expect(notes).toHaveAttribute("aria-pressed", "false");
  await expect(bar.getByRole("button", { name: "Outline", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("separator", { name: LEFT_EDGE })).toHaveAttribute(
    "aria-valuenow",
    width,
  );
  await expect(page.getByTestId("help-beside")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+o");
  const files = page.getByTestId("files");
  await expect(files.getByRole("button", { name: "Tree" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(files).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(async (name) => {
        try {
          let at = await navigator.storage.getDirectory();
          for (const part of ["projects", name, ".zemp"]) at = await at.getDirectoryHandle(part);
          const text = await (await (await at.getFileHandle("views.json")).getFile()).text();
          const views = JSON.parse(text) as {
            panes: { script: Record<string, boolean> };
            left: { width: number };
            files: string;
          };
          const script = views.panes.script;
          return `${script["notes"]} ${script["outline"]} ${script["help"]} ${views.left.width} ${views.files}`;
        } catch {
          return "not written";
        }
      }, folder),
    )
    .toBe(`false true true ${width} tree`);
}

test("a pane, a width and a listing changed before the project's kept view is read all stand, and are kept", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const notes = await reopenedHeld(page, press, "Changed early", "zeff.toml");
  const width = await changedEarly(page, press, notes);
  await page.evaluate(() => {
    sessionStorage.removeItem("zemp-test-hold");
    for (const go of (window as unknown as Held).waiting.splice(0)) go();
  });
  // The view is read, and the project opened: each change is as the reader made it.
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeEnabled();
  await standsChanged(page, notes, "changed-early", width);
  await expect(page.getByText("saving")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeEnabled();
  await standsChanged(page, notes, "changed-early", width);
});

test("a pane, a width and a listing changed and the page left, all before the project's kept view is read, are kept", async ({
  page,
  press,
}) => {
  // The first of the two cases the notes of 0.4.1 left. The reading is never let go: the
  // page is left with the kept view unread, so there is no view to note, only the changes.
  await page.setViewportSize({ width: 1280, height: 800 });
  const notes = await reopenedHeld(page, press, "Gone early", "zeff.toml");
  const width = await changedEarly(page, press, notes);
  await page.evaluate(() => sessionStorage.removeItem("zemp-test-hold"));
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeEnabled();
  await standsChanged(page, notes, "gone-early", width);
  // The note was taken up once: the browser's record keeps none of it.
  expect(await page.evaluate(() => localStorage.getItem("zemp-views-early") ?? "{}")).toBe("{}");
});

test("changes made on two pages in a row, each left before the kept view is read, are all kept", async ({
  page,
  press,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const notes = await reopenedHeld(page, press, "Twice early", "zeff.toml");
  await press(notes);
  await expect(notes).toHaveAttribute("aria-pressed", "false");
  // Left with the reading still kept back, and the next page's reading kept back too.
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect.poll(() => page.evaluate(() => (window as unknown as Held).waiting.length)).toBe(1);
  // This page shows the usual view, the notes open: it has read nothing of the project yet.
  await expect(notes).toHaveAttribute("aria-pressed", "true");
  const bar = page.getByRole("toolbar", { name: "Script: its panes and its controls" });
  await press(bar.getByRole("button", { name: "Outline", exact: true }));
  await expect(bar.getByRole("button", { name: "Outline", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.evaluate(() => sessionStorage.removeItem("zemp-test-hold"));
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeEnabled();
  await expect(notes).toHaveAttribute("aria-pressed", "false");
  await expect(bar.getByRole("button", { name: "Outline", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("Help beside the script is open, at the width it was given, after the page is loaded again, and closed where it was closed", async ({
  page,
  press,
}) => {
  // Release 0.5, step 13 (open decision #387, point 3): its state and its width are kept for
  // each project.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Help beside");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, "let w = dataset(wages)\nlet m = w.reg(wage ~ educ, se: robust)\n");
  const column = page.getByTestId("help-beside");
  const edge = page.getByRole("separator", { name: "The width of Help beside the script" });
  const wide = async () => Math.round((await column.boundingBox())?.width ?? 0);
  await cursorTo(page, 2);
  for (let at = 0; at < 11; at++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("F1");
  await expect(column.getByTestId("beside-name")).toHaveText("reg");
  expect(await wide()).toBe(450);
  await edge.focus();
  for (let step = 0; step < 3; step++) await page.keyboard.press("ArrowLeft");
  await expect.poll(wide).toBe(498);
  await expect(page.getByText("saving")).toHaveCount(0);
  // Loaded again: open, 498 pixels wide, and on what the cursor is on when it is put there.
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(column).toBeVisible();
  expect(await wide()).toBe(498);
  await expect(edge).toHaveAttribute("aria-valuenow", "498");
  await cursorTo(page, 2);
  for (let at = 0; at < 11; at++) await page.keyboard.press("ArrowRight");
  await expect(column.getByTestId("beside-name")).toHaveText("reg");
  await expect(column.getByTestId("beside-yours")).toHaveText(["yours: robust"]);
  // Closed, it is closed after the next loading, and opens at the width it had.
  await page.keyboard.press("F1");
  await expect(column).toHaveCount(0);
  await expect(page.getByText("saving")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeEnabled();
  await expect(column).toHaveCount(0);
  await cursorTo(page, 2);
  await page.keyboard.press("F1");
  await expect(column).toBeVisible();
  expect(await wide()).toBe(498);
  // Another project has its own: closed, and 450 pixels wide when it is opened.
  await press(page.getByRole("button", { name: "All projects" }));
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Another");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeEnabled();
  await expect(column).toHaveCount(0);
  await cursorTo(page, 1);
  await page.keyboard.press("F1");
  await expect(column).toBeVisible();
  expect(await wide()).toBe(450);
});

test("a start opens on the Script place, and Help then on its front with the pages read lately; within a visit Help is as it was left", async ({
  page,
  press,
}) => {
  // Release 0.2.4, step 11 (open decision #220, item 8). Until 0.2.4 a project opened on the
  // place it was left on. From release 0.5, step 12 (open decision #387), Help has no Topics
  // pane, whose sections a start closed: what a project keeps of Help is the pages read lately.
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Help kept");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page).toHaveURL(/#\/p\/help-kept$/);
  await expect(page.getByRole("status")).toHaveText(READY);
  const places = page.getByRole("navigation", { name: "Places" });
  const on = (name: string) => places.getByRole("button", { name, exact: true });
  const title = page.getByTestId("help-title");
  const lately = page.getByTestId("help-lately").getByRole("button");
  const field = page.getByRole("combobox", { name: /^Search Help/ });

  // The first click on Help: its front, with nothing read yet.
  await press(on("Help"));
  await expect(page.getByTestId("help-reference")).toBeVisible();
  await expect(title).toHaveCount(0);
  await expect(lately).toHaveCount(0);
  // The reader reads a page.
  await field.fill("Z0101");
  await field.press("Enter");
  await expect(title).toHaveText("Z0101");
  // Within the visit Help returns to the page being read.
  await press(on("Script"));
  await press(on("Help"));
  await expect(title).toHaveText("Z0101");
  await page.waitForTimeout(1500);

  // A start, with the project left on Help: the Script place; Help, clicked, is on its front
  // again, which lists the page read.
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(on("Script")).toHaveAttribute("aria-current", "page");
  await expect.poll(() => scriptText(page)).toBe("// Help kept\n");
  await press(on("Help"));
  await expect(page.getByTestId("help-reference")).toBeVisible();
  await expect(title).toHaveCount(0);
  await expect(lately).toHaveText(["Z0101"]);

  // Left on Data, it opens on Script too.
  await press(on("Data"));
  await expect(on("Data")).toHaveAttribute("aria-current", "page");
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(on("Script")).toHaveAttribute("aria-current", "page");

  // The project as Zemp Lite 0.2.2 left it, on Help, the left pane of Help called Outline and
  // closed: it opens on Script, and what the file says of a pane of Help is passed over, Help
  // having none.
  await press(page.getByRole("button", { name: "All projects" }));
  await expect(page).toHaveURL(/\/#?$/);
  await page.waitForTimeout(1000);
  await page.evaluate(async () => {
    let folder = await navigator.storage.getDirectory();
    for (const part of ["projects", "help-kept", ".zemp"]) {
      folder = await folder.getDirectoryHandle(part);
    }
    const file = await (
      await folder.getFileHandle("views.json", { create: true })
    ).createWritable();
    await file.write(
      JSON.stringify({
        version: 3,
        panes: { help: { outline: false, related: true } },
        tabs: ["file:scripts/main.zeff", "view:help"],
        active: "view:help",
      }),
    );
    await file.close();
  });
  await press(projectButton(page, "Help kept"));
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(on("Script")).toHaveAttribute("aria-current", "page");
  await press(on("Help"));
  await expect(page.getByTestId("help-reference")).toBeVisible();
  const row = page.getByRole("toolbar", { name: "Help: its panes and its controls" });
  await expect(row.getByRole("button", { name: "Topics", exact: true })).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "Help: the left pane" })).toHaveCount(0);
  // That file named no page read: the front lists none.
  await expect(lately).toHaveCount(0);
});

test("a project made while the app stood at /app/ is opened by the address it had there", async ({
  page,
  press,
}) => {
  // Release 0.2.5, step 2 (open decision #225, item 2). The browser's private file system is
  // the origin's, so a project made in 0.2.4 at `/app/` is the same project at the root; and
  // `/app/`, given a project after its `#` as addresses were written in 0.2.4, goes on to it.
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill("Kept from before");
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page).toHaveURL(/\/#\/p\/kept-from-before$/);
  await expect.poll(() => scriptText(page)).toBe("// Kept from before\n");
  await write(page, '// Kept from before\nprint("still here")\n');
  await expect(page.getByText("saving")).toHaveCount(0);

  await page.goto("about:blank");
  await page.goto("/app/#/p/kept-from-before");
  await expect(page).toHaveURL(/\/#\/p\/kept-from-before$/);
  expect(new URL(page.url()).pathname).toBe("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kept from before");
  await expect.poll(() => scriptText(page)).toBe('// Kept from before\nprint("still here")\n');
  // Back leaves the app: the address of `/app/` was replaced, not left behind to go on again.
  await page.goBack();
  expect(page.url()).toBe("about:blank");
});

// The Paper place (release 0.3, step 12). It is held here and not in `paper.spec.ts`, because
// in WebKit every test that keeps a profile shares one storage, and they run one after another
// in this file alone.
test("a paper is saved as it is typed and found again: after Close, and after the page is loaded again, with the place's panes", async ({
  page,
  press,
}) => {
  const places = page.getByRole("navigation", { name: "Places" });
  const bar = page.getByRole("toolbar", { name: "Paper: its panes and its controls" });
  const project = page
    .getByRole("complementary", { name: "Paper: the left pane" })
    .getByRole("region", { name: "Outline" });
  const none = page.getByRole("region", { name: "No paper is open" });
  const source = page.getByRole("textbox", { name: "The paper's source" });
  const thePage = page.getByRole("region", { name: "The page" });
  const sourceText = async () =>
    (
      await source.locator(".cm-line").evaluateAll((lines) => lines.map((line) => line.textContent))
    ).join("\n");
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places.getByRole("button", { name: "Paper" }));
  await beginPaper(page, press);
  await page.getByRole("textbox", { name: "The new paper's name" }).press("Enter");
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper.typ");
  await source.focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText("The mean wage was 27.37.\n");
  await expect(page.getByTestId("shown-file")).toHaveText("paper.typ saved");
  // Closed, the paper is listed among the papers of the project, and opens as it was left.
  await paperChoose(page, press, "Paper", "Close paper");
  await expect(none).toContainText("1 paper. Press its row to open it.");
  await expect(page.getByTestId("shown-file")).toHaveCount(0);
  await press(none.getByRole("button", { name: "paper/paper.typ" }));
  await expect.poll(sourceText).toContain("The mean wage was 27.37.");
  // The panes as the reader leaves them, and the size of the page: Outline open, the page
  // a size larger and then closed.
  await press(bar.getByRole("button", { name: "Outline", exact: true }));
  await expect(page.getByTestId("paper-typst")).toHaveText(/set in \d+ ms$/, { timeout: 60_000 });
  await press(thePage.getByRole("button", { name: "Larger page" }));
  const size = await page.getByTestId("paper-size").textContent();
  await paperChoose(page, press, "View", "The page");
  await expect(thePage).toHaveCount(0);
  await expect(project).toBeVisible();

  // The page loaded again: a start opens on the script, and Paper is as it was left.
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(places.getByRole("button", { name: "Script" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await press(places.getByRole("button", { name: "Paper" }));
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper.typ");
  await expect.poll(sourceText).toContain("The mean wage was 27.37.");
  await expect(thePage).toHaveCount(0);
  await expect(project).toBeVisible();
  // The page's pane opened again: Typst is fetched for this visit, as for the first, and the
  // page is drawn at the size it was left at.
  await paperChoose(page, press, "View", "The page");
  await expect(page.getByTestId("paper-typst")).toHaveText(/set in \d+ ms$/, { timeout: 60_000 });
  await expect(page.getByTestId("paper-size")).toHaveText(size ?? "");
  await expect(thePage.getByRole("button", { name: "Fit width" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  // The paper's settings file (release 0.4, step 20): typed in, it is saved as the paper is;
  // and the page loaded again, the settings are the source shown, as they were left, and the
  // paper is set from them.
  const settings = page.getByRole("textbox", { name: "The paper's settings" });
  await paperChoose(page, press, "Paper", "Settings");
  await settings.focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("title: Kept with the project\npaper: us-letter\n");
  await expect(page.getByTestId("shown-file")).toHaveText("paper.yml saved");
  const shape = async () => {
    const box = (await page.getByTestId("paper-page").first().boundingBox())!;
    return box.height / box.width;
  };
  await expect.poll(shape).toBeCloseTo(792 / 612, 2);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places.getByRole("button", { name: "Paper" }));
  await expect(settings).toBeVisible();
  expect(await paperTicked(page, press, "Paper", "Settings")).toBe(true);
  await expect
    .poll(async () =>
      (
        await settings
          .locator(".cm-line")
          .evaluateAll((lines) => lines.map((line) => line.textContent))
      ).join("\n"),
    )
    .toBe("title: Kept with the project\npaper: us-letter\n");
  await expect(page.getByTestId("paper-typst")).toHaveText(/set in \d+ ms$/, { timeout: 60_000 });
  expect(await shape()).toBeCloseTo(792 / 612, 2);
});

// The stale mark (release 0.3, step 15b): which script wrote which file is kept with the
// project, so a table whose script changed is still said to be stale after the page is loaded
// again. (Held here for the reason given above the test of a paper found again.)
test("which script wrote a paper's table is kept with the project: its stale mark is there after the page is loaded again", async ({
  page,
  press,
}) => {
  test.slow();
  const places = page.getByRole("navigation", { name: "Places" });
  const stale = page.getByTestId("paper-stale");
  const script = (terms: string) =>
    `let w = dataset(wages).where(year == 2019)\nlet m = w.reg(wage ~ ${terms}, se: robust)\nreport([m]).export("output/fit.typ")\n`;
  await page.goto("/");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await write(page, script("educ"));
  await expect(page.getByText("saving")).toHaveCount(0);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
  // A paper that sets the table; then the script changed, and not run.
  await press(places.getByRole("button", { name: "Paper" }));
  await beginPaper(page, press);
  await page.getByRole("textbox", { name: "The new paper's name" }).press("Enter");
  await expect(paperMenu(page, "Paper")).toHaveAttribute("data-paper", "paper/paper.typ");
  const source = page.getByRole("textbox", { name: "The paper's source" });
  await source.focus();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.insertText('#include "../output/fit.typ"\n');
  await expect(page.getByTestId("shown-file")).toHaveText("paper.typ saved");
  await expect(page.getByTestId("paper-pages")).toHaveText("1 page", { timeout: 60_000 });
  await expect(stale).toHaveCount(0);
  await press(places.getByRole("button", { name: "Script" }));
  await write(page, script("educ + exper"));
  await expect(page.getByText("saving")).toHaveCount(0);

  // The page loaded again: Paper says the table is stale, though nothing has run in this visit.
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places.getByRole("button", { name: "Paper" }));
  await expect(stale).toHaveText(
    [
      "output/fit.typ is stale: scripts/main.zeff has changed since it wrote it. Run that script to write it again.",
    ],
    { timeout: 60_000 },
  );
  // Run, in Paper, by its keys (the place has no Run button from release 0.4.1, step 14): the
  // table is written again, and the mark is gone; and it stays gone.
  await page.keyboard.press("ControlOrMeta+Shift+Enter");
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 30_000 });
  await expect(stale).toHaveCount(0, { timeout: 30_000 });
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await press(places.getByRole("button", { name: "Paper" }));
  await expect(page.getByTestId("paper-pages")).toHaveText("1 page", { timeout: 60_000 });
  await expect(stale).toHaveCount(0);
});

// The engine's records of runs, kept between visits (release 0.5, step 24). A run of a whole
// script leaves its record in the project the browser stores, `.zeff/runs/<run>/run.json`
// with what its statements printed beside it; a statement run alone leaves none; the page
// loaded again, the record is there as it was written, and the engine has been given it
// back; Settings says the room the records take, and **Clear past runs** removes them and
// no file of the reader's.
type Press = (target: Locator) => Promise<void>;
const RUN = /^\.zeff\/runs\/(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}(?:-\d+)?)\/(run|output)\.json$/;

const settings = (page: Page) => page.getByRole("region", { name: "Settings", exact: true });
const gear = (page: Page) =>
  page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Settings" });
const pastRuns = (page: Page) => settings(page).getByTestId("settings-past-runs");
const clearRuns = (page: Page) => settings(page).getByRole("button", { name: "Clear past runs" });

/** A new project of the given name, opened: its folder is the name in small letters, with hyphens. */
async function made(page: Page, press: Press, name: string): Promise<void> {
  await page.goto("/");
  await press(page.getByRole("button", { name: "New project" }));
  await page.getByLabel("The name of the new project").fill(name);
  await press(page.getByRole("button", { name: "Create" }));
  await expect(page.getByRole("status")).toHaveText(READY);
}

/** The number of the window's last run, as the foot says it: 0 before the first. */
async function footRun(page: Page): Promise<number> {
  const said = (await page.getByTestId("foot-run").textContent()) ?? "";
  return Number(/\b[Rr]un (\d+)/.exec(said)?.[1] ?? 0);
}

/** Wait for the run after `before` to have ended: the foot names it, and the bar says how it went. */
async function ended(page: Page, before: number): Promise<void> {
  await expect(page.getByTestId("foot-run")).toHaveText(new RegExp(`^\\s*Run ${before + 1}\\b`), {
    timeout: 45_000,
  });
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 45_000 });
}

async function runWhole(page: Page, press: Press): Promise<void> {
  const before = await footRun(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await ended(page, before);
}

/** The files of the engine's own folder the project keeps, by path, in base 64; and the others. */
async function kept(
  page: Page,
  folder: string,
): Promise<{ own: Record<string, string>; reader: string[] }> {
  const held = await heldIn(page, folder, true);
  const own: Record<string, string> = {};
  const reader: string[] = [];
  for (const [path, bytes] of Object.entries(held)) {
    if (path.startsWith(".zeff/")) own[path] = bytes;
    else reader.push(path);
  }
  return { own, reader: reader.sort() };
}

const textOf = (base64: string) => Buffer.from(base64, "base64").toString("utf8");

/**
 * Wait until the project keeps `count` files of runs: a record is written into the project
 * after its run has ended, and the foot names the run before that.
 */
async function keeps(page: Page, folder: string, count: number): Promise<void> {
  await expect
    .poll(
      async () =>
        Object.keys((await kept(page, folder)).own).filter((path) => RUN.test(path)).length,
    )
    .toBe(count);
}

test("a whole run leaves its record in the project, and it is there when the page is loaded again", async ({
  page,
  press,
}) => {
  await made(page, press, "Runs kept");
  await write(page, 'let two = 1 + 1\nprint(two)\nwarn("kept between visits")\n');
  expect((await kept(page, "runs-kept")).own).toEqual({});

  // A statement run alone is no run of the script: it leaves no record.
  await cursorTo(page, 1);
  const before = await footRun(page);
  await page.keyboard.press("ControlOrMeta+Enter");
  await ended(page, before);
  expect((await kept(page, "runs-kept")).own).toEqual({});

  // The whole script: its record, and what its statements printed.
  await runWhole(page, press);
  await keeps(page, "runs-kept", 2);
  const first = await kept(page, "runs-kept");
  const paths = Object.keys(first.own).sort();
  const name = RUN.exec(paths[0]!)?.[1] ?? "(no run)";
  expect(paths).toEqual([`.zeff/runs/${name}/output.json`, `.zeff/runs/${name}/run.json`]);
  const record = JSON.parse(textOf(first.own[`.zeff/runs/${name}/run.json`]!)) as {
    zeff_run: number;
    id: string;
    script: string;
    exit_code: number;
    on: string;
    at: string;
    engine: { version: string; target: string };
    messages: { message: string }[];
  };
  expect(record).toMatchObject({
    zeff_run: 1,
    id: name,
    script: "scripts/main.zeff",
    exit_code: 0,
    engine: { version: "0.11.0", target: "web" },
  });
  // Named by the day and the time of this device's clock.
  expect(`${record.on}T${record.at.replace(/:/g, "-")}`).toBe(name.slice(0, 19));
  expect(record.messages.map((one) => one.message)).toEqual(["kept between visits"]);
  const output = JSON.parse(textOf(first.own[`.zeff/runs/${name}/output.json`]!)) as {
    run: string;
    statements: { stdout: string }[];
  };
  expect(output.run).toBe(name);
  expect(output.statements.map((one) => one.stdout)).toEqual(["", "2\n", ""]);

  // The page loaded again: the record is what was written, to the byte.
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  expect((await kept(page, "runs-kept")).own).toEqual(first.own);

  // Past runs lists it before anything is run in this visit (step 25): the engine is given
  // the project's records for the list, and reads the run as its own.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("past runs");
  await page.keyboard.press("Enter");
  const past = page.getByRole("dialog", { name: "Past runs" });
  await expect(past.getByTestId("past-list").getByRole("button")).toHaveCount(1);
  await expect(past.getByTestId("past-list").locator(".went")).toHaveText(
    "3 statements, 1 warning",
  );
  await press(past.getByRole("button", { name: "Its record", exact: true }));
  await expect(past.getByTestId("past-text")).toContainText(`run ${name} of scripts/main.zeff`);
  await expect(past.getByTestId("past-text")).toContainText(
    "warning at line 3: kept between visits",
  );
  await press(past.getByRole("button", { name: "Close", exact: true }));
  await expect(past).toHaveCount(0);

  // The engine was given it back: the next run of the script lets go what the first
  // printed, which it could not had it not known the first run. The first's record stays.
  await runWhole(page, press);
  await keeps(page, "runs-kept", 3);
  const second = await kept(page, "runs-kept");
  const now = Object.keys(second.own).sort();
  expect(second.own[`.zeff/runs/${name}/run.json`]).toBe(first.own[`.zeff/runs/${name}/run.json`]);
  expect(second.own[`.zeff/runs/${name}/output.json`]).toBeUndefined();
  const later = now.map((path) => RUN.exec(path)?.[1]).find((one) => one !== name);
  expect(now).toEqual(
    [
      `.zeff/runs/${name}/run.json`,
      `.zeff/runs/${later}/output.json`,
      `.zeff/runs/${later}/run.json`,
    ].sort(),
  );
  // No file of the reader's came or went with them, and the window of the project's files
  // shows the reader's folders and not the engine's own.
  expect(second.reader).toEqual(first.reader);
  const tree = await openFiles(page, press);
  await expect(tree.getByRole("button", { name: "scripts", exact: true })).toBeVisible();
  await expect(tree.getByRole("button", { name: /^\.zeff/ })).toHaveCount(0);
  await closeFiles(page, press);
});

/** The label of a block laid out from the record of an earlier run: when that run began. */
const RAN_AT = /^ran \d{1,2} [A-Z][a-z]+ at \d\d:\d\d:\d\d$/;
const OPENED = 'let two = 1 + 1\nprint(two)\nwarn("take care")\nprint(two + 1)\n';

/** The header of each block on the page, by the line it stands under: its words in one line. */
async function blockHeads(page: Page): Promise<Record<string, string>> {
  return page.getByTestId("block").evaluateAll((blocks) =>
    Object.fromEntries(
      blocks.map((block) => [
        block.getAttribute("data-line") ?? "",
        [...(block.querySelector("header")?.querySelectorAll("span, b") ?? [])]
          .map((part) => (part.textContent ?? "").trim())
          .filter((part) => part !== "")
          .join(" | "),
      ]),
    ),
  );
}

test("a project run, closed and opened shows the script's last output under its statements, each block said to be of that run, and runs nothing", async ({
  page,
  press,
}) => {
  // Release 0.5, step 26 (open decision #179, option A).
  await made(page, press, "Opened again");
  await write(page, OPENED);
  await runWhole(page, press);
  await keeps(page, "opened-again", 2);
  // The two prints are unfolded under their statements; the warning stands on its line.
  await expect(page.getByTestId("block")).toHaveCount(2);
  // A block of a run of this visit has no such label.
  await expect(page.getByTestId("ran-at")).toHaveCount(0);

  // The page loaded again: the output is there, and nothing has run.
  await page.reload();
  await expect(page.getByTestId("ran-at")).toHaveCount(2);
  for (const label of await page.getByTestId("ran-at").all()) {
    await expect(label).toHaveText(RAN_AT);
  }
  expect(await printed(page)).toBe("2\n3\n");
  await expect(page.getByTestId("block").filter({ hasText: /stale|edited, not run/ })).toHaveCount(
    0,
  );
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "earlier");
  await expect(page.getByTestId("foot-run")).toHaveText(
    /^\s*Last run on \d{1,2} [A-Z][a-z]+ at \d\d:\d\d:\d\d, shown from its record\s*$/,
  );
  // The label is the day and the time of the run's record.
  const first = await kept(page, "opened-again");
  const name = RUN.exec(Object.keys(first.own).sort()[0]!)?.[1] ?? "(no run)";
  const time = name.slice(11, 19).replace(/-/g, ":");
  await expect(page.getByTestId("ran-at").first()).toContainText(`at ${time}`);
  // No record was added by opening: no run was made.
  expect(Object.keys(first.own).filter((path) => RUN.test(path))).toHaveLength(2);

  // Closed and opened from the projects screen: the same.
  await page.goto("/");
  await press(projectButton(page, "Opened again"));
  await expect(page.getByTestId("ran-at")).toHaveCount(2);
  expect(await printed(page)).toBe("2\n3\n");
  await expect(page.getByRole("status")).toHaveText(READY);

  // What that run said stands on the script's lines, as its output stands under them: the
  // warning on its line, amber, and counted at the foot.
  const link = page.locator('[data-testid="show-warning"][data-line="3"]');
  await expect(link).toHaveText("Show warning");
  await press(link);
  await expect(
    page.locator('[data-testid="warning-block"][data-line="3"]').getByTestId("error-message"),
  ).toHaveText("warning take care");
  await expect(page.getByTestId("foot-count")).toHaveText("1 warning ›");
  // An output folded is folded as any other.
  const second = page.getByTestId("block").and(page.locator('[data-line="2"]'));
  await press(second.getByRole("button", { name: "Fold", exact: true }));
  await expect(page.getByTestId("ran-at")).toHaveCount(1);
  await press(page.getByRole("button", { name: "Unfold all", exact: true }));
  await expect(page.getByTestId("ran-at")).toHaveCount(2);

  // An export of the script with its output wants a run of this visit, and says so.
  await press(page.getByRole("button", { name: "Export ▾" }));
  await press(page.getByRole("menuitem", { name: "Script with output, as HTML" }));
  const asking = page.getByRole("group", { name: "Export script with output" });
  await expect(asking).toContainText(
    "scripts/main.zeff has not been run in this visit, so its output is not here to set.",
  );
  await press(asking.getByRole("button", { name: "Cancel", exact: true }));
  await expect(asking).toHaveCount(0);

  // Output: clear takes it off the page. The record stays, so the next visit has it again.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Type a command" }).fill("Output: clear");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("block")).toHaveCount(0);
  await expect(page.getByTestId("foot-run")).toHaveText("Not run yet");
  await page.reload();
  await expect(page.getByTestId("ran-at")).toHaveCount(2);

  // A statement run alone is a run of this visit: the page shows what it made, and what
  // the earlier visit left is gone from it.
  await cursorTo(page, 4);
  const alone = await footRun(page);
  await page.keyboard.press("ControlOrMeta+Enter");
  await ended(page, alone);
  await expect(page.getByTestId("ran-at")).toHaveCount(0);
  expect(await printed(page)).toBe("3\n");

  // A run of the whole script: its blocks are this run's, with no such label.
  await runWhole(page, press);
  await expect(page.getByTestId("block")).toHaveCount(2);
  await expect(page.getByTestId("ran-at")).toHaveCount(0);
  await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "in sync");
});

test("a script edited before the project was closed opens with its last output marked: the statement edited, and every result below it stale", async ({
  page,
  press,
}) => {
  await made(page, press, "Edited then closed");
  await write(page, OPENED);
  await runWhole(page, press);
  await keeps(page, "edited-then-closed", 2);
  // The second statement is edited after the run, and the project is left so.
  const edited = OPENED.replace("print(two)\n", "print(two + 10)\n");
  await write(page, edited);
  await expect.poll(() => scriptText(page)).toBe(edited);
  await expect(page.getByText("saving")).toHaveCount(0);
  await expect
    .poll(async () =>
      textOf((await heldIn(page, "edited-then-closed", true))["scripts/main.zeff"]!),
    )
    .toBe(edited);

  await page.reload();
  await expect(page.getByTestId("ran-at")).toHaveCount(2);
  expect(await scriptText(page)).toBe(edited);
  // Each block keeps its last value, and says how it stands to the script as it is now.
  await expect
    .poll(() => blockHeads(page))
    .toMatchObject({
      "2": expect.stringMatching(/\| ran [^|]+ \| edited, not run$/),
      "4": expect.stringMatching(/\| ran [^|]+ \| stale$/),
    });
  expect(await printed(page)).toBe("2\n3\n");
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByTestId("foot-run")).toHaveAttribute("data-state", "edited");
  await expect(page.getByTestId("foot-run")).toHaveText(
    /^\s*Edited since the run of \d{1,2} [A-Z][a-z]+ at \d\d:\d\d:\d\d, results out of date\s*$/,
  );

  // Run, beside those words, runs the script as it stands: its results are this run's.
  const before = await footRun(page);
  await press(page.getByTestId("foot-rerun"));
  await ended(page, before);
  await expect(page.getByTestId("ran-at")).toHaveCount(0);
  expect(await printed(page)).toBe("12\n3\n");
  await expect(page.getByTestId("block").filter({ hasText: /stale|edited, not run/ })).toHaveCount(
    0,
  );
});

test("a project never run opens with no output, and so does one of which only a statement was run alone", async ({
  page,
  press,
}) => {
  await made(page, press, "Never run");
  await write(page, OPENED);
  await expect.poll(() => scriptText(page)).toBe(OPENED);
  await expect(page.getByText("saving")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect.poll(() => scriptText(page)).toBe(OPENED);
  await expect(page.getByTestId("foot-run")).toHaveText("Not run yet");
  await expect(page.getByTestId("block")).toHaveCount(0);
  await expect(page.getByTestId("ran-at")).toHaveCount(0);

  // A statement run alone is no run of the script and leaves no record: there is no last
  // output of the script to open with.
  await cursorTo(page, 2);
  const before = await footRun(page);
  await page.keyboard.press("ControlOrMeta+Enter");
  await ended(page, before);
  expect(await printed(page)).toBe("2\n");
  expect((await kept(page, "never-run")).own).toEqual({});
  await page.reload();
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect.poll(() => scriptText(page)).toBe(OPENED);
  await expect(page.getByTestId("foot-run")).toHaveText("Not run yet");
  await expect(page.getByTestId("block")).toHaveCount(0);
});

test("Settings says the room the records take, and Clear past runs removes them alone", async ({
  page,
  press,
}) => {
  await made(page, press, "Runs cleared");
  await write(page, "print(1 + 1)\n");
  // Before any run there is none, and nothing to clear.
  await press(gear(page));
  await expect(pastRuns(page)).toHaveText("none");
  await expect(clearRuns(page)).toBeDisabled();
  await expect(clearRuns(page)).toHaveAttribute("title", "There is no past run to clear");
  await expect(settings(page)).toContainText(
    "A project keeps the records of its last 200 runs, up to 10.0 MB, and lets the oldest go first.",
  );

  await page.keyboard.press("ControlOrMeta+1");
  await runWhole(page, press);
  await keeps(page, "runs-cleared", 2);
  await runWhole(page, press);
  await keeps(page, "runs-cleared", 3);
  const before = await kept(page, "runs-cleared");

  await press(gear(page));
  await expect(pastRuns(page)).toHaveText(/^the records of 2 runs in 1 project, \d+ kB$/);
  await expect(clearRuns(page)).toBeEnabled();
  await expect(clearRuns(page)).not.toHaveAttribute("title");
  await press(clearRuns(page));
  await expect(settings(page).getByRole("status").filter({ hasText: "cleared" })).toHaveText(
    "The records of 2 runs were cleared.",
  );
  await expect(pastRuns(page)).toHaveText("none");
  await expect(clearRuns(page)).toBeDisabled();
  const after = await kept(page, "runs-cleared");
  expect(Object.keys(after.own).filter((path) => RUN.test(path))).toEqual([]);
  // Every file of the reader's is where it was.
  expect(after.reader).toEqual(before.reader);

  // The engine has let them go too: the next run is recorded as the project's only one.
  await page.keyboard.press("ControlOrMeta+1");
  await runWhole(page, press);
  await keeps(page, "runs-cleared", 2);
  await press(gear(page));
  await expect(pastRuns(page)).toHaveText(/^the records of 1 run in 1 project, \d+ kB$/);
});
