// The release's list and the keeper (release 0.4, step 18; open decision #247, K2; risk R13),
// run here under Node with a browser of this test's making: what is kept and what is left out,
// each file kept only when its digest is the list's, a release kept whole or not at all, a
// window's release left alone while it is held, and what the keeper answers.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  addressOf,
  COUNTING,
  filesOf,
  keeperOf,
  KINDS,
  releaseOf,
  withoutCounting,
  writeKeeper,
} from "./keep-lib.mjs";

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const PAGE = '<!doctype html><meta name="zemp-release" content="" /><p>the app</p>';
const HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};

/** A small release's files, by address. */
function files(changes = {}) {
  const made = new Map([
    ["/", Buffer.from(PAGE)],
    ["/app/", Buffer.from("<!doctype html><p>moved</p>")],
    ["/counted.html", Buffer.from("<!doctype html><p>counted</p>")],
    ["/favicon.svg", Buffer.from("<svg/>")],
    ["/assets/app-1.js", Buffer.from("console.log('app')")],
    ["/assets/worker-1.js", Buffer.from("console.log('worker')")],
    ["/assets/zemp_worker_bg-1.wasm", Buffer.from("the engine")],
    ["/assets/zemp_paper_bg-1.wasm", Buffer.from("typst")],
    ["/assets/paper-Serif-1.otf", Buffer.from("a font of a paper")],
    ["/assets/Sans-1.woff2", Buffer.from("a font of the app")],
  ]);
  for (const [address, bytes] of Object.entries(changes)) {
    if (bytes === null) made.delete(address);
    else made.set(address, Buffer.from(bytes));
  }
  return made;
}

test("a built file's address: a folder's page is asked for by the folder", () => {
  assert.equal(addressOf("index.html"), "/");
  assert.equal(addressOf(path.join("app", "index.html")), "/app/");
  assert.equal(addressOf("counted.html"), "/counted.html");
  assert.equal(addressOf(path.join("assets", "app-1.js")), "/assets/app-1.js");
});

test("the files of a built folder are the app's: not the host's own, the keeper, or a packed copy", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-keep-"));
  try {
    fs.mkdirSync(path.join(dir, "assets"));
    fs.mkdirSync(path.join(dir, "app"));
    for (const [name, text] of [
      ["index.html", PAGE],
      ["app/index.html", "moved"],
      ["_headers", "/*"],
      ["_routes.json", "{}"],
      ["_worker.js", "export default {}"],
      ["sw.js", "old keeper"],
      ["assets/app-1.js", "app"],
      ["assets/zemp_worker_bg-1.wasm", "engine"],
      ["assets/zemp_worker_bg-1.wasm.br", "packed"],
    ]) {
      fs.writeFileSync(path.join(dir, name), text);
    }
    assert.deepEqual([...filesOf(dir).keys()].sort(), [
      "/",
      "/app/",
      "/assets/app-1.js",
      "/assets/zemp_worker_bg-1.wasm",
    ]);
    // The folder made a release: its page told the id, the keeper written with the list.
    const release = writeKeeper(dir, { version: "9.9.9", headers: HEADERS });
    const page = fs.readFileSync(path.join(dir, "index.html"), "utf8");
    assert.ok(page.includes(`<meta name="zemp-release" content="${release.id}" />`));
    const keeper = fs.readFileSync(path.join(dir, "sw.js"), "utf8");
    assert.ok(keeper.includes(`"id":"${release.id}"`));
    assert.ok(keeper.includes('"version":"9.9.9"'));
    // Made again from the folder as it now is, it is the same release.
    assert.deepEqual(writeKeeper(dir, { version: "9.9.9", headers: HEADERS }), release);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
});

test("a release lists every file with its size and digest, the page as it is told its id", () => {
  const { release, page } = releaseOf(files(), "1.2.3");
  assert.match(release.id, /^[0-9a-f]{16}$/);
  assert.equal(release.version, "1.2.3");
  assert.equal(page.toString(), PAGE.replace('content=""', `content="${release.id}"`));
  assert.deepEqual(
    release.files.map((file) => file.path),
    [...files().keys()].sort(),
  );
  for (const file of release.files) {
    const bytes = file.path === "/" ? page : files().get(file.path);
    assert.equal(file.bytes, bytes.length, file.path);
    assert.equal(file.sha256, sha256(bytes), file.path);
  }
});

