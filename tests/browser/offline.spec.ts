// Working with no network once loaded (release 0.4, step 18; open decision #247, K2; risk
// R13). The browser keeps the release's own files, each only when its digest is the one the
// build's list gives; a visit with the network cut opens the app, runs a script and reads
// Help from what is kept; a newer release replaces the old whole, a window that is open
// keeping its own until it is loaded again; a browser that holds the files of 0.3.2, which had
// no keeper, takes up this release; and a file answered with the app's page is refused. Each
// test has a host of its own (`release-host.ts`), which changes what it serves and can be cut.
//
// From release 0.4.1, step 18b (open decision #433, as amended), the release holds the seven
// studies of the example projects, one zip each. None is asked of the host until its reader
// asks for it; asked for, a study is kept by its digest as any file of the release is, and
// with the network cut it is had again and opened as a project that runs.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { filesOf, listOf, travels } from "../../tools/studies-lib.mjs";
import {
  beginPaper,
  closeFiles,
  expect,
  onPage,
  openFiles,
  placeOf,
  printed,
  saidOnPage,
  scriptText,
  test,
  useExample,
  wholeScript,
  write,
  ownProject,
} from "./support";
import {
  anotherBuild,
  beforeTheKeeper,
  built,
  COUNTING_LINE,
  Host,
  NEWER,
  releaseFrom,
  VERSION,
  type Served,
} from "./release-host";

// A first visitor's browser, which opens on the Start screen and holds nothing of the app.
test.use({ firstVisit: true });

const READY = "engine Zeff 0.11.0 ready";

/**
 * A file of Spelling's word lists (release 0.4, step 23): the two lists, the words of
 * statistics and their notice. Not fetched at the start nor with Paper's files, but when
 * Spelling, or Settings for the notice, first asks.
 */
const wordList = (file: { path: string }): boolean =>
  /^\/assets\/paper-words-[^/]+\.js$/.test(file.path);
/**
 * A study of the example projects (release 0.4.1, step 18b): one zip. Not fetched at the
 * start, nor with Paper's files, nor at all until its reader asks for it.
 */
const study = (file: { path: string }): boolean => /^\/assets\/study-[^/]+\.zip$/.test(file.path);
/**
 * The readers of the engine's build (release 0.5, step 3; open decision #384, point 2): one
 * file of WebAssembly. Not fetched at the start, nor with Paper's files, but when a file or
 * a run first wants it.
 */
const readers = (file: { path: string }): boolean =>
  /^\/assets\/zeff-readers-[^/]+\.wasm$/.test(file.path);
/**
 * The engine's help pages and its sample datasets (release 0.5, step 4; #384, point 2): two
 * files. Not of the start: fetched once the app has started and the page is at rest, and
 * kept as they pass.
 */
const afterStart = (file: { path: string }): boolean =>
  /^\/assets\/zeff-(help|data)-[^/]+\.(txt|bin)$/.test(file.path);
/**
 * What the app fetches of itself, at the start and ahead: neither a word list, nor a study,
 * nor the engine's readers.
 */
const ofItself = (file: { path: string }): boolean =>
  !wordList(file) && !study(file) && !readers(file);
type Press = (target: Locator) => Promise<void>;

let host: Host | null = null;
async function hosting(served: Served): Promise<Host> {
  host = await Host.start(served);
  return host;
}
test.afterEach(async () => {
  await host?.close();
  host = null;
});

/** What the browser keeps of the app, as a page of it sees. */
interface Now {
  /** The release the page is of. */
  mine: string;
  /** Whether a keeper answers for the site, and whether this page is answered by it. */
  active: string | null;
  controlled: boolean;
  /** Whether a keeper is still at work. */
  arriving: boolean;
  /** The release the keeper answers a new page with; `null` where no keeper answers. */
  release: string | null;
  /** Every release kept, by its id, with the addresses kept of it. */
  kept: Record<string, string[]>;
}

function now(page: Page): Promise<Now> {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration("/");
    const active = registration?.active ?? null;
    const arriving = (registration?.installing ?? registration?.waiting ?? null) !== null;
    // As the page does, the keeper is asked nothing while a newer one is arriving.
    const said =
      active === null || arriving
        ? null
        : await new Promise<{ release?: string } | null>((done) => {
            const channel = new MessageChannel();
            channel.port1.onmessage = (event) => done(event.data as { release?: string });
            setTimeout(() => done(null), 3000);
            active.postMessage({ zemp: "state" }, [channel.port2]);
          });
    const kept: Record<string, string[]> = {};
    for (const name of await caches.keys()) {
      const addresses = (await (await caches.open(name)).keys()).map(
        (request) => new URL(request.url).pathname,
      );
      kept[name.replace("zemp-lite-kept-", "")] = addresses.sort();
    }
    return {
      mine: document.querySelector('meta[name="zemp-release"]')?.getAttribute("content") ?? "",
      active: active?.state ?? null,
      controlled: navigator.serviceWorker.controller !== null,
      arriving,
      release: said?.release ?? null,
      kept,
    };
  });
}

/**
 * The releases the browser keeps, by their ids, and nothing opened: the browser makes a store
 * that is opened under a name it does not hold, so `now`, read at the moment the keeper removes
 * a release, would itself leave that release behind, empty (met at release 0.4, step 28).
 */
function releasesKept(page: Page): Promise<string[]> {
  return page.evaluate(async () =>
    (await caches.keys()).map((name) => name.replace("zemp-lite-kept-", "")),
  );
}

/** Wait until the keeper answers for the site with this release, and for this page. */
async function keptIs(page: Page, served: Served): Promise<Now> {
  const id = served.release?.id ?? "no release";
  await expect
    .poll(
      async () => {
        const at = await now(page);
        return at.active === "activated" && at.controlled && !at.arriving ? at.release : "not yet";
      },
      { timeout: 30_000 },
    )
    .toBe(id);
  return now(page);
}

