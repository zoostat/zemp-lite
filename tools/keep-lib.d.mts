// The types of `keep-lib.mjs`, for the build's configuration and the browser tests, which are
// checked as TypeScript.

/** The keeper's file, as the build writes it at the root of the site. */
export const KEEPER: string;

/** The kinds of file a release may hold. */
export const KINDS: string[];

/** A file of a release, as the keeper's list has it. */
export interface KeptFile {
  path: string;
  bytes: number;
  sha256: string;
  /** Whether it is fetched when the release is first kept, or when it is first asked for. */
  start: boolean;
}

/** A release: its id, the version it says, and its files. */
export interface Release {
  id: string;
  version: string;
  files: KeptFile[];
}

/** The line a host may add to a page as it sends it, by which it counts visits. */
export const COUNTING: RegExp;

/** A page's bytes without the host's counting line, where it has one; or `null`. */
export function withoutCounting(bytes: Uint8Array): Buffer | null;

export function addressOf(relative: string): string;

export function filesOf(dir: string): Map<string, Buffer>;

export function releaseOf(
  files: Map<string, Buffer>,
  version: string,
): { release: Release; page: Buffer };

export function keeperOf(release: Release, headers: Record<string, string>): string;

export function writeKeeper(
  dir: string,
  given: { version: string; headers: Record<string, string> },
): Release;