test("the Paper module, a paper's fonts and the word lists are kept when asked for; everything else at the start", () => {
  const { release } = releaseOf(files(), "1.2.3");
  assert.deepEqual(
    release.files.filter((file) => !file.start).map((file) => file.path),
    ["/assets/paper-Serif-1.otf", "/assets/zemp_paper_bg-1.wasm"],
  );
  // And the word lists of Spelling (release 0.4, step 23), each kept when it is first wanted,
  // and the pictures of the notation, which travel with the module (release 0.4.1, step 16b).
  const spelt = releaseOf(
    files({
      "/assets/paper-words-en-gb-1.js": "export const dic = 'words'",
      "/assets/paper-words-notice-1.js": "export const british = 'notice'",
      "/assets/paper-math-pictures-1.json": '{"pictures":{}}',
      "/assets/paper-1.js": "console.log('the Paper place')",
      // And the studies of the example projects (release 0.4.1, step 18b), each fetched only
      // when its reader asks for it. A zip that is not a study's is kept with the rest.
      "/assets/study-orings-0123456789.zip": "a study",
      "/assets/other-1.zip": "another zip",
    }),
    "1.2.3",
  ).release;
  assert.deepEqual(
    spelt.files.filter((file) => !file.start).map((file) => file.path),
    [
      "/assets/paper-Serif-1.otf",
      "/assets/paper-math-pictures-1.json",
      "/assets/paper-words-en-gb-1.js",
      "/assets/paper-words-notice-1.js",
      "/assets/study-orings-0123456789.zip",
      "/assets/zemp_paper_bg-1.wasm",
    ],
  );
  assert.equal(spelt.files.find((file) => file.path === "/assets/other-1.zip").start, true);
  // And the three files of the engine's build (release 0.5, steps 3 and 4; #384, point 2):
  // the readers, fetched when a file or a run first wants them; and the help pages and the
  // sample datasets, which the page fetches after its start, or when a page of Help or a
  // script first wants them, and never ahead where the browser is saving data. Each is kept
  // as it passes.
  const engine = releaseOf(
    files({
      "/assets/zeff-help-0.11.0-0123456789abcdef.txt": "the help pages",
      "/assets/zeff-data-0.11.0-0123456789abcdef.bin": "the sample datasets",
      "/assets/zeff-readers-0.11.0-0123456789abcdef.wasm": "the readers",
    }),
    "1.2.3",
  ).release;
  assert.deepEqual(
    engine.files.filter((file) => !file.start).map((file) => file.path),
    [
      "/assets/paper-Serif-1.otf",
      "/assets/zeff-data-0.11.0-0123456789abcdef.bin",
      "/assets/zeff-help-0.11.0-0123456789abcdef.txt",
      "/assets/zeff-readers-0.11.0-0123456789abcdef.wasm",
      "/assets/zemp_paper_bg-1.wasm",
    ],
  );
  // A text or a binary file of another name is the app's own, and is kept with the release.
  const other = releaseOf(
    files({ "/assets/notes-1.txt": "notes", "/assets/table-1.bin": "table" }),
    "1.2.3",
  ).release;
  for (const kept of ["/assets/notes-1.txt", "/assets/table-1.bin"]) {
    assert.equal(other.files.find((file) => file.path === kept).start, true, kept);
  }
});

test("two releases that differ in one byte, or one file, are two releases", () => {
  const id = (changes) => releaseOf(files(changes), "1.2.3").release.id;
  const first = id();
  assert.equal(id(), first);
  assert.notEqual(id({ "/assets/app-1.js": "console.log('app!')" }), first);
  assert.notEqual(id({ "/": `${PAGE}<p>more</p>` }), first);
  assert.notEqual(id({ "/favicon.svg": null }), first);
  assert.notEqual(id({ "/assets/more-1.js": "more" }), first);
  // The version is said, and is not what makes a release.
  assert.equal(releaseOf(files(), "9.9.9").release.id, first);
});

test("a release made from another's files is told its own id", () => {
  const first = releaseOf(files(), "1.2.3");
  const again = releaseOf(files({ "/": first.page.toString() }), "1.2.3");
  assert.deepEqual(again.release, first.release);
  const newer = releaseOf(
    files({ "/": first.page.toString(), "/assets/app-1.js": "newer" }),
    "1.2.4",
  );
  assert.notEqual(newer.release.id, first.release.id);
  assert.ok(newer.page.toString().includes(`content="${newer.release.id}"`));
});

test("a build is refused where a file is of an unknown kind, or the page has no place for the id", () => {
  assert.throws(
    () => releaseOf(files({ "/assets/data.dat": "x" }), "1"),
    /kind the keeper does not know/,
  );
  assert.throws(() => releaseOf(files({ "/": "<p>no place</p>" }), "1"), /no one place/);
  assert.throws(() => releaseOf(files({ "/": null }), "1"), /no page at its root/);
});

test("the keeper answers every kind of file the build lets into a release", () => {
  const source = fs.readFileSync(fileURLToPath(new URL("./keeper.js", import.meta.url)), "utf8");
  const types = /const TYPES = \{([^}]*)\}/.exec(source);
  const kinds = [...types[1].matchAll(/^\s*(\w+):/gm)].map((found) => found[1]);
  assert.deepEqual(kinds.sort(), [...KINDS].sort());
});

// A browser of this test's making, in which a keeper runs.

/** The host: each address with what it answers, and a note of every asking. */
function host(answers) {
  const asked = [];
  const fetch = async (what, given = {}) => {
    const address = typeof what === "string" ? what : new URL(what.url).pathname;
    asked.push(`${address} ${given.cache ?? "passed on"}`);
    let answer = answers.get(address);
    if (typeof answer === "function") answer = answer(given.cache ?? "passed on");
    if (answer === undefined) return new Response("no such file", { status: 503 });
    if (answer instanceof Response) return answer;
    return new Response(answer, { status: 200 });
  };
  return { asked, fetch };
}

/** What the browser keeps for a site: releases by name, each a set of answers by address. */
function storage() {
  const kept = new Map();
  const cacheOf = (name) => {
    if (!kept.has(name)) kept.set(name, new Map());
    const mine = kept.get(name);
    return {
      match: async (address) => mine.get(address)?.clone(),
      matchAll: async () => [...mine.values()].map((one) => one.clone()),
      put: async (address, answer) => void mine.set(address, answer),
      keys: async () =>
        [...mine.keys()].map((address) => ({ url: `https://lite.example${address}` })),
    };
  };
  return {
    kept,
    caches: {
      open: async (name) => cacheOf(name),
      // As the browser's: a release looked in by its name is not made where it is not held.
      match: async (address, how) => kept.get(how.cacheName)?.get(address)?.clone(),
      keys: async () => [...kept.keys()],
      delete: async (name) => kept.delete(name),
    },
  };
}

