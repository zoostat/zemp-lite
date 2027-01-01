// The keeper: the part of Zemp Lite that the browser runs beside the page (a service worker),
// so that the app works with no network once loaded (release 0.4, step 18; open decision
// #247, K2; risk R13). The build writes this file out as `/sw.js` with the release's list put
// in (`tools/keep-lib.mjs`): every file of the release by its address, with its size and its
// SHA-256, and the headers of `public/_headers`, which make the page cross-origin isolated.
//
// What it keeps. When a browser first has this file, the keeper fetches every file the app
// needs to start, run a script and show Help, and keeps each only when its digest is the one
// the list gives: a file the host answered with something else (its own page in place of a
// file, R13) is asked for once more, past whatever the browser had kept by itself, and if it
// is wrong again nothing of this release is used: the keeper is not installed, and the browser
// tries again at a later visit. The Paper module and its fonts are large and are not fetched
// here; they are kept, checked in the same way, when a paper first asks for them. Nor is a
// study of the example projects (release 0.4.1, step 18b): its zip is asked of the host only
// when its reader asks for the study, and is kept, checked in the same way, as it passes.
//
// A release is kept whole, under a name of its own, and never mixed with another. A newer
// release is a newer copy of this file: the browser sees that it has changed, the new keeper
// keeps the new release beside the old one and then answers for the site. A window that is
// open goes on with the release it was opened with, each of whose files is still kept; a page
// loaded after that is the new release. A window says which release it holds by a lock of the
// browser's that it keeps while it is open (`index.html`), and a release that no window holds,
// other than the newest, is removed when a page asks for the tidying.
//
// What it answers. The app's page and every file of a kept release, from what is kept, with
// the host's headers; a file of the list that is not yet kept is fetched from the host and
// passed on as it comes, and kept if it is the right file; anything else is left to the
// browser as if the keeper were not there.

/* global __RELEASE__, __HOST_HEADERS__ */
const RELEASE = __RELEASE__;
const HEADERS = __HOST_HEADERS__;

/** The name a release is kept under: this prefix, then the release's id. */
const PREFIX = "zemp-lite-kept-";
const NAME = PREFIX + RELEASE.id;
/** The lock a window, or a keeper at work, holds for its release: this prefix, then the id. */
const LOCK = "zemp-lite-release-";
/** The header a kept file carries: the digest it was checked against. */
const CHECKED = "X-Zemp-Sha256";

/** The type each kind of file is answered as. The build refuses a file of any other kind. */
const TYPES = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  wasm: "application/wasm",
  woff2: "font/woff2",
  otf: "font/otf",
  ttf: "font/ttf",
  webp: "image/webp",
  png: "image/png",
  svg: "image/svg+xml",
  json: "application/json; charset=utf-8",
  zip: "application/zip",
  txt: "text/plain; charset=utf-8",
  bin: "application/octet-stream",
};

const FILES = new Map(RELEASE.files.map((file) => [file.path, file]));

/** How many files are fetched at a time while a release is kept. */
const AT_ONCE = 4;

const soon = (ms) => new Promise((done) => setTimeout(done, ms));

const hex = (digest) =>
  [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/** The type of the file at an address: a folder's address is its page. */
function typeOf(path) {
  const ending = path.endsWith("/") ? "html" : path.slice(path.lastIndexOf(".") + 1);
  return TYPES[ending];
}

/**
 * The file of the list an address asks for, or `null`. A folder is asked for by its own
 * address or as its `index.html`; a page, as the host also answers it, without its ending.
 */
function listed(pathname) {
  if (FILES.has(pathname)) return pathname;
  if (pathname.endsWith("/index.html")) {
    const folder = pathname.slice(0, -"index.html".length);
    if (FILES.has(folder)) return folder;
  }
  if (FILES.has(`${pathname}.html`)) return `${pathname}.html`;
  return null;
}

/** A kept file as it is answered: the bytes that were checked, with the host's headers. */
function answerOf(file, bytes) {
  const headers = new Headers(HEADERS);
  headers.set("Content-Type", typeOf(file.path));
  headers.set("Content-Length", String(bytes.byteLength));
  headers.set(CHECKED, file.sha256);
  return new Response(bytes, { status: 200, headers });
}

/**
 * The one thing a host may add to a page as it sends it: the line by which Cloudflare Pages
 * counts visits (the page "What is counted" says of it), which the host sets at the very end
 * of the page's body. It is the host's own, the build knows nothing of it, and without it a
 * page is the build's to a byte. Its shape is held exactly: the two comments, and between
 * them one script of that one address with the site's token. `tools/keep-lib.mjs` has the
 * same line, for the check of an address.
 */
// prettier-ignore
const COUNTING = /<!-- Cloudflare Pages Analytics --><script defer src='https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js' data-cf-beacon='[^'<>]*'><\/script><!-- Cloudflare Pages Analytics -->(?=<\/body>)/;

