// A host of the tests' own, for the tests of working with no network (release 0.4, step 18).
// The preview the other tests are served by holds one build and is always there; these tests
// need a host that changes what it serves (a newer release, a release from before the keeper,
// a file answered with something else) and that can be cut off. It answers as the host does:
// every answer with the isolation headers of `public/_headers`, a built file as never
// changing, an address under `/assets/` that holds no file as "not yet", any other address
// that holds no file with the app's page, and the keeper to be asked for afresh.
import { readFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo, Socket } from "node:net";
import { fileURLToPath } from "node:url";
import { expect, type Page } from "@playwright/test";
import { filesOf, keeperOf, releaseOf, type Release } from "../../tools/keep-lib.mjs";

const root = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

/** The version the build says, as `package.json` has it. */
export const VERSION = (
  JSON.parse(readFileSync(root("package.json"), "utf8")) as { version: string }
).version;

/**
 * The version of a pretended newer build: the patch after this build's, under way. It is never
 * this build's own version, whatever release is being built (the tests named `0.4.1-dev`
 * outright until release 0.4.1 was that version itself).
 */
export const NEWER = VERSION.replace(
  /^(\d+\.\d+\.)(\d+).*$/,
  (_whole, head: string, patch: string) => `${head}${Number(patch) + 1}-dev`,
);

/**
 * This build's version as the screens write it: the patch left out where it is 0, and what
 * follows the three numbers kept, so `0.5-dev` for `0.5.0-dev`. It is the rule of `shown` in
 * `src/app/version.ts`, said again here so that a test does not take the app's word for it.
 * (Until release 0.5 opened, five tests named the release's own line outright, `0\.4`, and
 * each failed the day the line moved.)
 */
export const SHOWN = VERSION.replace(/^(\d+\.\d+)\.0(?=$|[-+])/, "$1");

/** The headers of one block of the host's headers file. */
function hostHeaders(block: string): Record<string, string> {
  const headers: Record<string, string> = {};
  let inBlock = false;
  for (const line of readFileSync(root("public/_headers"), "utf8").split("\n")) {
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      inBlock = line.trim() === block;
      continue;
    }
    const at = line.indexOf(":");
    if (inBlock && at > 0) headers[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return headers;
}

const ISOLATION = hostHeaders("/*");
const BUILT = hostHeaders("/assets/*");
const KEEPER = hostHeaders("/sw.js");

const TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
  wasm: "application/wasm",
  woff2: "font/woff2",
  otf: "font/otf",
  ttf: "font/ttf",
  webp: "image/webp",
  png: "image/png",
  svg: "image/svg+xml",
  json: "application/json",
  zip: "application/zip",
};
const typeOf = (address: string) =>
  TYPES[address.endsWith("/") ? "html" : address.slice(address.lastIndexOf(".") + 1)] ??
  "application/octet-stream";

/** What a host serves: the files by address, and the keeper, where the release has one. */
export interface Served {
  files: Map<string, Buffer>;
  keeper: string | null;
  /** The release as its keeper lists it; `null` for a release from before the keeper. */
  release: Release | null;
}

let read: Map<string, Buffer> | null = null;

/** The files of the build the tests run against, by address, read once. */
export function built(): Map<string, Buffer> {
  read ??= filesOf(root("dist"));
  return new Map(read);
}

/** These files as a release a browser can keep: the page told its id, the keeper with its list. */
export function releaseFrom(files: Map<string, Buffer>, version: string = VERSION): Served {
  const { release, page } = releaseOf(files, version);
  const told = new Map(files);
  told.set("/", page);
  return { files: told, keeper: keeperOf(release, ISOLATION), release };
}

/** These files as a release from before the keeper (0.3.2): the page told no id, and no keeper. */
export function beforeTheKeeper(files: Map<string, Buffer>): Served {
  const page = files.get("/");
  if (page === undefined) throw new Error("the build has no page at its root");
  const untold = page
    .toString("utf8")
    .replace(
      /<meta name="zemp-release" content="[0-9a-f]*" \/>/,
      '<meta name="zemp-release" content="" />',
    );
  const told = new Map(files);
  told.set("/", Buffer.from(untold, "utf8"));
  return { files: told, keeper: null, release: null };
}

/**
 * Another build of the same app, which says another version: the app's script says it, so the
 * script is another file under another name, and so is every script and page that names it,
 * as a build would have made them. Every other file is the same file under the same name,
 * unless its address is `other`: such a file is the same bytes under another name, as a file
 * a build changed would be (the Paper module of a release whose Typst changed), with every
 * script that names it.
 */