/** The browser's locks: what is held now, by name. */
function locks() {
  const holding = [];
  return {
    holding,
    locks: {
      request: async (name, _how, work) => {
        holding.push(name);
        try {
          return await work();
        } finally {
          holding.splice(holding.indexOf(name), 1);
        }
      },
      query: async () => ({ held: holding.map((name) => ({ name })) }),
    },
  };
}

/** A keeper of this release, started in a browser with this host and this storage. */
function keeperIn({ release, answers, store = storage(), locking = locks() }) {
  const hosted = host(answers);
  const heard = new Map();
  const said = { skipped: 0, claimed: 0 };
  const self = {
    addEventListener: (name, hears) => heard.set(name, hears),
    skipWaiting: async () => void (said.skipped += 1),
    clients: { claim: async () => void (said.claimed += 1) },
    location: { origin: "https://lite.example" },
    navigator: locking === null ? {} : { locks: locking.locks },
  };
  // The keeper's own waiting never holds this test's process open. Its waits before asking
  // the host again (ten seconds at most; release 0.4, step 24a) pass at once, on a clock of
  // this test's that they move on; its long wait, for a keeper to take over, is the real one.
  const clock = { at: 0, waits: [] };
  const later = (work, ms) => {
    if (ms > 10000) return setTimeout(work, ms).unref();
    clock.at += ms;
    clock.waits.push(ms);
    return setTimeout(work, 0);
  };
  new Function("self", "caches", "fetch", "setTimeout", "Date", keeperOf(release, HEADERS))(
    self,
    store.caches,
    hosted.fetch,
    later,
    { now: () => clock.at },
  );
  /** Send the keeper an event and wait for what it asks to be waited for. */
  const send = async (name, event = {}) => {
    const waited = [];
    let answer;
    heard.get(name)({
      ...event,
      waitUntil: (work) => waited.push(work),
      respondWith: (work) => (answer = work),
    });
    const answered = answer === undefined ? undefined : await answer;
    await Promise.all(waited);
    return answered;
  };
  const asking = (address, more = {}) => ({
    request: new Request(`https://lite.example${address}`, more),
  });
  /** Ask the keeper something as a page does, and hear its answer. */
  const ask = async (what) => {
    let told;
    await send("message", {
      data: { zemp: what },
      ports: [{ postMessage: (one) => (told = one) }],
    });
    return told;
  };
  return {
    ...hosted,
    store,
    said,
    send,
    asking,
    ask,
    locking,
    clock,
    name: `zemp-lite-kept-${release.id}`,
  };
}

/** A release of the small files, with a host that answers each as it is. */
function made(changes = {}, version = "1.2.3") {
  const { release, page } = releaseOf(files(changes), version);
  const answers = new Map(files(changes));
  answers.set("/", page);
  return { release, page, answers };
}

test("a release is kept at the start: every file but a paper's, each with the host's headers and its type", async () => {
  const { release, page, answers } = made();
  const keeper = keeperIn({ release, answers });
  await keeper.send("install");
  const kept = keeper.store.kept.get(keeper.name);
  assert.deepEqual(
    [...kept.keys()].sort(),
    release.files.filter((file) => file.start).map((file) => file.path),
  );
  assert.equal(keeper.said.skipped, 1);
  const root = kept.get("/");
  assert.equal(await root.clone().text(), page.toString());
  assert.equal(root.headers.get("Content-Type"), "text/html; charset=utf-8");
  assert.equal(root.headers.get("Cross-Origin-Opener-Policy"), "same-origin");
  assert.equal(root.headers.get("Cross-Origin-Embedder-Policy"), "require-corp");
  assert.equal(kept.get("/app/").headers.get("Content-Type"), "text/html; charset=utf-8");
  assert.equal(
    kept.get("/assets/zemp_worker_bg-1.wasm").headers.get("Content-Type"),
    "application/wasm",
  );
  assert.equal(
    kept.get("/assets/app-1.js").headers.get("Content-Type"),
    "text/javascript; charset=utf-8",
  );
  assert.equal(kept.get("/assets/Sans-1.woff2").headers.get("Content-Length"), "17");
  // Each was asked for once, as the browser usually asks.
  assert.ok(keeper.asked.every((one) => one.endsWith(" default")));
  assert.equal(keeper.asked.length, kept.size);
  await keeper.send("activate");
  assert.equal(keeper.said.claimed, 1);
});

test("the release's lock is held while it is kept, and until the keeper answers for the site", async () => {
  const { release, answers } = made();
  const keeper = keeperIn({ release, answers });
  const lock = `zemp-lite-release-${release.id}`;
  let during = null;
  answers.set("/assets/app-1.js", () => {
    during = [...keeper.locking.holding];
    return files().get("/assets/app-1.js");
  });
  await keeper.send("install");
  assert.deepEqual(during, [lock]);
  assert.deepEqual(keeper.locking.holding, [lock]);
  await keeper.send("activate");
  await new Promise((done) => setTimeout(done, 5));
  assert.deepEqual(keeper.locking.holding, []);
});

test("a wrong file the browser had kept is asked for afresh, and the right one kept", async () => {
  const { release, answers } = made();
  const right = files().get("/assets/Sans-1.woff2");
  answers.set("/assets/Sans-1.woff2", (how) => (how === "reload" ? right : PAGE));
  const keeper = keeperIn({ release, answers });
  await keeper.send("install");
  const kept = keeper.store.kept.get(keeper.name).get("/assets/Sans-1.woff2");
  assert.equal(await kept.clone().text(), right.toString());
  assert.deepEqual(
    keeper.asked.filter((one) => one.startsWith("/assets/Sans-1.woff2")),
    ["/assets/Sans-1.woff2 default", "/assets/Sans-1.woff2 reload"],
  );
  assert.equal(keeper.said.skipped, 1);
});

