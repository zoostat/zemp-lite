// A study of the example projects brought to this browser (release 0.4.1, step 18b; open
// decision #433, points 2 and 3 of how the studies reach the reader). A study is fetched when
// its reader asks for it and never before. What comes must have the digest the list gives,
// and only then is it kept: as the one zip it travelled as, in the browser's private file
// system, in a folder beside the projects'. From then on the study needs no network. A
// project of the reader's own is made of it, and another whenever a fresh copy is wanted,
// each as the study was published.
//
// Nothing is left of a study that did not come whole or is not the list's, since every byte is
// checked before one is written. What is kept is checked again each time it is read, so a
// file the browser cut short, or the study of another release, is never taken for the study:
// it is removed, and the study is fetched again when it is next asked for.
import { FetchError, fetchAll, type Fetching, type Get, type Progress } from "../paper/fetching";
import type { Folder } from "../project/folder";
import { projectOf } from "../project/from-zip";
import { ProjectError, type FromZip, type ProjectInfo, type Projects } from "../project/projects";
import { readZip } from "../project/zip";
import type { Study } from "./list";

/** The folder the studies are kept in, beside the projects' own. */
export const ROOT = "studies";

type Digest = (bytes: Uint8Array<ArrayBuffer>) => Promise<ArrayBuffer>;

