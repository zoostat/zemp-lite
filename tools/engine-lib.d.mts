// The types of `engine-lib.mjs`, for the tests that are checked as TypeScript.

/** What the build says of one of the three files of the engine's build. */
export interface EngineFile {
  name: string;
  bytes: number;
  sha256: string;
  travels: number;
}

/** Which of the three files. */
export type Which = "help" | "data" | "readers";

/** Where the worker's build is. */
export const PKG: string;

/** The version of the engine a build carries, as that engine answers it; `pkg` is where the worker's build is. */
export function engineVersion(pkg?: string): string;

/** The three files of the engine's build as the build says them. */
export function engineFiles(): Record<Which, EngineFile>;

/** One of the three files, as its bytes. */
export function engineFile(which: Which): Uint8Array<ArrayBuffer>;

/** Give an engine the files of its build: all three, or those named. */
export function give(engine: unknown, which?: Which[]): void;

/** What the engine calls while it runs. */
export interface EngineHost {
  event?: (json: string) => void;
  cancelled?: () => boolean;
  /** The time by the device's clock, in microseconds since 1970-01-01 00:00:00 of its wall clock. */
  now?: () => number;
}

/** The engine of the worker's build for Node, as it is sent: without its three files. */
export function bareEngine<Built = unknown>(host?: EngineHost): Built;

/** The same engine once it has been given its three files, as a reader has it. */
export function wholeEngine<Built = unknown>(host?: EngineHost): Built;
