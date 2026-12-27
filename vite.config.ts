import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { brotliDecompressSync } from "node:zlib";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { dictionaryAliases } from "./tools/dictionaries.mjs";
import { KEEPER, writeKeeper } from "./tools/keep-lib.mjs";
import { packedOf } from "./tools/paper-lib.mjs";
import { listOf } from "./tools/studies-lib.mjs";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const manifest = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
  version: string;
};

// The page is cross-origin isolated, here as wherever it is hosted (Zemp Specification,
// section 10): only such a page is given the shared memory through which a run is cancelled.
// The headers are those the host sends with every answer, read from its headers file
// (`public/_headers`, the block of `/*`), so that the page is served here as it is there.
const headersFile = readFileSync(new URL("./public/_headers", import.meta.url), "utf8");
const isolation = hostHeaders(headersFile, "/*");
if (isolation["Cross-Origin-Embedder-Policy"] !== "require-corp") {
  throw new Error("public/_headers does not make the page cross-origin isolated");
}
// The built files are named by what they hold, and the host tells a browser to keep them and
// never ask again (the block of `/assets/*`). The preview of the build says the same, so that a
// browser keeps the engine here as it does at the address, and the loading screen's "already
// in this browser" is seen by the tests as a visitor sees it (open decision #220, item 10).
const kept = hostHeaders(headersFile, "/assets/*");
// The keeper is asked for afresh at each visit (the block of `/sw.js`; release 0.4, step 18).
const keeperHeaders = hostHeaders(headersFile, `/${KEEPER}`);
if (!/no-cache/.test(keeperHeaders["Cache-Control"] ?? "")) {
  throw new Error("public/_headers lets a browser keep the keeper, which must be asked for afresh");
}