const hex = (digest: ArrayBuffer) =>
  [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/**
 * The file a study is kept as: its name, then the head of the digest of the zip this release
 * lists. A study that a later release changes is so another file, and is not here until it
 * is fetched again.
 */
export const keptAs = (study: Study): string => `${study.name}.${study.sha256.slice(0, 16)}.zip`;

/** The study a kept file is of, by its name; `null` for a file that is no study's. */
const studyOf = (file: string): string | null =>
  /^(.+)\.[0-9a-f]{16}\.zip$/.exec(file)?.[1] ?? null;

/** A study is asked of this browser, which does not keep it (or no longer keeps it whole). */
export class NotHere extends ProjectError {
  constructor(study: Study) {
    super(`"${study.title}" is not in this browser. Download it first.`);
  }
}

export class Studies {
  readonly #folder: Folder;
  readonly #get: Get;
  readonly #digest: Digest;
  /** The fetchings in hand, by the study's name: a study asked for twice is fetched once. */
  readonly #fetching = new Map<string, Promise<void>>();

  /**
   * `folder` is where the browser keeps the projects and the studies; `get` asks the host for
   * a file, as the browser's `fetch` does; `digest` is the browser's SHA-256.
   */
  constructor(
    folder: Folder,
    get: Get,
    digest: Digest = (bytes) => crypto.subtle.digest("SHA-256", bytes),
  ) {
    this.#folder = folder;
    this.#get = get;
    this.#digest = digest;
  }

  /**
   * The studies of a list that are in this browser, by their names: each kept as the zip this
   * release lists, told by the file's name and its size. No file is read for it, so it can be
   * asked each time the list is shown.
   */
  async here(list: readonly Study[]): Promise<Set<string>> {
    const kept = new Map((await this.#folder.list(ROOT)).map((entry) => [entry.name, entry]));
    return new Set(
      list
        .filter((study) => {
          const entry = kept.get(keptAs(study));
          return entry?.kind === "file" && entry.size === study.bytes;
        })
        .map((study) => study.name),
    );
  }

  /**
   * The zip kept of a study, checked against the list's digest as it is read; `null` where
   * none is kept. A file kept as the study that is not the study is removed.
   */
  async zip(study: Study): Promise<Uint8Array | null> {
    const path = `${ROOT}/${keptAs(study)}`;
    const bytes = await this.#folder.read(path);
    if (bytes === null) return null;
    const whole = new Uint8Array(new ArrayBuffer(bytes.length));
    whole.set(bytes);
    if (bytes.length === study.bytes && hex(await this.#digest(whole)) === study.sha256) {
      return bytes;
    }
    await this.#folder.remove(path);
    return null;
  }

  /**
   * Fetch a study, check it against the list's digest and keep it, telling how far the
   * fetching has gone. A study already being fetched is not asked for a second time: the
   * fetching in hand is the answer. Throws a `FetchError` that says why where the study does
   * not come whole or is not the list's, and what the browser's storage throws where it cannot
   * be kept. Nothing of the study is then left in the browser.
   */
  fetch(
    study: Study,
    tell: (progress: Progress) => void = () => {},
    how: Fetching = {},
  ): Promise<void> {
    const inHand = this.#fetching.get(study.name);
    if (inHand !== undefined) return inHand;
    const fetching = this.#fetch(study, tell, how).finally(() => {
      this.#fetching.delete(study.name);
    });
    this.#fetching.set(study.name, fetching);
    return fetching;
  }

  async #fetch(study: Study, tell: (progress: Progress) => void, how: Fetching): Promise<void> {
    let received = 0;
    let bytes: Uint8Array<ArrayBuffer> | undefined;
    try {
      [bytes] = await fetchAll(
        [{ name: study.title, url: study.url, bytes: study.bytes, sha256: study.sha256 }],
        this.#get,
        (progress) => {
          received = progress.received;
          tell(progress);
        },
        this.#digest,
        how,
      );
    } catch (error) {
      // A study that came short is one that stopped coming, whatever its digest then is; and
      // so is one whose connection broke part of the way, which the browser throws as its own.
      if (!(error instanceof FetchError)) {
        const said = error instanceof Error ? error.message : String(error);
        throw new FetchError(`${study.title}: stopped arriving (${said})`, "stopped");
      }
      if (error.why === "wrong" && received < study.bytes) {
        throw new FetchError(
          `${study.title}: stopped arriving after ${received} of ${study.bytes} bytes`,
          "stopped",
        );
      }
      throw error;
    }
    if (bytes === undefined) throw new FetchError(`${study.title}: nothing was fetched`, "stopped");
    const path = `${ROOT}/${keptAs(study)}`;
    try {
      await this.#folder.write(path, bytes);
      // Looked for where it was put, and read back whole: it is kept, or the keeping fails.
      if ((await this.zip(study)) === null) {
        throw new Error(`${study.title} was fetched and is not kept`);
      }
    } catch (error) {
      await this.#folder.remove(path).catch(() => {});
      throw error;
    }
    // The study as another release had it is no longer wanted.
    for (const entry of await this.#folder.list(ROOT)) {
      if (entry.name !== keptAs(study) && studyOf(entry.name) === study.name) {
        await this.#folder.remove(`${ROOT}/${entry.name}`).catch(() => {});
      }
    }
  }

  /**
   * What the study gives a new project: every file as it was published. `null` where the
   * study is not kept. The zip is read as any project's zip is, and may unpack to no more
   * than the list says it holds. A study travels with the record of its author's runs, as a
   * replication package does (release 0.5, step 41; open decision #433), so the project has
   * the records and the note of whose they are, and **Verify** compares with them.
   */
  async published(study: Study): Promise<FromZip | null> {
    const zip = await this.zip(study);
    if (zip === null) return null;
    return projectOf(
      await readZip(zip, { whole: study.unpacked, entries: study.files }),
      `${study.name}.zip`,
      true,
    );
  }

  /**
   * A project of the reader's own made of the study as it was published (#433, point 3). It
   * is named by the study's title, with a number after it where a project of that name is
   * here already, so a fresh copy never touches a copy the reader has changed. Every file is
   * the study's to the byte, but for the line of `zeff.toml` that gives the project its name.
   */
  async copy(study: Study, projects: Projects): Promise<ProjectInfo> {
    const published = await this.published(study);
    if (published === null) throw new NotHere(study);
    return projects.adopt({ ...published, name: null }, study.title);
  }
}
