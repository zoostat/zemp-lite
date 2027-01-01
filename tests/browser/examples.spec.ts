// The example projects on the projects screen and on their own page (release 0.4.1, step 19;
// open decision #433, as amended, points 1 to 3). Under the reader's projects stand five of
// the eight studies, drawn at random when the page is loaded and the same five until it is
// loaded again, each with its question, study, data, licence and size. **Download** fetches a
// study, checks it and keeps it, and makes a project of the reader's own of it; from then on
// its row offers **Open** and **Fresh copy**. **More** opens the page **Example projects**,
// which lists all eight the same way, with a way back. With no network a study not yet in
// the browser says why it cannot be downloaded; one that did not come says why in its row.
//
// The WebKit these tests drive gives a page no private storage, as a private window does: a
// study and its project then last for the life of the page, so no test here loads the page
// again once it has downloaded one. Studies kept across visits are tested with the release's
// keeping (`offline.spec.ts`) and in the unit tests of `src/studies`.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { listOf } from "../../tools/studies-lib.mjs";
import { sizeOf } from "../../src/app/projects-list";
import {
  expect,
  faintText,
  onPage,
  placeOf,
  printed,
  projectButton,
  projectCells,
  projectsOf,
  saidOnPage,
  scriptText,
  smallestText,
  test,
  verdictAsPrinted,
  wholeScript,
  write,
} from "./support";
import { built, Host, releaseFrom } from "./release-host";

const READY = "engine Zeff 0.11.0 ready";
const repository = fileURLToPath(new URL("../../", import.meta.url));
/** A file of a study, as the repository keeps it. */
const kept = (study: string, file: string) =>
  readFileSync(`${repository}examples/studies/${study}/${file}`, "utf8");

type Press = (target: Locator) => Promise<void>;

/** The example projects, on the projects screen or on their page: the heading, the list, what was last said. */
const examples = (page: Page) => page.getByRole("region", { name: "Example projects" });
const rows = (page: Page) => examples(page).locator("tbody tr.study");
const row = (page: Page, study: string) =>
  examples(page).locator(`tbody tr.study[data-study="${study}"]`);
const titles = (page: Page) => rows(page).locator("th b").allTextContents();
const download = (within: Locator) => within.getByRole("button", { name: /^Download / });
const open = (within: Locator) => within.getByRole("button", { name: /^Open / });
const fresh = (within: Locator) => within.getByRole("button", { name: /^Fresh copy of / });
const said = (page: Page) => examples(page).getByTestId("examples-said");
const more = (page: Page) => page.getByRole("button", { name: "More", exact: true });
const back = (page: Page) => page.getByRole("button", { name: "‹ All projects", exact: true });
/** From a project, back to the projects screen, with no page loaded. */
const all = (page: Page) => page.getByRole("button", { name: "All projects", exact: true });

const NO_NETWORK = "There is no network: an example project is downloaded when there is one";

