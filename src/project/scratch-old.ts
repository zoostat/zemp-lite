// The Scratch project of the releases before 0.4.1, as a browser may still hold it (release
// 0.5, step 6; open decision #456, point 3, which amends #433, point 4).
//
// From 0.1 to 0.4 the app made a project of its own in the folder `scratch`, called Scratch,
// and gave it example scripts and, from 0.3, a sample paper. Release 0.4.1 has no Scratch
// project: one a browser already held became an ordinary project of its reader's. #456 rules
// that one with nothing of its reader's in it is removed at the first start of 0.5, and that
// one with anything of its reader's stays, with a line in its row.
//
// "Nothing of its reader's" is judged here, and strictly, since what is removed cannot be
// brought back: every file in the project must be one an earlier release gave, to the byte,
// or one of the few a run of those given scripts writes, or the interface's or the engine's
// own. Anything else, a file of another name or a given file changed by one character, makes
// the project its reader's, and it stays. A file deleted is nothing left in the project, and
// changes nothing.
//
// The files as each earlier release gave them are kept in `tests/scratch-of-old/`, taken from
// the repository's own history at each release's tag, and a test holds the digests below to
// them.

/** The folder the releases before 0.4.1 kept the Scratch project in. */
export const SCRATCH = "scratch";

/** The name the releases before 0.4.1 gave it. */
export const SCRATCH_NAME = "Scratch";

/**
 * Every file an earlier release gave the Scratch project, by its path in the project: the
 * SHA-256 of each form it was given in, with the release that first gave that form. A file
 * was written once and never written over, so a browser may hold any of a path's forms
 * beside any of another's.
 */
export const GIVEN: Readonly<Record<string, readonly { sha256: string; from: string }[]>> = {
  "scripts/main.zeff": [
    { from: "0.1.0", sha256: "d1136169047dd9e4b4caed15972c8a10a70379c0493e042e1f4e68ef42e0636d" },
    { from: "0.2.0", sha256: "f2285c7f195dc4301af4ee4c5458f41636b9a6f529cfc0fac713b72335e093ea" },
    { from: "0.2.1", sha256: "fc34eca20afad99552150ac86851e46ed4a6b7801bc9cd2ae109e34cda98a585" },
  ],
  "scripts/instruments.zeff": [
    { from: "0.2.0", sha256: "9a01a8cad374de3c45e3ff49425dd96698fed92550201e106c930d0a28a591af" },
  ],
  "scripts/plots.zeff": [
    { from: "0.2.0", sha256: "5569cb9bb71d2a9621c9a62481070a5e6561961c6ee28a935aeb0f5b13b7a869" },
    { from: "0.2.1", sha256: "0703a2347620085e8acf5ba0f310967fd933d14a3d39e0a50d19b895eb4786f8" },
  ],
  "scripts/paper.zeff": [
    { from: "0.3.0", sha256: "4566eafe62ee86b591778ecda1812cf9de10b8acdb1e03aff344818419e32341" },
    { from: "0.3.2", sha256: "c51d3b3a11bdc8d5845ef15d3c2a3659eb6eb0a8468903c198b115b095e88529" },
  ],
  "paper/paper.typ": [
    { from: "0.3.0", sha256: "7c7286d28245944de2c00eaa58930459d0e8d85652ebf6b40ef3e9d670f9bcaa" },
    { from: "0.4.0", sha256: "b561c44ce12109cf8b889c4d898875a574f4c99e30d4d2aa08da63d474a005a5" },
  ],
  "paper/paper.yml": [
    { from: "0.4.0", sha256: "bc764e1a05e7a00fe041c4eb7a17d065dc2c1680db464572c4083cb4afd7f037" },
  ],
  "refs.bib": [
    { from: "0.4.0", sha256: "184faee542346d8650e1be49f5a4ac44f25b92261753f990f6e1a96334a265fd" },
  ],
};