/** The digest and the type of every file kept of a release, by its address. */
function keptFiles(
  page: Page,
  id: string,
): Promise<Record<string, { sha256: string; type: string }>> {
  return page.evaluate(async (name) => {
    const found: Record<string, { sha256: string; type: string }> = {};
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      const answer = await cache.match(request);
      if (answer === undefined) continue;
      const digest = await crypto.subtle.digest("SHA-256", await answer.arrayBuffer());
      found[new URL(request.url).pathname] = {
        sha256: [...new Uint8Array(digest)]
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join(""),
        type: answer.headers.get("Content-Type") ?? "",
      };
    }
    return found;
  }, `zemp-lite-kept-${id}`);
}

/**
 * Wait until the engine's help pages and its sample datasets are kept, which come a moment
 * after the start (release 0.5, step 4): until then a script that uses a sample dataset does
 * not run with the network cut, and says so.
 */
async function engineFilesKept(page: Page, served: Served): Promise<void> {
  const release = served.release!;
  const two = release.files.filter(afterStart).map((file) => file.path);
  expect(two.length).toBe(2);
  await expect
    .poll(
      async () => {
        const kept = new Set(Object.keys(await keptFiles(page, release.id)));
        return two.filter((path) => !kept.has(path));
      },
      { timeout: 30_000 },
    )
    .toEqual([]);
}

/** A first visit: the Start screen, the engine fetched, and on to the projects. */
async function start(page: Page, press: Press, address: string): Promise<void> {
  await page.goto(address);
  await press(page.getByRole("button", { name: "Start", exact: true }));
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
}

/** Open the tests' own project, put the tests' example in it and run it: its results are printed. */
async function runsOwn(page: Page, press: Press): Promise<void> {
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await useExample(page);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  await expect(page.locator(".cm-zemp-output").first()).toContainText("summary: by female");
  expect((await printed(page)).length).toBeGreaterThan(200);
}

/** Read Help: a function's page, found by R's name for it, and a page of the app with its picture. */
async function readsHelp(page: Page, press: Press): Promise<void> {
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Help" }),
  );
  await expect(page.getByTestId("help-counts")).toBeVisible();
  const left = page.getByRole("complementary", { name: "Help: the left pane" });
  await press(
    left.getByRole("heading", { level: 3 }).getByRole("button", { name: /Using Zemp Lite/ }),
  );
  await press(
    left
      .getByRole("region", { name: "Topics" })
      .getByRole("list", { name: "Using Zemp Lite", exact: true })
      .getByRole("button", { name: "Getting started" }),
  );
  await expect(page.getByTestId("help-title")).toHaveText("Getting started");
  const picture = page.getByTestId("help-page").getByRole("img");
  await picture.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      picture.evaluate((node: HTMLImageElement) => `${node.naturalWidth}×${node.naturalHeight}`),
    )
    .toBe("1200×750");
  const field = page.getByRole("combobox", { name: /^Search Help/ });
  await field.pressSequentially("lm");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("help-title")).toHaveText("reg");
}

/** The line of Settings that says whether the browser keeps the app itself. */
async function settingsSay(page: Page, press: Press): Promise<Locator> {
  await press(
    page.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Settings" }),
  );
  return page.getByTestId("settings-app");
}

test("a first visit: the release is kept whole, each file with the digest the build gives it, and Settings says so", async ({
  page,
  press,
}) => {
  test.slow();
  const served = releaseFrom(built());
  const release = served.release!;
  const at = await hosting(served);
  // Until the app has started the keeper is not asked for: the engine is fetched first.
  await page.goto(at.address);
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeEnabled();
  expect(at.times("/sw.js")).toBe(0);
  await press(page.getByRole("button", { name: "Start", exact: true }));
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
  const kept = await keptIs(page, served);
  expect(kept.mine).toBe(release.id);
  // One release is kept, under its id: every file the app starts with; and then, fetched
  // ahead once that is done (release 0.4, step 19), the eleven of Paper's: the module, its
  // nine fonts and, from release 0.4.1, step 16b, the pictures of the notation. The four files
  // of Spelling's word lists (step 23) are neither: each is kept when Spelling first wants it.
  // Nor are the seven studies of the example projects (release 0.4.1, step 18b): none is
  // asked of the host before its reader asks for it. Nor the readers of the engine's build
  // (release 0.5, step 3), one file, fetched when a file or a run first wants it. The
  // engine's help pages and its sample datasets are not of the start either (step 4): they
  // are fetched once the app has started and is at rest, and kept as they pass, with Paper's.
  expect(Object.keys(kept.kept)).toEqual([release.id]);
  const starting = release.files.filter((file) => file.start);
  const lists = release.files.filter(wordList);
  const studies = release.files.filter(study);
  const wanted = release.files.filter(readers);
  expect(lists.map((file) => file.start)).toEqual([false, false, false, false]);
  expect(studies.map((file) => file.start)).toEqual(Array.from({ length: 7 }, () => false));
  expect(wanted.map((file) => file.start)).toEqual([false]);
  const after = release.files.filter(afterStart);
  expect(after.map((file) => file.start)).toEqual([false, false]);
  expect(starting.length).toBe(
    release.files.length - 11 - after.length - lists.length - studies.length - wanted.length,
  );
  for (const file of starting) expect(kept.kept[release.id], file.path).toContain(file.path);
  const unasked = release.files.filter(ofItself);
  await expect
    .poll(async () => (await now(page)).kept[release.id])
    .toEqual(unasked.map((file) => file.path).sort());
  // Each is the file of the build: its digest is the list's, and it is answered as its type.
  const files = await keptFiles(page, release.id);
  for (const file of unasked) {
    expect(files[file.path]?.sha256, file.path).toBe(file.sha256);
  }
  for (const file of [...lists, ...studies, ...wanted])
    expect(at.times(file.path), file.path).toBe(0);
  expect(files["/"]?.type).toBe("text/html; charset=utf-8");
  expect(files[starting.find((file) => file.path.endsWith(".wasm"))!.path]?.type).toBe(
    "application/wasm",
  );
  // The page is still isolated, and says nothing of the network while there is one.
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
  await expect(page.getByTestId("no-network")).toHaveCount(0);
  await expect(page.getByTestId("newer-version")).toHaveCount(0);
  // Settings, This browser: the app itself is kept, with its size.
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  const said = await settingsSay(page, press);
  await expect(said).toHaveAttribute("data-kept", "kept");
  await expect(said).toHaveText(
    /^Kept in this browser: it opens and runs with no network \(\d+(\.\d)? MB\)$/,
  );
});

