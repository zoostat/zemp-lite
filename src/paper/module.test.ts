import { describe, expect, it } from "vitest";
import type { WorkerLike } from "../engine/engine";
import { Papers } from "./lazy";
import { PaperError, PaperModule } from "./module";

/** A stand-in for the paper's worker: it keeps what was sent, and says what a test tells it to. */
class Stand implements WorkerLike {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { message?: string }) => void) | null = null;
  sent: Record<string, unknown>[] = [];
  transfers: (Transferable[] | undefined)[] = [];
  ended = false;

  postMessage(message: unknown, transfer?: Transferable[]): void {
    this.sent.push(message as Record<string, unknown>);
    this.transfers.push(transfer);
  }

  terminate(): void {
    this.ended = true;
  }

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

async function started(): Promise<{ module: PaperModule; worker: Stand; workers: Stand[] }> {
  const workers: Stand[] = [];
  const module = new PaperModule(() => {
    const worker = new Stand();
    workers.push(worker);
    return worker;
  });
  const start = module.start();
  const worker = workers[0] as Stand;
  worker.say({ type: "ready", typst: "0.15.1" });
  await start;
  return { module, worker, workers };
}

describe("the paper's worker, from the interface's side", () => {
  it("starts one worker and gives Typst's version", async () => {
    const { module, workers } = await started();
    expect(module.typst).toBe("0.15.1");
    expect(await module.start()).toBe("0.15.1");
    expect(workers).toHaveLength(1);
  });

  it("gives a font and a figure by passing their bytes, not copying them", async () => {
    const { module, worker } = await started();
    const font = new Uint8Array([1, 2, 3]);
    const given = module.font(font);
    await settle();
    expect(worker.last).toMatchObject({ type: "font" });
    expect(worker.transfers.at(-1)).toEqual([font.buffer]);
    worker.answer({ type: "fonted", faces: 1, families: ["Libertinus Serif"] });
    expect(await given).toEqual({ faces: 1, families: ["Libertinus Serif"] });
    const figure = new Uint8Array([4, 5]);
    const put = module.putBytes("output/figure.svg", figure);
    await settle();
    expect(worker.last).toMatchObject({ type: "bytes", path: "output/figure.svg" });
    expect(worker.transfers.at(-1)).toEqual([figure.buffer]);
    worker.answer({ type: "put", path: "output/figure.svg" });
    await put;
  });

  it("opens a paper, puts its files, and has it set: what Typst said, and its pages", async () => {
    const { module, worker } = await started();
    const opened = module.open("paper/paper.typ");
    await settle();
    expect(worker.last).toMatchObject({ type: "open", main: "paper/paper.typ" });
    worker.answer({ type: "opened", main: "paper/paper.typ" });
    await opened;
    const put = module.putText("paper/paper.typ", "= A paper\n");
    await settle();
    expect(worker.last).toMatchObject({
      type: "text",
      path: "paper/paper.typ",
      text: "= A paper\n",
    });
    worker.answer({ type: "put", path: "paper/paper.typ" });
    await put;
    const day = module.today(new Date(2026, 10, 27));
    await settle();
    expect(worker.last).toMatchObject({ type: "today", year: 2026, month: 11, day: 27 });
    worker.answer({ type: "dated" });
    await day;
    const set = module.set();
    await settle();
    const said = {
      severity: "warning",
      message: "unknown font family: no such face",
      hints: [],
      file: "paper/paper.typ",
      line: 1,
      column: 17,
      end_line: 1,
      end_column: 31,
      from: 16,
      to: 30,
    };
    worker.answer({ type: "set", ok: true, pages: [[595.276, 841.89]], said: [said] });
    expect(await set).toEqual({ ok: true, pages: [[595.276, 841.89]], said: [said] });
    const page = module.page(0);
    await settle();
    expect(worker.last).toMatchObject({ type: "page", index: 0 });
    worker.answer({ type: "page", index: 0, svg: "<svg/>" });
    expect(await page).toBe("<svg/>");
    const gone = module.remove("paper/tables/fit.typ");
    await settle();
    worker.answer({ type: "removed", path: "paper/tables/fit.typ", was: false });
    expect(await gone).toBe(false);
  });

  it("asks for the PDF at a time, or at none, and for the place of a point of a page", async () => {
    const { module, worker } = await started();
    const pdf = module.pdf(new Date(Date.UTC(2026, 10, 27, 12, 0, 0)));
    await settle();
    expect(worker.last).toMatchObject({ type: "pdf", created: 1_795_780_800 });
    worker.answer({ type: "pdf", bytes: new Uint8Array([37, 80, 68, 70]) });
    expect([...(await pdf)]).toEqual([37, 80, 68, 70]);
    const timeless = module.pdf();
    await settle();
    expect(worker.last).toMatchObject({ type: "pdf", created: null });
    worker.answer({ type: "error", message: "no paper is set" });
    await expect(timeless).rejects.toThrow(new PaperError("no paper is set"));
    const found = module.click(0, 30, 28);
    await settle();
    expect(worker.last).toMatchObject({ type: "click", page: 0, x: 30, y: 28 });
    worker.answer({ type: "place", file: "paper/paper.typ", offset: 55, line: 2, column: 3 });
    expect(await found).toEqual({ file: "paper/paper.typ", offset: 55, line: 2, column: 3 });
    const nowhere = module.click(0, 290, 190);
    await settle();
    worker.answer({ type: "place", file: null });
    expect(await nowhere).toBeNull();
  });

  it("asks where the cells of a table stand, and gives their rectangles and its lines (release 0.4.1, step 17b)", async () => {
    const { module, worker } = await started();
    const text = "One.\n\n#table(fill: black, columns: 2, [a], [b])\n";
    const found = module.cells("paper/paper.typ", text, 7);
    await settle();
    expect(worker.last).toMatchObject({ type: "cells", path: "paper/paper.typ", text, at: 7 });
    worker.answer({
      type: "cells",
      ok: true,
      cells: [
        [0, 70.87, 96.2, 20.5, 18.1, 0, 0, 1, 1],
        [0, 91.37, 96.2, 20.5, 18.1, 1, 0, 1, 1],
      ],
      lines: [[0, 70.87, 96.2, 111.87, 96.2]],
    });
    expect(await found).toEqual({
      ok: true,
      cells: [
        [0, 70.87, 96.2, 20.5, 18.1, 0, 0, 1, 1],
        [0, 91.37, 96.2, 20.5, 18.1, 1, 0, 1, 1],
      ],
      lines: [[0, 70.87, 96.2, 111.87, 96.2]],
    });
    // No table there: Typst's answer, with nothing found.
    const none = module.cells("paper/paper.typ", text, 0);
    await settle();
    worker.answer({ type: "cells", ok: false, cells: [], lines: [] });
    expect(await none).toEqual({ ok: false, cells: [], lines: [] });
    // The worker's own words where it cannot.
    const refused = module.cells("../outside.typ", "x", 0);
    await settle();
    worker.answer({
      type: "error",
      message: "the path `../outside.typ` is not inside the project",
    });
    await expect(refused).rejects.toThrow("the path `../outside.typ` is not inside the project");
  });

  it("has a text tried apart from the paper, asks for a page of the trial, and lets it go (release 0.4.1, step 16a)", async () => {
    const { module, worker } = await started();
    const tried = module.tryText("paper/paper.typ", "One.\n\n= Heading\n", 6, 15);
    await settle();
    expect(worker.last).toMatchObject({
      type: "try",
      path: "paper/paper.typ",
      text: "One.\n\n= Heading\n",
      from: 6,
      to: 15,
    });
    worker.answer({
      type: "tried",
      ok: true,
      pages: [[595.276, 841.89]],
      marks: ["a1"],
      areas: [[0, 70.87, 96.2, 52.1, 15.05]],
      said: [],
      missing: [],
    });
    expect(await tried).toEqual({
      ok: true,
      pages: [[595.276, 841.89]],
      marks: ["a1"],
      areas: [[0, 70.87, 96.2, 52.1, 15.05]],
      said: [],
      missing: [],
    });
    const page = module.triedPage(0);
    await settle();
    expect(worker.last).toMatchObject({ type: "tried-page", index: 0 });
    worker.answer({ type: "tried-page", index: 0, svg: "<svg></svg>" });
    expect(await page).toBe("<svg></svg>");
    const gone = module.untry();
    await settle();
    expect(worker.last).toMatchObject({ type: "untry" });
    worker.answer({ type: "untried", was: true });
    expect(await gone).toBe(true);
    // The worker's own words where it cannot.
    const refused = module.tryText("../outside.typ", "x", 0, 1);
    await settle();
    worker.answer({
      type: "error",
      message: "the path `../outside.typ` is not inside the project",
    });
    await expect(refused).rejects.toThrow(
      new PaperError("the path `../outside.typ` is not inside the project"),
    );
  });

  it("gives a word list by its name, and asks for a text's misspelt words (release 0.4, step 23)", async () => {
    const { module, worker } = await started();
    const given = module.words("en-GB", { aff: "SET UTF-8", dic: "1\nword", more: "logit" }, true);
    await settle();
    expect(worker.last).toMatchObject({
      type: "words",
      name: "en-GB",
      aff: "SET UTF-8",
      dic: "1\nword",
      more: "logit",
      british: true,
    });
    worker.answer({ type: "listed", name: "en-GB" });
    await given;
    const spelt = module.spell("A wrd.", "en-GB");
    await settle();
    expect(worker.last).toMatchObject({ type: "spell", text: "A wrd.", list: "en-GB" });
    worker.answer({ type: "spelt", lang: null, region: null, list: "en-GB", marks: [[2, 5]] });
    expect(await spelt).toEqual({ lang: null, region: null, list: "en-GB", marks: [[2, 5]] });
    const refused = module.words("en-US", { aff: "", dic: "", more: "" }, false);
    await settle();
    worker.answer({ type: "error", message: "a word list was sent without its name or its files" });
    await expect(refused).rejects.toThrow(
      new PaperError("a word list was sent without its name or its files"),
    );
  });

  it("ends its worker, fails what waited on it, and starts another when asked again", async () => {
    const { module, worker, workers } = await started();
    const set = module.set();
    await settle();
    module.close();
    expect(worker.ended).toBe(true);
    await expect(set).rejects.toThrow("the paper's worker was ended");
    await expect(module.set()).rejects.toThrow("the paper's worker is not started");
    const again = module.start();
    expect(workers).toHaveLength(2);
    (workers[1] as Stand).say({ type: "ready", typst: "0.15.1" });
    expect(await again).toBe("0.15.1");
  });

  it("says how its worker failed", async () => {
    const workers: Stand[] = [];
    const module = new PaperModule(() => {
      const worker = new Stand();
      workers.push(worker);
      return worker;
    });
    const start = module.start();
    (workers[0] as Stand).onerror?.({ message: "the module did not load" });
    await expect(start).rejects.toThrow("the paper's worker failed: the module did not load");
  });
});