/** The headers of one block of a headers file of the host: `/*`, for every path, or another. */
function hostHeaders(text: string, block: string): Record<string, string> {
  const headers: Record<string, string> = {};
  let inBlock = false;
  for (const line of text.split("\n")) {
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

/**
 * The built files the build packs beforehand, by their endings, with the type each is sent
 * as: those of the host's function (`tools/host-worker.js`, `TYPES`).
 */
const PACKED_TYPES = {
  wasm: "application/wasm",
  otf: "font/otf",
  ttf: "font/ttf",
  txt: "text/plain; charset=utf-8",
  bin: "application/octet-stream",
} as const;

/** The three files of the engine's build, as the worker's build says them (`worker/build.mjs`). */
interface EngineFileSaid {
  name: string;
  bytes: number;
  sha256: string;
  travels: number;
}
const ENGINE_FILES = ["help", "data", "readers"] as const;
const engineFilesFolder = fileURLToPath(new URL("./worker/pkg/files/", import.meta.url));

/** What the worker's build wrote of the three files, or `null` where the worker is not built. */
function engineFilesSaid(): Record<(typeof ENGINE_FILES)[number], EngineFileSaid> | null {
  const said = new URL("./worker/pkg/files.json", import.meta.url);
  if (!existsSync(said)) return null;
  return JSON.parse(readFileSync(said, "utf8")) as Record<
    (typeof ENGINE_FILES)[number],
    EngineFileSaid
  >;
}

/** Whether a browser that asks says it takes brotli. */
const takesBrotli = (said: string | string[] | undefined): boolean =>
  /(^|,)\s*br\s*(,|$)/i.test(Array.isArray(said) ? said.join(",") : (said ?? ""));

/**
 * The preview of the build answers as the host does. A built file is sent with the host's
 * headers for built files; the engine, the three files of its build (release 0.5, step 3),
 * the Paper module and its fonts are sent packed tight
 * to a browser that takes brotli (release 0.2.5, step 4; open decision #224), as the host's
 * function sends them (`tools/host-worker.js`): the packed file the build put beside each,
 * marked as brotli, and each marked for the browser alone to keep, packed or whole;
 * and an address under `/assets/` that holds no file is answered "not yet", not to be kept, as
 * that function answers it, and never with the app's page (release 0.3, step 4; risk R13).
 */
const asAtTheHost: Plugin = {
  name: "zemp-as-at-the-host",
  configurePreviewServer(server) {
    const out = path.resolve(server.config.root, server.config.build.outDir);
    server.middlewares.use((request, response, next) => {
      const asked = (request.url ?? "").split("?")[0] ?? "";
      if (asked.startsWith("/assets/")) {
        for (const [name, value] of Object.entries(kept)) response.setHeader(name, value);
      }
      if (asked === `/${KEEPER}`) {
        for (const [name, value] of Object.entries(keeperHeaders)) response.setHeader(name, value);
      }
      const asks = request.method === "GET" || request.method === "HEAD";
      if (asks && asked.startsWith("/assets/") && !existsSync(path.join(out, asked))) {
        for (const [name, value] of Object.entries(isolation)) response.setHeader(name, value);
        response.statusCode = 503;
        response.setHeader("Content-Type", "text/plain; charset=utf-8");
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("Retry-After", "5");
        response.end(
          request.method === "HEAD"
            ? undefined
            : "This file is not at this place of the host yet.\n",
        );
        return;
      }
      const packed = path.join(out, `${asked}.br`);
      const kind = /^\/assets\/[^/]+\.(wasm|otf|ttf|txt|bin)$/.exec(asked)?.[1] as
        keyof typeof PACKED_TYPES | undefined;
      // What the build packs beforehand is kept by the browser alone, packed or whole.
      if (kind !== undefined) {
        const own = String(response.getHeader("Cache-Control") ?? "max-age=31536000, immutable");
        response.setHeader("Cache-Control", `private, ${own.replace(/\bpublic\b\s*,?\s*/i, "")}`);
      }
      if (
        asks &&
        kind !== undefined &&
        takesBrotli(request.headers["accept-encoding"]) &&
        existsSync(packed)
      ) {
        const bytes = readFileSync(packed);
        for (const [name, value] of Object.entries(isolation)) response.setHeader(name, value);
        response.setHeader("Content-Type", PACKED_TYPES[kind]);
        response.setHeader("Content-Encoding", "br");
        response.setHeader("Vary", "Accept-Encoding");
        response.setHeader("Content-Length", bytes.length);
        response.end(request.method === "HEAD" ? undefined : bytes);
        return;
      }
      next();
    });
  },
};

/**
 * What the host sends packed tight, as it is (release 0.2.5, step 4; open decision #224): the
 * engine; from release 0.3, step 11b, the Paper module and the fonts a paper is set in; and
 * from release 0.5, step 3, the three files of the engine's build.
 * Once the build is written: the packed file each WebAssembly's own build made is put beside
 * it under its built name, and each font is packed beside itself; `_routes.json` names the
 * built files (`/assets/*`) as what the host's function answers, and nothing else passes
 * through it (from release 0.3, step 4: until then the engine's address alone); and the
 * function is written as `_worker.js`, with the headers of `public/_headers`, which the host
 * does not add to what a function answers. The build stops where a packed file is not the
 * file of this build.
 */
function enginePacked(): Plugin {
  let out = "";
  return {
    name: "zemp-engine-packed",
    apply: "build",
    configResolved(config) {
      out = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const assets = path.join(out, "assets");
      const built = existsSync(assets) ? readdirSync(assets) : [];
      // Each WebAssembly file of the build with the packed file its own build made beside
      // it: the engine's, and the Paper module's (release 0.3, step 11b), told apart by the
      // names their builds give them.
      const sources: [RegExp, string, string][] = [
        [/^zemp_worker_bg-.*\.wasm$/, "./worker/pkg/web/zemp_worker_bg.wasm.br", "worker"],
        [/^zemp_paper_bg-.*\.wasm$/, "./paper/pkg/web/zemp_paper_bg.wasm.br", "paper"],
      ];
      // The three files of the engine's build (release 0.5, step 3): the readers' file is a
      // WebAssembly file too, and each of the three has the packed file the worker's build
      // made beside it, under the engine's own name for it.
      const ofEngine = engineFilesSaid();
      if (ofEngine === null) {
        throw new Error("the worker is not built: run `npm run build:worker` first");
      }
      for (const which of ENGINE_FILES) {
        const { name } = ofEngine[which];
        if (!built.includes(name)) {
          throw new Error(`the build is without the engine's file ${name}`);
        }
        if (name.endsWith(".wasm")) {
          sources.push([
            new RegExp(`^${name.replace(/[.]/g, "\\.")}$`),
            `./worker/pkg/files/${name}.br`,
            "worker",
          ]);
          continue;
        }
        const packed = readFileSync(path.join(engineFilesFolder, `${name}.br`));
        if (!brotliDecompressSync(packed).equals(readFileSync(path.join(assets, name)))) {
          throw new Error(
            `the packed ${name} is not the file of this build: run \`npm run build:worker\` again`,
          );
        }
        writeFileSync(path.join(assets, `${name}.br`), packed);
      }
      const wasm = built.filter((name) => name.endsWith(".wasm"));
      for (const [named, beside, what] of sources) {
        const found = wasm.filter((name) => named.test(name));
        if (found.length !== 1) {
          throw new Error(
            `the build has ${found.length} WebAssembly files of the ${what}, not one: nothing can be packed for the host`,
          );
        }
        const file = found[0] as string;
        const source = new URL(beside, import.meta.url);
        if (!existsSync(source)) {
          throw new Error(`the ${what} is not packed: run \`npm run build:${what}\` first`);
        }
        const packed = readFileSync(source);
        if (!brotliDecompressSync(packed).equals(readFileSync(path.join(assets, file)))) {
          throw new Error(
            `the packed ${what} is not the ${what} of this build: run \`npm run build:${what}\` again`,
          );
        }
        writeFileSync(path.join(assets, `${file}.br`), packed);
      }
      if (wasm.length !== sources.length) {
        throw new Error(
          `the build has ${wasm.length} WebAssembly files, not the ${sources.length} it is known to carry`,
        );
      }
      // The fonts a paper is set in, packed as tight, each beside itself.
      const cache = fileURLToPath(new URL("./node_modules/.cache/zemp-lite", import.meta.url));
      for (const font of built.filter((name) => /\.(otf|ttf)$/.test(name))) {
        writeFileSync(
          path.join(assets, `${font}.br`),
          packedOf(path.join(assets, font), cache).packed,
        );
      }
      writeFileSync(
        path.join(out, "_routes.json"),
        `${JSON.stringify({ version: 1, include: ["/assets/*"], exclude: [] }, null, 2)}\n`,
      );
      const source = readFileSync(new URL("./tools/host-worker.js", import.meta.url), "utf8");
      const put = "const HEADERS = __HOST_HEADERS__;";
      if (source.split(put).length !== 2) {
        throw new Error("tools/host-worker.js has no one place for the host's headers");
      }
      writeFileSync(
        path.join(out, "_worker.js"),
        source
          .replace("/* global __HOST_HEADERS__ */\n", "")
          .replace(put, `const HEADERS = ${JSON.stringify({ ...isolation, ...kept }, null, 2)};`),
      );
      // Last, when every file is as it will be served: the release's list, each file with its
      // digest; the page told the release's id; and the keeper written with both (release
      // 0.4, step 18; open decision #247, K2), which keeps the app for a visit with no network.
      writeKeeper(out, { version: manifest.version, headers: isolation });
    },
  };
}

// The engine's WebAssembly, as the worker's build made it: the Start screen of a first visit
// fetches it, checks that it is this file (its SHA-256) and says how far the fetching has gone
// (its size). Before the worker is built there is none, and the Start screen says so.
const engineFile = new URL("./worker/pkg/web/zemp_worker_bg.wasm", import.meta.url);
const engineBytes = existsSync(engineFile) ? readFileSync(engineFile) : null;

/**
 * What the loading screen says of the engine's size, taken from the engine this build carries
 * (release 0.2.4, step 4; `tools/facts.mjs`): its travelling size. The build stops where it
 * cannot be had; the development server and the unit tests, before the worker is built, go on
 * without it.
 */
function engineFacts(building: boolean): unknown {
  const tool = fileURLToPath(new URL("./tools/facts.mjs", import.meta.url));
  const ran = spawnSync(process.execPath, [tool], { encoding: "utf8" });
  if (ran.status === 0) return JSON.parse(ran.stdout) as unknown;
  if (building) {
    throw new Error(ran.stderr.trim() || "the facts of the engine could not be had");
  }
  return null;
}

/**
 * The version of the Zeff engine this build carries, as that engine answers it (release 0.5,
 * step 7; `tools/engine-version.mjs`): the interface names its engine from here, not from a
 * line of its source. The build stops where it cannot be had; the development server and the
 * unit tests, before the worker is built, go on without it.
 */
function engineVersion(building: boolean): string | null {
  const tool = fileURLToPath(new URL("./tools/engine-version.mjs", import.meta.url));
  const ran = spawnSync(process.execPath, [tool], { encoding: "utf8" });
  if (ran.status === 0) return ran.stdout.trim();
  if (building) {
    throw new Error(ran.stderr.trim() || "the engine's version could not be had");
  }
  return null;
}

/**
 * Help's pages held to the engine this build carries (release 0.5, step 11; open decision
 * #388; `tools/help-pages.mjs`): every page's parts, joined, are the page that engine prints,
 * and every example prints what its page's data says. The build stops where one does not;
 * the development server and the unit tests go on, the routine's own tests holding the same.
 */
function helpPagesHeld(building: boolean): void {
  if (!building) return;
  const tool = fileURLToPath(new URL("./tools/help-pages.mjs", import.meta.url));
  const ran = spawnSync(process.execPath, [tool], { encoding: "utf8" });
  if (ran.status !== 0) {
    throw new Error(ran.stderr.trim() || "Help's pages could not be checked");
  }
}

/**
 * What the Paper module is as it travels (release 0.3, step 11b; `tools/paper-facts.mjs`): its
 * WebAssembly and each font, with the digest the page checks what it fetched against. The
 * build stops where it cannot be had; the development server and the unit tests, before the
 * module is built, go on without it.
 */
function paperFacts(building: boolean): unknown {
  const tool = fileURLToPath(new URL("./tools/paper-facts.mjs", import.meta.url));
  const ran = spawnSync(process.execPath, [tool], { encoding: "utf8" });
  if (ran.status === 0) return JSON.parse(ran.stdout) as unknown;
  if (building) {
    throw new Error(ran.stderr.trim() || "the facts of the Paper module could not be had");
  }
  return null;
}

/**
 * The page "Coming from R or Stata" of Help (release 0.4, step 24; `tools/coming.mjs`), made
 * from the pages of the engine this build carries, as a module of its own that the page
 * fetches when it is opened. The build stops where it cannot be made, among other reasons
 * where a row calls a name the engine does not have; the development server and the unit
 * tests, before the worker is built, go on without it, and the page then says so.
 */
function comingPage(building: boolean): Plugin {
  const id = "virtual:zemp-coming-from";
  const resolved = `\0${id}`;
  return {
    name: "zemp-coming-from",
    resolveId: (asked) => (asked === id ? resolved : null),
    load(asked) {
      if (asked !== resolved) return null;
      const tool = fileURLToPath(new URL("./tools/coming.mjs", import.meta.url));
      const ran = spawnSync(process.execPath, [tool], {
        encoding: "utf8",
        maxBuffer: 16 * 1024 * 1024,
      });
      if (ran.status === 0) return `export default ${ran.stdout.trim()};`;
      if (building) {
        throw new Error(ran.stderr.trim() || "the page Coming from R or Stata could not be made");
      }
      return "export default null;";
    },
  };
}

/**
 * The three files of the engine's build (release 0.5, step 3; open decision #384, point 2):
 * its full help pages, its sample datasets and its large readers, which the engine a browser
 * is sent is without. The worker's build wrote them, each under the name the engine asks for
 * it by, which holds the engine's version and a digest of the file. The build puts each among
 * the built files under that name; the list of them, each with its address, its size and its
 * SHA-256, is a module of the app, so that what is fetched is held to the digest
 * (`src/engine/browser.ts`); and the development server answers the same addresses from the
 * worker's build. The build stops where the worker is not built; the development server and
 * the unit tests go on without the files, and an engine started there says so.
 */
function engineFilesServed(building: boolean): Plugin {
  const id = "virtual:zemp-engine-files";
  const resolved = `\0${id}`;
  const addressOf = (name: string) => `/assets/${name}`;
  return {
    name: "zemp-engine-files",
    resolveId: (asked) => (asked === id ? resolved : null),
    load(asked) {
      if (asked !== resolved) return null;
      const said = engineFilesSaid();
      if (said === null) {
        if (building) throw new Error("the worker is not built: run `npm run build:worker` first");
        return "export default null;";
      }
      const carried = Object.fromEntries(
        ENGINE_FILES.map((which) => [which, { ...said[which], url: addressOf(said[which].name) }]),
      );
      return `export default ${JSON.stringify(carried)};`;
    },
    buildStart() {
      if (!building) return;
      const said = engineFilesSaid();
      if (said === null) {
        throw new Error("the worker is not built: run `npm run build:worker` first");
      }
      for (const which of ENGINE_FILES) {
        const { name, sha256 } = said[which];
        const source = readFileSync(path.join(engineFilesFolder, name));
        if (createHash("sha256").update(source).digest("hex") !== sha256) {
          throw new Error(
            `${name} is not the file the worker's build wrote: run \`npm run build:worker\` again`,
          );
        }
        this.emitFile({ type: "asset", fileName: addressOf(name).slice(1), source });
      }
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const asked = (request.url ?? "").split("?")[0] ?? "";
        const asks = request.method === "GET" || request.method === "HEAD";
        const said = asks && asked.startsWith("/assets/zeff-") ? engineFilesSaid() : null;
        const which = ENGINE_FILES.find(
          (one) => said !== null && addressOf(said[one].name) === asked,
        );
        if (said === null || which === undefined) return next();
        const { name } = said[which];
        const bytes = readFileSync(path.join(engineFilesFolder, name));
        const kind = name.slice(name.lastIndexOf(".") + 1) as keyof typeof PACKED_TYPES;
        response.setHeader("Content-Type", PACKED_TYPES[kind]);
        response.setHeader("Content-Length", bytes.length);
        response.end(request.method === "HEAD" ? undefined : bytes);
      });
    },
  };
}