/** A page's bytes without the host's counting line, where it has one; or `null`. */
function withoutCounting(bytes) {
  const text = new TextDecoder().decode(bytes);
  const without = text.replace(COUNTING, "");
  return without === text ? null : new TextEncoder().encode(without);
}

/**
 * Whether these bytes are the file: the digest the list gives, and no other. A page may
 * carry the host's counting line besides, and nothing else: it is kept as the host sent it,
 * so that a visit answered from what is kept is counted as any other.
 */
async function isFile(file, bytes) {
  const digest = async (of) => hex(await crypto.subtle.digest("SHA-256", of));
  if ((await digest(bytes)) === file.sha256) return true;
  if (typeOf(file.path) !== TYPES.html) return false;
  const page = withoutCounting(bytes);
  return page !== null && (await digest(page)) === file.sha256;
}

/**
 * The file as a release already kept has it, checked when it was kept; or `null`. Another
 * release is looked in by its name and never opened: the browser makes a store that is opened
 * under a name it does not hold, and a release removed a moment before would be left behind,
 * empty (met at the pre-release routine of release 0.4).
 */
async function keptElsewhere(file) {
  for (const name of await caches.keys()) {
    if (!name.startsWith(PREFIX) || name === NAME) continue;
    const found = await caches.match(file.path, { cacheName: name });
    if (found !== undefined && found.headers.get(CHECKED) === file.sha256) return found;
  }
  return null;
}

/** The status the host's function answers "not yet" with, and how long a file is asked for again. */
const NOT_YET = 503;
const BOUND = 30000;

/** The wait an answer of "not yet" asks for: its seconds, never under one nor over ten; else five. */
function pauseOf(answer) {
  const said = answer.headers.get("retry-after");
  if (said === null || !/^\s*\d+\s*$/.test(said)) return 5000;
  return Math.min(10000, Math.max(1000, Number(said) * 1000));
}

/**
 * Ask the host for a file, and again while it answers "not yet", after the wait it gives and
 * for no longer than the bound in all (release 0.4, step 24a; `src/app/again.ts` is the
 * page's own). For some seconds after a deployment a place of the host may not hold a new
 * file: the release is then kept all the same, where before the keeping failed until the next
 * visit.
 */
async function asked(path, how) {
  const began = Date.now();
  for (;;) {
    const answer = await fetch(path, { cache: how });
    if (answer.status !== NOT_YET) return answer;
    const pause = pauseOf(answer);
    if (Date.now() - began + pause > BOUND) return answer;
    await soon(pause);
  }
}

/**
 * The file from the host, if what the host sends is the file: `how` is the browser's own
 * keeping used as usual, or passed over. Throws where the host does not answer with a file.
 */
async function fromHost(file, how) {
  const answer = await asked(file.path, how);
  if (!answer.ok) {
    throw new Error(`${file.path} could not be fetched: the host answered ${answer.status}`);
  }
  const bytes = await answer.arrayBuffer();
  return (await isFile(file, bytes)) ? bytes : null;
}

/**
 * Whether a page has told this keeper to leave (release 0.5, step 6; open decision #456,
 * point 2): the app's own copies are being removed, because they could not be brought up to
 * date. From then on the keeper keeps nothing and opens no store, since a store that is
 * opened is made, and passes every asking on to the host. A file that was still arriving
 * when it was told is not kept when it has come (seen on GitHub: a large file came after
 * the page had loaded afresh, and a store of the old release was there again).
 */
let leaving = false;