test("a file answered with the app's page is refused, and the keeper is not installed", async () => {
  const { release, answers } = made();
  answers.set("/assets/worker-1.js", PAGE);
  const keeper = keeperIn({ release, answers });
  await assert.rejects(
    keeper.send("install"),
    /\/assets\/worker-1\.js is not the file of this release/,
  );
  assert.equal(keeper.said.skipped, 0);
  // Nothing of the release is left, and each of the other files was let arrive first.
  assert.equal(keeper.store.kept.has(keeper.name), false);
  assert.deepEqual(keeper.locking.holding, []);
});

test("a keeping that fails leaves a release that was already kept as it was", async () => {
  const { release, answers } = made();
  const store = storage();
  await keeperIn({ release, answers, store }).send("install");
  // The browser lost one file of it; a keeper of the same release is installed again, and
  // the host does not send the file.
  store.kept.get(`zemp-lite-kept-${release.id}`).delete("/assets/Sans-1.woff2");
  answers.delete("/assets/Sans-1.woff2");
  const keeper = keeperIn({ release, answers, store });
  await assert.rejects(keeper.send("install"), /could not be fetched/);
  assert.equal(
    store.kept.get(keeper.name).size,
    release.files.filter((file) => file.start).length - 1,
  );
});

test("a file that was fetched and is not found where it was put fails the keeping", async () => {
  const { release, answers } = made();
  const store = storage();
  const open = store.caches.open;
  // A browser that says a file is kept and does not keep it.
  store.caches.open = async (name) => {
    const cache = await open(name);
    return {
      ...cache,
      put: async (address, answer) =>
        address === "/favicon.svg" ? undefined : cache.put(address, answer),
    };
  };
  const keeper = keeperIn({ release, answers, store });
  await assert.rejects(keeper.send("install"), /\/favicon\.svg was fetched and is not kept/);
  assert.equal(keeper.said.skipped, 0);
  assert.equal(store.kept.has(keeper.name), false);
});

/** The host's "not yet" for a built file it does not hold (`host-worker.js`). */
const notYet = (after) =>
  new Response("This file is not at this place of the host yet.\n", {
    status: 503,
    headers: after === null ? {} : { "retry-after": after },
  });

test("a file the host goes on saying is not there yet stops the keeping, after it was asked for again for half a minute", async () => {
  const { release, answers } = made();
  answers.set("/assets/zemp_worker_bg-1.wasm", () => notYet("5"));
  const keeper = keeperIn({ release, answers });
  await assert.rejects(keeper.send("install"), /could not be fetched: the host answered 503/);
  assert.equal(keeper.said.skipped, 0);
  // Asked at once and after each five seconds up to the thirtieth.
  assert.equal(
    keeper.asked.filter((one) => one.startsWith("/assets/zemp_worker_bg-1.wasm")).length,
    7,
  );
  assert.deepEqual(keeper.clock.waits, [5000, 5000, 5000, 5000, 5000, 5000]);
  assert.equal(keeper.store.kept.has(keeper.name), false);
});

test("a file the host says is not there yet is asked for again after the wait it gives, and the release is kept", async () => {
  const { release, answers } = made();
  const engine = answers.get("/assets/zemp_worker_bg-1.wasm");
  let asked = 0;
  answers.set("/assets/zemp_worker_bg-1.wasm", () => {
    asked += 1;
    return asked <= 2 ? notYet("2") : engine;
  });
  const keeper = keeperIn({ release, answers });
  await keeper.send("install");
  assert.equal(asked, 3);
  assert.deepEqual(keeper.clock.waits, [2000, 2000]);
  assert.equal(keeper.said.skipped, 1);
  assert.equal(
    keeper.store.kept.get(keeper.name).size,
    release.files.filter((file) => file.start).length,
  );
});

test("the wait before a file is asked for again is never under a second nor over ten, and five where the host gives none", async () => {
  for (const [after, wait] of [
    ["0", 1000],
    ["3600", 10000],
    [null, 5000],
    ["soon", 5000],
  ]) {
    const { release, answers } = made();
    const engine = answers.get("/assets/zemp_worker_bg-1.wasm");
    let asked = 0;
    answers.set("/assets/zemp_worker_bg-1.wasm", () => {
      asked += 1;
      return asked === 1 ? notYet(after) : engine;
    });
    const keeper = keeperIn({ release, answers });
    await keeper.send("install");
    assert.deepEqual(keeper.clock.waits, [wait], String(after));
  }
});

test("a file the host refuses in any other way stops the keeping at once", async () => {
  const { release, answers } = made();
  answers.set("/assets/zemp_worker_bg-1.wasm", () => new Response("no such file", { status: 404 }));
  const keeper = keeperIn({ release, answers });
  await assert.rejects(keeper.send("install"), /could not be fetched: the host answered 404/);
  assert.deepEqual(keeper.clock.waits, []);
  assert.equal(
    keeper.asked.filter((one) => one.startsWith("/assets/zemp_worker_bg-1.wasm")).length,
    1,
  );
});