test("a second visit with the network cut: the app opens, isolated, the tests' own project runs, Help is read, and the foot says there is no network", async ({
  page,
  context,
  press,
}) => {
  test.slow();
  await page.setViewportSize({ width: 1024, height: 768 });
  const served = releaseFrom(built());
  const at = await hosting(served);
  await start(page, press, at.address);
  await keptIs(page, served);
  // Kept, Paper's files fetched ahead with the rest (release 0.4, step 19): all but the
  // word lists of Spelling (step 23) and the studies of the example projects (release 0.4.1,
  // step 18b), which no one has asked for.
  await expect
    .poll(async () => (await now(page)).kept[served.release!.id]?.length)
    .toBe(served.release!.files.filter(ofItself).length);
  // The network is cut: the browser is told so, and the host answers nothing.
  at.cut();
  await context.setOffline(true);
  at.asked.length = 0;
  await page.goto(at.address);
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
  expect((await now(page)).controlled).toBe(true);
  // The projects' screen, with its foot saying so.
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
  await expect(page.getByTestId("no-network")).toHaveText("No network");
  await runsOwn(page, press);
  // The workspace's foot says it too, and at 1,024 pixels nothing of the foot is pushed out.
  const note = page.getByTestId("no-network");
  await expect(note).toHaveText("No network");
  const engine = await page.getByTestId("foot-engine").boundingBox();
  expect(engine!.x + engine!.width).toBeLessThanOrEqual(1024);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1024);
  await readsHelp(page, press);
  // What is counted, a page of its own, is kept too.
  await page.goto(`${at.address}counted.html`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("counted");
  // Nothing of the app was asked of the host: all of it came from what is kept.
  expect(at.asked.filter((one) => one !== "/sw.js")).toEqual([]);
  // The network comes back: the foot says nothing more of it.
  at.mend();
  await context.setOffline(false);
  await page.goto(at.address);
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
  await expect(page.getByTestId("no-network")).toHaveCount(0);
});

test("a newer build replaces the old whole: a window that is open keeps its own until it is loaded again, and the old release then goes", async ({
  page,
  context,
  press,
}) => {
  test.slow();
  const older = releaseFrom(built());
  const newer = releaseFrom(anotherBuild(built(), NEWER), NEWER);
  expect(newer.release!.id).not.toBe(older.release!.id);
  const scriptOf = (served: Served) =>
    served.release!.files.find((file) => /^\/assets\/app-.*\.js$/.test(file.path))!.path;
  const at = await hosting(older);
  await start(page, press, at.address);
  await keptIs(page, older);
  await runsOwn(page, press);
  // A newer release is published. A second window, opened then, is still the release kept;
  // the browser sees the new keeper, which keeps the new release beside the old one.
  at.served = newer;
  const second = await context.newPage();
  await second.goto(at.address);
  await expect(second.getByRole("button", { name: /^New project/ })).toBeVisible();
  expect((await now(second)).mine).toBe(older.release!.id);
  const both = await keptIs(second, newer);
  expect(Object.keys(both.kept).sort()).toEqual([older.release!.id, newer.release!.id].sort());
  expect(both.kept[newer.release!.id]).toEqual(
    newer
      .release!.files.filter((file) => file.start)
      .map((file) => file.path)
      .sort(),
  );
  // Both windows go on with their own release, and each says a newer one is ready.
  for (const window of [page, second]) {
    expect((await now(window)).mine).toBe(older.release!.id);
    await expect(window.getByTestId("newer-version")).toHaveText("Newer version ready: load again");
  }
  // The first window's own files are still answered, though the host no longer holds them.
  const askedBefore = at.times(scriptOf(older));
  const own = await page.evaluate(async (address) => {
    const answer = await fetch(address);
    return { status: answer.status, text: await answer.text() };
  }, scriptOf(older));
  expect(own.status).toBe(200);
  expect(own.text).toContain(VERSION);
  expect(at.times(scriptOf(older))).toBe(askedBefore);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done");
  const said = await settingsSay(page, press);
  await expect(said).toContainText(
    "Kept in this browser. A newer version has arrived: load the page again to use it",
  );
  // The second window is loaded again: it is the newer release, whole. It says the newer
  // version, and every built file it loaded is a file of the newer release's list.
  await second.reload();
  await expect(second.getByTestId("start-versions")).toContainText(`Zemp Lite ${NEWER}`);
  expect((await now(second)).mine).toBe(newer.release!.id);
  const loaded = await second.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((entry) => new URL(entry.name).pathname)
      .filter((address) => address.startsWith("/assets/")),
  );
  const listed = new Set(newer.release!.files.map((file) => file.path));
  expect(loaded).toContain(scriptOf(newer));
  expect(loaded.filter((address) => !listed.has(address))).toEqual([]);
  await expect(second.getByTestId("newer-version")).toHaveCount(0);
  // The first window is still open on the old release, which is therefore still kept.
  expect(Object.keys((await now(second)).kept).sort()).toEqual(
    [older.release!.id, newer.release!.id].sort(),
  );
  // It is loaded again from its foot: the newer release there too, and the old one goes.
  await press(page.getByTestId("newer-version"));
  await expect(page.getByTestId("start-versions")).toContainText(`Zemp Lite ${NEWER}`);
  await press(page.getByRole("button", { name: "Start", exact: true }));
  // On to the app: the project it had open, where the browser kept it, or the projects.
  await expect(page.getByRole("button", { name: "Start", exact: true })).toHaveCount(0);
  await expect.poll(() => releasesKept(page)).toEqual([newer.release!.id]);
  // With the network cut, the newer release opens.
  at.cut();
  await context.setOffline(true);
  await page.goto(at.address);
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
  expect((await now(page)).mine).toBe(newer.release!.id);
});