/** The page Example projects, reached by More from the projects screen. */
async function toExamples(page: Page, press: Press): Promise<void> {
  await press(more(page));
  await expect(page).toHaveURL(/#\/examples$/);
  await expect(rows(page)).toHaveCount(8);
}

/**
 * A window tall enough for a study's first script to stand in it whole: the editor draws the
 * lines near the window, and `scriptText` reads the lines drawn.
 */
const TALL = { width: 1280, height: 3200 };

/** The browser's note of which project is the reader's own of each study; `null` where it keeps none. */
const noted = (page: Page) => page.evaluate(() => window.localStorage.getItem("zemp-studies-mine"));

/** Download a study from its row, and wait until it is here. */
async function fetched(page: Page, press: Press, study: string): Promise<void> {
  await press(download(row(page, study)));
  await expect(open(row(page, study))).toBeVisible({ timeout: 30_000 });
}

test("under the reader's projects stand five of the eight studies, each with its question, study, data, licence and size; More lists all eight the same way, and the way back shows the same five", async ({
  page,
  press,
}) => {
  const { list } = await listOf(repository);
  expect(list.length).toBe(8);
  await page.goto("/");
  // Under the projects, over the three links into Help (cards until release 0.4.1, step 20c).
  await expect(examples(page).getByRole("heading", { level: 2 })).toHaveText("Example projects");
  await expect(examples(page).locator("p.about")).toHaveText(
    "Complete studies: the data, the scripts, the figures and tables they write, and a paper. None is in this browser until you download it.",
  );
  const [mine, theirs, cards] = await Promise.all(
    [
      projectsOf(page),
      examples(page),
      page.getByRole("navigation", { name: "Where to begin" }),
    ].map(async (one) => (await one.boundingBox())!),
  );
  expect(theirs!.y).toBeGreaterThanOrEqual(mine!.y + mine!.height);
  expect(cards!.y).toBeGreaterThanOrEqual(theirs!.y + theirs!.height);
  await expect(examples(page).locator("thead th")).toHaveText([
    "Project",
    "Study",
    "Data",
    "Licence",
    "Size",
    "What can be done",
  ]);
  // Five, none twice, in the order of the list; each as the list has it, with Download.
  await expect(rows(page)).toHaveCount(5);
  await expect(download(examples(page))).toHaveCount(5);
  const five = await titles(page);
  expect(new Set(five).size).toBe(5);
  expect(five).toEqual(list.map((one) => one.title).filter((title) => five.includes(title)));
  /** A study's row says what the list says of it, and offers Download and nothing else. */
  const asListed = async (study: (typeof list)[number]) => {
    const one = row(page, study.name);
    await expect(one.locator("th b")).toHaveText(study.title);
    await expect(one.locator("th small")).toHaveText(study.question);
    await expect(one.locator("td")).toHaveText([
      study.study,
      study.data,
      study.licence,
      sizeOf(study.bytes),
      `Download ${study.title}`,
    ]);
    await expect(one.getByRole("button")).toHaveCount(1);
    await expect(download(one)).toBeEnabled();
    await expect(download(one)).toHaveAttribute("data-kind", "form");
  };
  for (const study of list.filter((one) => five.includes(one.title))) await asListed(study);
  // More is a plain button under the five, and says where it leads on resting.
  await expect(more(page)).toHaveAttribute("data-kind", "form");
  await expect(more(page)).toHaveAttribute("title", "All the example projects");
  const lastRow = (await rows(page).last().boundingBox())!;
  expect((await more(page).boundingBox())!.y).toBeGreaterThanOrEqual(lastRow.y + lastRow.height);
  // The page: all eight in the list's order, the reader's projects and the cards left behind.
  await press(more(page));
  await expect(page).toHaveURL(/#\/examples$/);
  await expect(examples(page).getByRole("heading", { level: 2 })).toHaveText("Example projects");
  await expect(examples(page).locator("p.about")).toHaveText(
    "Eight complete studies: the data, the scripts, the figures and tables they write, and a paper that tells the history of the question and what was found. None is in this browser until you download it. From then on it works without a network, and it is yours to change.",
  );
  expect(await titles(page)).toEqual(list.map((one) => one.title));
  for (const study of list) await asListed(study);
  await expect(projectsOf(page)).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Where to begin" })).toHaveCount(0);
  await expect(more(page)).toHaveCount(0);
  // The way back has the keyboard, and Enter takes it. The same five stand there, and More
  // has the keyboard, so the reader is where they were.
  await expect(back(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).not.toHaveURL(/#\/examples$/);
  await expect(rows(page)).toHaveCount(5);
  expect(await titles(page)).toEqual(five);
  await expect(more(page)).toBeFocused();
  await expect(projectsOf(page)).toBeVisible();
  // The browser's own Back and Forward lead between the two as well.
  await page.goBack();
  await expect(rows(page)).toHaveCount(8);
  await page.goForward();
  await expect(rows(page)).toHaveCount(5);
  expect(await titles(page)).toEqual(five);
  // The page has an address of its own, which opens on it.
  await page.goto("/#/examples");
  await expect(rows(page)).toHaveCount(8);
  await expect(back(page)).toBeVisible();
});

for (const [name, stub, from] of [
  [
    "the first five",
    () => {
      let last = 0;
      Math.random = () => (last += 1e-9);
    },
    0,
  ],
  [
    "the last five",
    () => {
      let last = 1;
      Math.random = () => (last *= 0.999_999);
    },
    3,
  ],
] as const) {
  test(`which five are shown is the draw's: numbers that only ${from === 0 ? "rise" : "fall"} show ${name} of the list`, async ({
    page,
  }) => {
    const { list } = await listOf(repository);
    // Each study is given a number, and the five lowest are shown: the draw is the browser's.
    await page.addInitScript(stub);
    await page.goto("/");
    await expect(rows(page)).toHaveCount(5);
    expect(await titles(page)).toEqual(list.slice(from, from + 5).map((one) => one.title));
  });
}

test("Download makes a study a project of the reader's own, listed among theirs; Open opens it on its first script, and it runs and prints what is kept of it", async ({
  page,
  press,
}) => {
  test.slow();
  // What is kept of a study's prints was printed at 118 characters: the window is given the
  // width at which the Script place is so wide.
  await page.setViewportSize({ width: 1100, height: 3200 });
  await page.goto("/");
  await expect(page.getByTestId("project-count")).toHaveText(/^None yet\./);
  await toExamples(page, press);
  const study = row(page, "orings");
  // By the keyboard: the row then offers Open and Fresh copy, and Open has the keyboard.
  await download(study).focus();
  await page.keyboard.press("Enter");
  await expect(open(study)).toBeVisible({ timeout: 30_000 });
  await expect(open(study)).toBeFocused();
  await expect(study.getByRole("button")).toHaveText([
    "Open The O-rings of the Challenger",
    "Fresh copy of The O-rings of the Challenger",
  ]);
  await expect(open(study)).toHaveAttribute("data-kind", "tool");
  await expect(fresh(study)).toHaveAttribute("data-kind", "tool");
  await expect(fresh(study)).toHaveAttribute(
    "title",
    "Another copy as it was published, beside yours",
  );
  await expect(said(page)).toHaveText(
    "The O-rings of the Challenger downloaded, and among your projects",
  );
  // No other study came with it.
  await expect(download(examples(page))).toHaveCount(7);
  await expect(examples(page).getByRole("alert")).toHaveCount(0);
  // Among the reader's projects, under the study's title, not opened yet.
  await press(back(page));
  await expect(page.getByTestId("project-count")).toHaveText(
    "1 project. Press its row to open it.",
  );
  const named = projectButton(page, "The O-rings of the Challenger");
  await expect(named.locator("small")).toHaveText("3 Zeff scripts");
  await expect(named).toHaveAttribute(
    "title",
    "1_the_flights.zeff, 2_the_model.zeff, 3_the_launch.zeff",
  );
  const cells = projectCells(page, "The O-rings of the Challenger");
  await expect(cells.nth(0)).toHaveText("not run");
  await expect(cells.nth(2)).toHaveText("not opened yet");
  await expect(cells.nth(3)).toHaveText("never");
  // Opened from the list of examples: the reader's project, on the study's first script.
  await toExamples(page, press);
  await press(open(row(page, "orings")));
  await expect(page).toHaveURL(/#\/p\/the-o-rings-of-the-challenger$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The O-rings of the Challenger");
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByTestId("shown-file")).toContainText("1_the_flights.zeff");
  await expect.poll(() => scriptText(page)).toBe(kept("orings", "scripts/1_the_flights.zeff"));
  // It runs, and prints and says what is kept of it, to the letter.
  await placeOf(page, 118);
  await expect(page.locator(".sheet")).toHaveAttribute("data-width", "118");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 60_000 });
  await wholeScript(page);
  expect(await printed(page)).toBe(kept("orings", "expected/1_the_flights.stdout"));
  expect(await saidOnPage(page, press)).toBe(
    onPage(kept("orings", "expected/1_the_flights.stderr")),
  );
  // Back among the projects it is the one last opened, and it has run.
  await press(all(page));
  await expect(projectCells(page, "The O-rings of the Challenger").nth(2)).not.toHaveText(
    "not opened yet",
  );
});

test("Working from home is downloaded and opens on its first script, with no first page in the way; the script reads the authors' Stata files and prints what is kept of it; and Verify finds the study identical to its author's record, in the words of `zeff verify`", async ({
  page,
  press,
}) => {
  // Release 0.5, step 41 (open decision #433): the eighth study, whose data are thirteen
  // Stata files, and each study with the record of its author's runs.
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1100, height: 3200 });
  await page.goto("/");
  await toExamples(page, press);
  const study = row(page, "working-from-home");
  await expect(study.locator("th b")).toHaveText("Working from home at a call centre");
  await expect(study.locator("th small")).toHaveText("Do people do more work at home, or less?");
  // The largest of the eight by far, and its row says so before anything is fetched.
  await expect(study.locator("td").nth(3)).toHaveText("3.4 MB");
  await press(download(study));
  await expect(open(study)).toBeVisible({ timeout: 120_000 });
  await press(open(study));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Working from home at a call centre",
  );
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByTestId("shown-file")).toContainText("1_the_lot.zeff");
  await expect
    .poll(() => scriptText(page))
    .toBe(kept("working-from-home", "scripts/1_the_lot.zeff"));
  // A study opens on its script: the first page of its author's package is not put before it.
  const first = page.getByRole("dialog", { name: "Replication package" });
  await expect(first).toHaveCount(0);
  // Its author's runs are no runs of the reader's.
  await expect(page.getByTestId("foot-run")).toHaveText("Not run yet");
  // The first script runs, on Stata's files, and prints and says what is kept of it.
  await placeOf(page, 118);
  await expect(page.locator(".sheet")).toHaveAttribute("data-width", "118");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 120_000 });
  await wholeScript(page);
  expect(await printed(page)).toBe(kept("working-from-home", "expected/1_the_lot.stdout"));
  expect(await saidOnPage(page, press)).toBe(
    onPage(kept("working-from-home", "expected/1_the_lot.stderr")),
  );
  // Verified from the first page, which the list of commands opens.
  await page.keyboard.press("ControlOrMeta+k");
  await page
    .getByRole("combobox", { name: "Type a command" })
    .fill("Replication package: its first page");
  await page.keyboard.press("Enter");
  await expect(first.getByTestId("package-about")).toHaveText(
    "This example project came with the record of its author's runs, as a replication package has it. Nothing was run. Below is the first page of that package, as its author's Zeff wrote it. The page lists the figures, the tables and the paper as left out, and they came with the project all the same.",
  );
  await expect(first.getByRole("heading", { level: 3 }).first()).toContainText(
    "Replication package of",
  );
  await press(first.getByTestId("verify"));
  // What the released `zeff verify` printed of the study's package, but for the zip's name.
  const released = (
    JSON.parse(
      readFileSync(`${repository}tests/packages/verified/study-working-from-home.json`, "utf8"),
    ) as { stdout: string }
  ).stdout;
  expect(released).toMatch(/^identical\n {2}package {2}study-working-from-home\.zip, /);
  expect(await verdictAsPrinted(first)).toBe(
    released.replace("study-working-from-home.zip", "working-from-home.zip"),
  );
  await expect(first.getByTestId("verdict-words")).toHaveText("identical");
  // The reader's run stands as it was, and nothing more was recorded.
  await press(first.getByRole("button", { name: "Close" }));
  await expect(page.getByTestId("foot-run")).toHaveText(/^Run 1 at /);
});

