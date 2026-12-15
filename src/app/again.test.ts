import { describe, expect, it } from "vitest";
import { askAgain, BOUND, NOT_YET, pauseOf, type Answered } from "./again";

const notYet = (after: string | null = "5"): Answered => ({
  ok: false,
  status: NOT_YET,
  headers: { get: (name) => (name === "retry-after" ? after : null) },
});
const file: Answered = { ok: true, status: 200 };

/** A clock that moves only when it is waited on, and the waits asked of it. */
function clock() {
  let at = 0;
  const waits: number[] = [];
  return {
    now: () => at,
    sleep: (ms: number) => {
      waits.push(ms);
      at += ms;
      return Promise.resolve();
    },
    waited: () => waits.reduce((sum, ms) => sum + ms, 0),
  };
}

/** Answers given one after another, the last one for ever. */
function answers(...given: Answered[]) {
  let asked = 0;
  return {
    ask: () => {
      const answer = given[Math.min(asked, given.length - 1)] as Answered;
      asked += 1;
      return Promise.resolve(answer);
    },
    asked: () => asked,
  };
}

describe("the wait an answer of not yet asks for", () => {
  it("is the seconds the answer gives, never under one second nor over ten", () => {
    expect(pauseOf(notYet("5"))).toBe(5000);
    expect(pauseOf(notYet("0"))).toBe(1000);
    expect(pauseOf(notYet("1"))).toBe(1000);
    expect(pauseOf(notYet("3600"))).toBe(10_000);
  });

  it("is five seconds where the answer gives none it can read", () => {
    expect(pauseOf(notYet(null))).toBe(5000);
    expect(pauseOf(notYet("Wed, 16 Dec 2026 07:28:00 GMT"))).toBe(5000);
    expect(pauseOf({ ok: false, status: NOT_YET })).toBe(5000);
  });
});

describe("a file asked for again", () => {
  it("is asked once where the host sends it, and nothing is said of a wait", async () => {
    const time = clock();
    const host = answers(file);
    const said: boolean[] = [];
    const asked = await askAgain(host.ask, { ...time, waiting: (is) => said.push(is) });
    expect(asked).toEqual({ answer: file, times: 1, stopped: false });
    expect(time.waited()).toBe(0);
    expect(said).toEqual([]);
  });

  it("is asked again after the wait the host gives, and comes: the wait is told, then its end", async () => {
    const time = clock();
    const host = answers(notYet("2"), notYet("2"), file);
    const said: boolean[] = [];
    const asked = await askAgain(host.ask, { ...time, waiting: (is) => said.push(is) });
    expect(asked).toEqual({ answer: file, times: 3, stopped: false });
    expect(time.waited()).toBe(4000);
    expect(said).toEqual([true, false]);
  });

  it("is given up after the bound where the host goes on saying not yet", async () => {
    const time = clock();
    const host = answers(notYet("5"));
    const said: boolean[] = [];
    const asked = await askAgain(host.ask, { ...time, waiting: (is) => said.push(is) });
    // Asked at once and after each five seconds up to the thirtieth: seven times.
    expect(asked.times).toBe(7);
    expect(asked.answer.status).toBe(NOT_YET);
    expect(asked.stopped).toBe(false);
    expect(time.waited()).toBe(BOUND);
    expect(said).toEqual([true, false]);
  });

  it("never begins a wait that would pass the bound", async () => {
    const time = clock();
    const asked = await askAgain(answers(notYet("7")).ask, { ...time, bound: 20_000 });
    // At 0, 7 and 14 seconds: a fourth asking would come at 21.
    expect(asked.times).toBe(3);
    expect(time.waited()).toBe(14_000);
  });

  it("is not asked again where the host refuses it in any other way", async () => {
    for (const status of [404, 500, 410]) {
      const time = clock();
      const host = answers({ ok: false, status });
      const asked = await askAgain(host.ask, time);
      expect(asked).toEqual({ answer: { ok: false, status }, times: 1, stopped: false });
      expect(time.waited()).toBe(0);
    }
  });

  it("stops at the first not yet where it is told to, without a wait", async () => {
    const time = clock();
    const host = answers(notYet());
    const asked = await askAgain(host.ask, { ...time, stop: () => true });
    expect(asked.times).toBe(1);
    expect(asked.stopped).toBe(true);
    expect(time.waited()).toBe(0);
  });

  it("stops in the middle of a wait as soon as it is told to", async () => {
    const time = clock();
    const host = answers(notYet("5"));
    const asked = await askAgain(host.ask, { ...time, stop: () => time.now() >= 1200 });
    expect(asked.times).toBe(1);
    expect(asked.stopped).toBe(true);
    expect(time.waited()).toBe(1250);
  });

  it("does not read what is not the file, and throws on what the asking throws", async () => {
    let cancelled = 0;
    const held: Answered = {
      ...notYet("1"),
      body: {
        cancel: () => {
          cancelled += 1;
          return Promise.resolve();
        },
      },
    };
    await askAgain(answers(held, file).ask, clock());
    expect(cancelled).toBe(1);
    await expect(
      askAgain(() => Promise.reject(new TypeError("Failed to fetch")), clock()),
    ).rejects.toThrow("Failed to fetch");
  });
});