/** Leave: keep nothing more, and remove every release kept. */
async function leave() {
  for (const name of await caches.keys()) {
    if (name.startsWith(PREFIX)) await caches.delete(name);
  }
  return { left: true };
}

/** Keep one file of this release, unless it is kept already. */
async function keep(cache, file) {
  if (leaving) throw new Error("the keeper was told to leave");
  const have = await cache.match(file.path);
  if (have !== undefined && have.headers.get(CHECKED) === file.sha256) return;
  const elsewhere = await keptElsewhere(file);
  if (elsewhere !== null) {
    await cache.put(file.path, elsewhere);
    return;
  }
  // What the browser kept by itself may be the wrong file, told to be kept for a year (R13):
  // the host is asked once more, past it.
  const bytes = (await fromHost(file, "default")) ?? (await fromHost(file, "reload"));
  if (bytes === null) {
    throw new Error(`${file.path} is not the file of this release: its digest differs`);
  }
  await cache.put(file.path, answerOf(file, bytes));
}

/**
 * Keep every file the app starts with, a few at a time. Throws where one cannot be kept, and
 * then nothing of the release is left: the fetching in hand is first let end, so that nothing
 * is written after the keeper has given up (WebKit was seen to lose track of files written so),
 * and what this try kept is removed, unless the release was already kept before it. Last,
 * every file is looked for where it was put: a release is kept whole, or the keeping fails.
 */
