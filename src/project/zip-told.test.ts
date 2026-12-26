// The zip reader is told the app's name and what its limits are limits of (release 0.5, step
// 7; Zemp Desktop's point 7): a second caller, an app of another name whose limits are of
// another kind, is refused in its own words, and Zemp Lite, which gives neither, in the
// words it has always had.
import { describe, expect, it } from "vitest";
import { readZip, writeZip, ZipError, type ZipLimits } from "./zip";

const text = (said: string) => new TextEncoder().encode(said);
const AT = new Date(2026, 11, 27, 9, 0, 0);
const LITE: ZipLimits = { whole: 50_000_000, entries: 1_000 };
const OTHER: ZipLimits = { ...LITE, app: "Another App", limitOf: "Another App opens from a zip" };

async function refused(archive: Uint8Array, limits: ZipLimits): Promise<string> {
  try {
    await readZip(archive, limits);
  } catch (error) {
    if (error instanceof ZipError) return error.message;
    throw error;
  }
  return "it was opened";
}

/** One small file in a zip, and where the zip's directory begins. */
async function one(): Promise<{ archive: Uint8Array; directory: number }> {
  const archive = await writeZip(
    { files: [{ path: "a.txt", bytes: text("a file") }], folders: [] },
    AT,
  );
  return { archive, directory: new DataView(archive.buffer).getUint32(archive.length - 6, true) };
}

/** The five zips whose refusal names the app, each with the words that follow "That zip". */
async function namingTheApp(): Promise<[Uint8Array, (app: string) => string][]> {
  const { archive, directory } = await one();
  // Protected by a password: the first bit of the entry's flags.
  const locked = archive.slice();
  locked[directory + 8] = (locked[directory + 8] as number) | 1;
  // Of the 64-bit kind, by the count at the directory's end, and by an entry's own size.
  const wide = archive.slice();
  new DataView(wide.buffer).setUint16(wide.length - 22 + 8, 0xffff, true);
  new DataView(wide.buffer).setUint16(wide.length - 22 + 10, 0xffff, true);
  const large = archive.slice();
  new DataView(large.buffer).setUint32(directory + 20, 0xffffffff, true);
  // A name that is not UTF-8: a byte of it that no UTF-8 text holds.
  const named = archive.slice();
  named[directory + 46] = 0xff;
  // Packed by a method that is neither stored nor deflated (12 is bzip2's).
  const packed = archive.slice();
  new DataView(packed.buffer).setUint16(directory + 10, 12, true);
  const kind =
    "is split over several files, or is of the kind made for more than 4 GB or 65,535 files.";
  return [
    [locked, (app) => `That zip is protected by a password. ${app} does not open it.`],
    [wide, (app) => `That zip ${kind} ${app} does not open it.`],
    [large, (app) => `That zip ${kind} ${app} does not open it.`],
    [
      named,
      (app) => `That zip holds a file whose name is not written in UTF-8. ${app} does not open it.`,
    ],
    [
      packed,
      (app) =>
        `That zip holds \`a.txt\` packed in a way ${app} does not read. Make the zip again in the ordinary way.`,
    ],
  ];
}

describe("the zip reader's refusals name the app it is told", () => {
  it("names Zemp Lite where it is told nothing, as it always has", async () => {
    for (const [archive, said] of await namingTheApp()) {
      expect(await refused(archive, LITE)).toBe(said("Zemp Lite"));
    }
  });

  it("names a second caller's app in each of the five", async () => {
    const all = await namingTheApp();
    expect(all.length).toBe(5);
    for (const [archive, said] of all) {
      expect(await refused(archive, OTHER)).toBe(said("Another App"));
      expect(await refused(archive, OTHER)).not.toMatch(/Zemp Lite/);
    }
  });
});

describe("the zip reader's limits are limits of what it is told", () => {
  const many = () =>
    writeZip(
      {
        files: Array.from({ length: 30 }, (_, n) => ({
          path: `f${n}.bin`,
          bytes: text(`${n} `.repeat(400)),
        })),
        folders: [],
      },
      AT,
    );

  it("are of what a project here may hold, where it is told nothing", async () => {
    const archive = await many();
    expect(await refused(archive, { whole: 50_000_000, entries: 10 })).toBe(
      "That zip holds 30 files and folders, more than the 10 a project here may hold.",
    );
    expect(await refused(archive, { whole: 20_000, entries: 1_000 })).toBe(
      "That zip unpacks to more than 20 kB, the most a project here may hold. It is not opened.",
    );
  });

  it("are of what a second caller says, in both sentences", async () => {
    const archive = await many();
    expect(await refused(archive, { ...OTHER, entries: 10 })).toBe(
      "That zip holds 30 files and folders, more than the 10 Another App opens from a zip.",
    );
    expect(await refused(archive, { ...OTHER, whole: 20_000 })).toBe(
      "That zip unpacks to more than 20 kB, the most Another App opens from a zip. It is not opened.",
    );
  });

  it("takes either without the other", async () => {
    const archive = await many();
    expect(await refused(archive, { whole: 50_000_000, entries: 10, app: "Another App" })).toBe(
      "That zip holds 30 files and folders, more than the 10 a project here may hold.",
    );
    const [[locked, said]] = (await namingTheApp()) as [[Uint8Array, (app: string) => string]];
    expect(await refused(locked, { ...LITE, limitOf: "a window is given" })).toBe(
      said("Zemp Lite"),
    );
  });

  it("opens what is within them, whoever asks", async () => {
    const { archive } = await one();
    for (const limits of [LITE, OTHER]) {
      expect((await readZip(archive, limits)).files).toEqual([
        { path: "a.txt", bytes: text("a file") },
      ]);
    }
  });
});
