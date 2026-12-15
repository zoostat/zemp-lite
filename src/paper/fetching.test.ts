import { describe, expect, it } from "vitest";
import {
  FetchError,
  fetchAll,
  share,
  type Carried,
  type Get,
  type Progress,
  type Why,
} from "./fetching";

const bytes = (text: string) => new TextEncoder().encode(text);
const sha = async (text: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes(text)))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

/** A host that sends each file in pieces of three bytes. */
const host =
  (files: Record<string, string>, asked: string[] = []): Get =>
  (url) => {
    asked.push(url);
    const text = files[url];
    if (text === undefined) return Promise.resolve({ ok: false, status: 404, body: null });
    const whole = bytes(text);
    let at = 0;
    return Promise.resolve({
      ok: true,
      status: 200,
      body: new ReadableStream<Uint8Array>({
        pull(controller) {
          if (at >= whole.length) controller.close();
          else controller.enqueue(whole.slice(at, (at += 3)));
        },
      }),
    });
  };

/** A clock that moves only when it is waited on. */
function clock() {
  let at = 0;
  let waited = 0;
  return {
    now: () => at,
    sleep: (ms: number) => {
      at += ms;
      waited += ms;
      return Promise.resolve();
    },
    waited: () => waited,
  };
}

/** A host that answers "not yet" for one file the first `times` it is asked, as the host's function does. */
const late = (through: Get, url: string, times: number, after = "2"): Get => {
  let asked = 0;
  return (wanted) => {
    if (wanted !== url) return through(wanted);
    asked += 1;
    if (asked > times) return through(wanted);
    void through(wanted);
    return Promise.resolve({
      ok: false,
      status: 503,
      headers: { get: (name: string) => (name === "retry-after" ? after : null) },
      body: null,
    });
  };
};

/** A host one of whose files sends three bytes and no more, the first `times` it is asked. */
const stopping = (through: Get, url: string, times: number): Get => {
  let asked = 0;
  return async (wanted) => {
    const answer = await through(wanted);
    if (wanted !== url) return answer;
    asked += 1;
    if (asked > times || answer.body === null) return answer;
    const reader = answer.body.getReader();
    let sent = false;
    return {
      ...answer,
      body: new ReadableStream<Uint8Array>({
        async pull(controller) {
          if (sent) return new Promise<void>(() => {});
          sent = true;
          const { value } = await reader.read();
          if (value !== undefined) controller.enqueue(value);
          return undefined;
        },
      }),
    };
  };
};

/** Why a fetching failed. */
const whyOf = (failing: Promise<unknown>): Promise<Why | null> =>
  failing.then(
    () => null,
    (error: unknown) => (error instanceof FetchError ? error.why : null),
  );

const carried = async (files: Record<string, string>): Promise<Carried[]> =>
  Promise.all(
    Object.entries(files).map(async ([url, text]) => ({
      name: url.slice(1),
      url,
      bytes: bytes(text).length,
      sha256: await sha(text),
    })),
  );

