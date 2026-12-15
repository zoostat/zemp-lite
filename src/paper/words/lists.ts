// The word lists as the build carries them (release 0.4, step 23): each a file of its own,
// fetched when it is first asked for and kept by the browser as every built file is. Nothing
// here is fetched by the app's start, nor by a paper that is not checked.
import type { List, ListFiles } from "../spelling";

const LISTS: Record<List, () => Promise<{ aff: string; dic: string }>> = {
  "en-GB": () => import("./paper-words-en-gb"),
  "en-US": () => import("./paper-words-en-us"),
};

/** Fetch a word list, with the project's own words. */
export async function fetchList(list: List): Promise<ListFiles> {
  const [files, own] = await Promise.all([LISTS[list](), import("./paper-words-statistics")]);
  return { aff: files.aff, dic: files.dic, more: own.more };
}

/**
 * The notice of the two word lists, as their makers wrote it: the British list's whole, and
 * of the American list's, which is the same notice under its own name, the lines that differ.
 */
export function noticeOf(british: string, american: string): string {
  const first = british.trimEnd().split("\n");
  const differing = american
    .trimEnd()
    .split("\n")
    .filter((line, index) => line !== first[index]);
  return [
    ...first,
    "",
    "The American word list carries the same notice, with these lines in place of the British list's:",
    "",
    ...differing.map((line) => `  ${line}`),
    "",
  ].join("\n");
}

/** Fetch the notice of the word lists. */
export async function fetchNotice(): Promise<string> {
  const { british, american } = await import("./paper-words-notice");
  return noticeOf(british, american);
}
