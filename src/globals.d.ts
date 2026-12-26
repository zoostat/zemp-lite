/// <reference types="svelte" />
/// <reference types="vite/client" />

/** The version in `package.json`, put into the build by `vite.config.ts`. */
declare const __ZEMP_VERSION__: string;

/**
 * The version of the Zeff engine this build carries, as that engine answers it
 * (`tools/engine-version.mjs`); `null` before the worker is built, which a build refuses.
 */
declare const __ENGINE_VERSION__: string | null;

/** The SHA-256 of the engine's WebAssembly this build was made with, in hex; `null` before the worker is built. */
declare const __ENGINE_SHA256__: string | null;

/** The size of that file in bytes; `null` before the worker is built. */
declare const __ENGINE_BYTES__: number | null;

/**
 * What the loading screen says of the engine's size, taken from the engine the build carries
 * (`tools/facts.mjs`); `null` before the worker is built, which a build refuses.
 */
declare const __ZEMP_FACTS__: { travels: number } | null;

/** A file of the Paper module as the build carries it: its size, its SHA-256 in hex, and its size as it travels. */
interface PaperFile {
  name: string;
  bytes: number;
  sha256: string;
  travels: number;
}

/**
 * What the Paper module is as it travels (`tools/paper-lib.mjs`): its WebAssembly, each font a
 * paper is set in, the pictures of the notation, and the bytes that travel in all; `null`
 * before the module is built, which a build refuses.
 */
declare const __PAPER_FACTS__: {
  module: PaperFile;
  fonts: PaperFile[];
  pictures: PaperFile;
  travels: number;
} | null;

/**
 * The page "Coming from R or Stata" of Help, made by the build from the engine it carries
 * (`tools/coming.mjs`); `null` where it was not made, as in the development server before the
 * worker is built, which a build refuses.
 */
declare module "virtual:zemp-coming-from" {
  const coming: import("./help/coming").ComingFrom | null;
  export default coming;
}

/**
 * The list of the example projects (release 0.4.1, step 18b; open decision #433), made by the
 * build from the studies kept in `examples/studies/` (`tools/studies-lib.mjs`): each study's
 * words, and its zip's address, size and SHA-256.
 */
declare module "virtual:zemp-engine-files" {
  /** A file of the engine's build as the build carries it: its name, address, size and SHA-256. */
  interface Carried {
    name: string;
    url: string;
    bytes: number;
    sha256: string;
    /** Its size packed tight, as the host sends it. */
    travels: number;
  }
  /** The three files, or `null` where the worker is not built. */
  const files: { help: Carried; data: Carried; readers: Carried } | null;
  export default files;
}

declare module "virtual:zemp-studies" {
  const studies: import("./studies/list").Study[];
  export default studies;
}