export function anotherBuild(
  files: Map<string, Buffer>,
  version: string,
  other: RegExp | null = null,
): Map<string, Buffer> {
  const page = files.get("/")?.toString("utf8");
  const entry = page === undefined ? null : /src="(\/assets\/app-[^"]+\.js)"/.exec(page);
  if (page === undefined || entry === null) throw new Error("the page names no script of the app");
  const base = (address: string) => address.slice(address.lastIndexOf("/") + 1);
  const again = (address: string) =>
    address.replace(/\.(\w+)$/, `-${version.replace(/\W/g, "")}.$1`);
  const texts = new Map<string, string>();
  for (const [address, bytes] of files) {
    if (address.endsWith(".js") && address.startsWith("/assets/")) {
      texts.set(address, bytes.toString("utf8"));
    }
  }
  // The app's script changes; then whatever names a script that changed changes too.
  const renamed = new Map<string, string>([[entry[1] as string, again(entry[1] as string)]]);
  for (const address of files.keys()) {
    if (other !== null && other.test(address)) renamed.set(address, again(address));
  }
  for (let grew = true; grew;) {
    grew = false;
    for (const [address, text] of texts) {
      if (renamed.has(address)) continue;
      if ([...renamed.keys()].some((old) => text.includes(base(old)))) {
        renamed.set(address, again(address));
        grew = true;
      }
    }
  }
  const renaming = (text: string) =>
    [...renamed].reduce((now, [old, next]) => now.split(base(old)).join(base(next)), text);
  const made = new Map<string, Buffer>();
  for (const [address, bytes] of files) {
    if (address === "/") {
      made.set(address, Buffer.from(renaming(page), "utf8"));
    } else if (renamed.has(address) && !texts.has(address)) {
      made.set(renamed.get(address) as string, bytes);
    } else if (renamed.has(address)) {
      let text = renaming(texts.get(address) as string);
      if (address === entry[1]) {
        if (!text.includes(VERSION)) throw new Error("the app's script does not say its version");
        text = text.split(VERSION).join(version);
      }
      made.set(renamed.get(address) as string, Buffer.from(text, "utf8"));
    } else {
      made.set(address, bytes);
    }
  }
  return made;
}

/**
 * The line by which Cloudflare Pages counts visits, as it sets it at the end of the body of
 * every page it sends (seen at the address on 13 December 2026), with a token of noughts.
 */
export const COUNTING_LINE =
  "<!-- Cloudflare Pages Analytics --><script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{\"token\": \"00000000000000000000000000000000\"}'></script><!-- Cloudflare Pages Analytics -->";

/** A host that serves a release at an address of its own, until it is closed. */
export class Host {
  /** What is served now. */
  served: Served;
  /** Addresses answered with other bytes than the file's, as the host sends a built file. */
  readonly wrong = new Map<string, Buffer>();
  /**
   * Addresses the host answers "not yet" for, for so many askings more: a built file that a
   * place of the host does not hold for some seconds after a deployment (release 0.4, step 24a).
   */
  readonly notYet = new Map<string, number>();
  /** Whether the host sets its counting line in every page it sends, as the real one does. */
  counting = false;
  /**
   * Addresses whose last bytes the host keeps back until `letGo()`: a file still arriving, as
   * a large one is on a slow line (release 0.5, step 6: the keeper that was told to leave
   * must not keep it when it has come).
   */
  readonly slow = new Set<string>();
  /** How many files kept back have since been sent to their end. */
  sentLate = 0;
  readonly #keptBack: (() => void)[] = [];
  /** Every address asked for, in order, whether or not it was answered. */
  readonly asked: string[] = [];
  #cut = false;
  readonly #server: http.Server;
  readonly #sockets = new Set<Socket>();