test("the update from 0.3.2's files: a browser that holds a release from before the keeper, one file of it wrong, takes up this release and keeps it right", async ({
  page,
  context,
  press,
}) => {
  test.slow();
  const files = built();
  const before = beforeTheKeeper(anotherBuild(files, "0.3.2"));
  const served = releaseFrom(files);
  // A font both releases name, which the host once answered with its own page, to be kept for
  // a year (R13): the browser keeps that by itself, under the font's address.
  const font = [...files.keys()].find((address) =>
    /\/AtkinsonHyperlegibleNext-wght-[^/]+\.woff2$/.test(address),
  )!;
  const at = await hosting(before);
  at.wrong.set(font, files.get("/")!);
  await start(page, press, at.address);
  await expect(page.getByTestId("version")).toContainText("0.3.2");
  await expect.poll(() => at.times(font)).toBeGreaterThan(0);
  // 0.3.2 had no keeper: nothing is kept, and no keeper is asked for.
  const held = await now(page);
  expect(held.active).toBeNull();
  expect(held.kept).toEqual({});
  expect(at.times("/sw.js")).toBe(0);
  // This release is published, and the page loaded again.
  at.wrong.clear();
  at.served = served;
  const asked = at.times(font);
  await page.reload();
  await expect(page.getByTestId("start-versions")).toContainText(
    `Zemp Lite ${VERSION.replace(/\.0(-|$)/, "$1")}`,
  );
  await press(page.getByRole("button", { name: "Start", exact: true }));
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
  const kept = await keptIs(page, served);
  expect(Object.keys(kept.kept)).toEqual([served.release!.id]);
  // Every file kept is this release's, the font among them: what the browser had kept by
  // itself was not the font, so the host was asked for it afresh.
  const now032 = await keptFiles(page, served.release!.id);
  for (const file of served.release!.files.filter((one) => one.start)) {
    expect(now032[file.path]?.sha256, file.path).toBe(file.sha256);
  }
  expect(at.times(font)).toBeGreaterThan(asked);
  // And with the network cut it opens and runs, the sample datasets its script uses kept.
  await engineFilesKept(page, served);
  at.cut();
  await context.setOffline(true);
  await page.goto(at.address);
  await expect(page.getByTestId("no-network")).toHaveText("No network");
  await runsOwn(page, press);
});

test("a file answered with the app's page is refused: nothing of the release is used until the host sends the file", async ({
  page,
  context,
  press,
}) => {
  test.slow();
  const served = releaseFrom(built());
  const release = served.release!;
  // A picture of Help, which the app's start does not ask for: the host answers its address
  // with the app's page, as a built file, however it is asked.
  const picture = release.files.find((file) => file.path.endsWith(".webp"))!.path;
  const at = await hosting(served);
  at.wrong.set(picture, served.files.get("/")!);
  await start(page, press, at.address);
  // The keeper asks for it twice, the second time past what the browser kept, and gives up.
  await expect.poll(() => at.times(picture), { timeout: 30_000 }).toBe(2);
  await expect
    .poll(async () => {
      const at = await now(page);
      return `${at.active} ${at.arriving} ${at.controlled}`;
    })
    .toBe("null false false");
  // Nothing of the release is left in the browser's keeping.
  expect((await now(page)).kept).toEqual({});
  // The app works as it did, from the host; Settings says it is not kept.
  await runsOwn(page, press);
  const said = await settingsSay(page, press);
  await expect(said).toHaveAttribute("data-kept", "not");
  await expect(said).toContainText("Not kept: a file of it did not arrive");
  // With the network cut it does not open: what was fetched of the release is not used.
  at.cut();
  await context.setOffline(true);
  await expect(page.goto(at.address)).rejects.toThrow();
  // The host sends the file again: the next visit keeps the release, and it opens with no network.
  at.mend();
  await context.setOffline(false);
  at.wrong.clear();
  await page.goto(at.address);
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
  const kept = await keptIs(page, served);
  expect(kept.kept[release.id]).toContain(picture);
  expect((await keptFiles(page, release.id))[picture]?.sha256).toBe(
    release.files.find((file) => file.path === picture)!.sha256,
  );
  at.cut();
  await context.setOffline(true);
  await page.goto(at.address);
  await expect(page.getByRole("button", { name: /^New project/ })).toBeVisible();
  await expect(page.getByTestId("no-network")).toHaveText("No network");
});

