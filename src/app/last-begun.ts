// A reading that may be asked for again before it has ended (release 0.5, step 6). The list
// of projects is read after each thing done to a project, and the readings end in whatever
// order the browser's file system ends them: one begun before a project was deleted, and
// ended after the reading that followed the deletion, would show the project again. Only
// the reading begun last is shown.

/**
 * A way to read and show, of which a reading is shown only where no later one has begun
 * meanwhile. Each call reads; a failure is the caller's to hear, and shows nothing.
 */
export function lastBegun<T>(
  read: () => Promise<T>,
  show: (value: T) => void,
): () => Promise<void> {
  let begun = 0;
  return async () => {
    begun += 1;
    const mine = begun;
    const value = await read();
    if (mine === begun) show(value);
  };
}
