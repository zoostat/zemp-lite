// The release's list, and the keeper written with it (release 0.4, step 18; open decision
// #247, K2; risk R13). Once the build is written, every file a visitor's browser is to keep
// is listed by its address with its size and its SHA-256; the list has an id, made from every
// address and digest, so that two releases that differ in one byte are two releases; the app's
// page is told that id, which a window holds while it is open; and the keeper
// (`tools/keeper.js`) is written out as `/sw.js` with the list and the host's headers put in.
// The tests make a second release from the first with the same functions.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The keeper's file, as the build writes it at the root of the site. */
export const KEEPER = "sw.js";

/** What the host and the build put beside the app, which no browser asks for as a file of it. */
const NOT_THE_APP = new Set(["_headers", "_routes.json", "_worker.js", KEEPER]);

/** The kinds of file a release may hold: the keeper answers each as its type (`TYPES` there). */
export const KINDS = [
  "html",
  "js",
  "css",
  "wasm",
  "woff2",
  "otf",
  "ttf",
  "webp",
  "png",
  "svg",
  "json",
  "zip",
  "txt",
  "bin",
];

/**
 * What is not fetched when a release is first kept, for its size: the Paper module and the
 * fonts a paper is set in, the word lists of Spelling (release 0.4, step 23), and the
 * pictures of the notation, which travel with the module (release 0.4.1, step 16b). Each is
 * kept, checked as the others are, when a paper asks for it. And the studies of the example
 * projects, one zip each (release 0.4.1, step 18b; open decision #433): none is fetched
 * before its reader asks for it, whatever its size. And the readers' file of the engine's
 * build (release 0.5, step 3; open decision #384, point 2), which is fetched when a file or a
 * run first wants it. And the engine's help pages and its sample datasets (release 0.5, step
 * 4): the page fetches them once it has started and is at rest, or when a page of Help or a
 * script first wants them, and never ahead where the browser is saving data; they are kept as
 * they pass, as the others here are.
 */
const LATER = [
  /^\/assets\/zeff-readers-[^/]+\.wasm$/,
  /^\/assets\/zeff-help-[^/]+\.txt$/,
  /^\/assets\/zeff-data-[^/]+\.bin$/,
  /^\/assets\/zemp_paper_bg-[^/]+\.wasm$/,
  /^\/assets\/paper-[^/]+\.(otf|ttf)$/,
  /^\/assets\/paper-words-[^/]+\.js$/,
  /^\/assets\/paper-math-[^/]+\.json$/,
  /^\/assets\/study-[^/]+\.zip$/,
];

/** Where the app's page says its release: the build puts the id between the quotes. */
const UNSAID = '<meta name="zemp-release" content="" />';
const SAID = /<meta name="zemp-release" content="[0-9a-f]*" \/>/;
const said = (id) => `<meta name="zemp-release" content="${id}" />`;

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** The address a built file is asked for at: a folder's page by the folder's own address. */
export function addressOf(relative) {
  const address = `/${relative.split(path.sep).join("/")}`;
  return address.endsWith("/index.html") ? address.slice(0, -"index.html".length) : address;
}

/**
 * The files of a built folder that are the app's, each by its address: not what the host
 * reads for itself, not the keeper, and not the packed copies the host's function sends in a
 * file's place.
 */
export function filesOf(dir) {
  const found = new Map();
  const walk = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      const relative = path.relative(dir, full);
      if (NOT_THE_APP.has(relative) || relative.endsWith(".br")) continue;
      found.set(addressOf(relative), fs.readFileSync(full));
    }
  };
  walk(dir);
  return found;
}

/**
 * The release made of these files (a map from each address to its bytes), with the app's page
 * told its id. The id is made of the page as it was before it was told, so the page's own
 * digest, which holds the id, is not part of it. Throws where a file is of a kind the keeper
 * does not know, or the page has no one place for the id.
 */
export function releaseOf(files, version) {
  const page = files.get("/");
  if (page === undefined) throw new Error("the build has no page at its root");
  // A page already told an id (a release made from another's files) is told afresh.
  const places = page.toString("utf8").split(SAID);
  if (places.length !== 2) {
    throw new Error("the app's page has no one place for the release's id");
  }
  const text = places.join(UNSAID);
  const addresses = [...files.keys()].sort();
  for (const address of addresses) {
    const kind = address.endsWith("/") ? "html" : address.slice(address.lastIndexOf(".") + 1);
    if (!KINDS.includes(kind)) {
      throw new Error(`${address} is of a kind the keeper does not know: it would not be kept`);
    }
  }
  const id = sha256(
    JSON.stringify(
      addresses.map((address) => [
        address,
        sha256(address === "/" ? Buffer.from(text, "utf8") : files.get(address)),
      ]),
    ),
  ).slice(0, 16);
  const told = Buffer.from(text.replace(UNSAID, said(id)), "utf8");
  const release = {
    id,
    version,
    files: addresses.map((address) => {
      const bytes = address === "/" ? told : files.get(address);
      return {
        path: address,
        bytes: bytes.length,
        sha256: sha256(bytes),
        start: !LATER.some((later) => later.test(address)),
      };
    }),
  };
  return { release, page: told };
}

/**
 * The one thing a host may add to a page as it sends it: the line by which Cloudflare Pages
 * counts visits, set at the very end of the page's body (see `tools/keeper.js`, which holds
 * the same line and keeps a page that carries it).
 */
// prettier-ignore
export const COUNTING = /<!-- Cloudflare Pages Analytics --><script defer src='https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js' data-cf-beacon='[^'<>]*'><\/script><!-- Cloudflare Pages Analytics -->(?=<\/body>)/;

/** A page's bytes without the host's counting line, where it has one; or `null`. */
export function withoutCounting(bytes) {
  const text = Buffer.from(bytes).toString("utf8");
  const without = text.replace(COUNTING, "");
  return without === text ? null : Buffer.from(without, "utf8");
}

/** The keeper's source with a release's list and the host's headers put in. */
export function keeperOf(release, headers) {
  const source = fs.readFileSync(fileURLToPath(new URL("./keeper.js", import.meta.url)), "utf8");
  const places = ["const RELEASE = __RELEASE__;", "const HEADERS = __HOST_HEADERS__;"];
  for (const place of places) {
    if (source.split(place).length !== 2) {
      throw new Error("tools/keeper.js has no one place for the release and the headers");
    }
  }
  return source
    .replace("/* global __RELEASE__, __HOST_HEADERS__ */\n", "")
    .replace(places[0], `const RELEASE = ${JSON.stringify(release)};`)
    .replace(places[1], `const HEADERS = ${JSON.stringify(headers)};`);
}

/**
 * Make a built folder a release that a browser can keep: its page told its id, and the keeper
 * written beside it. The release, as the keeper has it.
 */
export function writeKeeper(dir, { version, headers }) {
  const { release, page } = releaseOf(filesOf(dir), version);
  fs.writeFileSync(path.join(dir, "index.html"), page);
  fs.writeFileSync(path.join(dir, KEEPER), keeperOf(release, headers));
  return release;
}