test("a study whose data folder holds a script opens on the first of its numbered scripts", async ({
  page,
  press,
}) => {
  await page.setViewportSize(TALL);
  await page.goto("/");
  await toExamples(page, press);
  await fetched(page, press, "star");
  await press(open(row(page, "star")));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Small classes in Tennessee");
  await expect(page.getByRole("status")).toHaveText(READY);
  // `data/make_data.zeff` comes before `scripts/` by name, and is not what the study opens on.
  await expect(page.getByTestId("shown-file")).toContainText("1_the_experiment.zeff");
  await expect.poll(() => scriptText(page)).toBe(kept("star", "scripts/1_the_experiment.zeff"));
});

test("a study its reader has changed is left as it is by Fresh copy, which adds the study as it was published under the next free name", async ({
  page,
  press,
}) => {
  test.slow();
  const published = kept("cholera", "scripts/1_houses.zeff");
  const changed = `// Changed by its reader.\n${published}`;
  await page.setViewportSize(TALL);
  await page.goto("/");
  await toExamples(page, press);
  await fetched(page, press, "cholera");
  await press(open(row(page, "cholera")));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Cholera and the water companies",
  );
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect.poll(() => scriptText(page)).toBe(published);
  // The reader changes the first script, and the change is kept.
  await write(page, changed);
  await expect.poll(() => scriptText(page)).toBe(changed);
  await expect(page.getByTestId("shown-file")).toContainText("saved");
  await expect(page.getByText("saving")).toHaveCount(0);
  // A fresh copy, from the page of examples.
  await press(all(page));
  await toExamples(page, press);
  await press(fresh(row(page, "cholera")));
  await expect(said(page)).toHaveText(
    "A fresh copy of Cholera and the water companies added to your projects as Cholera and the water companies 2",
  );
  // Both are among the reader's projects.
  await press(back(page));
  await expect(page.getByTestId("project-count")).toHaveText(/^2 projects/);
  await expect(projectButton(page, "Cholera and the water companies")).toBeVisible();
  await expect(projectButton(page, "Cholera and the water companies 2")).toBeVisible();
  // The fresh copy is the study as it was published.
  await press(projectButton(page, "Cholera and the water companies 2"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Cholera and the water companies 2",
  );
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByTestId("shown-file")).toContainText("1_houses.zeff");
  await expect.poll(() => scriptText(page)).toBe(published);
  // The reader's own is as they left it, and it is the one Open opens.
  await press(all(page));
  await toExamples(page, press);
  await press(open(row(page, "cholera")));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Cholera and the water companies",
  );
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect.poll(() => scriptText(page)).toBe(changed);
  // Another fresh copy takes the next free name, and touches neither.
  await press(all(page));
  await toExamples(page, press);
  await press(fresh(row(page, "cholera")));
  await expect(said(page)).toHaveText(
    "A fresh copy of Cholera and the water companies added to your projects as Cholera and the water companies 3",
  );
  await press(back(page));
  await expect(page.getByTestId("project-count")).toHaveText(/^3 projects/);
});