  private constructor(served: Served) {
    this.served = served;
    this.#server = http.createServer((request, response) => {
      const asked = new URL(request.url ?? "/", "http://host").pathname;
      this.asked.push(asked);
      if (this.#cut) {
        request.socket.destroy();
        return;
      }
      this.#answer(asked, request.method === "HEAD", response);
    });
    this.#server.on("connection", (socket) => {
      this.#sockets.add(socket);
      socket.on("close", () => this.#sockets.delete(socket));
    });
  }

  static async start(served: Served): Promise<Host> {
    const host = new Host(served);
    await new Promise<void>((done) => host.#server.listen(0, "127.0.0.1", done));
    return host;
  }

  /** The address of the app at this host. */
  get address(): string {
    return `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}/`;
  }

  /** Send the rest of every file kept back, and keep none back from here on. */
  letGo(): void {
    this.slow.clear();
    for (const send of this.#keptBack.splice(0)) send();
  }

  /** Cut the host off: nothing asked of it is answered, and what was being sent stops. */
  cut(): void {
    this.#cut = true;
    for (const socket of this.#sockets) socket.destroy();
  }

  /** Bring the host back. */
  mend(): void {
    this.#cut = false;
  }

  /** How often an address has been asked for. */
  times(address: string): number {
    return this.asked.filter((one) => one === address).length;
  }

  async close(): Promise<void> {
    for (const socket of this.#sockets) socket.destroy();
    await new Promise((done) => this.#server.close(done));
  }

  #answer(asked: string, head: boolean, response: http.ServerResponse): void {
    const send = (status: number, headers: Record<string, string>, built: Buffer | string) => {
      const page = this.counting && headers["Content-Type"] === TYPES["html"];
      const body = page ? built.toString().replace("</body>", `${COUNTING_LINE}</body>`) : built;
      response.writeHead(status, {
        ...ISOLATION,
        ...headers,
        "Content-Length": Buffer.byteLength(body),
      });
      if (!head && status === 200 && this.slow.has(asked)) {
        // All but the last bytes now; the rest when the test lets the file go.
        const bytes = Buffer.from(body);
        const first = Math.floor(bytes.length / 2);
        response.write(bytes.subarray(0, first));
        this.#keptBack.push(() =>
          response.end(bytes.subarray(first), () => {
            this.sentLate += 1;
          }),
        );
        return;
      }
      response.end(head ? undefined : body);
    };
    const { files, keeper } = this.served;
    if (asked === "/sw.js" && keeper !== null) {
      send(200, { ...KEEPER, "Content-Type": "text/javascript" }, keeper);
      return;
    }
    const address = files.has(asked)
      ? asked
      : asked.endsWith("/index.html") && files.has(asked.slice(0, -"index.html".length))
        ? asked.slice(0, -"index.html".length)
        : files.has(`${asked}.html`)
          ? `${asked}.html`
          : null;
    const built = asked.startsWith("/assets/") ? BUILT : {};
    const other = this.wrong.get(asked);
    const later = this.notYet.get(asked) ?? 0;
    if (later > 0) {
      this.notYet.set(asked, later - 1);
      send(
        503,
        {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "Retry-After": "1",
        },
        "This file is not at this place of the host yet.\n",
      );
    } else if (other !== undefined) {
      send(200, { ...built, "Content-Type": typeOf(asked) }, other);
    } else if (address !== null) {
      send(200, { ...built, "Content-Type": typeOf(address) }, files.get(address) as Buffer);
    } else if (asked.startsWith("/assets/")) {
      send(
        503,
        {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "Retry-After": "5",
        },
        "This file is not at this place of the host yet.\n",
      );
    } else {
      // An address that holds no file: the host answers with the app's page.
      send(200, { "Content-Type": TYPES["html"] as string }, files.get("/") as Buffer);
    }
  }
}

/** What the browser keeps of the app, as a page of it sees. */
export interface Now {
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

export function now(page: Page): Promise<Now> {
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
export function releasesKept(page: Page): Promise<string[]> {
  return page.evaluate(async () =>
    (await caches.keys()).map((name) => name.replace("zemp-lite-kept-", "")),
  );
}

/**
 * Wait until the keeper answers for the site with this release, and for this page. Where it
 * does not in time, the failure says what was still on its way (for step 41a of release 0.5,
 * which looks for the cause of a stall here; the wait itself is as it was).
 */
export async function keptIs(page: Page, served: Served): Promise<Now> {
  const id = served.release?.id ?? "no release";
  await expect
    .poll(
      async () => {
        const at = await now(page);
        return at.active === "activated" && at.controlled && !at.arriving
          ? at.release
          : `not yet: the keeper is ${at.active ?? "not there"}, ${at.controlled ? "answers" : "does not answer"} for the page, ${at.arriving ? "another is arriving" : "none is arriving"}, and says ${at.release ?? "no release"}`;
      },
      { timeout: 30_000 },
    )
    .toBe(id);
  return now(page);
}
