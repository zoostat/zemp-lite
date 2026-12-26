// The keeping of the files a run wrote (release 0.2.2, step 2b), as a call of its own
// (release 0.5, step 7; Zemp Desktop's point 17). A script's `export` and `save` write under
// the project's folder, which for the engine is its own copy in the worker's memory. In a
// browser each file the run's outcome names is read out of the engine and written into the
// project itself. An app around the engine whose engine program writes to the project's
// folder by itself takes the keeping over (`Given.keep`, in `src/engine/engine.ts`): the
// interface then asks it, and no file of the run crosses to the window and back.

/** The engine, as the keeping needs it: a file read out of it, and the keeping given to it, if any. */
export interface KeptFrom {
  read(path: string): Promise<Uint8Array | null>;
  readonly keeps: ((paths: readonly string[]) => Promise<void>) | null;
}

/** The project, as the keeping needs it: a file written into it. */
export interface KeptIn {
  write(path: string, bytes: Uint8Array): Promise<void>;
}

/**
 * The files of a run that are to be kept: what its outcome names as written, but for the
 * interface's own folder, which is not the engine's to write into; and none of a run that
 * was stopped.
 */
export function toKeep(outcome: { written: readonly string[]; stopped: boolean }): string[] {
  if (outcome.stopped) return [];
  return outcome.written.filter((path) => path !== ".zemp" && !path.startsWith(".zemp/"));
}

/**
 * Keep the files at `paths` in the project. Where the app around the engine keeps them, it
 * is asked once for them all; else each is read from the engine and written through the
 * project, and one the engine no longer has is passed over. `kept` is told each file as it
 * is kept. A failure is the caller's to say: what was kept before it stays kept.
 */
export async function keepWritten(
  paths: readonly string[],
  engine: KeptFrom,
  project: KeptIn,
  kept: (path: string) => void,
): Promise<void> {
  const keeps = engine.keeps;
  if (keeps !== null) {
    await keeps(paths);
    for (const path of paths) kept(path);
    return;
  }
  for (const path of paths) {
    const bytes = await engine.read(path);
    if (bytes === null) continue;
    await project.write(path, bytes);
    kept(path);
  }
}