async function keepAll() {
  const before = (await caches.keys()).includes(NAME);
  const cache = await caches.open(NAME);
  const wanted = RELEASE.files.filter((file) => file.start);
  let next = 0;
  let failed = null;
  const one = async () => {
    while (next < wanted.length && failed === null) {
      const file = wanted[next];
      next += 1;
      try {
        await keep(cache, file);
      } catch (error) {
        failed = failed ?? error;
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, one));
  if (failed === null) {
    const have = new Set((await cache.keys()).map((request) => new URL(request.url).pathname));
    const missing = wanted.find((file) => !have.has(file.path));
    if (missing !== undefined) failed = new Error(`${missing.path} was fetched and is not kept`);
  }
  if (failed !== null) {
    if (!before || leaving) await caches.delete(NAME);
    throw failed;
  }
  if (leaving) {
    await caches.delete(NAME);
    throw new Error("the keeper was told to leave");
  }
}

/** Do `work` holding this release's lock, where the browser has locks. */
function holding(work) {
  const locks = self.navigator && self.navigator.locks;
  return locks ? locks.request(LOCK + RELEASE.id, { mode: "shared" }, work) : work();
}

/** The releases a window, or a keeper at work, holds; `null` where the browser cannot say. */
async function held() {
  const locks = self.navigator && self.navigator.locks;
  if (!locks) return null;
  try {
    const names = (await locks.query()).held.map((lock) => lock.name);
    return new Set(names.filter((name) => name.startsWith(LOCK)));
  } catch {
    return null;
  }
}

/**
 * Remove every kept release that is not this one and that no window holds. Where the browser
 * cannot say what is held, nothing is removed here: the next keeper removes it as it takes over.
 */
async function tidy() {
  const holds = await held();
  if (holds === null) return;
  for (const name of await caches.keys()) {
    if (!name.startsWith(PREFIX) || name === NAME) continue;
    if (!holds.has(LOCK + name.slice(PREFIX.length))) await caches.delete(name);
  }
}

/** What is kept: this release's id, every release kept, and the bytes they hold. */
async function state() {
  const releases = [];
  let bytes = 0;
  for (const name of await caches.keys()) {
    if (!name.startsWith(PREFIX)) continue;
    releases.push(name.slice(PREFIX.length));
    for (const kept of await (await caches.open(name)).matchAll()) {
      bytes += Number(kept.headers.get("Content-Length")) || 0;
    }
  }
  return { release: RELEASE.id, version: RELEASE.version, releases, bytes };
}

/** A file of this release that is not kept yet: passed on as it comes, and kept if it is right. */
async function passedOn(file, request, event) {
  const answer = await fetch(request);
  if (answer.ok && answer.status === 200) {
    const copy = answer.clone();
    event.waitUntil(
      (async () => {
        const bytes = await copy.arrayBuffer();
        if (!(await isFile(file, bytes))) return;
        // Told to leave while the file was arriving: it is not kept.
        if (leaving) return;
        await (await caches.open(NAME)).put(file.path, answerOf(file, bytes));
      })().catch(() => {}),
    );
  }
  return answer;
}

/** The answer for a file of this release: what is kept, or the host's. */
async function ofThisRelease(file, request, event) {
  if (leaving) return fetch(request);
  const kept = await (await caches.open(NAME)).match(file.path);
  if (kept !== undefined && kept.headers.get(CHECKED) === file.sha256) return kept;
  return passedOn(file, request, event);
}

/** The answer for a built file of another release: a window still open on it asks. */
async function ofAnotherRelease(pathname, request) {
  if (leaving) return fetch(request);
  for (const name of await caches.keys()) {
    if (!name.startsWith(PREFIX) || name === NAME) continue;
    // Looked in by its name, and never opened (see `keptElsewhere`).
    const kept = await caches.match(pathname, { cacheName: name });
    if (kept !== undefined) return kept;
  }
  return fetch(request);
}

let nowActive = () => {};
const active = new Promise((done) => {
  nowActive = done;
});

self.addEventListener("install", (event) => {
  // The release's lock is held from the first file kept until this keeper answers for the
  // site, so that the keeper before it, asked to tidy meanwhile, leaves the new release alone.
  event.waitUntil(
    new Promise((done, failed) => {
      Promise.resolve(
        holding(async () => {
          try {
            await keepAll();
            await self.skipWaiting();
          } catch (error) {
            failed(error);
            return;
          }
          done();
          await Promise.race([active, soon(15000)]);
        }),
      ).catch(failed);
    }),
  );
});

self.addEventListener("activate", (event) => {
  nowActive();
  // A window already open is answered from here on: one opened before anything was kept can
  // then go on with no network, and one of an older release finds its files where they are.
  event.waitUntil(
    (async () => {
      // A browser without locks cannot say which windows are open: there the keeper before
      // this one is replaced with everything it kept.
      if (!(self.navigator && self.navigator.locks)) {
        for (const name of await caches.keys()) {
          if (name.startsWith(PREFIX) && name !== NAME) await caches.delete(name);
        }
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const path = listed(url.pathname);
  if (path !== null) {
    event.respondWith(ofThisRelease(FILES.get(path), request, event));
  } else if (url.pathname.startsWith("/assets/")) {
    event.respondWith(ofAnotherRelease(url.pathname, request));
  }
});

/**
 * What the pages ask is answered one asking at a time (release 0.4, step 28). The counting of
 * what is kept opens each release it has listed, and the browser makes a store that is opened
 * under a name it does not hold: a counting begun just before a tidying, and reaching a
 * release just after the tidying had removed it, left that release behind, empty, and no
 * window asked for the tidying again.
 */
let turn = Promise.resolve();
function inTurn(work) {
  const done = turn.then(work, work);
  turn = done.catch(() => {});
  return done;
}

/**
 * A counting that still waits its turn answers every asking that comes meanwhile (release 0.5,
 * step 41a; open decision #456). A page asks several times in one moment as a keeper takes
 * over, and so does each window of the site. A counting reads what is kept (WebKit reads every
 * byte of it, about a millisecond a megabyte on a fast machine), so a line of them on a slow
 * machine kept the page that had asked to load the newest version waiting past its patience,
 * and that page then removed a copy that was in good order (seen on GitHub, in WebKit). An
 * asking that comes once a counting has begun is given the next one: what it hears was read
 * after it asked.
 */
let counting = null;
function counted() {
  if (counting === null) {
    counting = inTurn(() => {
      counting = null;
      return state();
    });
  }
  return counting;
}

self.addEventListener("message", (event) => {
  const asked = event.data && event.data.zemp;
  const port = event.ports && event.ports[0];
  if (asked === "state") {
    event.waitUntil(counted().then((said) => port && port.postMessage(said)));
  } else if (asked === "tidy") {
    event.waitUntil(
      inTurn(() => tidy().then(state)).then((said) => port && port.postMessage(said)),
    );
  } else if (asked === "leave") {
    // Nothing is kept from this moment, whatever is in hand; the removing takes its turn.
    leaving = true;
    event.waitUntil(inTurn(leave).then((said) => port && port.postMessage(said)));
  }
});