/**
 * The studies of the example projects (release 0.4.1, step 18b; open decision #433, as
 * amended; `tools/studies-lib.mjs`). The build makes one zip of each study kept in
 * `examples/studies/` and writes it among the built files, at an address that holds the head
 * of its digest; and the list of them, each study's words with its zip's address, size and
 * SHA-256, is a module of the app, so that the page has the list with no asking and holds what
 * it fetches to the digest. No study is in the app itself, and none is fetched before its
 * reader asks for it (`tools/keep-lib.mjs`). The development server answers the same addresses
 * from the studies as they are kept.
 */
function studiesServed(building: boolean): Plugin {
  const id = "virtual:zemp-studies";
  const resolved = `\0${id}`;
  const root = fileURLToPath(new URL(".", import.meta.url));
  let made: ReturnType<typeof listOf> | null = null;
  const all = () => (made ??= listOf(root));
  return {
    name: "zemp-studies",
    resolveId: (asked) => (asked === id ? resolved : null),
    async load(asked) {
      if (asked !== resolved) return null;
      return `export default ${JSON.stringify((await all()).list)};`;
    },
    async buildStart() {
      if (!building) return;
      for (const [address, zip] of (await all()).zips) {
        this.emitFile({ type: "asset", fileName: address.slice(1), source: zip });
      }
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const asked = (request.url ?? "").split("?")[0] ?? "";
        const asks = request.method === "GET" || request.method === "HEAD";
        if (!asks || !/^\/assets\/study-[^/]+\.zip$/.test(asked)) return next();
        all().then(({ zips }) => {
          const zip = zips.get(asked);
          if (zip === undefined) return next();
          response.setHeader("Content-Type", "application/zip");
          response.setHeader("Content-Length", zip.length);
          response.end(request.method === "HEAD" ? undefined : zip);
        }, next);
      });
    },
  };
}

