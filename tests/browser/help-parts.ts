// A page of Help held to the engine's own data (release 0.5, step 11; open decision #388).
// Help sets a page from its parts as the engine gives them, in an order of its own (the
// plan's question 1), so a page is no longer held to the print word after word: every text
// of every part the engine gives is on the page as a reader sees it. The engine is the
// worker as it is built for Node, with the files of its build, as the unit tests have it.
import type { Page } from "@playwright/test";
import { expect } from "./support";
import { wholeEngine } from "../../tools/engine-lib.mjs";

interface Built {
  Project: new (name: string) => { help(name: string): string };
}

/** A record of a page as the engine gives it: its kind, its parts and its notes. */
export interface Found {
  kind: string;
  page: Record<string, unknown>;
  notes: { text: string }[];
  text: string;
}

let project: InstanceType<Built["Project"]> | null = null;

/** The engine's record of a page, by what it is asked for: `summary of a frame`, `W0201`. */
export function recordOf(asked: string): Found {
  project ??= new (wholeEngine<Built>().Project)("help-parts");
  const found = (JSON.parse(project.help(asked)) as { record: Found | null }).record;
  if (found === null) throw new Error(`the engine has no page of ${asked}`);
  return found;
}

/**
 * The parts of a page Help knowingly does not show: a code's kind, its link and its page in
 * other forms; and inside a part, the kind of a block of prose.
 */
const LEFT = new Set(["kind", "link", "text", "markdown"]);

/** Every text of a record's parts. */
function texts(value: unknown, top = true): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap((one) => texts(one, false));
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([name, one]) =>
    (top ? LEFT.has(name) : name === "kind") ? [] : texts(one, false),
  );
}

/**
 * A text as it is compared: without the marks the type takes the place of (the backticks of
 * code, the asterisks of a title, the prompt before a statement), in small letters, its
 * spaces one.
 */
const plain = (text: string) =>
  text.replace(/^> /, "").replace(/[`*]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/** The words the Help place shows, as a reader sees them, once no example waits or runs. */
export async function shownText(page: Page): Promise<string> {
  await expect(
    page.getByTestId("example-status").filter({ hasText: /^(waiting to run|running…)$/ }),
  ).toHaveCount(0);
  return page.getByTestId("help-page").evaluate((node) => (node as HTMLElement).innerText);
}

/**
 * Hold the page shown to the engine's record of it: every text of every part is on the page,
 * and so is every note the engine gives beside it.
 */
export async function holdsParts(page: Page, asked: string): Promise<Found> {
  const record = recordOf(asked);
  const shown = plain(await shownText(page));
  const all = [...texts(record.page), ...record.notes.map((note) => note.text)]
    .map(plain)
    .filter((text) => text !== "");
  expect(all.length, asked).toBeGreaterThan(8);
  const lost = all.filter((text) => !shown.includes(text));
  expect(lost, asked).toEqual([]);
  return record;
}