test("a file an older release keeps, checked then, is taken from it and not fetched again", async () => {
  const older = made();
  const store = storage();
  await keeperIn({ ...older, store }).send("install");
  const newer = made({ "/assets/app-1.js": "console.log('newer')", "/": older.page.toString() });
  const keeper = keeperIn({ ...newer, store });
  await keeper.send("install");
  // Only what changed was asked of the host: the page, told a new id, and the script.
  assert.deepEqual(keeper.asked.sort(), ["/ default", "/assets/app-1.js default"]);
  const kept = store.kept.get(keeper.name);
  assert.equal(await kept.get("/assets/zemp_worker_bg-1.wasm").clone().text(), "the engine");
  assert.equal(await kept.get("/assets/app-1.js").clone().text(), "console.log('newer')");
  // Both releases are kept, each whole.
  assert.equal(store.kept.size, 2);
  assert.equal(
    await store.kept
      .get(`zemp-lite-kept-${older.release.id}`)
      .get("/assets/app-1.js")
      .clone()
      .text(),
    "console.log('app')",
  );
});

test("what is kept is answered from what is kept: the page, a page without its ending, a worker asked for under its own address", async () => {
  const { release, page, answers } = made();
  const keeper = keeperIn({ release, answers });
  await keeper.send("install");
  keeper.asked.length = 0;
  for (const address of ["/", "/index.html", "/?from=a-link"]) {
    const answer = await keeper.send("fetch", keeper.asking(address));
    assert.equal(await answer.text(), page.toString(), address);
    assert.equal(answer.headers.get("Cross-Origin-Embedder-Policy"), "require-corp", address);
  }
  assert.equal(
    await (await keeper.send("fetch", keeper.asking("/app/index.html"))).text(),
    "<!doctype html><p>moved</p>",
  );
  assert.equal(
    await (await keeper.send("fetch", keeper.asking("/counted"))).text(),
    "<!doctype html><p>counted</p>",
  );
  const worker = await keeper.send("fetch", keeper.asking("/assets/worker-1.js?worker=abc-1"));
  assert.equal(await worker.text(), "console.log('worker')");
  assert.equal(worker.headers.get("Cross-Origin-Embedder-Policy"), "require-corp");
  assert.deepEqual(keeper.asked, []);
});

test("what is not the app's is left to the browser", async () => {
  const { release, answers } = made();
  const keeper = keeperIn({ release, answers });
  await keeper.send("install");
  keeper.asked.length = 0;
  assert.equal(await keeper.send("fetch", keeper.asking("/empty-the-storage")), undefined);
  assert.equal(await keeper.send("fetch", keeper.asking("/sw.js")), undefined);
  assert.equal(await keeper.send("fetch", keeper.asking("/", { method: "POST" })), undefined);
  assert.equal(
    await keeper.send(
      "fetch",
      keeper.asking("/assets/app-1.js", { headers: { Range: "bytes=0-9" } }),
    ),
    undefined,
  );
  assert.equal(
    await keeper.send("fetch", {
      request: new Request("https://elsewhere.example/assets/app-1.js"),
    }),
    undefined,
  );
  assert.deepEqual(keeper.asked, []);
});

test("a paper's file is passed on from the host the first time, kept if it is the file, and answered from what is kept after", async () => {
  const { release, answers } = made();
  const keeper = keeperIn({ release, answers });
  await keeper.send("install");
  keeper.asked.length = 0;
  const first = await keeper.send("fetch", keeper.asking("/assets/zemp_paper_bg-1.wasm"));
  assert.equal(await first.text(), "typst");
  assert.deepEqual(keeper.asked, ["/assets/zemp_paper_bg-1.wasm passed on"]);
  const kept = keeper.store.kept.get(keeper.name).get("/assets/zemp_paper_bg-1.wasm");
  assert.equal(kept.headers.get("Content-Type"), "application/wasm");
  const second = await keeper.send("fetch", keeper.asking("/assets/zemp_paper_bg-1.wasm"));
  assert.equal(await second.text(), "typst");
  assert.equal(keeper.asked.length, 1);
});

test("a keeper told to leave removes every release kept and keeps nothing more: a file still arriving is passed on and not kept, and no store is made again", async () => {
  // Release 0.5, step 6 (#456, point 2): the app's own copies are removed where they cannot
  // be brought up to date. Seen on GitHub in WebKit: a large file that was still arriving
  // through the keeper came after the removal, and a store of the old release was there again.
  const paper = "/assets/zemp_paper_bg-1.wasm";
  const { release, answers } = made();
  const keeper = keeperIn({ release, answers });
  await keeper.send("install");
  assert.equal(keeper.store.kept.has(keeper.name), true);
  // The host sends the paper's file in two parts, the second when this test says.
  let rest = () => {};
  answers.set(
    paper,
    () =>
      new Response(
        new ReadableStream({
          start(sent) {
            sent.enqueue(new TextEncoder().encode("ty"));
            rest = () => {
              sent.enqueue(new TextEncoder().encode("pst"));
              sent.close();
            };
          },
        }),
        { status: 200 },
      ),
  );
  const arriving = keeper.send("fetch", keeper.asking(paper));
  await new Promise((soon) => setTimeout(soon, 0));
  // Told to leave: it says it has, and nothing of the app is kept.
  assert.deepEqual(await keeper.ask("leave"), { left: true });
  assert.deepEqual([...keeper.store.kept.keys()], []);
  // The file comes: the page has it whole, and it is not kept.
  rest();
  assert.equal(await (await arriving).text(), "typst");
  assert.deepEqual([...keeper.store.kept.keys()], []);
  // Asked for files afterwards, of this release and of another: each is the host's, and no
  // store is opened for it; nor by a page that asks what is kept, or asks for a tidying.
  keeper.asked.length = 0;
  assert.equal(await (await keeper.send("fetch", keeper.asking("/favicon.svg"))).text(), "<svg/>");
  await keeper.send("fetch", keeper.asking("/assets/app-0.js"));
  assert.deepEqual(keeper.asked, ["/favicon.svg passed on", "/assets/app-0.js passed on"]);
  await keeper.ask("state");
  await keeper.ask("tidy");
  assert.deepEqual([...keeper.store.kept.keys()], []);
});

