import { describe, expect, it } from "vitest";
import { FetchError, type Get } from "../paper/fetching";
import { calledOf, fetchingWords, notFetched, WindowFiles, type CarriedFiles } from "./files";

const encode = (text: string) => new TextEncoder().encode(text);

/** The digest a stand-in file is held to: its text is its digest, written out in bytes. */
const digest = (bytes: Uint8Array<ArrayBuffer>) => Promise.resolve(bytes.slice().buffer);
const hex = (text: string) =>
  [...encode(text)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

const carried = (
  wrong: Partial<Record<"help" | "data" | "readers", string>> = {},
): CarriedFiles => ({
  help: {
    name: "help.txt",
    url: "/assets/help.txt",
    bytes: 4,
    sha256: hex(wrong.help ?? "HELP"),
    travels: 290_000,
  },
  data: {
    name: "data.bin",
    url: "/assets/data.bin",
    bytes: 4,
    sha256: hex(wrong.data ?? "DATA"),
    travels: 330_000,
  },
  readers: {
    name: "readers.wasm",
    url: "/assets/readers.wasm",
    bytes: 7,
    sha256: hex(wrong.readers ?? "READERS"),
    travels: 1_560_000,
  },
});

/** A host that has the three files, counts what is asked of it, and can be cut off. */
function host() {
  const asked: string[] = [];
  const state = { cut: false };
  const sends: Record<string, string> = {
    "/assets/help.txt": "HELP",
    "/assets/data.bin": "DATA",
    "/assets/readers.wasm": "READERS",
  };
  const get: Get = (url) => {
    asked.push(url);
    if (state.cut) return Promise.reject(new TypeError("Failed to fetch"));
    const text = sends[url];
    if (text === undefined) return Promise.resolve({ ok: false, status: 404, body: null });
    return Promise.resolve({
      ok: true,
      status: 200,
      body: new Blob([text]).stream() as ReadableStream<Uint8Array>,
    });
  };
  return { asked, state, get };
}

const text = (bytes: Uint8Array | null) =>
  bytes === null ? null : new TextDecoder().decode(bytes);

describe("the files of the engine's build, as a window has them", () => {
  it("fetches a file once, holds the help pages and the datasets, and gives each asker bytes of its own", async () => {
    const from = host();
    const files = new WindowFiles(carried(), from.get, () => ({}), digest);
    expect(files.has("help")).toBe(false);
    expect(files.held("help.txt")).toBeNull();
    // Two askings while it comes are one fetching.
    const [first, second] = await Promise.all([files.fetch("help.txt"), files.fetch("help.txt")]);
    expect(from.asked).toEqual(["/assets/help.txt"]);
    expect(text(first)).toBe("HELP");
    // Each has bytes of its own: one passed on to a worker leaves the other whole.
    expect(first).not.toBe(second);
    expect(first.buffer).not.toBe(second.buffer);
    // Held: asked for again, and by a worker started later, without the host.
    expect(files.has("help")).toBe(true);
    expect(text(await files.fetch("help.txt"))).toBe("HELP");
    expect(text(files.held("help.txt"))).toBe("HELP");
    expect(files.held("help.txt")).not.toBe(files.held("help.txt"));
    expect(from.asked).toEqual(["/assets/help.txt"]);
  });

  it("does not hold the readers, which are fetched for whoever wants them", async () => {
    const from = host();
    const files = new WindowFiles(carried(), from.get, () => ({}), digest);
    expect(text(await files.fetch("readers.wasm"))).toBe("READERS");
    expect(files.has("readers")).toBe(false);
    expect(files.held("readers.wasm")).toBeNull();
    await files.fetch("readers.wasm");
    expect(from.asked).toEqual(["/assets/readers.wasm", "/assets/readers.wasm"]);
  });

  it("refuses a file whose digest is not the build's, holds nothing of it, and asks again when asked again", async () => {
    const from = host();
    const files = new WindowFiles(carried({ help: "ELSE" }), from.get, () => ({}), digest);
    const failed = await files.fetch("help.txt").catch((error: unknown) => error);
    expect(failed).toBeInstanceOf(FetchError);
    expect((failed as FetchError).why).toBe("wrong");
    expect(files.has("help")).toBe(false);
    expect(files.held("help.txt")).toBeNull();
    await expect(files.fetch("help.txt")).rejects.toBeInstanceOf(FetchError);
    expect(from.asked.filter((url) => url === "/assets/help.txt").length).toBeGreaterThan(1);
    // The other file of the pair is the build's, and is held.
    expect(text(await files.fetch("data.bin"))).toBe("DATA");
    expect(files.has("data")).toBe(true);
  });

  it("says that nothing answered where the network is cut, and fetches when it is back", async () => {
    const from = host();
    const files = new WindowFiles(carried(), from.get, () => ({}), digest);
    from.state.cut = true;
    const failed = await files.ahead().catch((error: unknown) => error);
    expect(failed).toBeInstanceOf(FetchError);
    expect((failed as FetchError).why).toBe("no-answer");
    expect(files.has("help") || files.has("data")).toBe(false);
    from.state.cut = false;
    await files.ahead();
    expect(files.has("help") && files.has("data")).toBe(true);
    // Once held, the network is not asked again, cut or not.
    from.state.cut = true;
    const before = from.asked.length;
    await files.ahead();
    expect(from.asked).toHaveLength(before);
  });

  it("fetches ahead the two a window holds, and never the readers", async () => {
    const from = host();
    const files = new WindowFiles(carried(), from.get, () => ({}), digest);
    await files.ahead();
    expect([...from.asked].sort()).toEqual(["/assets/data.bin", "/assets/help.txt"]);
  });

  it("knows no file the build does not carry, and nothing where the worker is not built", async () => {
    const from = host();
    const files = new WindowFiles(carried(), from.get, () => ({}), digest);
    await expect(files.fetch("other.txt")).rejects.toThrow("this build carries no such file");
    expect(from.asked).toEqual([]);
    const none = new WindowFiles(null, from.get);
    await none.ahead();
    expect(none.carried("help")).toBeNull();
    expect(none.travels("help")).toBeNull();
    expect(none.has("help")).toBe(false);
    expect(from.asked).toEqual([]);
  });
});

describe("what a reader is told of a file that is fetched", () => {
  it("says in one line what is being fetched for a run, why, and its size as it travels", () => {
    const files = new WindowFiles(carried(), host().get);
    const travels = (which: "help" | "data" | "readers") => files.travels(which);
    expect(fetchingWords(["data"], travels)).toBe(
      "fetching the sample datasets, which this script uses (0.3 MB, once)",
    );
    expect(fetchingWords(["readers"], travels)).toBe(
      "fetching the readers of Parquet, Excel and OpenDocument files, which this script uses (1.6 MB, once)",
    );
    expect(fetchingWords(["help", "data"], travels)).toBe(
      "fetching the help pages and the sample datasets, which this script uses (0.6 MB, once)",
    );
    // For a file put into the project, which no script has asked for yet.
    expect(fetchingWords(["readers"], travels, "file")).toBe(
      "fetching the readers of Parquet, Excel and OpenDocument files, which a file of this project needs (1.6 MB, once)",
    );
    // Without a size the build did not say, the line stands without one.
    expect(fetchingWords(["help"])).toBe("fetching the help pages, which this script uses");
  });

  it("says why a file did not come in plain words, with what to do", () => {
    const said = (why: ConstructorParameters<typeof FetchError>[1]) =>
      notFetched("The rest of this page", new FetchError("help.txt: 503", why));
    expect(said("no-answer")).toBe(
      "The rest of this page could not be fetched, because nothing answered. Check the network, then try again",
    );
    expect(said("not-yet")).toBe(
      "The rest of this page could not be fetched just now. Try again in a minute",
    );
    expect(said("wrong")).toBe(
      "The rest of this page could not be fetched: what came was not the file of this version",
    );
    expect(said("updated")).toContain("Load the page again");
    expect(said("stopped")).toBe(
      "The rest of this page stopped arriving before all of it had come. Try again",
    );
    // No status of the host is in any of them.
    expect(said("refused")).toBe("The rest of this page could not be fetched. Try again");
    expect(notFetched("The rest of this page", undefined)).not.toMatch(/\d/);
    expect(calledOf(["data"])).toBe("The sample datasets");
    expect(calledOf(["readers"], false)).toBe(
      "the readers of Parquet, Excel and OpenDocument files",
    );
    expect(calledOf(["help", "data", "readers"])).toBe(
      "The help pages, the sample datasets and the readers of Parquet, Excel and OpenDocument files",
    );
  });
});