/**
 * The files a run of the given scripts writes, by their paths: `instruments.zeff` exports
 * its table, and `paper.zeff` the table and the figure of the sample paper (which the sample
 * also came with). What such a file holds is the engine's of the day it ran, and is not
 * looked at.
 */
export const WRITTEN_BY_RUNS: readonly string[] = [
  "output/table_iv.tex",
  "output/returns.typ",
  "output/schooling.svg",
];

/** A file the interface writes for itself in a run of its own: a figure drawn, or saved. */
const OF_THE_INTERFACE = /^output\/zemp-(figure-\d+\.svg|export\.[a-z]+)$/;

/** The folders that are the interface's and the engine's own, whatever they hold. */
const OWN_FOLDERS = [".zemp/", ".zeff/"];

/** How a project in the folder `scratch` stands. */
export type ScratchStanding =
  /** No Scratch project of an earlier release: no such folder, or nothing in it that one gave. */
  | "none"
  /** The Scratch project of an earlier release with nothing of its reader's in it. */
  | "unchanged"
  /** The Scratch project of an earlier release with something of its reader's in it. */
  | "changed";

/** What is judged: the standing, and for a project that stays, what was found to be its reader's. */
export interface ScratchJudged {
  standing: ScratchStanding;
  /** The paths that are the reader's, in order; `zeff.toml` where it is no longer as given. */
  readers: string[];
}

/** A project's folder, as the judging reads it. */
export interface ScratchFiles {
  /** Every file under the project's folder, by its path from it. */
  paths(): Promise<string[]>;
  /** A file's bytes, or `null` where there is none. */
  read(path: string): Promise<Uint8Array | null>;
}

const hex = (digest: ArrayBuffer): string =>
  [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/** The SHA-256 of some bytes, in hexadecimal. */
export async function sha256Of(bytes: Uint8Array): Promise<string> {
  // (Copied, so that the digest is given a buffer of its own whatever view came.)
  return hex(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
}

/**
 * Judge the project in the folder `scratch`. `asGiven` says whether a manifest's text is the
 * one a release gave the Scratch project: the manifest of a new project called Scratch,
 * whatever engine it names (a release moved its own Scratch project to its engine).
 */
export async function judgeScratch(
  files: ScratchFiles,
  asGiven: (toml: string) => boolean,
): Promise<ScratchJudged> {
  const paths = (await files.paths()).sort();
  const readers: string[] = [];
  let trace = false;
  for (const path of paths) {
    if (OWN_FOLDERS.some((own) => path.startsWith(own))) continue;
    if (path === "zeff.toml") {
      const bytes = await files.read(path);
      const text = bytes === null ? null : decode(bytes);
      if (text === null || !asGiven(text)) readers.push(path);
      continue;
    }
    const given = GIVEN[path];
    if (given !== undefined) {
      const bytes = await files.read(path);
      const digest = bytes === null ? null : await sha256Of(bytes);
      if (given.some((one) => one.sha256 === digest)) trace = true;
      else readers.push(path);
      continue;
    }
    if (WRITTEN_BY_RUNS.includes(path) || OF_THE_INTERFACE.test(path)) continue;
    readers.push(path);
  }
  // With no file left as a release gave it, nothing says this is that Scratch project: a
  // project a reader made under this name since, or one they emptied and filled again.
  if (!trace) return { standing: "none", readers: [] };
  // A Scratch project without its manifest is not one a release left: it stays.
  if (!paths.includes("zeff.toml")) readers.unshift("zeff.toml");
  return { standing: readers.length === 0 ? "unchanged" : "changed", readers };
}

/** A file's text, or `null` where its bytes are no UTF-8. */
function decode(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** The line the first screen says, once, where an unchanged Scratch project was removed. */
export const SCRATCH_REMOVED =
  "The Scratch project of an earlier version of Zemp Lite had nothing of yours in it, and has been removed.";

/** The line in the row of a Scratch project that stays. */
export const SCRATCH_STAYS = "From an earlier version of Zemp Lite. It may be deleted.";