describe("the Paper module as the app holds it", () => {
  it("is not fetched until it is asked for, then once, and is the same module to all who ask", async () => {
    let loads = 0;
    const { module } = await started();
    const papers = new Papers((tell) => {
      loads += 1;
      tell?.({ received: 5, of: 10, files: 0, among: 1 });
      return Promise.resolve(module);
    });
    expect(papers.ready).toBe(false);
    expect(loads).toBe(0);
    const heard: number[] = [];
    const first = papers.module((progress) => heard.push(progress.received));
    const second = papers.module();
    expect(await first).toBe(module);
    expect(await second).toBe(module);
    expect(loads).toBe(1);
    expect(heard).toEqual([5]);
    expect(papers.ready).toBe(true);
    // Closed, it is gone, and the next asking fetches it again.
    papers.close();
    expect(papers.ready).toBe(false);
    await papers.module();
    expect(loads).toBe(2);
  });

  it("fetches afresh after a fetching that failed", async () => {
    let loads = 0;
    const { module } = await started();
    const papers = new Papers(() => {
      loads += 1;
      return loads === 1
        ? Promise.reject(new Error("font.otf could not be fetched: the host answered 503"))
        : Promise.resolve(module);
    });
    await expect(papers.module()).rejects.toThrow("the host answered 503");
    expect(papers.ready).toBe(false);
    expect(await papers.module()).toBe(module);
    expect(loads).toBe(2);
  });
});

