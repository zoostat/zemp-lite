// The list of the example projects (release 0.4.1, step 18b; open decision #433, as amended):
// seven complete studies, each with the words the list shows for it and, for its zip, the
// address in the build, the size, and the SHA-256 that what is fetched must have. The build
// makes the list from the studies kept in `examples/studies/` (`tools/studies-lib.mjs`,
// `vite.config.ts`), so it is this release's own. No study is in the app, and none is asked
// of the host before its reader asks for it.
import list from "virtual:zemp-studies";

/** A study of the example projects, as the list has it. */
export interface Study {
  /** Its name among the studies: the one its `zeff.toml` gives, and its folder's. */
  name: string;
  /** What the list calls it, and what it is called as a project of the reader's own. */
  title: string;
  /** The question it asks. */
  question: string;
  /** The study it works again, or how its data were made. */
  study: string;
  /** Its data, in a few words. */
  data: string;
  /** The licence its data may be passed on by. */
  licence: string;
  /** Its zip: the address in the build, the size in bytes, and the SHA-256 in hex. */
  url: string;
  bytes: number;
  sha256: string;
  /** How many files it holds, and their bytes in all once they are unpacked. */
  files: number;
  unpacked: number;
}

/** The studies of this release, in the order the list shows them. */
export const STUDIES: readonly Study[] = list;