test("a reader who deleted their project of a study is given another by Open, as published, and a renamed one is still theirs", async ({
  page,
  press,
}) => {
  await page.goto("/");
  await toExamples(page, press);
  await fetched(page, press, "orings");
  await press(back(page));
  // Renamed: Open on the study's row still opens it.
  await press(
    projectsOf(page).getByRole("button", {
      name: "Actions for The O-rings of the Challenger",
      exact: true,
    }),
  );
  await press(page.getByRole("menuitem", { name: "Rename", exact: true }));
  const name = projectsOf(page).getByRole("textbox", {
    name: "The new name of The O-rings of the Challenger",
  });
  await name.fill("My flights");
  await name.press("Enter");
  await expect(projectButton(page, "My flights")).toBeVisible();
  expect(await noted(page)).toContain("the-o-rings-of-the-challenger");
  await toExamples(page, press);
  await press(open(row(page, "orings")));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My flights");
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByTestId("shown-file")).toContainText("1_the_flights.zeff");
  // Deleted: the study is still in the browser, and Open makes the reader another project.
  await press(all(page));
  await press(
    projectsOf(page).getByRole("button", { name: "Actions for My flights", exact: true }),
  );
  await press(page.getByRole("menuitem", { name: "Delete", exact: true }));
  await press(
    projectsOf(page)
      .getByRole("group", { name: "Delete My flights?" })
      .getByRole("button", { name: "Delete", exact: true }),
  );
  await expect(page.getByTestId("project-count")).toHaveText(/^None yet\./);
  // The project that is gone leaves no note of itself in the browser.
  await expect.poll(() => noted(page)).toBeNull();
  await toExamples(page, press);
  await expect(open(row(page, "orings"))).toBeVisible();
  await press(open(row(page, "orings")));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The O-rings of the Challenger");
  await expect(page.getByRole("status")).toHaveText(READY);
  await expect(page.getByTestId("shown-file")).toContainText("1_the_flights.zeff");
});

