// The types of `help-lib.mjs`, for the tests that are checked as TypeScript.
import type { ExampleOutcome } from "../src/engine/messages";
import type { HelpRecord, RecordExample } from "../src/help/record";

/** Every name the engine answers with a page, and `more` of one's own. */
export function everyName(engine: unknown, more?: string[]): string[];

/** The engine's answer for each name: its record, or `null` and the engine's sentence. */
export function everyRecord(
  more?: string[],
  engine?: unknown,
): { name: string; record: HelpRecord | null; message: string }[];

/** A script with a function of its own, `twice`. */
export const OWN_SCRIPT: string;

/** The record of that function, as the engine gives it for the script. */
export function ownRecord(engine?: unknown): HelpRecord;

/** A text run in a session of the examples made afresh, and how long the engine took. */
export function ranIn(engine: unknown, text: string): { outcome: ExampleOutcome; ms: number };

/** The examples of a page that are run: its own, one after another, and its common mistake's. */
export function examplesIn(record: HelpRecord | null): {
  chain: RecordExample[];
  apart: RecordExample[];
};

/** Every example of every page, run as its page runs it and held to the page's data. */
export function examplesHeld(
  found: { name: string; record: HelpRecord | null }[],
  engine?: unknown,
): {
  pages: number;
  examples: number;
  differ: string[];
  slowest: { ms: number; name: string };
};

/** The build's check of Help's pages: `problem` in words, or `null` where every page holds. */
export function pagesHeld(
  found: { name: string; record: HelpRecord | null; message: string }[],
  engine?: unknown,
): {
  problem: string | null;
  kinds: Record<string, number>;
  examples: { pages: number; run: number } | null;
};