export default defineConfig(({ command, isPreview }) => {
  const building = command === "build";
  // The preview serves a build already made and compiles nothing, so what a build is told of
  // its engine and its Paper module is not worked out for it (release 0.5, step 13a). On a
  // machine that has not built, working it out packs the Paper module's files at the highest
  // setting, most of a minute, and GitHub's browser tests wait one minute for the preview.
  const serving = isPreview === true;
  helpPagesHeld(building);
  return {
    plugins: [
      svelte(),
      asAtTheHost,
      enginePacked(),
      engineFilesServed(building),
      comingPage(building),
      studiesServed(building),
    ],
    server: { headers: isolation },
    preview: { headers: isolation },
    // The spelling dictionaries are named by their packages (release 0.5, step 7), which name
    // no file but their own module: each name is led to its file (`tools/dictionaries.mjs`).
    resolve: { alias: dictionaryAliases(import.meta.url) },
    // The engine's worker is a module worker, which waits for the engine to load before it
    // listens.
    worker: { format: "es" },
    // Two pages over one `/assets/` (release 0.2.5, step 2; open decision #225): the app at the
    // root, and at `/app/`, where it stood in 0.2.4 alone, a page that goes on to the root.
    build: {
      target: "es2022",
      rollupOptions: {
        input: {
          app: fileURLToPath(new URL("./index.html", import.meta.url)),
          moved: fileURLToPath(new URL("./app/index.html", import.meta.url)),
        },
        output: {
          // The fonts a paper is set in are named apart from every other built file (release
          // 0.3, step 11c): under their first names the host's cache had kept copies of four
          // of them, which it packed itself; under these it has kept none, and keeps none.
          // The pictures of the notation travel with them (release 0.4.1, step 16b), named
          // so that the keeper knows the file for one a paper asks for (`tools/keep-lib.mjs`).
          assetFileNames: (asset) =>
            asset.originalFileNames.some((name) => name.startsWith("paper/fonts/"))
              ? "assets/paper-[name]-[hash][extname]"
              : asset.originalFileNames.some((name) => name.startsWith("paper/pkg/math/"))
                ? "assets/paper-math-[name]-[hash][extname]"
                : "assets/[name]-[hash][extname]",
        },
      },
    },
    define: {
      __ZEMP_VERSION__: JSON.stringify(manifest.version),
      __ENGINE_VERSION__: JSON.stringify(serving ? null : engineVersion(building)),
      __ENGINE_SHA256__: JSON.stringify(
        engineBytes === null ? null : createHash("sha256").update(engineBytes).digest("hex"),
      ),
      __ENGINE_BYTES__: JSON.stringify(engineBytes?.length ?? null),
      __ZEMP_FACTS__: JSON.stringify(serving ? null : engineFacts(building)),
      __PAPER_FACTS__: JSON.stringify(serving ? null : paperFacts(building)),
    },
    test: {
      include: ["src/**/*.test.ts"],
    },
  };
});