test("with no network a study that is not in the browser says why it cannot be downloaded, and one that is here is opened and copied as before; with the network back, Download is offered again", async ({
  page,
  press,
  context,
}) => {
  await page.goto("/");
  await toExamples(page, press);
  await fetched(page, press, "orings");
  await context.setOffline(true);
  await expect(page.getByTestId("no-network")).toHaveText("No network");
  await expect(page.getByTestId("no-network")).toHaveAttribute(
    "title",
    "There is no network. Zemp Lite goes on working from what this browser keeps: only an example project not yet downloaded needs the network.",
  );
  // The seven that are not here (of eight): Download greyed, saying why on resting and beside it.
  const greyed = download(examples(page));
  await expect(greyed).toHaveCount(7);
  for (const one of await greyed.all()) {
    await expect(one).toBeDisabled();
    await expect(one).toHaveAttribute("title", NO_NETWORK);
  }
  await expect(examples(page).getByTestId("why-not")).toHaveText(Array(7).fill("No network"));
  await expect(row(page, "orings").getByTestId("why-not")).toHaveCount(0);
  // The one that is here needs no network: a fresh copy of it is made.
  await expect(open(row(page, "orings"))).toBeEnabled();
  await press(fresh(row(page, "orings")));
  await expect(said(page)).toHaveText(
    "A fresh copy of The O-rings of the Challenger added to your projects as The O-rings of the Challenger 2",
  );
  // The five of the projects screen say the same.
  await press(back(page));
  await expect(page.getByTestId("project-count")).toHaveText(/^2 projects/);
  await expect(rows(page)).toHaveCount(5);
  const here = await row(page, "orings").count();
  await expect(download(examples(page))).toHaveCount(5 - here);
  await expect(examples(page).getByTestId("why-not")).toHaveCount(5 - here);
  // The network is back: Download is offered again, and a study comes.
  await context.setOffline(false);
  await expect(page.getByTestId("no-network")).toHaveCount(0);
  await expect(examples(page).getByTestId("why-not")).toHaveCount(0);
  await toExamples(page, press);
  await expect(download(row(page, "training"))).toBeEnabled();
  await expect(download(row(page, "training"))).not.toHaveAttribute("title");
  await fetched(page, press, "training");
  await expect(said(page)).toHaveText(
    "What a training course is worth downloaded, and among your projects",
  );
});