describe("the Paper module's files fetched ahead (release 0.4, step 19)", () => {
  /** A fetching ahead that waits until the test lets it end, telling how far it has gone. */
  function heldAhead() {
    let end: (ok: boolean) => void = () => {};
    let told:
      | ((progress: { received: number; of: number; files: number; among: number }) => void)
      | undefined;
    let times = 0;
    const ahead = (tell?: typeof told) => {
      times += 1;
      told = tell;
      return new Promise<void>((done, failed) => {
        end = (ok) => (ok ? done() : failed(new Error("zemp_paper_bg.wasm is not the build's")));
      });
    };
    return {
      ahead,
      end: (ok: boolean) => end(ok),
      tell: (received: number) => told?.({ received, of: 10, files: 0, among: 10 }),
      get times() {
        return times;
      },
    };
  }

  it("fetches the files once, starts nothing, and then a paper opens with nothing told", async () => {
    const { module } = await started();
    const told: (number | null)[] = [];
    const held = heldAhead();
    const papers = new Papers((tell) => {
      told.push(tell === undefined ? null : 1);
      return Promise.resolve(module);
    }, held.ahead);
    expect(papers.here).toBe(false);
    const first = papers.fetchAhead();
    const second = papers.fetchAhead();
    expect(held.times).toBe(1);
    held.end(true);
    expect(await first).toBe(true);
    expect(await second).toBe(true);
    expect(papers.here).toBe(true);
    // Nothing was started: the module is started when a paper asks for it.
    expect(papers.ready).toBe(false);
    expect(told).toEqual([]);
    // A paper opened: the module is started, and nothing is told of a fetching.
    expect(await papers.module(() => told.push(2))).toBe(module);
    expect(told).toEqual([null]);
    expect(papers.ready).toBe(true);
    // Asked again in the window, the files are not fetched again.
    papers.close();
    expect(await papers.fetchAhead()).toBe(true);
    expect(held.times).toBe(1);
    expect(papers.here).toBe(true);
  });

  it("a paper opened while the files are fetched ahead hears that fetching, waits for it, and fetches no more", async () => {
    const { module } = await started();
    const loads: boolean[] = [];
    const held = heldAhead();
    const papers = new Papers((tell) => {
      loads.push(tell !== undefined);
      return Promise.resolve(module);
    }, held.ahead);
    void papers.fetchAhead();
    held.tell(2);
    const heard: number[] = [];
    const opened = papers.module((progress) => heard.push(progress.received));
    await Promise.resolve();
    held.tell(6);
    held.tell(10);
    expect(loads).toEqual([]);
    held.end(true);
    expect(await opened).toBe(module);
    // It heard where the fetching ahead stood when it asked (a file being asked for again
    // says nothing more until it comes), how far it went from then, and then started the module.
    expect(heard).toEqual([2, 6, 10]);
    expect(loads).toEqual([false]);
  });

  it("where the fetching ahead fails, nothing is said, and a paper opened fetches the files as before", async () => {
    const { module } = await started();
    const loads: boolean[] = [];
    const held = heldAhead();
    const papers = new Papers((tell) => {
      loads.push(tell !== undefined);
      return Promise.resolve(module);
    }, held.ahead);
    const ahead = papers.fetchAhead();
    held.end(false);
    expect(await ahead).toBe(false);
    expect(papers.here).toBe(false);
    expect(await papers.module(() => {})).toBe(module);
    expect(loads).toEqual([true]);
  });

  it("files the browser keeps from before are looked for once, and then a paper opens with nothing told", async () => {
    const { module } = await started();
    const loads: boolean[] = [];
    let looked = 0;
    let kept = false;
    const papers = new Papers(
      (tell) => {
        loads.push(tell !== undefined);
        return Promise.resolve(module);
      },
      () => Promise.reject(new Error("not fetched ahead in this test")),
      () => {
        looked += 1;
        return Promise.resolve(kept);
      },
    );
    // Not kept: looked for, not here, and a paper fetches the files as before.
    expect(await papers.lookForKept()).toBe(false);
    expect(papers.here).toBe(false);
    // Kept: here, and found once.
    kept = true;
    expect(await papers.lookForKept()).toBe(true);
    expect(await papers.lookForKept()).toBe(true);
    expect(looked).toBe(2);
    expect(await papers.module(() => {})).toBe(module);
    expect(loads).toEqual([false]);
  });

  it("where the browser's store cannot be read, the files are not here", async () => {
    const papers = new Papers(
      () => Promise.reject(new Error("unused")),
      () => Promise.reject(new Error("unused")),
      () => Promise.reject(new Error("the store is closed")),
    );
    expect(await papers.lookForKept()).toBe(false);
    expect(papers.here).toBe(false);
  });

  it("asked for after a paper has asked for the module, nothing more is fetched", async () => {
    const { module } = await started();
    const held = heldAhead();
    const papers = new Papers(() => Promise.resolve(module), held.ahead);
    const opened = papers.module();
    expect(await papers.fetchAhead()).toBe(true);
    expect(await opened).toBe(module);
    expect(held.times).toBe(0);
  });
});
