// The readers' file of the engine's build (open decision #384, point 2; Zeff 0.11.0): the large
// readers and writers of the engine (Parquet, Excel and OpenDocument workbooks, Arrow packed
// with zstd) as a WebAssembly file of their own, which the engine a browser is sent is
// without. This script is the worker's side of it, as the Zeff repository's own worker has
// it: the engine is given the file and checks that it is its own build's, whole; only then is
// the file started here; and from then on the engine asks it, in the middle of a run, through
// `zeffHost.readers`, and is answered at once, both being in this worker.
//
// A reader that stops on what a file holds ends the instance of the readers and nothing else:
// a new one is started for the next file, and the engine is told, which reports a damaged
// file as the engine on a computer does.

// Memory an instance of the readers may keep between two files. One that grew beyond it for a
// large file is not kept, since the memory of an instance never shrinks.
const READERS_KEEP_BYTES = 64 * 2 ** 20;

// How an asking of the readers ended, as the last byte of what the engine is given.
const ANSWERED = 0;
const STOPPED = 1;
const ENDED = 2;

/**
 * The way to the readers' file for an engine (the WebAssembly build, as `wasm-bindgen` binds
 * it): `take` gives the engine the file and starts it, and `ask` is what the engine calls as
 * `zeffHost.readers`.
 */
export function readersOf(engine) {
  // The readers' file once the engine has taken it: its compiled module, and the instance in
  // use.
  let readers = null;
  return {
    /**
     * A question for the readers' file and the file to read. The answer comes back with one
     * byte after it that says how the asking ended.
     */
    ask(question, file) {
      if (readers === null) return Uint8Array.of(ENDED);
      const asked = readers.instance.exports;
      try {
        const at = asked.zeff_readers_request(question.length, file.length);
        const room = new Uint8Array(asked.memory.buffer, at, question.length + file.length);
        room.set(question);
        room.set(file, question.length);
        const reply = asked.zeff_readers_answer();
        const length = new DataView(asked.memory.buffer).getUint32(reply, true);
        const said = new Uint8Array(length + 1);
        said.set(new Uint8Array(asked.memory.buffer, reply + 4, length));
        said[length] = ANSWERED;
        if (asked.memory.buffer.byteLength > READERS_KEEP_BYTES) {
          readers.instance = new WebAssembly.Instance(readers.module, {});
        }
        return said;
      } catch {
        // The instance has ended. Whether a reader stopped is still to be read from it.
        let stopped;
        try {
          stopped = asked.zeff_readers_stopped() === 1;
        } catch {
          stopped = false;
        }
        try {
          readers.instance = new WebAssembly.Instance(readers.module, {});
        } catch {
          readers = null;
          engine.forget_readers();
        }
        return Uint8Array.of(stopped ? STOPPED : ENDED);
      }
    },
    /**
     * Give the engine its readers' file, as bytes, and start it. What the engine said: its
     * record of the file, of type `readers_file`, or of type `error` with why the file was
     * refused (it is of another build, cut short or damaged) or could not be started. A file
     * refused changes nothing.
     */
    take(bytes) {
      // The engine checks the file first: it is this build's, and whole.
      const taken = JSON.parse(engine.supply_readers(bytes));
      if (taken.type !== "readers_file") return taken;
      try {
        const module = new WebAssembly.Module(bytes);
        readers = { module, instance: new WebAssembly.Instance(module, {}) };
      } catch (problem) {
        readers = null;
        engine.forget_readers();
        return {
          type: "error",
          message: `the readers' file could not be started: ${String(problem?.message ?? problem)}`,
        };
      }
      return taken;
    },
  };
}
