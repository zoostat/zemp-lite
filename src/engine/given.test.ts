// What the app around the engine gives it (release 0.5, step 7; Zemp Desktop's points 9, 17
// and 18): a cancel flag that needs no memory shared with a worker, the memory a run may
// use, and the keeping of a run's files. A second caller gives each; an engine that is
// given none has the browser's own, as before.
import { describe, expect, it } from "vitest";
import { Engine, type CancelFlag, type Given, type WorkerLike } from "./engine";

/** A stand-in for the worker: it keeps what the interface sent, and says what a test tells it to. */
class Stand implements WorkerLike {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { message?: string }) => void) | null = null;
  sent: Record<string, unknown>[] = [];

  postMessage(message: unknown): void {
    this.sent.push(message as Record<string, unknown>);
  }

  terminate(): void {}

  say(message: Record<string, unknown>): void {
    this.onmessage?.({ data: message });
  }

  get last(): Record<string, unknown> {
    const last = this.sent.at(-1);
    if (last === undefined) throw new Error("nothing was sent");
    return last;
  }

  answer(reply: Record<string, unknown>): void {
    this.say({ ...reply, id: this.last["id"] });
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const DONE = { type: "done", exit_code: 0, stdout: "", stderr: "", frames: [] };

/** An engine given `given`, started, with a project open in it. */
async function opened(given?: Given): Promise<{ engine: Engine; worker: Stand }> {
  const worker = new Stand();
  const engine =
    given === undefined ? new Engine(() => worker) : new Engine(() => worker, undefined, given);
  const start = engine.start();
  worker.say({ type: "ready", version: "0.11.0" });
  await start;
  const open = engine.open("demo");
  await Promise.resolve();
  worker.answer({ type: "opened", name: "demo" });
  await open;
  return { engine, worker };
}

/**
 * Flags of a second caller's own: each notes what it was asked, and lies in no shared
 * memory, as one whose asking crosses to a program as a message.
 */
function flags(): { made: string[][]; give: () => CancelFlag } {
  const made: string[][] = [];
  return {
    made,
    give: () => {
      const asked: string[] = [];
      made.push(asked);
      return { raise: () => asked.push("raise"), lower: () => asked.push("lower"), shared: null };
    },
  };
}

describe("a cancel flag the engine is given", () => {
  it("cancels a run with no memory shared with the worker, and is lowered before each run", async () => {
    const { made, give } = flags();
    const { engine, worker } = await opened({ flag: give });
    // The project's flag was asked for when it was opened; nothing shared goes to the worker.
    expect(made).toEqual([[]]);
    expect(worker.sent.find((one) => one["type"] === "open")).toMatchObject({ cancel: null });
    expect(engine.cancellable).toBe(true);
    // No run: nothing to cancel.
    expect(engine.cancel()).toBe(false);
    const run = engine.run("scripts/main.zeff", "for i in 1..9 { }\n");
    await settle();
    expect(made[0]).toEqual(["lower"]);
    expect(engine.cancel()).toBe(true);
    expect(made[0]).toEqual(["lower", "raise"]);
    worker.answer({ ...DONE, exit_code: 1, stderr: "error[Z0705]: the run was cancelled\n" });
    expect((await run).exitCode).toBe(1);
    const again = engine.run("scripts/main.zeff", "1\n");
    await settle();
    expect(made[0]).toEqual(["lower", "raise", "lower"]);
    worker.answer(DONE);
    await again;
  });

  it("gives an example of Help a flag of its own, which a reader's run raises", async () => {
    const { made, give } = flags();
    const { engine, worker } = await opened({ flag: give });
    expect(engine.stopExample()).toBe(false);
    const example = engine.example("slow\n");
    await settle();
    expect(made.length).toBe(2);
    const asked = worker.last;
    expect(asked).toMatchObject({ type: "example", cancel: null });
    expect(engine.stopExample()).toBe(true);
    expect(made[1]).toEqual(["raise"]);
    // The project's own flag was not touched.
    expect(made[0]).toEqual([]);
    worker.say({
      type: "exampleDone",
      exit_code: 1,
      stdout: "",
      stderr: "",
      statements: [],
      plots: [],
      stopped: "asked",
      id: asked["id"],
    });
    expect((await example).stopped).toBe("asked");
  });

  it("may be none: a run is then stopped only by ending the worker", async () => {
    const { engine, worker } = await opened({ flag: () => null });
    expect(worker.sent.find((one) => one["type"] === "open")).toMatchObject({ cancel: null });
    expect(engine.cancellable).toBe(false);
    const run = engine.run("scripts/main.zeff", "1\n");
    await settle();
    expect(engine.cancel()).toBe(false);
    worker.answer(DONE);
    await run;
  });

  it("is the browser's shared memory where none is given, with what else is given", async () => {
    for (const given of [undefined, {}, { budget: 1_000_000 }]) {
      const { engine, worker } = await opened(given);
      const open = worker.sent.find((one) => one["type"] === "open")!;
      expect(open["cancel"]).toBeInstanceOf(SharedArrayBuffer);
      expect(engine.cancellable).toBe(true);
    }
  });
});

describe("the memory a run may use, given to the engine", () => {
  it("is told to the worker with each project it opens", async () => {
    const { engine, worker } = await opened({ budget: 6_000_000_000 });
    expect(worker.sent.find((one) => one["type"] === "open")).toMatchObject({
      type: "open",
      name: "demo",
      budget: 6_000_000_000,
    });
    const again = engine.open("another");
    await Promise.resolve();
    expect(worker.last).toMatchObject({ type: "open", name: "another", budget: 6_000_000_000 });
    worker.answer({ type: "opened", name: "another" });
    await again;
  });

  it("is not named at all where none is given: the worker reckons its own", async () => {
    const { worker } = await opened();
    const open = worker.sent.find((one) => one["type"] === "open")!;
    expect(Object.keys(open).sort()).toEqual(["cancel", "id", "name", "type"]);
  });
});

describe("the keeping of a run's files, given to the engine", () => {
  it("is the call the app around gave, and none in a browser", async () => {
    const keep = (): Promise<void> => Promise.resolve();
    expect((await opened({ keep })).engine.keeps).toBe(keep);
    expect((await opened()).engine.keeps).toBeNull();
    expect((await opened({})).engine.keeps).toBeNull();
  });
});