test("a paper's files are kept as they are first fetched, each by its digest, and a paper is then set with the network cut", async ({
  page,
  context,
  press,
}) => {
  test.slow();
  const served = releaseFrom(built());
  const release = served.release!;
  const at = await hosting(served);
  await start(page, press, at.address);
  await keptIs(page, served);
  const places = page.getByRole("navigation", { name: "Places" });
  const set = page.getByTestId("paper-typst");
  /** Go to Paper and make a paper of this name: its page is set by Typst. */
  const paper = async (name: string) => {
    await ownProject(page, press);
    await expect(page.getByRole("status")).toHaveText(READY);
    await press(places.getByRole("button", { name: "Paper" }));
    await beginPaper(page, press);
    const field = page.getByRole("textbox", { name: "The new paper's name" });
    await field.fill(name);
    await field.press("Enter");
    await expect(set).toHaveText(/^Typst 0\.15\.1 · set in \d+ ms$/, { timeout: 60_000 });
  };
  // The first paper: Typst, its fonts and the pictures of the notation are asked of the host,
  // through the keeper. Not the word lists of Spelling (step 23), which a paper does not ask
  // for until it is to be spelt. With them, fetched of itself after the start, the engine's
  // help pages and its sample datasets (release 0.5, step 4).
  const later = release.files.filter((file) => !file.start && ofItself(file));
  const lists = release.files.filter(wordList);
  const studies = release.files.filter(study);
  expect(later.filter(afterStart).length).toBe(2);
  expect(later.length).toBe(13);
  expect(lists.length).toBe(4);
  expect(studies.length).toBe(7);
  await paper("first");
  for (const file of later) expect(at.times(file.path), file.path).toBeGreaterThan(0);
  for (const file of [...lists, ...studies]) expect(at.times(file.path), file.path).toBe(0);
  // Each is kept as it arrives, with the list's digest: all of the release but those lists,
  // the studies of the example projects and the engine's readers, which nothing here wants.
  await expect
    .poll(async () => Object.keys(await keptFiles(page, release.id)).length)
    .toBe(release.files.filter(ofItself).length);
  const files = await keptFiles(page, release.id);
  for (const file of later) expect(files[file.path]?.sha256, file.path).toBe(file.sha256);
  // The network is cut and the address visited again: another paper is set all the same,
  // and nothing was asked of the host for it.
  at.cut();
  await context.setOffline(true);
  at.asked.length = 0;
  await page.goto(at.address);
  await expect(page.getByTestId("no-network")).toHaveText("No network");
  await paper("second");
  expect(at.asked.filter((one) => one !== "/sw.js")).toEqual([]);
});

test("a study is not asked of the host until it is asked for: fetched, it is kept by its digest, and with the network cut it is had again and opened as a project that runs", async ({
  page,
  context,
  press,
}) => {
  test.slow();
  // The interface prints at the width of its place, and what is kept of a study's prints was
  // printed at 118 characters: the window is given the width at which the place is so wide.
  await page.setViewportSize({ width: 1100, height: 3200 });
  const served = releaseFrom(built());
  const release = served.release!;
  const at = await hosting(served);
  await start(page, press, at.address);
  await keptIs(page, served);
  // Everything the app fetches of itself has come, Paper's files ahead with the rest, and no
  // study is among it: none was asked of the host.
  const zips = release.files.filter(study);
  expect(zips.length).toBe(7);
  await expect
    .poll(async () => (await now(page)).kept[release.id]?.length, { timeout: 30_000 })
    .toBe(release.files.filter(ofItself).length);
  for (const zip of zips) expect(at.times(zip.path), zip.path).toBe(0);
  // The build's zips are the studies the repository keeps, each at the address the list gives.
  const repository = fileURLToPath(new URL("../../", import.meta.url));
  const { list } = await listOf(repository);
  expect(zips.map((zip) => [zip.path, zip.bytes, zip.sha256]).sort()).toEqual(
    list.map((one) => [one.url, one.bytes, one.sha256]).sort(),
  );
  const wanted = list.find((one) => one.name === "orings")!;
  const other = list.find((one) => one.name === "star")!;
  /** A file asked for by the page, as Download will ask: what came, or that nothing did. */
  const asked = (address: string) =>
    page.evaluate(async (path) => {
      let answer: Response;
      try {
        answer = await fetch(path);
      } catch {
        return null;
      }
      const bytes = new Uint8Array(await answer.arrayBuffer());
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      return {
        status: answer.status,
        type: answer.headers.get("Content-Type"),
        sha256: [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join(""),
        base64: btoa(binary),
      };
    }, address);
  const first = await asked(wanted.url);
  expect(first?.status).toBe(200);
  expect(first?.sha256).toBe(wanted.sha256);
  expect(first?.type).toBe("application/zip");
  expect(at.times(wanted.url)).toBe(1);
  // It is kept as it passes, by the list's digest, as a zip. No other study was asked for.
  await expect
    .poll(async () => (await keptFiles(page, release.id))[wanted.url]?.sha256)
    .toBe(wanted.sha256);
  expect((await keptFiles(page, release.id))[wanted.url]?.type).toBe("application/zip");
  for (const zip of zips) {
    if (zip.path !== wanted.url) expect(at.times(zip.path), zip.path).toBe(0);
  }
  // The network is cut and the address visited again.
  at.cut();
  await context.setOffline(true);
  at.asked.length = 0;
  await page.goto(at.address);
  await expect(page.getByTestId("no-network")).toHaveText("No network");
  // The study that was fetched is had again, the same bytes. One that never was cannot be had.
  const again = await asked(wanted.url);
  expect(again?.status).toBe(200);
  expect(again?.sha256).toBe(wanted.sha256);
  expect(again?.type).toBe("application/zip");
  expect(await asked(other.url)).toBeNull();
  expect(Object.keys(await keptFiles(page, release.id))).not.toContain(other.url);
  // Opened, through the door a zip opens: a project of the reader's own, with every file the
  // study gives its reader and nothing else.
  await page.getByLabel("A project's zip to open").setInputFiles({
    name: "orings.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(again!.base64, "base64"),
  });
  await expect(page).toHaveURL(/#\/p\/orings$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("orings");
  await expect(page.getByRole("status")).toHaveText(READY);
  const folder = `${repository}examples/studies/orings`;
  const kept = (file: string) => readFileSync(`${folder}/${file}`, "utf8");
  const given = filesOf(folder).filter(travels);
  expect(given.length).toBe(wanted.files);
  const window = await openFiles(page, press, "Latest first");
  const rows = window.locator("#files-list .row.file .name");
  await expect(rows).toHaveCount(given.length);
  expect((await rows.allTextContents()).sort()).toEqual(
    given.map((file) => file.slice(file.lastIndexOf("/") + 1)).sort(),
  );
  await closeFiles(page, press);
  // It has no `scripts/main.zeff`, and opened on its first script, which is the study's
  // (release 0.4.1, step 19). With no network it runs, and prints what is kept of it, to the
  // letter, and says what the engine said.
  await expect(page.getByRole("banner").locator(".file")).toContainText("1_the_flights.zeff");
  await expect.poll(() => scriptText(page)).toBe(kept("scripts/1_the_flights.zeff"));
  await placeOf(page, 118);
  await expect(page.locator(".sheet")).toHaveAttribute("data-width", "118");
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 60_000 });
  await wholeScript(page);
  await expect(page.locator(".sheet")).toHaveAttribute("data-width", "118");
  expect(await printed(page)).toBe(kept("expected/1_the_flights.stdout"));
  expect(await saidOnPage(page, press)).toBe(onPage(kept("expected/1_the_flights.stderr")));
  // Nothing was asked of the host for any of it.
  expect(at.asked.filter((one) => one !== "/sw.js")).toEqual([]);
});

