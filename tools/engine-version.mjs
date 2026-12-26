// Prints the version of the Zeff engine this build carries, as the engine itself answers it
// (release 0.5, step 7): one line. The build asks for it (`vite.config.ts`), so that the
// interface names the engine it runs and no line of the source has to be kept in step with
// it. Where it cannot be had the tool says so and exits with 1, and the build stops.
//
// Usage: node tools/engine-version.mjs [folder]    (after `npm run build:worker`; the folder
//                                                  is the worker's build, `worker/pkg` by default)
import { engineVersion } from "./engine-lib.mjs";

try {
  console.log(engineVersion(process.argv[2]));
} catch (error) {
  console.error(`The engine's version could not be had: ${error.message}.`);
  process.exit(1);
}