test("a keeper told to leave while it is arriving keeps nothing: its keeping fails, and nothing of its release is left", async () => {
  const { release, answers } = made();
  const store = storage();
  // Another release is kept already, by the keeper before this one.
  const before = made({ "/assets/app-1.js": "an older app" }, "1.2.2");
  await keeperIn({ release: before.release, answers: before.answers, store }).send("install");
  const keeper = keeperIn({ release, answers, store });
  assert.deepEqual(await keeper.ask("leave"), { left: true });
  assert.deepEqual([...store.kept.keys()], []);
  await assert.rejects(keeper.send("install"), /told to leave/);
  assert.equal(keeper.said.skipped, 0);
  assert.deepEqual([...store.kept.keys()], []);
});

test("a study is not asked of the host when a release is kept: asked for, it is passed on, kept as a zip if it is the file, and answered from what is kept after", async () => {
  const study = "/assets/study-orings-0123456789.zip";
  const { release, answers } = made({ [study]: "a study, zipped" });
  const keeper = keeperIn({ release, answers });
  await keeper.send("install");
  assert.equal(
    keeper.asked.some((one) => one.startsWith(study)),
    false,
  );
  assert.equal(keeper.store.kept.get(keeper.name).has(study), false);
  keeper.asked.length = 0;
  const first = await keeper.send("fetch", keeper.asking(study));
  assert.equal(await first.text(), "a study, zipped");
  assert.deepEqual(keeper.asked, [`${study} passed on`]);
  const kept = keeper.store.kept.get(keeper.name).get(study);
  assert.equal(kept.headers.get("Content-Type"), "application/zip");
  assert.equal(kept.headers.get("Content-Length"), "15");
  // With the host gone the study is answered all the same.
  answers.delete(study);
  const second = await keeper.send("fetch", keeper.asking(study));
  assert.equal(await second.text(), "a study, zipped");
  assert.equal(keeper.asked.length, 1);
});

test("a study the host answers with something else is passed on as sent and never kept", async () => {
  const study = "/assets/study-orings-0123456789.zip";
  const { release, answers } = made({ [study]: "a study, zipped" });
  answers.set(study, "a study, cut sh");
  const keeper = keeperIn({ release, answers });
  await keeper.send("install");
  const answer = await keeper.send("fetch", keeper.asking(study));
  assert.equal(await answer.text(), "a study, cut sh");
  assert.equal(keeper.store.kept.get(keeper.name).has(study), false);
});

test("a paper's file that is not the file is passed on as the host sent it, and never kept", async () => {
  const { release, answers } = made();
  answers.set("/assets/paper-Serif-1.otf", PAGE);
  const keeper = keeperIn({ release, answers });
  await keeper.send("install");
  const answer = await keeper.send("fetch", keeper.asking("/assets/paper-Serif-1.otf"));
  assert.equal(await answer.text(), PAGE);
  assert.equal(keeper.store.kept.get(keeper.name).has("/assets/paper-Serif-1.otf"), false);
  // Nor is an answer that is not a file.
  answers.delete("/assets/zemp_paper_bg-1.wasm");
  assert.equal(
    (await keeper.send("fetch", keeper.asking("/assets/zemp_paper_bg-1.wasm"))).status,
    503,
  );
  assert.equal(keeper.store.kept.get(keeper.name).has("/assets/zemp_paper_bg-1.wasm"), false);
});

test("a window still open on an older release is answered with that release's files; a file of no release, by the host", async () => {
  const older = made({ "/assets/old-1.js": "console.log('old')" });
  const store = storage();
  await keeperIn({ ...older, store }).send("install");
  const newer = made({ "/assets/app-1.js": "console.log('newer')" });
  const keeper = keeperIn({ ...newer, store });
  await keeper.send("install");
  keeper.asked.length = 0;
  const old = await keeper.send("fetch", keeper.asking("/assets/old-1.js?worker=x"));
  assert.equal(await old.text(), "console.log('old')");
  assert.deepEqual(keeper.asked, []);
  // The same address in both is this release's.
  assert.equal(
    await (await keeper.send("fetch", keeper.asking("/assets/app-1.js"))).text(),
    "console.log('newer')",
  );
  assert.equal((await keeper.send("fetch", keeper.asking("/assets/nothing-1.js"))).status, 503);
  assert.deepEqual(keeper.asked, ["/assets/nothing-1.js passed on"]);
});