/** A script that writes a Parquet file and reads it back: both want the engine's readers. */
const PARQUET = [
  "let pay = frame(id = [1, 2, 3], wage = [23.5, 19.0, 31.25])",
  'pay.save("output/pay.parquet")',
  'print(import("output/pay.parquet").mean(wage))',
  "",
].join("\n");

/** The script shown made `PARQUET`, kept, and run to whatever end it has. */
async function runParquet(page: Page, press: Press, ends: string): Promise<void> {
  await write(page, PARQUET);
  await expect.poll(() => scriptText(page)).toBe(PARQUET);
  await expect(page.getByText("saving")).toHaveCount(0);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText(ends, { timeout: 60_000 });
}

test("the engine's readers are not asked of the host until a run wants them: fetched once, they are kept by their digest, and with the network cut the run is made again", async ({
  page,
  context,
  press,
}) => {
  test.slow();
  const served = releaseFrom(built());
  const release = served.release!;
  const at = await hosting(served);
  await start(page, press, at.address);
  await keptIs(page, served);
  // Everything the app fetches of itself has come, and the readers are not among it: the one
  // file of them was not asked of the host.
  const [file, ...more] = release.files.filter(readers);
  expect(more).toEqual([]);
  await expect
    .poll(async () => (await now(page)).kept[release.id]?.length, { timeout: 30_000 })
    .toBe(release.files.filter(ofItself).length);
  expect(at.times(file!.path)).toBe(0);
  // A run that writes a Parquet file and reads it back stops for the readers: they are asked
  // of the host, once, and the run is made again. Its reader sees one run.
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  expect(at.times(file!.path)).toBe(0);
  await runParquet(page, press, "done");
  expect(await printed(page)).toBe("24.58333\n");
  expect(at.times(file!.path)).toBe(1);
  // They are kept as they pass, by the list's digest, as WebAssembly.
  await expect
    .poll(async () => (await keptFiles(page, release.id))[file!.path]?.sha256)
    .toBe(file!.sha256);
  expect((await keptFiles(page, release.id))[file!.path]?.type).toBe("application/wasm");
  // The network is cut and the address visited again: the run is made from what is kept.
  at.cut();
  await context.setOffline(true);
  at.asked.length = 0;
  await page.goto(at.address);
  await expect(page.getByTestId("no-network")).toHaveText("No network");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  await runParquet(page, press, "done");
  expect(await printed(page)).toBe("24.58333\n");
  expect(at.asked.filter((one) => one !== "/sw.js")).toEqual([]);
});

test("with the network cut and the readers never fetched, a run that wants them ends with the engine's own words, and is made when the network is back", async ({
  page,
  context,
  press,
}) => {
  test.slow();
  const served = releaseFrom(built());
  const release = served.release!;
  const at = await hosting(served);
  await start(page, press, at.address);
  await keptIs(page, served);
  const [file] = release.files.filter(readers);
  await expect
    .poll(async () => (await now(page)).kept[release.id]?.length, { timeout: 30_000 })
    .toBe(release.files.filter(ofItself).length);
  at.cut();
  await context.setOffline(true);
  await page.goto(at.address);
  await expect(page.getByTestId("no-network")).toHaveText("No network");
  await ownProject(page, press);
  await expect(page.getByRole("status")).toHaveText(READY);
  // The run stops where it wants the readers, and they cannot be had: it ends as the engine
  // ended it, with the engine's sentence and its advice, and nothing is written. The bar
  // says why they did not come (release 0.5, step 4).
  await runParquet(
    page,
    press,
    "The readers of Parquet, Excel and OpenDocument files could not be fetched, because nothing answered. Check the network, then try again",
  );
  expect(await printed(page)).toBe("");
  const said = await saidOnPage(page, press);
  expect(said).toContain("error[Z0723]: the writer of Parquet files has not arrived yet");
  expect(said).toContain("Run the script again when they are here");
  expect(Object.keys(await keptFiles(page, release.id))).not.toContain(file!.path);
  // The network is back: the same run fetches them and is made.
  at.mend();
  await context.setOffline(false);
  await press(page.getByRole("button", { name: "Run", exact: true }));
  await expect(page.getByRole("status")).toHaveText("done", { timeout: 60_000 });
  expect(await printed(page)).toBe("24.58333\n");
  expect(at.times(file!.path)).toBeGreaterThan(0);
});

