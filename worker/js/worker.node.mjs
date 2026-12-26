// The engine's worker as a worker thread of Node: what the tests start. The folder of the
// WebAssembly build (`pkg/node/`) and the memory the device is said to have come in
// `workerData`; and, where a test sets the clock, the time of its first asking and how far
// it moves at each asking after (`clock: { from, step }`, in microseconds), in place of the
// device's.
import { parentPort, workerData } from "node:worker_threads";
import { createRequire } from "node:module";
import path from "node:path";
import { serve } from "./host.mjs";

const require = createRequire(import.meta.url);
const engine = require(path.resolve(workerData.pkg, "zemp_worker.js"));
// A port in the form the browser gives: `postMessage`, and `onmessage` to be set.
const port = {
  postMessage: (message, transfer) => parentPort.postMessage(message, transfer),
  set onmessage(handler) {
    parentPort.on("message", handler);
  },
};
let asked = 0;
const set = workerData.clock;
const clock =
  set === undefined
    ? undefined
    : () => {
        asked += 1;
        return set.from + (asked - 1) * set.step;
      };
serve(engine, port, workerData.deviceBytes, clock);
