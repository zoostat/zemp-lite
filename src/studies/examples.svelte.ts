// What the two lists of example projects share (release 0.4.1, step 19): which studies are in
// this browser, which are on their way and how far, and what was last said of each. The
// projects screen and the page Example projects show the same studies, so a study being
// downloaded on one is seen coming on the other.
import type { Fetching } from "../paper/fetching";
import type { ProjectInfo } from "../project/projects";
import { STUDIES, type Study } from "./list";
import type { Mine } from "./mine";
import { notDownloaded, notMade, type Coming } from "./shown";
import type { Studies } from "./studies";

export const examples = $state<{
  /** The studies kept in this browser, by their names. */
  here: readonly string[];
  /** Whether the browser has been asked which are here: until then no row offers anything. */
  read: boolean;
  /** The studies on their way, by their names. */
  coming: Record<string, Coming | undefined>;
  /** What went wrong the last time a study was asked for, by its name. */
  wrong: Record<string, string | undefined>;
}>({ here: [], read: false, coming: {}, wrong: {} });

/** Ask the browser which studies it keeps. */
export async function look(studies: Studies): Promise<void> {
  try {
    examples.here = [...(await studies.here(STUDIES))];
  } finally {
    examples.read = true;
  }
}

/**
 * Download a study: fetch it, check it and keep it, and make the reader's own project of it
 * where they have none. Gives that project, or `null` where the study did not come or the
 * project could not be made, which the study's row then says. `lasting` is whether this
 * browser keeps projects after the page is loaded again (see `notDownloaded`).
 */
export async function download(
  study: Study,
  studies: Studies,
  mine: Mine,
  how: Fetching,
  lasting: boolean,
): Promise<ProjectInfo | null> {
  if (examples.coming[study.name] !== undefined) return null;
  examples.wrong[study.name] = undefined;
  examples.coming[study.name] = { share: 0, checking: false, again: false };
  try {
    try {
      await studies.fetch(
        study,
        (progress) => {
          examples.coming[study.name] = {
            share: progress.of > 0 ? progress.received / progress.of : 0,
            checking: progress.files >= progress.among,
            again: progress.again === true,
          };
        },
        how,
      );
    } catch (error) {
      examples.wrong[study.name] = notDownloaded(study, error, lasting);
      return null;
    }
    try {
      return await mine.open(study);
    } catch (error) {
      examples.wrong[study.name] = notMade(study, error);
      return null;
    }
  } finally {
    await look(studies).catch(() => {});
    examples.coming[study.name] = undefined;
  }
}