test("the host's own counting line, set in a page as it is sent, does not stop the release being kept: the page is kept as sent, and opens with the network cut", async ({
  page,
  context,
  press,
}) => {
  test.slow();
  // Cloudflare Pages sets the line by which it counts visits at the end of every page's body
  // as it sends the page, so the page a browser is sent is not the build's to a byte. The
  // trial address showed it at this step's first deployment: no page was the file of the
  // list, and no browser would have kept the release. (The line's script is answered here,
  // empty, so that the test asks nothing of the world.)
  let counted = 0;
  await context.route("https://static.cloudflareinsights.com/**", (route) => {
    counted += 1;
    return route.fulfill({ contentType: "text/javascript", body: "" });
  });
  const served = releaseFrom(built());
  const release = served.release!;
  const at = await hosting(served);
  at.counting = true;
  await start(page, press, at.address);
  expect(counted).toBeGreaterThan(0);
  const kept = await keptIs(page, served);
  expect(Object.keys(kept.kept)).toEqual([release.id]);
  // Each of the three pages is kept as the host sent it: the build's page, and the line.
  const pages = await page.evaluate(async (name) => {
    const cache = await caches.open(name);
    const texts: Record<string, string> = {};
    for (const address of ["/", "/app/", "/counted.html"]) {
      texts[address] = (await (await cache.match(address))?.text()) ?? "";
    }
    return texts;
  }, `zemp-lite-kept-${release.id}`);
  for (const address of ["/", "/app/", "/counted.html"]) {
    const made = served.files.get(address)!.toString();
    expect(pages[address], address).toBe(made.replace("</body>", `${COUNTING_LINE}</body>`));
  }
  const said = async () => {
    await ownProject(page, press);
    await expect(page.getByRole("status")).toHaveText(READY);
    return settingsSay(page, press);
  };
  await expect(await said()).toHaveAttribute("data-kept", "kept");
  await engineFilesKept(page, served);
  // The network cut: the app opens from what is kept, isolated, and the page still holds the
  // host's line, whose script simply does not arrive.
  at.cut();
  await context.setOffline(true);
  at.asked.length = 0;
  await page.goto(at.address);
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
  await expect(page.getByTestId("no-network")).toHaveText("No network");
  expect(await page.locator("script[data-cf-beacon]").count()).toBe(1);
  await runsOwn(page, press);
  expect(at.asked.filter((one) => one !== "/sw.js")).toEqual([]);
});

