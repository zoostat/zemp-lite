// What the list of example projects shows of each study (release 0.4.1, step 19; open decision
// #433, as amended, points 1 and 2): which five of the studies the projects screen shows, the
// state a study is in, and what is said where one could not be downloaded.
import { FetchError } from "../paper/fetching";
import { STUDIES, type Study } from "./list";
import { NotHere } from "./studies";

/**
 * Some of a list, drawn at random, none twice, in the order the list has them: every one is
 * given a number, and those with the lowest are taken.
 */
export function someOf<T>(list: readonly T[], random: () => number, count: number): T[] {
  const drawn = new Set(
    list
      .map((one) => ({ one, at: random() }))
      .sort((a, b) => a.at - b.at)
      .slice(0, count)
      .map(({ one }) => one),
  );
  return list.filter((one) => drawn.has(one));
}

/** How many studies the projects screen shows. */
export const SHOWN = 5;

/**
 * The studies the projects screen shows: five at random, drawn once, when the page is loaded,
 * and the same five until it is loaded again.
 */
export const FIVE: readonly Study[] = someOf(STUDIES, Math.random, SHOWN);

/** A study on its way to this browser: how far, and whether all of it has come. */
export interface Coming {
  /** The share that has arrived, from 0 to 1. */
  share: number;
  /** All of it has arrived, and it is being checked and kept. */
  checking: boolean;
  /** The host does not have its file yet, and is being asked again. */
  again: boolean;
}

/**
 * The state of a study in the list: not in this browser, with whether it can be downloaded
 * now; on its way; or here.
 */
export type Shown =
  | { kind: "there"; network: boolean }
  | { kind: "coming"; share: number; words: "Downloading" | "Checking" | "Waiting for the server" }
  | { kind: "here" };

/** The state of a study, from what is kept, what is on its way, and whether there is a network. */
export function shownOf(
  study: Study,
  here: readonly string[],
  coming: Readonly<Record<string, Coming | undefined>>,
  network: boolean,
): Shown {
  const now = coming[study.name];
  if (now !== undefined) {
    return {
      kind: "coming",
      share: Math.min(1, Math.max(0, now.share)),
      words: now.checking ? "Checking" : now.again ? "Waiting for the server" : "Downloading",
    };
  }
  return here.includes(study.name) ? { kind: "here" } : { kind: "there", network };
}

/**
 * What is said once a study is downloaded: that it is among the reader's projects, and under
 * which name where that is not the study's title (the reader has a project of that name).
 */
export const downloaded = (study: Study, name: string): string =>
  name === study.title
    ? `${study.title} downloaded, and among your projects`
    : `${study.title} downloaded, and among your projects as ${name}`;

/** What is said once a fresh copy of a study is made: the name it has among the projects. */
export const copied = (study: Study, name: string): string =>
  name === study.title
    ? `A fresh copy of ${study.title} added to your projects`
    : `A fresh copy of ${study.title} added to your projects as ${name}`;

/** Why Download is greyed where there is no network. */
export const NO_NETWORK = "There is no network: an example project is downloaded when there is one";

/**
 * What is said of a study that could not be downloaded, or could not be kept, in a sentence or
 * two: what happened, that nothing of it was kept, and what to do. `lasting` is whether the
 * browser keeps projects after the page is loaded again: a reader who is to load it again is
 * told that their work is kept, or to export it first (as the Paper place tells them of Typst).
 */
export function notDownloaded(study: Study, error: unknown, lasting: boolean): string {
  const title = `“${study.title}”`;
  if (error instanceof FetchError) {
    switch (error.why) {
      case "no-answer":
        return `${title} was not downloaded, because nothing answered. Check the network, then press Download again.`;
      case "not-yet":
        return `${title} could not be downloaded just now. Press Download again in a minute.`;
      case "updated":
        return `Zemp Lite was updated while this window was open, and the server no longer has this window's copy of ${title}. ${
          lasting
            ? "Load the page again to use the new version, then press Download. Your work is kept in this browser."
            : "This browser keeps a project only until the page is loaded again. Export your projects first, then load the page again."
        }`;
      case "refused":
        return `${title} was not downloaded, because the server refused it. Press Download again in a minute.`;
      case "stopped":
        return `${title} stopped arriving before all of it had come, and nothing of it was kept. Press Download again.`;
      case "wrong":
        return `What came for ${title} was not the study of this version, so nothing of it was kept. Press Download again.`;
    }
  }
  return `${title} was downloaded, and this browser could not keep it (${saidBy(error)}). Nothing of it was kept.`;
}

/**
 * What is said where a project could not be made of a study: that the study is no longer in
 * this browser, where the browser has cleared it or it is not whole, and it can be downloaded
 * again; or why the project could not be made, with the study still here.
 */
export function notMade(study: Study, error: unknown): string {
  if (error instanceof NotHere) {
    return `“${study.title}” is no longer in this browser, so no project was made of it. Press Download to have it again.`;
  }
  return `A project could not be made of “${study.title}” (${saidBy(error)}). The study is still in this browser.`;
}

/** An error's own words, without the full stop they may end in. */
function saidBy(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).replace(/\.$/, "");
}