describe("the Paper module fetched the first time a paper is opened", () => {
  const files = { "/module.wasm": "the module, whole", "/font.otf": "a font" };

  it("fetches each file in order, checks it, and gives its bytes", async () => {
    const asked: string[] = [];
    const got = await fetchAll(await carried(files), host(files, asked));
    expect(asked).toEqual(["/module.wasm", "/font.otf"]);
    expect(got.map((one) => new TextDecoder().decode(one))).toEqual([
      "the module, whole",
      "a font",
    ]);
  });

  it("tells how far it has gone: the bytes of all the files, never past their end, and the files that have come whole", async () => {
    const told: Progress[] = [];
    await fetchAll(await carried(files), host(files), (progress) => told.push({ ...progress }));
    const of = 17 + 6;
    expect(told[0]).toEqual({ received: 0, of, files: 0, among: 2 });
    expect(told.at(-1)).toEqual({ received: of, of, files: 2, among: 2 });
    // It only ever goes on.
    const received = told.map((one) => one.received);
    expect(received).toEqual([...received].sort((a, b) => a - b));
    expect(Math.max(...received)).toBe(of);
    // The first file whole is told before the second begins.
    expect(told).toContainEqual({ received: 17, of, files: 1, among: 2 });
    // The share is 100 only when every byte has come.
    expect(told.map(share).at(-1)).toBe(100);
    expect(told.filter((one) => one.received < of).every((one) => share(one) < 100)).toBe(true);
    expect(share({ received: 22, of, files: 1, among: 2 })).toBe(95);
  });

  it("refuses a file that is not the one the build was made with, and one the host does not send", async () => {
    const wanted = await carried(files);
    const other = { ...files, "/font.otf": "a page" };
    await expect(fetchAll(wanted, host(other))).rejects.toThrow(
      new FetchError(
        "font.otf is not the file this release was built with: its digest differs",
        "wrong",
      ),
    );
    expect(await whyOf(fetchAll(wanted, host(other)))).toBe("wrong");
    // A refusal that is not "not yet" ends the fetching at once: the file is asked for once.
    const asked: string[] = [];
    const without = host({ "/module.wasm": files["/module.wasm"] }, asked);
    const failing = fetchAll(wanted, without, undefined, undefined, clock());
    await expect(failing).rejects.toThrow(
      new FetchError("font.otf: the server answered 404", "refused"),
    );
    expect(await whyOf(failing)).toBe("refused");
    expect(asked).toEqual(["/module.wasm", "/font.otf"]);
  });

  it("asks again for a file the host says is not there yet, says so meanwhile, and fetches it: no failure", async () => {
    const wanted = await carried(files);
    const time = clock();
    const asked: string[] = [];
    const told: Progress[] = [];
    const got = await fetchAll(
      wanted,
      late(host(files, asked), "/font.otf", 2),
      (progress) => told.push({ ...progress }),
      undefined,
      time,
    );
    expect(got.map((one) => new TextDecoder().decode(one))).toEqual([
      "the module, whole",
      "a font",
    ]);
    // The font was asked for three times, after the two seconds the host gave each time.
    expect(asked).toEqual(["/module.wasm", "/font.otf", "/font.otf", "/font.otf"]);
    expect(time.waited()).toBe(4000);
    // The asking again is told while it lasts, with the bytes where they stood, and then no more.
    const again = told.filter((one) => one.again === true);
    expect(again).toEqual([{ received: 17, of: 23, files: 1, among: 2, again: true }]);
    const after = told.slice(told.indexOf(again[0] as Progress) + 1);
    expect(after[0]).toEqual({ received: 17, of: 23, files: 1, among: 2 });
    expect(after.some((one) => one.again === true)).toBe(false);
    expect(told.at(-1)).toEqual({ received: 23, of: 23, files: 2, among: 2 });
  });

  it("gives up after the bound where the host goes on saying not yet", async () => {
    const wanted = await carried(files);
    const time = clock();
    const asked: string[] = [];
    const failing = fetchAll(
      wanted,
      late(host(files, asked), "/module.wasm", Infinity, "5"),
      undefined,
      undefined,
      time,
    );
    await expect(failing).rejects.toThrow(
      new FetchError("module.wasm: the server answered 503, asked 7 times", "not-yet"),
    );
    expect(await whyOf(failing)).toBe("not-yet");
    expect(asked).toHaveLength(7);
    expect(time.waited()).toBe(30_000);
  });

  it("stops at once where the browser keeps a newer release: the file is one the host no longer has", async () => {
    const wanted = await carried(files);
    const time = clock();
    const asked: string[] = [];
    const failing = fetchAll(
      wanted,
      late(host(files, asked), "/module.wasm", Infinity),
      undefined,
      undefined,
      { ...time, stop: () => true },
    );
    await expect(failing).rejects.toThrow(
      new FetchError("module.wasm: the server answered 503", "updated"),
    );
    expect(await whyOf(failing)).toBe("updated");
    expect(asked).toEqual(["/module.wasm"]);
    expect(time.waited()).toBe(0);
  });

  it("asks afresh for a file that began to come and stopped, says so meanwhile, and fetches it: no failure", async () => {
    const wanted = await carried(files);
    const asked: string[] = [];
    const told: Progress[] = [];
    const got = await fetchAll(
      wanted,
      stopping(host(files, asked), "/module.wasm", 1),
      (progress) => told.push({ ...progress }),
      undefined,
      { stoppedAfter: 20 },
    );
    expect(got.map((one) => new TextDecoder().decode(one))).toEqual([
      "the module, whole",
      "a font",
    ]);
    expect(asked).toEqual(["/module.wasm", "/module.wasm", "/font.otf"]);
    // Three bytes came and no more: the file is asked for from its beginning, the bar back
    // where the file began, and the asking again said until the file comes.
    const again = told.findIndex((one) => one.again === true);
    expect(told[again - 1]).toEqual({ received: 3, of: 23, files: 0, among: 2 });
    expect(told[again]).toEqual({ received: 0, of: 23, files: 0, among: 2, again: true });
    expect(told.slice(again + 1).some((one) => one.again === true)).toBe(false);
    expect(told.at(-1)).toEqual({ received: 23, of: 23, files: 2, among: 2 });
  });

  it("gives up on a file that stops every time, after it was asked for afresh twice", async () => {
    const wanted = await carried(files);
    const asked: string[] = [];
    const failing = fetchAll(
      wanted,
      stopping(host(files, asked), "/font.otf", Infinity),
      undefined,
      undefined,
      { stoppedAfter: 20 },
    );
    await expect(failing).rejects.toThrow(
      new FetchError("font.otf: stopped arriving after 3 bytes, asked 3 times", "stopped"),
    );
    expect(await whyOf(failing)).toBe("stopped");
    expect(asked).toEqual(["/module.wasm", "/font.otf", "/font.otf", "/font.otf"]);
  });

  it("says that nothing answered where the asking itself fails, and does not ask again", async () => {
    let asked = 0;
    const failing = fetchAll(await carried(files), () => {
      asked += 1;
      return Promise.reject(new TypeError("Failed to fetch"));
    });
    await expect(failing).rejects.toThrow(
      new FetchError("module.wasm: nothing answered (Failed to fetch)", "no-answer"),
    );
    expect(await whyOf(failing)).toBe("no-answer");
    expect(asked).toBe(1);
  });

  it("takes a file the build said nothing of as it comes, and counts nothing for it", async () => {
    const told: Progress[] = [];
    const got = await fetchAll(
      [{ name: "module.wasm", url: "/module.wasm", bytes: null, sha256: null }],
      host(files),
      (progress) => told.push({ ...progress }),
    );
    expect(got).toHaveLength(1);
    expect(told.at(-1)).toEqual({ received: 0, of: 0, files: 1, among: 1 });
    expect(share(told[0] as Progress)).toBe(0);
    expect(share(told.at(-1) as Progress)).toBe(100);
  });
});