// A file the host does not have (release 0.4, step 24a). The host answers "not yet" for a built
// file it does not hold, and cannot tell a file that has not reached it yet from one of a
// release it no longer serves. The first is asked for again and comes; the second never
// does, and the window offers the newer release, which the browser has kept by then. The
// owner met the second on 15 December 2026: a browser shows a visitor the release it keeps,
// and that release's Typst, which no window had fetched, was gone from the host.
test.describe("a file the host does not have, in a browser saving data, where a paper's files are not fetched until a paper is opened", () => {
  test.use({ saveData: true });

  const SET = /^Typst 0\.15\.1 · set in \d+ ms$/;
  const GONE =
    "Zemp Lite was updated while this window was open, and the server no longer has this window's Typst.";
  /** What Paper says of a newer release: in a browser that keeps projects, and in one that does not. */
  const updated = (lasting: boolean): string =>
    lasting
      ? `${GONE} Load the page again to use the new version. Your work is kept in this browser.`
      : `${GONE} This browser keeps a project only until the page is loaded again. Export the project first, then load the page again.`;
  /**
   * Whether this browser keeps projects after the page is loaded again, as the projects screen
   * says: the short-lived profile WebKit gives a test does not, as a private window does not.
   */
  const keepsProjects = async (page: Page): Promise<boolean> =>
    !(await page.getByTestId("kept").evaluate((note) => note.classList.contains("not")));
  const typstOf = (served: Served): string =>
    served.release!.files.find((file) => /^\/assets\/zemp_paper_bg-[^/]+\.wasm$/.test(file.path))!
      .path;
  const set = (page: Page) => page.getByTestId("paper-typst");
  // The sentence of a fetching stands in the page's pane, and the line at the window's foot
  // says it in a few words (release 0.4.1, step 14; open decision #403, point 5).
  const fetching = (page: Page) => page.getByTestId("paper-fetching");
  const thePage = (page: Page) => page.getByRole("region", { name: "The page" });
  const places = (page: Page) => page.getByRole("navigation", { name: "Places" });

  /** Open the tests' own project, where none is open, go to Paper and make a paper of this name. */
  async function newPaper(page: Page, press: Press, name: string): Promise<void> {
    const scratch = page.getByRole("button", { name: /^New project/ });
    await expect(scratch.or(places(page))).toBeVisible();
    if (await scratch.isVisible()) await ownProject(page, press);
    await expect(page.getByRole("status")).toHaveText(READY);
    await press(places(page).getByRole("button", { name: "Paper" }));
    await beginPaper(page, press);
    const field = page.getByRole("textbox", { name: "The new paper's name" });
    await field.fill(name);
    await field.press("Enter");
    await expect(page.getByRole("textbox", { name: "The paper's source" })).toBeVisible();
  }

  /** After the page was loaded: on from the Start screen, where it is shown, to the app. */
  async function onwards(page: Page, press: Press): Promise<void> {
    const begin = page.getByRole("button", { name: "Start", exact: true });
    const scratch = page.getByRole("button", { name: /^New project/ });
    await expect(begin.or(scratch).or(places(page))).toBeVisible();
    if (await begin.isVisible()) {
      await press(begin);
      await expect(begin).toHaveCount(0);
    }
    await expect(scratch.or(places(page))).toBeVisible();
  }

  /**
   * After the page was loaded again: on to the paper. Where the browser keeps projects the
   * paper is found, in the project the window had open; where it does not, the project began
   * again with the page, and a paper is made.
   */
  async function backToPaper(
    page: Page,
    press: Press,
    name: string,
    lasting: boolean,
  ): Promise<void> {
    await onwards(page, press);
    if (!lasting) {
      await newPaper(page, press, name);
      return;
    }
    const scratch = page.getByRole("button", { name: /^New project/ });
    if (await scratch.isVisible()) await ownProject(page, press);
    await expect(page.getByRole("status")).toHaveText(READY);
    await press(places(page).getByRole("button", { name: "Paper" }));
    // The place opens the paper it had open, once it has read what the project keeps of the
    // view; until then it may say for a moment that no paper is open (seen at GitHub's check,
    // where the paper was open and set an instant after). So the paper is waited for, and
    // pressed in the list only where the place goes on offering it.
    const none = page.getByRole("region", { name: "No paper is open" });
    const source = page.getByRole("textbox", { name: "The paper's source" });
    const listed = none.getByRole("button", { name: `paper/${name}.typ` });
    await expect(async () => {
      if (!(await source.isVisible()) && (await listed.isVisible())) {
        await listed.click({ timeout: 2000 });
      }
      await expect(source).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30_000 });
  }

  /** A newer release whose Typst is another file: the old one is no longer at the host. */
  function twoReleases(): { older: Served; newer: Served } {
    const older = releaseFrom(built());
    const newer = releaseFrom(
      anotherBuild(built(), NEWER, /^\/assets\/zemp_paper_bg-[^/]+\.wasm$/),
      NEWER,
    );
    expect(newer.release!.id).not.toBe(older.release!.id);
    expect(typstOf(newer)).not.toBe(typstOf(older));
    expect(newer.files.has(typstOf(older))).toBe(false);
    return { older, newer };
  }

  test("Typst that the host does not hold yet is asked for again through the keeper: the paper is set, no failure is shown, and the file is kept", async ({
    page,
    press,
  }) => {
    test.slow();
    const served = releaseFrom(built());
    const at = await hosting(served);
    await start(page, press, at.address);
    await keptIs(page, served);
    // As for some seconds after a deployment: "not yet", three times, then the file.
    at.notYet.set(typstOf(served), 3);
    await newPaper(page, press, "first");
    await expect(fetching(page)).toHaveText(
      "The server did not send Typst just now. Asking again, for up to half a minute.",
    );
    await expect(set(page)).toHaveText("Asking for Typst again");
    await expect(thePage(page).getByRole("button", { name: /again/i })).toHaveCount(0);
    await expect(set(page)).toHaveText(SET, { timeout: 60_000 });
    expect(at.times(typstOf(served))).toBeGreaterThanOrEqual(4);
    await expect(page.getByTestId("paper-fetch-details")).toHaveCount(0);
    await expect(page.getByTestId("newer-version")).toHaveCount(0);
    // What came at last is kept, with the list's digest: "not yet" was never kept in its place.
    const typst = served.release!.files.find((file) => file.path === typstOf(served))!;
    await expect
      .poll(async () => (await keptFiles(page, served.release!.id))[typst.path]?.sha256)
      .toBe(typst.sha256);
  });

  test("a window left open while a newer release is published: its Typst is gone from the host, Paper says that Zemp Lite was updated, and Load again sets the paper in the newer release", async ({
    page,
    press,
  }) => {
    test.slow();
    const { older, newer } = twoReleases();
    const at = await hosting(older);
    await start(page, press, at.address);
    const lasting = await keepsProjects(page);
    await keptIs(page, older);
    // The newer release is published. The window is not loaded again, and the browser has
    // not looked at the host since: the keeper it has is still the older release's.
    at.served = newer;
    await newPaper(page, press, "first");
    // The host says "not yet" for the old Typst. The window looks at the host for a newer
    // release, finds one, and stops asking: it says what happened and what to do.
    await expect(fetching(page)).toHaveText(updated(lasting), { timeout: 30_000 });
    await expect(set(page)).toHaveText("Typst could not be fetched");
    expect(at.times(typstOf(older))).toBeGreaterThan(0);
    expect(at.times(typstOf(older))).toBeLessThan(4);
    const details = page.getByTestId("paper-fetch-details");
    await expect(details.locator("p")).toBeHidden();
    await details.locator("summary").click();
    await expect(details.locator("p")).toHaveText(
      /^zemp_paper_bg\.wasm: the server answered 503(, asked \d times)?$/,
    );
    await expect(thePage(page).getByRole("button", { name: "Try again" })).toHaveCount(0);
    await expect(page.getByTestId("newer-version")).toHaveText("Newer version ready: load again");
    expect((await now(page)).mine).toBe(older.release!.id);
    // The paper is written and saved all the same.
    await expect(page.locator("header .file")).toHaveText("/ first.typ · saved");
    // Load again: the newer release, where the paper is found and set by the newer Typst.
    await press(thePage(page).getByRole("button", { name: "Load again" }));
    await expect(page.getByTestId("start-versions")).toContainText(`Zemp Lite ${NEWER}`);
    expect((await now(page)).mine).toBe(newer.release!.id);
    await backToPaper(page, press, "first", lasting);
    await expect(set(page)).toHaveText(SET, { timeout: 60_000 });
    expect(at.times(typstOf(newer))).toBeGreaterThan(0);
    await expect(page.getByTestId("newer-version")).toHaveCount(0);
  });

  test("a visit after a newer release shows the release the browser keeps, whose Typst it never fetched: Paper says at once that Zemp Lite was updated, and asks the host once", async ({
    page,
    press,
  }) => {
    test.slow();
    const { older, newer } = twoReleases();
    const at = await hosting(older);
    await start(page, press, at.address);
    const lasting = await keepsProjects(page);
    await keptIs(page, older);
    // The newer release is published, and the address is visited again: the browser shows the
    // release it keeps, and keeps the newer one meanwhile, which then answers for the site.
    at.served = newer;
    await page.goto(at.address);
    await onwards(page, press);
    expect((await now(page)).mine).toBe(older.release!.id);
    await keptIs(page, newer);
    await expect(page.getByTestId("newer-version")).toHaveText("Newer version ready: load again");
    // The window's own Typst was never kept, and the host no longer has it.
    const before = at.times(typstOf(older));
    await newPaper(page, press, "first");
    await expect(fetching(page)).toHaveText(updated(lasting));
    // Asked for once, and not again: a newer release was known already.
    expect(at.times(typstOf(older)) - before).toBe(1);
    await press(thePage(page).getByRole("button", { name: "Load again" }));
    await expect(page.getByTestId("start-versions")).toContainText(`Zemp Lite ${NEWER}`);
    await backToPaper(page, press, "first", lasting);
    await expect(set(page)).toHaveText(SET, { timeout: 60_000 });
    expect((await now(page)).mine).toBe(newer.release!.id);
  });
});