test("tidying removes a release no window holds, and never this one or one that is held", async () => {
  const store = storage();
  const locking = locks();
  const releases = [];
  for (const text of ["one", "two", "three"]) {
    const next = made({ "/assets/app-1.js": text });
    releases.push(next.release.id);
    await keeperIn({ ...next, store, locking }).send("install");
  }
  const newest = made({ "/assets/app-1.js": "four" });
  const keeper = keeperIn({ ...newest, store, locking });
  await keeper.send("install");
  await keeper.send("activate");
  await new Promise((done) => setTimeout(done, 5));
  const before = await keeper.ask("state");
  assert.equal(before.release, newest.release.id);
  assert.deepEqual(before.releases.sort(), [...releases, newest.release.id].sort());
  const startBytes = (release) =>
    release.files.filter((file) => file.start).reduce((sum, file) => sum + file.bytes, 0);
  assert.ok(before.bytes > startBytes(newest.release));
  // A window is open on the second release.
  locking.holding.length = 0;
  locking.holding.push(`zemp-lite-release-${releases[1]}`);
  const after = await keeper.ask("tidy");
  assert.deepEqual(after.releases.sort(), [releases[1], newest.release.id].sort());
  // It is closed: its release goes at the next tidying, and this one stays.
  locking.holding.length = 0;
  assert.deepEqual((await keeper.ask("tidy")).releases, [newest.release.id]);
  assert.equal((await keeper.ask("state")).bytes, startBytes(newest.release));
});

test("a counting asked for while a release is removed does not bring that release back, empty", async () => {
  // The browser makes a store that is opened under a name it does not hold (as `storage`
  // does). A counting that has listed an old release, and opens it after a tidying removed
  // it, would leave its name behind; no window asks for the tidying twice.
  const store = storage();
  const locking = locks();
  const old = made({ "/assets/app-1.js": "one" });
  await keeperIn({ ...old, store, locking }).send("install");
  const newest = made({ "/assets/app-1.js": "two" });
  const keeper = keeperIn({ ...newest, store, locking });
  await keeper.send("install");
  await keeper.send("activate");
  await new Promise((done) => setTimeout(done, 5));
  locking.holding.length = 0;
  const oldName = `zemp-lite-kept-${old.release.id}`;
  assert.deepEqual([...store.kept.keys()].sort(), [oldName, keeper.name].sort());
  // The counting is held up as it opens the old release, and the tidying is asked meanwhile.
  const open = store.caches.open;
  let reached;
  const there = new Promise((done) => (reached = done));
  let go;
  const held = new Promise((done) => (go = done));
  store.caches.open = async (name) => {
    if (name === oldName) {
      reached();
      await held;
    }
    return open(name);
  };
  const counted = keeper.ask("state");
  await there;
  const tidied = keeper.ask("tidy");
  await new Promise((done) => setTimeout(done, 5));
  go();
  assert.deepEqual((await counted).releases.sort(), [old.release.id, newest.release.id].sort());
  assert.deepEqual((await tidied).releases, [newest.release.id]);
  assert.deepEqual([...store.kept.keys()], [keeper.name]);
});

test("askings that come together are answered by one counting, and one that comes after a counting has begun by the next", async () => {
  // Release 0.5, step 41a (#456): a page asks several times in one moment as a keeper takes
  // over, and a counting reads what is kept. Each counting lists the releases once.
  const store = storage();
  const newest = made();
  const keeper = keeperIn({ ...newest, store });
  await keeper.send("install");
  await keeper.send("activate");
  await new Promise((done) => setTimeout(done, 5));
  const keys = store.caches.keys;
  let countings = 0;
  store.caches.keys = async () => {
    countings += 1;
    return keys();
  };
  // A counting can be held up when it has read what is kept, and before it answers.
  const open = store.caches.open;
  let reached = () => {};
  let go = () => {};
  let held = Promise.resolve();
  store.caches.open = async (name) => {
    const cache = await open(name);
    return {
      ...cache,
      matchAll: async () => {
        const all = await cache.matchAll();
        reached();
        await held;
        return all;
      },
    };
  };
  // Six at once: one counting, and every asking hears it.
  const together = await Promise.all(Array.from({ length: 6 }, () => keeper.ask("state")));
  assert.equal(countings, 1);
  for (const said of together) {
    assert.deepEqual(said, together[0]);
    assert.equal(said.release, newest.release.id);
  }
  // One is held up in its counting. Three that come meanwhile share the next counting, which
  // reads what was kept after they asked.
  const there = new Promise((done) => (reached = done));
  held = new Promise((done) => (go = done));
  const first = keeper.ask("state");
  await there;
  reached = () => {};
  const later = [keeper.ask("state"), keeper.ask("state"), keeper.ask("state")];
  await new Promise((done) => setTimeout(done, 5));
  assert.equal(countings, 2);
  store.kept
    .get(keeper.name)
    .set("/assets/late-1.js", new Response("late", { headers: { "Content-Length": "4" } }));
  held = Promise.resolve();
  go();
  const before = await first;
  const after = await Promise.all(later);
  assert.equal(countings, 3);
  for (const said of after) assert.equal(said.bytes, before.bytes + 4);
  // A tidying takes its own turn, and an asking after it a counting of its own.
  await keeper.ask("tidy");
  await keeper.ask("state");
  assert.equal(countings, 6);
});

