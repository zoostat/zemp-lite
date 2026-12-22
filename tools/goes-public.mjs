// Whether a build goes on from the trial address to lite.zeff-lang.dev (release 0.4.1, step 1;
// open decision #442, its sixth test: nobody sees a release half done). A release under way
// carries `-dev` in its version, and every green push of it is sent to the trial address,
// checked there, and stops. Only a build whose version is a release's own, three numbers and
// nothing after them, is sent to the address. The commit that releases sets that version, so
// it is the first build of the release to be seen there.
//
// Usage: node tools/goes-public.mjs      (prints `true` or `false` for this repository's version)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * True for a released version, `0.4.1`; false for a version under way, `0.4.1-dev`, and for
 * anything that is not a version at all, so that a slip of the pen never reaches the address.
 */
export function goesPublic(version) {
  return typeof version === "string" && /^\d+\.\d+\.\d+$/.test(version);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  console.log(goesPublic(version) ? "true" : "false");
}
