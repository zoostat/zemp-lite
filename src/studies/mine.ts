// The reader's own project of each study (release 0.4.1, step 19; open decision #433, point
// 3): **Download** makes it, named by the study's title, **Open** opens it, and **Fresh copy**
// adds another beside it, as the study was published, and leaves the reader's as it is.
//
// Which project is the reader's is noted in the browser's storage, by the study's name: the
// project's folder, and the moment it was made. A project keeps its folder when it is renamed,
// so the reader's copy is found under whatever name they have given it. One that was deleted
// is not found, even where a new project has since taken its folder, because that one was made
// at another moment. Where the reader has none, Open makes one first, and a fresh copy is
// theirs. One project is made at a time, so that Open pressed twice makes one.
//
// The note of a project that is gone is forgotten when the projects are next listed (`tidy`),
// so a project deleted, or removed when finishing on a shared computer, leaves no word of
// itself in this browser.
import type { ProjectInfo, Projects } from "../project/projects";
import type { Kept } from "../theme/theme";
import type { Study } from "./list";
import type { Studies } from "./studies";

const KEY = "zemp-studies-mine";

interface Noted {
  folder: string;
  made: number | null;
}

export class Mine {
  readonly #studies: Studies;
  readonly #projects: Projects;
  readonly #kept: Kept;
  /** The last project asked for: the next is made once this one is, whether or not it was. */
  #last: Promise<unknown> = Promise.resolve();

  constructor(studies: Studies, projects: Projects, kept: Kept) {
    this.#studies = studies;
    this.#projects = projects;
    this.#kept = kept;
  }

  #noted(): Record<string, Noted> {
    try {
      const read: unknown = JSON.parse(this.#kept.getItem(KEY) ?? "{}");
      if (typeof read !== "object" || read === null || Array.isArray(read)) return {};
      const noted: Record<string, Noted> = {};
      for (const [study, one] of Object.entries(read as Record<string, unknown>)) {
        if (typeof one !== "object" || one === null) continue;
        const { folder, made } = one as { folder?: unknown; made?: unknown };
        if (typeof folder !== "string") continue;
        noted[study] = { folder, made: typeof made === "number" ? made : null };
      }
      return noted;
    } catch {
      return {};
    }
  }

  #note(study: Study, project: ProjectInfo): void {
    try {
      this.#kept.setItem(
        KEY,
        JSON.stringify({
          ...this.#noted(),
          [study.name]: { folder: project.folder, made: project.made },
        }),
      );
    } catch {
      // A browser that keeps no note: the next Open makes another copy, and none is lost.
    }
  }

  /** The reader's project of a study; `null` where they have none in this browser. */
  async of(study: Study): Promise<ProjectInfo | null> {
    const noted = this.#noted()[study.name];
    if (noted === undefined) return null;
    const found = (await this.#projects.list()).find((one) => one.folder === noted.folder);
    if (found === undefined) return null;
    return noted.made === null || found.made === noted.made ? found : null;
  }

  /**
   * The reader's project of a study, made first, as the study was published, where they have
   * none. Throws where the study is not kept in this browser.
   */
  open(study: Study): Promise<ProjectInfo> {
    return this.#inTurn(async () => {
      const mine = await this.of(study);
      if (mine !== null) return mine;
      const made = await this.#studies.copy(study, this.#projects);
      this.#note(study, made);
      return made;
    });
  }

  /**
   * Another project of the study, as it was published, under the next free name. The reader's
   * own is not touched. Where they have none, this one is theirs.
   */
  fresh(study: Study): Promise<ProjectInfo> {
    return this.#inTurn(async () => {
      const mine = await this.of(study);
      const made = await this.#studies.copy(study, this.#projects);
      if (mine === null) this.#note(study, made);
      return made;
    });
  }

  /**
   * Forget the note of every study whose project the reader no longer has. In turn with the
   * making, so that a project just being made is never taken for one that is gone. Where the
   * projects cannot be read, every note is left as it is.
   */
  tidy(): Promise<void> {
    return this.#inTurn(async () => {
      const noted = this.#noted();
      const before = Object.keys(noted).length;
      if (before === 0) return;
      let projects: ProjectInfo[];
      try {
        projects = await this.#projects.list();
      } catch {
        return;
      }
      const left: Record<string, Noted> = {};
      for (const [study, one] of Object.entries(noted)) {
        const found = projects.find((project) => project.folder === one.folder);
        if (found !== undefined && (one.made === null || found.made === one.made)) {
          left[study] = one;
        }
      }
      const after = Object.keys(left).length;
      if (after === before) return;
      try {
        if (after === 0 && this.#kept.removeItem !== undefined) this.#kept.removeItem(KEY);
        else this.#kept.setItem(KEY, JSON.stringify(left));
      } catch {
        // A browser that refuses keeps the note, which is passed over as before.
      }
    });
  }

  /** One at a time: a project is made only once the one asked for before it is made, or is not. */
  #inTurn<T>(make: () => Promise<T>): Promise<T> {
    const made = this.#last.then(make, make);
    this.#last = made.catch(() => undefined);
    return made;
  }
}