test("Finish on a shared computer, pressed on the page of examples, leads back to the reader's projects, where its band stands; a study's project saved and removed leaves no note of itself, and the study as published stays", async ({
  page,
  press,
  browserName,
}) => {
  // The WebKit these tests drive gives a page no private storage, as a private window does,
  // and a private window is not offered the band: it is told it is the safest way.
  test.skip(browserName === "webkit", "a private window is not offered the band");
  await page.goto("/");
  await toExamples(page, press);
  await fetched(page, press, "orings");
  expect(await noted(page)).toContain("the-o-rings-of-the-challenger");
  await press(page.getByRole("button", { name: "Finish on a shared computer" }));
  await expect(page).not.toHaveURL(/#\/examples$/);
  const band = page.getByRole("region", { name: "Finish on a shared computer" });
  await expect(band).toBeVisible();
  await expect(band.getByRole("heading", { name: "Finish on a shared computer" })).toBeFocused();
  await expect(projectsOf(page)).toBeVisible();
  // The reader's project of the study is ticked, saved as a zip, and only then removed.
  const saved = page.waitForEvent("download");
  await press(
    projectsOf(page).getByRole("checkbox", {
      name: "Tick The O-rings of the Challenger",
      exact: true,
    }),
  );
  await press(band.getByRole("button", { name: "Save 1 project" }));
  expect((await saved).suggestedFilename().replace(/_/g, " ")).toBe(
    "The O-rings of the Challenger.zip",
  );
  await press(band.getByRole("checkbox", { name: "Also put the settings back to the usual ones" }));
  await press(band.getByRole("button", { name: "Remove 1 project" }));
  await expect(band.getByTestId("finish-done")).toHaveText(
    "Nothing of yours is left in this browser. You can close the tab. Next time, open your zip with Open project, here or on any computer.",
  );
  await expect(band.getByTestId("finish-removed")).toHaveText(
    "Removed: The O-rings of the Challenger",
  );
  // No note of the project is left. The study as it was published is not the reader's work:
  // it stays, and the next reader opens it as published, with nothing asked of the network.
  // (Read on the page of all eight: the projects screen shows five at random, and the study
  // is not always among them. Until release 0.4.1, step 20c, this was read there, and the
  // test failed whenever the draw left the study out.)
  await expect.poll(() => noted(page)).toBeNull();
  await toExamples(page, press);
  await expect(open(row(page, "orings"))).toBeVisible();
  await expect(download(row(page, "orings"))).toHaveCount(0);
});

test.describe("at a server of the tests' own", () => {
  let host: Host | null = null;
  test.afterEach(async () => {
    await host?.close();
    host = null;
  });

  test("no study is asked of the server until its reader asks for it; one that does not come says why in its row and leaves nothing behind, and asked for again it is asked of the server itself", async ({
    page,
    press,
  }) => {
    test.slow();
    const served = releaseFrom(built());
    const at = (host = await Host.start(served));
    const { list } = await listOf(repository);
    const of = (name: string) => list.find((one) => one.name === name)!;
    const zips = () => at.asked.filter((one) => /^\/assets\/study-/.test(one));
    await page.goto(at.address);
    await expect(rows(page)).toHaveCount(5);
    await toExamples(page, press);
    await expect(download(examples(page))).toHaveCount(8);
    // The two lists have been shown, and nothing of any study was asked for.
    expect(zips()).toEqual([]);

    // What comes is not the study: as many bytes, and other ones.
    const orings = of("orings");
    at.wrong.set(orings.url, Buffer.alloc(orings.bytes, 7));
    await press(download(row(page, "orings")));
    const alert = examples(page).getByRole("alert");
    await expect(alert).toHaveText(
      "What came for “The O-rings of the Challenger” was not the study of this version, so nothing of it was kept. Press Download again.",
    );
    // Said under the study's own row, with Download there again, which has the keyboard.
    await expect(examples(page).locator("tbody tr")).toHaveCount(9);
    await expect(row(page, "orings").locator("xpath=following-sibling::tr[1]")).toHaveClass(
      /wrong/,
    );
    await expect(download(row(page, "orings"))).toBeEnabled();
    await expect(download(row(page, "orings"))).toBeFocused();
    await expect(open(examples(page))).toHaveCount(0);
    await expect(said(page)).toHaveText("");
    expect(zips()).toEqual([orings.url]);
    // The server is right again: asked again, the study is asked of the server itself, and
    // comes. What was said of it goes.
    at.wrong.delete(orings.url);
    await fetched(page, press, "orings");
    await expect(alert).toHaveCount(0);
    expect(zips()).toEqual([orings.url, orings.url]);
    await expect(said(page)).toHaveText(
      "The O-rings of the Challenger downloaded, and among your projects",
    );

    // The server does not have the file yet, twice: the row says it is waiting, and the study
    // comes once the server has it.
    const cholera = of("cholera");
    at.notYet.set(cholera.url, 2);
    await press(download(row(page, "cholera")));
    const coming = row(page, "cholera").getByTestId("coming");
    await expect(coming).toHaveText(/^Waiting for the server/);
    await expect(coming).toHaveAttribute("aria-live", "polite");
    await expect(row(page, "cholera").getByRole("button")).toHaveCount(0);
    // While it waits, the row keeps to the floor of sizes and of contrast.
    expect(await smallestText(page)).toBeGreaterThanOrEqual(12.5);
    expect(await faintText(row(page, "cholera"))).toEqual([]);
    await expect(open(row(page, "cholera"))).toBeVisible({ timeout: 30_000 });
    expect(at.times(cholera.url)).toBe(3);
    await expect(examples(page).getByRole("alert")).toHaveCount(0);

    // Nothing answers: the row says so, and what to do. Two that came are still here.
    const star = of("star");
    at.cut();
    await press(download(row(page, "star")));
    await expect(alert).toHaveText(
      "“Small classes in Tennessee” was not downloaded, because nothing answered. Check the network, then press Download again.",
    );
    await expect(download(row(page, "star"))).toBeEnabled();
    await expect(open(examples(page))).toHaveCount(2);
    // (A browser may ask a server that does not answer more than once before it gives up.)
    const unanswered = at.times(star.url);
    expect(unanswered).toBeGreaterThanOrEqual(1);
    // The reader's projects are the two that came, and no other.
    await press(back(page));
    await expect(page.getByTestId("project-count")).toHaveText(/^2 projects/);
    await expect(projectButton(page, "The O-rings of the Challenger")).toBeVisible();
    await expect(projectButton(page, "Cholera and the water companies")).toBeVisible();
    // The server answers again, and the study comes.
    at.mend();
    await toExamples(page, press);
    await expect(alert).toHaveText(/^“Small classes in Tennessee” was not downloaded/);
    await fetched(page, press, "star");
    await expect(alert).toHaveCount(0);
    expect(at.times(star.url)).toBe(unanswered + 1);
    for (const other of list) {
      if (!["orings", "cholera", "star"].includes(other.name)) {
        expect(at.times(other.url), other.name).toBe(0);
      }
    }
  });
});