test("a file looked for in a release that was removed a moment before does not bring that release back", async () => {
  const store = storage();
  const locking = locks();
  const old = made({ "/assets/app-1.js": "one" });
  await keeperIn({ ...old, store, locking }).send("install");
  const newest = made({ "/assets/app-1.js": "two" });
  const keeper = keeperIn({ ...newest, store, locking });
  await keeper.send("install");
  await keeper.send("activate");
  await new Promise((done) => setTimeout(done, 5));
  const oldName = `zemp-lite-kept-${old.release.id}`;
  // The old release goes just after the releases were listed, as where a tidying or a newer
  // keeper removes it then.
  const keys = store.caches.keys;
  const removedAfterListing = () => {
    store.caches.keys = async () => {
      const names = await keys();
      store.kept.delete(oldName);
      store.caches.keys = keys;
      return names;
    };
  };
  // A window asks for a built file of no release this keeper holds: the host answers, here
  // that it has no such file.
  removedAfterListing();
  const answer = await keeper.send("fetch", keeper.asking("/assets/app-0.js"));
  assert.equal(answer.status, 503);
  assert.deepEqual([...store.kept.keys()], [keeper.name]);
  // And a keeper that looks in the older releases for a file it is to keep, the same.
  await keeperIn({ ...old, store, locking }).send("install");
  assert.deepEqual([...store.kept.keys()].sort(), [oldName, keeper.name].sort());
  const next = made({ "/assets/app-1.js": "three" });
  const third = keeperIn({ ...next, store, locking });
  removedAfterListing();
  await third.send("install");
  assert.deepEqual([...store.kept.keys()].sort(), [keeper.name, third.name].sort());
});

test("a browser without locks removes nothing when asked to tidy, and the older releases when a keeper takes over", async () => {
  const store = storage();
  const older = made();
  await keeperIn({ ...older, store, locking: null }).send("install");
  const newer = made({ "/assets/app-1.js": "newer" });
  const keeper = keeperIn({ ...newer, store, locking: null });
  await keeper.send("install");
  assert.equal((await keeper.ask("tidy")).releases.length, 2);
  await keeper.send("activate");
  assert.deepEqual((await keeper.ask("state")).releases, [newer.release.id]);
});

// The host's own counting line (Cloudflare Pages sets it at the end of a page's body as it
// sends the page): the one thing a page may carry besides what the build made.

const LINE =
  "<!-- Cloudflare Pages Analytics --><script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{\"token\": \"0123456789abcdef0123456789abcdef\"}'></script><!-- Cloudflare Pages Analytics -->";
/** A page as the host sends it: the line set just before the end of its body. */
const counted = (page) => Buffer.from(page.toString().replace("</body>", `${LINE}</body>`));
const WHOLE = {
  "/": '<!doctype html><html><head><meta name="zemp-release" content="" /></head><body>\n  <p>the app</p>\n  </body>\n</html>\n',
  "/app/": "<!doctype html><html><body><p>moved</p></body></html>\n",
  "/counted.html": "<!doctype html><html><body><p>counted</p></body></html>\n",
};

test("the keeper and the check of an address hold the same counting line, and take it out of a page whole", () => {
  const source = fs.readFileSync(fileURLToPath(new URL("./keeper.js", import.meta.url)), "utf8");
  const held = /^const COUNTING = (\/.*\/);$/m.exec(source);
  assert.equal(held[1], String(COUNTING));
  const page = Buffer.from(WHOLE["/"]);
  assert.equal(counted(page).length, page.length + 214);
  assert.deepEqual(withoutCounting(counted(page)), page);
  // A page without the line has nothing to take out.
  assert.equal(withoutCounting(page), null);
});

test("a page the host sends with its counting line is kept, as the host sent it, and answered so", async () => {
  const { release, page, answers } = made(WHOLE);
  for (const address of ["/", "/app/", "/counted.html"]) {
    answers.set(address, counted(address === "/" ? page : answers.get(address)));
  }
  const keeper = keeperIn({ release, answers });
  await keeper.send("install");
  assert.equal(keeper.said.skipped, 1);
  const kept = keeper.store.kept.get(keeper.name);
  const root = kept.get("/");
  // Kept with the line, under the digest of the build's page: a visit answered from what is
  // kept is counted as any other.
  assert.equal(await root.clone().text(), counted(page).toString());
  assert.equal(
    root.headers.get("X-Zemp-Sha256"),
    release.files.find((file) => file.path === "/").sha256,
  );
  assert.equal(root.headers.get("Content-Length"), String(counted(page).length));
  assert.ok((await kept.get("/counted.html").clone().text()).includes(LINE));
  // Nothing was asked for twice: the pages were right at the first asking.
  assert.deepEqual(
    keeper.asked.filter((one) => one.endsWith(" reload")),
    [],
  );
  const answered = await keeper.send("fetch", keeper.asking("/"));
  assert.equal(await answered.text(), counted(page).toString());
});

test("anything else a host adds to a page is refused, and the counting line anywhere but in a page", async () => {
  const refused = async (change) => {
    const { release, page, answers } = made(WHOLE);
    change(answers, page);
    const keeper = keeperIn({ release, answers });
    await assert.rejects(keeper.send("install"), /its digest differs/);
    assert.equal(keeper.store.kept.has(keeper.name), false);
  };
  const body = (page, added) => Buffer.from(page.toString().replace("</body>", `${added}</body>`));
  // A script of another address between the same comments.
  await refused((answers, page) =>
    answers.set("/", body(page, LINE.replace("static.cloudflareinsights.com", "static.example"))),
  );
  // The line, and something more beside it.
  await refused((answers, page) => answers.set("/", body(page, `${LINE}<p>more</p>`)));
  await refused((answers, page) => answers.set("/", body(page, `<script>more()</script>${LINE}`)));
  // The line twice.
  await refused((answers, page) => answers.set("/", body(page, `${LINE}${LINE}`)));
  // The line elsewhere than at the end of the body.
  await refused((answers, page) =>
    answers.set(
      "/",
      Buffer.from(page.toString().replace("<p>the app</p>", `${LINE}<p>the app</p>`)),
    ),
  );
  // And a script is the build's to a byte: the line added to it is no part of it.
  await refused((answers) =>
    answers.set("/assets/app-1.js", Buffer.from(`console.log('app')${LINE}</body>`)),
  );
});
