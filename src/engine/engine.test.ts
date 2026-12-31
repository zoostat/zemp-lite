import { describe, expect, it } from "vitest";
import { Engine, EngineError, wantedBy, type EngineFiles, type WorkerLike } from "./engine";
import { RECORDS } from "../help/records-fixture";
import type { RunEvent } from "./messages";

/**
 * A stand-in for the worker: it keeps what the interface sent, and says what a test tells it
 * to say. `ended` is true once the interface has ended it.
 */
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

  /** The last message the interface sent. */
  get last(): Record<string, unknown> {
    const last = this.sent.at(-1);
    if (last === undefined) throw new Error("nothing was sent");
    return last;
  }

  /** Answer the last message sent, with its `id`. */
  answer(reply: Record<string, unknown>): void {
    this.say({ ...reply, id: this.last["id"] });
  }
}

/** One statement of a run, as the worker's outcome gives it. */
const one = {
  line: 1,
  end: 1,
  kind: "statement",
  name: null,
  type: null,
  ran: true,
  stdout: "one\n",
  stderr: "",
  frame: null,
  memory: null,
  rows: null,
  columns: null,
  length: null,
  n: null,
  error: null,
};

/** An engine, and the stand-ins it has started, the newest last. */
function engine(): { engine: Engine; workers: Stand[] } {
  const workers: Stand[] = [];
  const made = new Engine(() => {
    const worker = new Stand();
    workers.push(worker);
    return worker;
  });
  return { engine: made, workers };
}

/** An engine started, with a project open in it. */
async function opened(): Promise<{ engine: Engine; worker: Stand; workers: Stand[] }> {
  const { engine: made, workers } = engine();
  const start = made.start();
  const worker = workers[0]!;
  worker.say({ type: "ready", version: "0.11.0" });
  await start;
  const open = made.open("demo");
  await Promise.resolve();
  worker.answer({ type: "opened", name: "demo" });
  await open;
  return { engine: made, worker, workers };
}

/** Let the promises that are ready run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("the engine, from the interface's side", () => {
  it("starts one worker and gives the engine's version", async () => {
    const { engine: made, workers } = engine();
    expect(made.version).toBeNull();
    const first = made.start();
    const second = made.start();
    expect(workers).toHaveLength(1);
    workers[0]!.say({ type: "ready", version: "0.11.0" });
    expect(await first).toBe("0.11.0");
    expect(await second).toBe("0.11.0");
    expect(made.version).toBe("0.11.0");
  });

  it("opens a project with a cancel flag the two sides share", async () => {
    const { engine: made, worker } = await opened();
    expect(worker.last).toMatchObject({ type: "open", name: "demo" });
    expect(worker.last["cancel"]).toBeInstanceOf(SharedArrayBuffer);
    expect((worker.last["cancel"] as SharedArrayBuffer).byteLength).toBe(4);
    expect(made.project).toBe("demo");
    expect(made.cancellable).toBe(true);
  });

  it("gives every message an id of its own and matches each answer to its question", async () => {
    const { engine: made, worker } = await opened();
    const figure = made.read("output/a.svg");
    const missing = made.read("output/b.svg");
    await settle();
    const [first, second] = worker.sent.slice(-2);
    expect(first!["id"]).not.toBe(second!["id"]);
    // Answered out of order, each goes to the one that asked.
    worker.say({ type: "read", path: "output/b.svg", bytes: null, id: second!["id"] });
    worker.say({
      type: "read",
      path: "output/a.svg",
      bytes: new Uint8Array([1, 2]),
      id: first!["id"],
    });
    expect(await missing).toBeNull();
    expect(await figure).toEqual(new Uint8Array([1, 2]));
  });

  it("puts a file into the project, passing its bytes and not copying them", async () => {
    const { engine: made, worker } = await opened();
    const bytes = new TextEncoder().encode("id\n1\n");
    const put = made.put("data/pay.csv", bytes);
    await settle();
    expect(worker.last).toMatchObject({ type: "file", path: "data/pay.csv" });
    expect(worker.transfers.at(-1)).toEqual([bytes.buffer]);
    worker.answer({ type: "filed", path: "data/pay.csv" });
    await put;
  });

  it("runs a script, tells each event as it comes, and gives the outcome", async () => {
    const { engine: made, worker } = await opened();
    const heard: RunEvent[] = [];
    const run = made.run("scripts/main.zeff", 'print("one")\n', (event) => heard.push(event));
    await settle();
    expect(made.running).toBe(true);
    expect(worker.last).toMatchObject({
      type: "run",
      script: "scripts/main.zeff",
      text: 'print("one")\n',
      width: 0,
    });
    worker.say({ type: "ranges", statements: [{ line: 1, end: 1, kind: "statement" }] });
    worker.say({ type: "started", statement: 1, of: 1, line: 1 });
    worker.say({ type: "output", stdout: "one\n", stderr: "" });
    worker.say({ type: "finished", statement: 1, of: 1, line: 1, failed: false });
    worker.answer({
      type: "done",
      exit_code: 0,
      stdout: "one\n",
      stderr: "",
      statements: [one],
      frames: [{ name: "pay", rows: 3, variables: 2 }],
    });
    expect(await run).toEqual({
      exitCode: 0,
      stdout: "one\n",
      stderr: "",
      statements: [one],
      frames: [{ name: "pay", rows: 3, variables: 2 }],
      // A run not asked to be recorded names no file of a record (release 0.5, step 24).
      recorded: [],
      letGo: [],
      stopped: false,
    });
    expect(heard.map((event) => event.type)).toEqual(["ranges", "started", "output", "finished"]);
    expect(made.running).toBe(false);
  });

  it("lets one run go at a time, and none without a project", async () => {
    const { engine: made, worker } = await opened();
    const run = made.run("scripts/main.zeff", "1\n");
    await expect(made.run("scripts/main.zeff", "2\n")).rejects.toThrow("a run is already going");
    await settle();
    worker.answer({ type: "done", exit_code: 0, stdout: "", stderr: "", frames: [] });
    await run;
    const { engine: closed } = engine();
    await expect(closed.run("scripts/main.zeff", "1\n")).rejects.toThrow("no project is open");
  });

  it("cancels a run by writing the flag, which it clears before the next run", async () => {
    const { engine: made, worker } = await opened();
    expect(made.cancel()).toBe(false);
    const flag = new Int32Array(worker.sent[0]!["cancel"] as SharedArrayBuffer);
    const run = made.run("scripts/main.zeff", "for i in 1..9 { }\n");
    await settle();
    expect(made.cancel()).toBe(true);
    expect(flag[0]).toBe(1);
    // The engine answers in its own words: the interface writes none.
    worker.answer({
      type: "done",
      exit_code: 1,
      stdout: "",
      stderr: "error[Z0705]: the run was cancelled before pass 4 of this loop\n",
      frames: [],
    });
    const outcome = await run;
    expect(outcome.exitCode).toBe(1);
    expect(outcome.stopped).toBe(false);
    expect(made.project).toBe("demo");
    const again = made.run("scripts/main.zeff", "1\n");
    await settle();
    expect(flag[0]).toBe(0);
    worker.answer({ type: "done", exit_code: 0, stdout: "", stderr: "", frames: [] });
    await again;
  });

  it("stops a run by ending the worker, keeping what the run had printed", async () => {
    const { engine: made, worker, workers } = await opened();
    const run = made.run("scripts/main.zeff", "long()\n");
    await settle();
    worker.say({ type: "output", stdout: "so far\n", stderr: "note: a note\n" });
    const pending = made.read("output/a.svg");
    pending.catch(() => undefined);
    made.stop();
    expect(await run).toEqual({
      exitCode: null,
      stdout: "so far\n",
      stderr: "note: a note\n",
      statements: [],
      frames: [],
      written: [],
      stopped: true,
    });
    await expect(pending).rejects.toBeInstanceOf(EngineError);
    expect(worker.ended).toBe(true);
    expect(made.project).toBeNull();
    expect(made.running).toBe(false);
    // The next project starts a new worker.
    const start = made.start();
    expect(workers).toHaveLength(2);
    workers[1]!.say({ type: "ready", version: "0.11.0" });
    await start;
  });

  it("ends the worker when the project closes", async () => {
    const { engine: made, worker } = await opened();
    made.close();
    expect(worker.ended).toBe(true);
    expect(made.project).toBeNull();
  });

  it("gives the worker's own words when it cannot do what was asked", async () => {
    const { engine: made, worker } = await opened();
    const frame = made.frame("n");
    await settle();
    worker.answer({ type: "error", message: "no frame called `n` in the last run" });
    await expect(frame).rejects.toThrow("no frame called `n` in the last run");
    const good = made.frame("pay");
    await settle();
    worker.answer({ type: "frame", name: "pay", bytes: new Uint8Array([255, 255, 255, 255]) });
    expect(await good).toEqual(new Uint8Array([255, 255, 255, 255]));
  });

  it("fails everything that waits when the worker fails", async () => {
    const { engine: made, worker } = await opened();
    const run = made.run("scripts/main.zeff", "1\n");
    await settle();
    worker.onerror?.({ message: "out of memory" });
    await expect(run).rejects.toThrow("the engine's worker failed: out of memory");
    expect(made.project).toBeNull();
  });
});

describe("what the engine tells of statements", () => {
  it("asks for a run at a width, and gives the statements of a text without running it", async () => {
    const { engine: made, worker } = await opened();
    const run = made.run("scripts/main.zeff", "1 + 1\n", undefined, 60);
    await settle();
    expect(worker.last).toMatchObject({ type: "run", width: 60 });
    worker.answer({
      type: "done",
      exit_code: 0,
      stdout: "",
      stderr: "",
      statements: [],
      frames: [],
    });
    await run;
    const asked = made.statements("scripts/main.zeff", "let a = 1\nlet b =\n  2\n");
    await settle();
    expect(worker.last).toMatchObject({
      type: "statements",
      script: "scripts/main.zeff",
      text: "let a = 1\nlet b =\n  2\n",
    });
    const told = [
      { line: 1, end: 1, kind: "statement" },
      { line: 2, end: 3, kind: "statement" },
    ];
    worker.answer({ type: "statements", statements: told });
    expect(await asked).toEqual(told);
  });
});

describe("Check and the dependencies", () => {
  it("asks for the check of a text and gives the engine's answer", async () => {
    const { engine: made, worker } = await opened();
    const asked = made.check("scripts/main.zeff", "nosuch(1)\n");
    await settle();
    expect(worker.last).toMatchObject({ type: "check", script: "scripts/main.zeff" });
    worker.answer({
      type: "checked",
      exit_code: 1,
      said: "error[Z0103]: …\n\nscripts/main.zeff: 1 error, 0 warnings\n",
      found: "error[Z0103]: …\n",
      summary: "scripts/main.zeff: 1 error, 0 warnings",
      findings: [{ code: "Z0103" }],
      ranges: [{ line: 1, end: 1, kind: "statement" }],
    });
    expect(await asked).toEqual({
      exitCode: 1,
      said: "error[Z0103]: …\n\nscripts/main.zeff: 1 error, 0 warnings\n",
      found: "error[Z0103]: …\n",
      summary: "scripts/main.zeff: 1 error, 0 warnings",
      findings: [{ code: "Z0103" }],
      ranges: [{ line: 1, end: 1, kind: "statement" }],
    });
  });

  it("asks for the dependencies, and for a run of chosen statements", async () => {
    const { engine: made, worker } = await opened();
    const asked = made.dependencies("scripts/main.zeff", "let a = 1\na\n");
    await settle();
    const told = [
      { line: 1, makes: "a", reads: [], seeds: false, needs: [1] },
      { line: 2, makes: null, reads: [1], seeds: false, needs: [1, 2] },
    ];
    worker.answer({ type: "dependencies", statements: told });
    expect(await asked).toEqual(told);
    const run = made.run("scripts/main.zeff", "let a = 1\na\n", undefined, 0, [1, 2]);
    await settle();
    expect(worker.last).toMatchObject({ type: "run", only: [1, 2] });
    worker.answer({
      type: "done",
      exit_code: 0,
      stdout: "",
      stderr: "",
      statements: [],
      frames: [],
    });
    await run;
    // A whole run sends no `only`, and asks for no record where none is asked of it.
    const whole = made.run("scripts/main.zeff", "1\n");
    await settle();
    expect(worker.last).not.toHaveProperty("only");
    expect(worker.last).not.toHaveProperty("record");
    worker.answer({
      type: "done",
      exit_code: 0,
      stdout: "",
      stderr: "",
      statements: [],
      frames: [],
    });
    // An engine that names no record gives none.
    expect(await whole).toMatchObject({ recorded: [], letGo: [] });
    // A run to be recorded says so, and its outcome names the files of the record and what
    // earlier runs printed that the engine let go (release 0.5, step 24).
    const recorded = made.run("scripts/main.zeff", "1\n", undefined, 0, undefined, false, true);
    await settle();
    expect(worker.last).toMatchObject({ type: "run", record: true });
    expect(worker.last).not.toHaveProperty("aside");
    worker.answer({
      type: "done",
      exit_code: 0,
      stdout: "",
      stderr: "",
      statements: [],
      frames: [],
      written: [],
      recorded: [".zeff/runs/undated-2/output.json", ".zeff/runs/undated-2/run.json"],
      let_go: [".zeff/runs/undated/output.json"],
    });
    expect(await recorded).toMatchObject({
      recorded: [".zeff/runs/undated-2/output.json", ".zeff/runs/undated-2/run.json"],
      letGo: [".zeff/runs/undated/output.json"],
    });
    await whole;
  });
});

describe("a code's explained page", () => {
  it("is asked for by its code, and given as the engine words it", async () => {
    const { engine: made, worker } = await opened();
    const asked = made.explain("W0201");
    await settle();
    expect(worker.last).toMatchObject({ type: "explain", code: "W0201" });
    const page = { code: "W0201", kind: "warning", title: "missing values", text: "W0201: …\n" };
    worker.answer({ type: "explained", page });
    expect(await asked).toEqual(page);
    const none = made.explain("Q9999");
    await settle();
    worker.answer({ type: "error", message: "no code `Q9999` has an explained page" });
    await expect(none).rejects.toThrow("no code `Q9999` has an explained page");
  });
});

describe("a function's help page", () => {
  it("is asked for by its name, and given with the engine's reason where there is none", async () => {
    const { engine: made, worker } = await opened();
    const asked = made.help("summary");
    await settle();
    expect(worker.last).toMatchObject({ type: "help", name: "summary" });
    worker.answer({ type: "help", record: RECORDS.chooser, message: "" });
    expect(await asked).toEqual({ record: RECORDS.chooser, message: "" });
    // A function a script defines itself: the script is given with the name.
    const own = made.help("twice", { path: "scripts/main.zeff", text: "fn twice() {}\n" });
    await settle();
    expect(worker.last).toMatchObject({
      type: "help",
      name: "twice",
      script: { path: "scripts/main.zeff", text: "fn twice() {}\n" },
    });
    worker.answer({ type: "help", record: RECORDS.own, message: "" });
    expect((await own).record?.kind).toBe("project");
    // A name the engine has not: no record, and its sentence.
    const none = made.help("nosuch");
    await settle();
    worker.answer({ type: "help", record: null, message: "no function is called `nosuch`." });
    expect(await none).toEqual({ record: null, message: "no function is called `nosuch`." });
  });
});

describe("the index of the help", () => {
  it("is asked for without a project's name, and given as the engine lists it", async () => {
    const { engine: made, worker } = await opened();
    const asked = made.helpIndex();
    await settle();
    expect(worker.last).toMatchObject({ type: "helpIndex" });
    const index = {
      engine: "0.11.0",
      packages: [
        {
          name: "regress",
          tier: 2,
          functions: [
            {
              name: "reg",
              summary: "Linear regression",
              names: [
                { of: "R" as const, name: "lm", shown: "lm()", from: "catalogue" as const },
                {
                  of: "Stata" as const,
                  name: "regress",
                  shown: "regress",
                  from: "catalogue" as const,
                },
              ],
            },
          ],
        },
      ],
      datasets: [{ name: "wages", title: "wages", summary: "Synthetic hourly wages" }],
    };
    worker.answer({ type: "helpIndex", ...index });
    expect(await asked).toEqual(index);
  });
});

describe("the codes by family", () => {
  it("are asked for, and given as the engine lists them", async () => {
    const { engine: made, worker } = await opened();
    const asked = made.codes();
    await settle();
    expect(worker.last).toMatchObject({ type: "codes" });
    const families = [
      {
        name: "Z01xx",
        area: "Names: variables, bindings, functions, packages",
        codes: [{ code: "Z0101", kind: "error", title: "no such name" }],
      },
    ];
    worker.answer({ type: "codes", families });
    expect(await asked).toEqual(families);
  });
});

describe("the runs recorded in a project", () => {
  it("are asked for as a list, one by its name and two to be compared, and given in the engine's words", async () => {
    const { engine: made, worker } = await opened();
    const listed = made.runs();
    await settle();
    expect(worker.last).toMatchObject({ type: "runs" });
    const runs = { text: "1 run of this project\n", list: { runs: [] }, more: [] };
    worker.answer({ type: "runs", ...runs });
    expect(await listed).toEqual(runs);

    const shown = made.runShown("last");
    await settle();
    expect(worker.last).toMatchObject({ type: "runShown", run: "last" });
    worker.answer({
      type: "runShown",
      ok: true,
      run: "2026-12-31T14-03-22",
      text: "run 2026-12-31T14-03-22 of scripts/main.zeff\n",
      record: { zeff_run: 1 },
      output: null,
      script_text: null,
    });
    expect(await shown).toEqual({
      ok: true,
      run: "2026-12-31T14-03-22",
      text: "run 2026-12-31T14-03-22 of scripts/main.zeff\n",
      output: null,
      script_text: null,
    });

    const compared = made.runsCompared("a", "b");
    await settle();
    expect(worker.last).toMatchObject({ type: "runsCompared", first: "a", second: "b" });
    worker.answer({ type: "runsCompared", ok: false, message: "no run is named `a`" });
    expect(await compared).toEqual({ ok: false, message: "no run is named `a`" });
  });

  it("give a script's last output, asked with the text the interface kept of the run", async () => {
    // Release 0.5, step 26 (open decision #179): what a project's page is laid out from.
    const { engine: made, worker } = await opened();
    const asked = made.lastOutput("scripts/main.zeff", "print(1)\n");
    await settle();
    expect(worker.last).toMatchObject({
      type: "lastOutput",
      script: "scripts/main.zeff",
      kept: "print(1)\n",
    });
    const none = { last: null, began: {}, script_text: null };
    worker.answer({ type: "lastOutput", ...none });
    expect(await asked).toEqual(none);

    const without = made.lastOutput("scripts/main.zeff", null);
    await settle();
    expect(worker.last).toMatchObject({ type: "lastOutput", kept: null });
    worker.answer({ type: "lastOutput", ...none });
    await without;
  });
});

describe("the result cache, from the interface's side (release 0.5, step 27)", () => {
  it("asks whether each result still stands, at the width of the run", async () => {
    const { engine: made, worker } = await opened();
    const asked = made.standing("scripts/main.zeff", "print(1)\n", 96);
    await settle();
    expect(worker.last).toMatchObject({
      type: "standing",
      script: "scripts/main.zeff",
      text: "print(1)\n",
      width: 96,
    });
    const told = {
      checked: true,
      run: "2026-12-31T14-03-22",
      statements: [
        {
          index: 1,
          line: 1,
          end_line: 1,
          name: null,
          stands: true,
          kept: false,
          was: { index: 1, run: "2026-12-31T14-03-22" },
          reasons: [],
        },
      ],
    };
    worker.answer({ type: "standing", script: "scripts/main.zeff", ...told });
    expect(await asked).toEqual(told);
  });

  it("asks for a fresh run only where one is asked for", async () => {
    const { engine: made, worker } = await opened();
    void made.run("scripts/main.zeff", "print(1)\n", undefined, 0, undefined, false, true, true);
    await settle();
    expect(worker.last).toMatchObject({ type: "run", record: true, fresh: true });
    worker.answer({ type: "done", exit_code: 0, stdout: "", stderr: "", frames: [] });
    await settle();
    void made.run("scripts/main.zeff", "print(1)\n");
    await settle();
    expect(worker.last["fresh"]).toBeUndefined();
  });
});

describe("rows of a frame", () => {
  const page = {
    name: "pay",
    header: "pay · 3 rows × 1 variable",
    total: 3,
    kept: 3,
    offset: 200,
    variables: [
      {
        name: "id",
        type: "Int",
        label: "",
        missing: 0,
        right: true,
        contrast: null,
        bars: { counts: [1, 1, 1], levels: ["1", "2", "3"] },
        codes: null,
      },
    ],
    rows: [],
  };

  it("are asked for a page at a time, and given as the engine writes them", async () => {
    const { engine: made, worker } = await opened();
    const asked = made.rows("pay", 200, 200);
    await settle();
    expect(worker.last).toMatchObject({
      type: "rows",
      name: "pay",
      offset: 200,
      limit: 200,
      sort: "",
      filtered: false,
      search: "",
    });
    worker.answer({ type: "rows", ...page });
    expect(await asked).toEqual({ ...page, filter: null });
  });

  it("are kept to a condition by the engine first, and again after a run", async () => {
    const { engine: made, worker } = await opened();
    const view = { where: "id > 1", sort: { variable: "id", desc: true }, search: "" };
    const asked = made.rows("pay", 0, 200, view);
    await settle();
    expect(worker.last).toMatchObject({ type: "filter", name: "pay", condition: "id > 1" });
    worker.answer({ type: "filter", ok: true, rows: 2, said: "" });
    await settle();
    expect(worker.last).toMatchObject({ type: "rows", sort: "id", desc: true, filtered: true });
    worker.answer({ type: "rows", ...page, kept: 2 });
    expect((await asked).filter).toEqual({ ok: true, rows: 2, said: "" });
    // Asked again before any run, the filter the worker holds is used.
    const again = made.rows("pay", 200, 200, view);
    await settle();
    expect(worker.last).toMatchObject({ type: "rows", offset: 200 });
    worker.answer({ type: "rows", ...page, kept: 2 });
    await again;
    // After a run, the worker holds no filter: it is run again.
    const ran = made.run("scripts/main.zeff", "let pay = 1\n");
    await settle();
    worker.answer({
      type: "done",
      exit_code: 0,
      stdout: "",
      stderr: "",
      statements: [],
      frames: [],
    });
    await ran;
    const after = made.rows("pay", 0, 200, view);
    await settle();
    expect(worker.last).toMatchObject({ type: "filter", condition: "id > 1" });
    worker.answer({ type: "filter", ok: false, rows: 0, said: "error[Z0201]: …" });
    await settle();
    // A condition the engine cannot run leaves every row.
    expect(worker.last).toMatchObject({ type: "rows", filtered: false });
    worker.answer({ type: "rows", ...page });
    expect((await after).filter?.ok).toBe(false);
  });

  it("are asked again where a run came between the filter and the rows", async () => {
    const { engine: made, worker } = await opened();
    const view = { where: "id > 1", sort: null, search: "" };
    const asked = made.rows("pay", 0, 200, view);
    await settle();
    worker.answer({ type: "filter", ok: true, rows: 2, said: "" });
    await settle();
    const rows = worker.last;
    expect(rows).toMatchObject({ type: "rows", filtered: true });
    // A run starts before the rows are answered (a statement asked after the script, for a
    // variable's statistics): the worker's filter goes with the frames of the run before, and
    // what it answers for the rows is the whole frame.
    const ran = made.run("scripts/main.zeff", "let pay = 1\n");
    await settle();
    const run = worker.last;
    expect(run).toMatchObject({ type: "run" });
    worker.say({ type: "rows", ...page, kept: 3, id: rows["id"] });
    worker.say({
      type: "done",
      exit_code: 0,
      stdout: "",
      stderr: "",
      statements: [],
      frames: [],
      id: run["id"],
    });
    await ran;
    await settle();
    // The filter is made again on the new frames, and the rows asked again.
    expect(worker.last).toMatchObject({ type: "filter", name: "pay", condition: "id > 1" });
    worker.answer({ type: "filter", ok: true, rows: 2, said: "" });
    await settle();
    expect(worker.last).toMatchObject({ type: "rows", filtered: true });
    worker.answer({ type: "rows", ...page, kept: 2 });
    const found = await asked;
    expect(found.kept).toBe(2);
    expect(found.filter).toEqual({ ok: true, rows: 2, said: "" });
  });

  it("cancels a filter by the flag, and its answer is that it was stopped", async () => {
    // Release 0.5, step 28.
    const { engine: made, worker } = await opened();
    const flag = new Int32Array(worker.sent[0]!["cancel"] as SharedArrayBuffer);
    expect(made.cancelFilter()).toBe(false);
    flag[0] = 1;
    const asked = made.filter("pay", "id > 1");
    expect(made.filtering).toBe(true);
    await settle();
    // The flag is cleared as the filter is asked for: an asking of before is not its own.
    expect(worker.last).toMatchObject({ type: "filter", name: "pay", condition: "id > 1" });
    expect(flag[0]).toBe(0);
    expect(made.cancelFilter()).toBe(true);
    expect(flag[0]).toBe(1);
    worker.answer({ type: "filter", ok: false, rows: 0, said: "", stopped: true });
    expect(await asked).toEqual({ ok: false, rows: 0, said: "", stopped: true });
    expect(made.filtering).toBe(false);
    expect(made.hasFilter("pay", "id > 1")).toBe(false);
    // Asked to stop too late for the worker, which had kept the rows: stopped all the same.
    const late = made.filter("pay", "id > 1");
    await settle();
    made.cancelFilter();
    worker.answer({ type: "filter", ok: true, rows: 2, said: "" });
    expect((await late).stopped).toBe(true);
    expect(made.hasFilter("pay", "id > 1")).toBe(false);
    // Not cancelled, the rows kept are held until the next run.
    const kept = made.filter("pay", "id > 1");
    await settle();
    expect(flag[0]).toBe(0);
    worker.answer({ type: "filter", ok: true, rows: 2, said: "" });
    expect(await kept).toEqual({ ok: true, rows: 2, said: "" });
    expect(made.hasFilter("pay", " id > 1 ")).toBe(true);
    expect(made.hasFilter("pay", "id > 2")).toBe(false);
  });

  it("asks for no filter while a run goes, and lets one that waits be cancelled", async () => {
    const { engine: made, worker } = await opened();
    const flag = new Int32Array(worker.sent[0]!["cancel"] as SharedArrayBuffer);
    const done = { type: "done", exit_code: 0, stdout: "", stderr: "", statements: [], frames: [] };
    const ran = made.run("scripts/main.zeff", "let pay = 1\n");
    await settle();
    const run = worker.last;
    const waiting = made.filter("pay", "id > 1");
    await settle();
    // The flag is the run's while it goes: the worker is not asked for the filter.
    expect(worker.last).toBe(run);
    expect(made.cancelFilter()).toBe(true);
    expect(flag[0]).toBe(0);
    expect(await waiting).toEqual({ ok: false, rows: 0, said: "", stopped: true });
    expect(worker.last).toBe(run);
    // One that is not cancelled is asked for when the run has ended.
    const next = made.filter("pay", "id > 1");
    await settle();
    expect(worker.last).toBe(run);
    worker.say({ ...done, id: run["id"] });
    await ran;
    await settle();
    expect(worker.last).toMatchObject({ type: "filter", condition: "id > 1" });
    worker.answer({ type: "filter", ok: true, rows: 2, said: "" });
    expect((await next).ok).toBe(true);
  });

  it("asks again for a filter that a run's cancel stopped", async () => {
    const { engine: made, worker } = await opened();
    const flag = new Int32Array(worker.sent[0]!["cancel"] as SharedArrayBuffer);
    const asked = made.filter("pay", "id > 1");
    await settle();
    const first = worker.last;
    // A run begins while the worker filters, and is cancelled: the flag is one flag.
    const ran = made.run("scripts/main.zeff", "for i in 1..9 { }\n");
    await settle();
    const run = worker.last;
    expect(made.cancel()).toBe(true);
    expect(flag[0]).toBe(1);
    worker.say({ type: "filter", ok: false, rows: 0, said: "", stopped: true, id: first["id"] });
    await settle();
    // Nobody asked the filter to stop: it waits for the run, and is asked for again.
    expect(worker.last).toBe(run);
    worker.say({
      type: "done",
      exit_code: 1,
      stdout: "",
      stderr: "error[Z0705]: the run was cancelled before pass 4 of this loop\n",
      statements: [],
      frames: [],
      id: run["id"],
    });
    await ran;
    await settle();
    expect(worker.last).toMatchObject({ type: "filter", condition: "id > 1" });
    expect(worker.last).not.toBe(first);
    expect(flag[0]).toBe(0);
    worker.answer({ type: "filter", ok: true, rows: 2, said: "" });
    expect(await asked).toEqual({ ok: true, rows: 2, said: "" });
  });

  it("runs an example of Help with no project open, and hears its steps apart from a run's", async () => {
    const { engine: made, workers } = engine();
    const heard: RunEvent[] = [];
    const asked = made.example("print(1)\n", (event) => heard.push(event), 80, 500);
    await settle();
    const worker = workers[0]!;
    worker.say({ type: "ready", version: "0.11.0" });
    await settle();
    expect(worker.last).toMatchObject({
      type: "example",
      text: "print(1)\n",
      width: 80,
      limit: 500,
    });
    expect(worker.last["cancel"]).toBeInstanceOf(SharedArrayBuffer);
    // Its events are marked, and go to who asked for the example.
    worker.say({ type: "ranges", statements: [], example: true });
    worker.say({ type: "output", stdout: "1\n", stderr: "", example: true });
    // An event that is not marked is no example's.
    worker.say({ type: "output", stdout: "other\n", stderr: "" });
    expect(heard.map((event) => event.type)).toEqual(["ranges", "output"]);
    worker.answer({
      type: "exampleDone",
      exit_code: 0,
      stdout: "1\n",
      stderr: "",
      statements: [one],
      plots: [{ line: 1, name: null, kind: "points", theme: "light" }],
      stopped: null,
    });
    expect(await asked).toEqual({
      exitCode: 0,
      stdout: "1\n",
      stderr: "",
      statements: [one],
      plots: [{ line: 1, name: null, kind: "points", theme: "light" }],
      stopped: null,
    });
    // Its plot, asked for by its line at a size.
    const plot = made.examplePlot(1, 120, 80);
    await settle();
    expect(worker.last).toMatchObject({ type: "examplePlot", line: 1, width: 120, height: 80 });
    worker.answer({
      type: "plot",
      line: 1,
      ran: true,
      held: true,
      svg: "<svg/>",
      message: "",
      of_size: false,
    });
    expect(await plot).toEqual({ ran: true, held: true, svg: "<svg/>", message: "" });
    // As Help shows it: asked in a form of the theme `screen`, and told the theme it is in.
    const night = made.examplePlot(1, 120, 80, "dark");
    await settle();
    expect(worker.last).toMatchObject({ type: "examplePlot", line: 1, screen: "dark" });
    worker.answer({
      type: "plot",
      line: 1,
      ran: true,
      held: true,
      theme: "screen",
      dark: true,
      themed: false,
      svg: "<svg/>",
      message: "",
      of_size: false,
    });
    expect(await night).toEqual({
      ran: true,
      held: true,
      svg: "<svg/>",
      message: "",
      theme: "screen",
      dark: true,
      themed: false,
    });
  });

  it("asks for a plot under a view, which comes with the frame of its layout, and for its scene", async () => {
    // Open decision #350 (release 0.5, step 15): what the viewer finds a mark by, and what
    // it reads the mark's values from.
    const { engine: made, worker } = await opened();
    const frame = { coord: "cartesian", panels: [], keys: [], limits: { x: null, y: null } };
    const seen = made.plotSvg("scripts/main.zeff", "p\n", 1, 120, 80, "dark", "{}");
    await settle();
    expect(worker.last).toMatchObject({ type: "plotSvg", line: 1, screen: "dark", view: "{}" });
    worker.answer({
      type: "plot",
      line: 1,
      ran: true,
      held: true,
      svg: "<svg/>",
      frame,
      message: "",
      of_size: false,
    });
    expect((await seen).frame).toEqual(frame);
    // A diagram comes with where its nodes and its edges stand (step 17; #350, point 8).
    const graph = {
      nodes: [{ left: 10, top: 10, width: 40, height: 20 }],
      edges: [],
      step: [60, 50],
      at: [[0, 0]],
      placed: false,
    };
    const placed = made.plotSvg("scripts/main.zeff", "p\n", 1, 120, 80, "dark", '{"at":[[0,0]]}');
    await settle();
    expect(worker.last).toMatchObject({ type: "plotSvg", view: '{"at":[[0,0]]}' });
    worker.answer({
      type: "plot",
      line: 1,
      ran: true,
      held: true,
      svg: "<svg/>",
      graph,
      message: "",
      of_size: false,
    });
    expect((await placed).graph).toEqual(graph);
    const scene = made.plotScene("scripts/main.zeff", "p\n", 1);
    await settle();
    expect(worker.last).toMatchObject({ type: "plotScene", line: 1, view: "{}" });
    const drawn = { scales: [], guides: { axes: [], legends: [] }, panels: [], notes: [] };
    worker.answer({
      type: "scene",
      line: 1,
      ran: true,
      held: true,
      scene: drawn,
      jitter: [false],
      message: "",
    });
    expect(await scene).toEqual({
      ran: true,
      held: true,
      scene: drawn,
      jitter: [false],
      message: "",
    });
    // A statement with no plot of its own: no scene, and no word on its layers.
    const none = made.plotScene("scripts/main.zeff", "p\n", 2, "{}");
    await settle();
    worker.answer({ type: "scene", line: 2, ran: true, held: false, scene: null, message: "" });
    expect(await none).toEqual({ ran: true, held: false, scene: null, jitter: null, message: "" });
  });

  it("asks what a view adds to a plot's statement, and whether the engine holds its run", async () => {
    // Open decision #350, point 5: what Save writes of a figure as it is looked at.
    const { engine: made, worker } = await opened();
    const view = '{"x":[2,5],"fit":true}';
    const asked = made.plotWrites("scripts/main.zeff", "p\n", 1, view);
    await settle();
    expect(worker.last).toMatchObject({ type: "plotWrites", line: 1, text: "p\n", view });
    const writes = {
      calls: [".scale_x(limits: [2, 5])"],
      rows: "g != 1",
      own: [null],
      none: false,
      lines: true,
    };
    worker.answer({ type: "writes", line: 1, ran: true, held: true, ...writes, message: "" });
    expect(await asked).toEqual({ ran: true, writes });
    // A run the engine no longer holds is one to run again; a statement with no plot is not.
    for (const ran of [false, true]) {
      const none = made.plotWrites("scripts/main.zeff", "p\n", 2, view);
      await settle();
      worker.answer({ type: "writes", line: 2, ran, held: false, message: "" });
      expect(await none).toEqual({ ran, writes: null });
    }
  });

  it("asks for a data file read by the statement to be written, apart from the runs", async () => {
    // Release 0.5, step 19: the import preview.
    const { engine: made, worker } = await opened();
    const call = 'import("data/pay.csv", header: false)';
    const asked = made.importPreview("scripts/main.zeff", call, 8);
    await settle();
    expect(worker.last).toMatchObject({
      type: "importPreview",
      script: "scripts/main.zeff",
      call,
      rows: 8,
    });
    const read = {
      ok: true,
      total: 2,
      variables: [{ name: "v1", type: "Str", missing: 1, right: false }],
      rows: [["id"], [null]],
      said: "note: data/pay.csv read as CSV (line 1)\n",
      sheets: [],
    };
    worker.answer({ type: "preview", ...read });
    expect(await asked).toEqual(read);
  });

  it("asks for a plot of the run in the app's form of `screen`, or in its own theme", async () => {
    // Open decision #349, point 4: the viewer asks with the app's light or dark, and the
    // worker draws a plot whose script names no theme in `screen` in that form; what is made
    // for a page of print (the script with its output) asks with none.
    const { engine: made, worker } = await opened();
    const shown = made.plotSvg("scripts/main.zeff", "p\n", 1, 120, 80, "light");
    await settle();
    expect(worker.last).toMatchObject({ type: "plotSvg", line: 1, screen: "light" });
    worker.answer({
      type: "plot",
      line: 1,
      ran: true,
      held: true,
      theme: "slide",
      dark: false,
      themed: true,
      svg: "<svg/>",
      message: "",
      of_size: false,
    });
    expect(await shown).toMatchObject({ theme: "slide", dark: false, themed: true });
    const own = made.plotSvg("scripts/main.zeff", "p\n", 1, 120, 80);
    await settle();
    expect(worker.last).not.toHaveProperty("screen");
    expect(worker.last).not.toHaveProperty("view");
    worker.answer({
      type: "plot",
      line: 1,
      ran: false,
      held: false,
      svg: null,
      message: "",
      of_size: false,
    });
    expect(await own).toEqual({ ran: false, held: false, svg: null, message: "" });
  });

  it("stops an example through a flag of its own, and when the reader begins a run", async () => {
    const { engine: made, worker } = await opened();
    expect(made.stopExample()).toBe(false);
    const first = made.example("slow\n");
    await settle();
    const sent = worker.last;
    const flag = new Int32Array(sent["cancel"] as SharedArrayBuffer);
    // One at a time.
    await expect(made.example("another\n")).rejects.toThrow("an example is already running");
    expect(Atomics.load(flag, 0)).toBe(0);
    expect(made.stopExample()).toBe(true);
    expect(Atomics.load(flag, 0)).toBe(1);
    const stopped = {
      type: "exampleDone",
      exit_code: 1,
      stdout: "",
      stderr: "",
      statements: [],
      plots: [],
      stopped: "asked",
    };
    worker.say({ ...stopped, id: sent["id"] });
    expect((await first).stopped).toBe("asked");
    expect(made.stopExample()).toBe(false);

    // The reader's run goes before an example: the one running is asked to stop, by its own
    // flag and not the run's, and the engine says when the run has ended.
    const second = made.example("slow\n");
    await settle();
    const again = worker.last;
    const own = new Int32Array(again["cancel"] as SharedArrayBuffer);
    let idle = false;
    const ran = made.run("scripts/main.zeff", "print(1)\n");
    void made.whenIdle().then(() => (idle = true));
    await settle();
    expect(Atomics.load(own, 0)).toBe(1);
    const run = worker.last;
    expect(run).toMatchObject({ type: "run" });
    worker.say({ ...stopped, id: again["id"] });
    expect((await second).stopped).toBe("asked");
    await settle();
    expect(idle).toBe(false);
    worker.say({
      type: "done",
      exit_code: 0,
      stdout: "1\n",
      stderr: "",
      statements: [one],
      frames: [],
      written: [],
      id: run["id"],
    });
    await ran;
    await settle();
    expect(idle).toBe(true);
  });

  it("ends an example with the worker, and is idle again", async () => {
    const { engine: made, worker } = await opened();
    const asked = made.example("slow\n");
    await settle();
    const ran = made.run("scripts/main.zeff", "print(1)\n");
    await settle();
    made.stop();
    expect(worker.ended).toBe(true);
    await expect(asked).rejects.toThrow("the engine's worker was ended");
    expect((await ran).stopped).toBe(true);
    await made.whenIdle();
    expect(made.stopExample()).toBe(false);
  });
});

/**
 * The three files of the engine's build, as a stand-in for the build has them: what was asked
 * for, and what each asking comes to (its bytes, or the failure a test names).
 */
function files(fail: Record<string, Error> = {}): {
  asked: string[];
  /** The way to the files an engine is given. */
  way: EngineFiles;
  /** Have the window hold a file already, as one fetched in it earlier. */
  hold: (name: string) => void;
  /** Mend or break the fetching of a file from here on. */
  fail: Record<string, Error>;
} {
  const asked: string[] = [];
  const holding = new Set<string>();
  const bytesOf = (name: string) => new TextEncoder().encode(name);
  return {
    asked,
    fail,
    hold: (name) => holding.add(name),
    way: {
      fetch: (name) => {
        asked.push(name);
        const failure = fail[name];
        if (failure !== undefined) return Promise.reject(failure);
        return Promise.resolve(bytesOf(name));
      },
      held: (name) => (holding.has(name) ? bytesOf(name) : null),
    },
  };
}

/** What the worker says of the three files: each by its name, and whether the engine waits for it. */
const awaited = (help: boolean, data: boolean, readers: boolean) => ({
  type: "engineFiles",
  help: { name: "zeff-help.txt", waiting: help },
  data: { name: "zeff-data.bin", waiting: data },
  readers: { name: "zeff-readers.wasm", waiting: readers },
});

/** Answer the worker's last message as the engine does when it takes a file. */
const taken = (worker: Stand) =>
  worker.answer({ type: "supplied", which: worker.last["which"], name: "taken" });

/**
 * An engine with the files of its build to fetch, started with a project open: its worker is
 * without the three, as an engine is when it has just been sent.
 */
async function supplied(fail: Record<string, Error> = {}) {
  const build = files(fail);
  const workers: Stand[] = [];
  const made = new Engine(() => {
    const worker = new Stand();
    workers.push(worker);
    return worker;
  }, build.way);
  const start = made.start();
  const worker = workers[0]!;
  worker.say({ type: "ready", version: "0.11.0" });
  await settle();
  worker.answer(awaited(true, true, true));
  await start;
  const open = made.open("demo");
  await settle();
  worker.answer({ type: "opened", name: "demo" });
  await open;
  return { engine: made, worker, workers, build };
}

const done = (more: Record<string, unknown> = {}) => ({
  type: "done",
  exit_code: 0,
  stdout: "one\n",
  stderr: "",
  statements: [one],
  frames: [],
  written: [],
  ...more,
});

describe("the three files of the engine's build", () => {
  it("is ready without its help pages and its sample datasets, and fetches nothing", async () => {
    const build = files();
    const workers: Stand[] = [];
    const made = new Engine(() => {
      const worker = new Stand();
      workers.push(worker);
      return worker;
    }, build.way);
    // Before its worker has started it is without nothing that is known of, and brings nothing.
    expect(made.without("help")).toBe(false);
    expect(await made.bring("help")).toBe(false);
    let ready = false;
    const start = made.start().then((version) => {
      ready = true;
      return version;
    });
    const worker = workers[0]!;
    worker.say({ type: "ready", version: "0.11.0" });
    await settle();
    // The engine is asked which files it is without, and is not ready until it has said.
    expect(worker.last).toMatchObject({ type: "engineFiles" });
    expect(ready).toBe(false);
    worker.answer(awaited(true, true, true));
    expect(await start).toBe("0.11.0");
    expect(build.asked).toEqual([]);
    expect(worker.sent.map((one) => one["type"])).toEqual(["engineFiles"]);
    expect((["help", "data", "readers"] as const).map((which) => made.without(which))).toEqual([
      true,
      true,
      true,
    ]);
  });

  it("fetches nothing for an engine that waits for nothing", async () => {
    const build = files();
    const workers: Stand[] = [];
    const made = new Engine(() => {
      const worker = new Stand();
      workers.push(worker);
      return worker;
    }, build.way);
    const start = made.start();
    workers[0]!.say({ type: "ready", version: "0.11.0" });
    await settle();
    workers[0]!.answer(awaited(false, false, false));
    await start;
    expect(build.asked).toEqual([]);
    expect(workers[0]!.sent.map((one) => one["type"])).toEqual(["engineFiles"]);
    expect(made.without("help")).toBe(false);
    // What the engine has is brought without a word to the worker.
    expect(await made.bring("help")).toBe(true);
    expect(workers[0]!.sent).toHaveLength(1);
  });

  it("brings a file once: asked for before, while it comes and after it came", async () => {
    const { engine: made, worker, build } = await supplied();
    const came: string[] = [];
    made.onfile = (which) => came.push(which);
    // Before: a page asked for is the engine's as it stands, and nothing is fetched for it.
    const before = made.help("reg");
    await settle();
    expect(worker.last).toMatchObject({ type: "help", name: "reg" });
    worker.answer({ type: "help", record: RECORDS.waiting, message: "" });
    expect((await before).record).toEqual(RECORDS.waiting);
    expect(build.asked).toEqual([]);
    // While it comes: two askings wait for the one fetching, and the file is given once.
    const first = made.bring("help");
    const second = made.bring("help");
    await settle();
    expect(build.asked).toEqual(["zeff-help.txt"]);
    expect(worker.last).toMatchObject({ type: "supply", which: "help" });
    expect(new TextDecoder().decode(worker.last["bytes"] as Uint8Array)).toBe("zeff-help.txt");
    // Its bytes are passed to the worker, not copied.
    expect(worker.transfers.at(-1)).toEqual([(worker.last["bytes"] as Uint8Array).buffer]);
    expect(made.without("help")).toBe(true);
    expect(came).toEqual([]);
    taken(worker);
    expect(await first).toBe(true);
    expect(await second).toBe(true);
    expect(came).toEqual(["help"]);
    expect(made.without("help")).toBe(false);
    // After: nothing more is fetched or given.
    const sent = worker.sent.length;
    expect(await made.bring("help")).toBe(true);
    expect(build.asked).toEqual(["zeff-help.txt"]);
    expect(worker.sent).toHaveLength(sent);
    expect(came).toEqual(["help"]);
    // The datasets are another file, fetched for themselves.
    const data = made.bring("data");
    await settle();
    expect(build.asked).toEqual(["zeff-help.txt", "zeff-data.bin"]);
    taken(worker);
    expect(await data).toBe(true);
    expect(came).toEqual(["help", "data"]);
  });

  it("waits for a worker that is starting before it brings a file", async () => {
    const build = files();
    const workers: Stand[] = [];
    const made = new Engine(() => {
      const worker = new Stand();
      workers.push(worker);
      return worker;
    }, build.way);
    const start = made.start();
    const brought = made.bring("data");
    await settle();
    expect(build.asked).toEqual([]);
    workers[0]!.say({ type: "ready", version: "0.11.0" });
    await settle();
    workers[0]!.answer(awaited(true, true, true));
    await start;
    await settle();
    expect(build.asked).toEqual(["zeff-data.bin"]);
    expect(workers[0]!.last).toMatchObject({ type: "supply", which: "data" });
    taken(workers[0]!);
    expect(await brought).toBe(true);
  });

  it("leaves the worker as it is where a file does not come, and fetches again when asked again", async () => {
    const lost = new Error("zeff-help.txt: nothing answered");
    const { engine: made, worker, build } = await supplied({ "zeff-help.txt": lost });
    // The failure is the fetching's own, so that the page can say why in plain words.
    await expect(made.bring("help")).rejects.toBe(lost);
    expect(worker.ended).toBe(false);
    expect(made.without("help")).toBe(true);
    expect(worker.sent.filter((one) => one["type"] === "supply")).toHaveLength(0);
    // The network is back: the next asking fetches again.
    delete build.fail["zeff-help.txt"];
    const again = made.bring("help");
    await settle();
    expect(build.asked).toEqual(["zeff-help.txt", "zeff-help.txt"]);
    taken(worker);
    expect(await again).toBe(true);
  });

  it("gives a worker what the window holds already before it is ready, fetching nothing", async () => {
    const build = files();
    build.hold("zeff-help.txt");
    build.hold("zeff-data.bin");
    // The readers are never taken from what a window holds.
    build.hold("zeff-readers.wasm");
    const workers: Stand[] = [];
    const made = new Engine(() => {
      const worker = new Stand();
      workers.push(worker);
      return worker;
    }, build.way);
    let ready = false;
    const start = made.start().then(() => (ready = true));
    const worker = workers[0]!;
    worker.say({ type: "ready", version: "0.11.0" });
    await settle();
    worker.answer(awaited(true, true, true));
    await settle();
    expect(worker.last).toMatchObject({ type: "supply", which: "help" });
    taken(worker);
    await settle();
    expect(worker.last).toMatchObject({ type: "supply", which: "data" });
    expect(ready).toBe(false);
    taken(worker);
    await start;
    expect(build.asked).toEqual([]);
    expect(worker.sent.map((one) => one["type"])).toEqual(["engineFiles", "supply", "supply"]);
    expect((["help", "data", "readers"] as const).map((which) => made.without(which))).toEqual([
      false,
      false,
      true,
    ]);
  });

  it("ends the worker where the engine refuses a file the window holds, in the engine's words", async () => {
    const build = files();
    build.hold("zeff-help.txt");
    const workers: Stand[] = [];
    const made = new Engine(() => {
      const worker = new Stand();
      workers.push(worker);
      return worker;
    }, build.way);
    const start = made.start();
    workers[0]!.say({ type: "ready", version: "0.11.0" });
    await settle();
    workers[0]!.answer(awaited(true, false, false));
    await settle();
    workers[0]!.answer({ type: "error", message: "the help file is of another build of Zeff" });
    await expect(start).rejects.toThrow("the help file is of another build of Zeff");
    expect(workers[0]!.ended).toBe(true);
  });

  it("reads from a script's text which files it wants", () => {
    expect(wantedBy("print(1 + 1)\n")).toEqual([]);
    expect(wantedBy("let d = dataset(wages)\n")).toEqual(["data"]);
    expect(wantedBy("print(dataset (wages).n_rows())\nhelp(reg)\n")).toEqual(["data", "help"]);
    expect(wantedBy("help(reg)")).toEqual(["help"]);
    // Another name that ends so, and a method of that name, ask for nothing.
    expect(wantedBy("my_dataset(1)\nmyhelp(2)\nd.help(3)\nd.dataset(4)\n")).toEqual([]);
    expect(wantedBy("let dataset = 1\nlet help = 2\n")).toEqual([]);
  });

  it("fetches what a script's text names before the run, which is made once", async () => {
    const { engine: made, worker, build } = await supplied();
    const told: [string[], string][] = [];
    made.onfetching = (wanted, state) => told.push([wanted, state]);
    const ran = made.run("scripts/main.zeff", "print(dataset(wages).n_rows())\nhelp(reg)\n");
    await settle();
    // Both are fetched, and the run is not asked of the worker until the engine has them.
    expect(build.asked).toEqual(["zeff-data.bin", "zeff-help.txt"]);
    expect(told).toEqual([[["data", "help"], "coming"]]);
    expect(made.running).toBe(true);
    // The two are given side by side: each is answered by its own number.
    const supplies = worker.sent.filter((one) => one["type"] === "supply");
    expect(supplies.map((one) => one["which"])).toEqual(["data", "help"]);
    for (const one of supplies) {
      worker.say({ type: "supplied", which: one["which"], name: "taken", id: one["id"] });
    }
    await settle();
    expect(told).toEqual([
      [["data", "help"], "coming"],
      [["data", "help"], "came"],
    ]);
    expect(worker.last).toMatchObject({ type: "run" });
    worker.answer(done());
    expect((await ran).exitCode).toBe(0);
    expect(worker.sent.filter((one) => one["type"] === "run")).toHaveLength(1);
    // The next such run finds them there, and waits for nothing.
    const next = made.run("scripts/main.zeff", "print(dataset(wages).n_rows())\n");
    await settle();
    expect(worker.last).toMatchObject({ type: "run" });
    worker.answer(done());
    await next;
    expect(build.asked).toHaveLength(2);
    expect(told).toHaveLength(2);
  });

  it("fetches the readers a workbook's preview wants, says so, and asks for it again", async () => {
    // Release 0.5, step 20.
    const { engine: made, worker, build } = await supplied();
    let waits = 0;
    const call = 'import("data/pay.xlsx")';
    const ask = () =>
      made.importPreview("scripts/main.zeff", call, 8, "data/pay.xlsx", () => waits++);
    const none = { type: "preview", ok: false, total: 0, variables: [], rows: [], sheets: [] };
    const stopped = { ...none, said: "error[Z0723]: not yet\n", readers: true };
    const read = { ...none, ok: true, said: "note: read\n", sheets: ["kinds", "Wave 2"] };
    const first = ask();
    await settle();
    expect(worker.last).toMatchObject({ type: "importPreview", call, look: "data/pay.xlsx" });
    expect([build.asked, waits]).toEqual([[], 0]);
    worker.answer(stopped);
    await settle();
    expect([build.asked, waits]).toEqual([["zeff-readers.wasm"], 1]);
    taken(worker);
    await settle();
    expect(worker.last).toMatchObject({ type: "importPreview", call, look: "data/pay.xlsx" });
    worker.answer(read);
    expect(await first).toEqual({
      ok: true,
      total: 0,
      variables: [],
      rows: [],
      said: "note: read\n",
      sheets: ["kinds", "Wave 2"],
    });
    // The next one finds them there.
    const next = ask();
    await settle();
    worker.answer(read);
    await next;
    expect([build.asked.length, waits]).toEqual([1, 1]);
  });

  it("makes a run again, once, when it stopped for want of a file its text did not name", async () => {
    const { engine: made, worker, build } = await supplied();
    const told: [string[], string][] = [];
    made.onfetching = (wanted, state) => told.push([wanted, state]);
    const heard: RunEvent[] = [];
    // A function of the project's own that uses a sample dataset.
    const text = "use functions::wages\nmine()\n";
    const ran = made.run("scripts/main.zeff", text, (event) => heard.push(event));
    await settle();
    const first = worker.last;
    // The run is asked for at once: it does not wait for a file it may not want.
    expect(first).toMatchObject({ type: "run" });
    expect(build.asked).toEqual([]);
    worker.say({ type: "ranges", statements: [{ line: 1, end: 1, kind: "statement" }] });
    worker.say({ type: "output", stdout: "", stderr: "error[Z0721]: not yet\n" });
    worker.answer(
      done({ exit_code: 1, stdout: "", stderr: "error[Z0721]: not yet\n", data: true }),
    );
    await settle();
    expect(build.asked).toEqual(["zeff-data.bin"]);
    expect(worker.last).toMatchObject({ type: "supply", which: "data" });
    expect(made.running).toBe(true);
    expect(told).toEqual([[["data"], "coming"]]);
    taken(worker);
    await settle();
    expect(told).toEqual([
      [["data"], "coming"],
      [["data"], "came"],
    ]);
    expect(worker.last).toMatchObject({ type: "run", script: first["script"], text });
    worker.say({ type: "ranges", statements: [{ line: 1, end: 1, kind: "statement" }] });
    worker.say({ type: "output", stdout: "one\n", stderr: "" });
    // The same run then prints a help page short: the help file is fetched, and it is made
    // a third time; a file it has had fetched once is not fetched for it again.
    worker.answer(done({ help: true, data: true }));
    await settle();
    expect(build.asked).toEqual(["zeff-data.bin", "zeff-help.txt"]);
    taken(worker);
    await settle();
    expect(worker.last).toMatchObject({ type: "run" });
    worker.answer(done({ help: true }));
    const outcome = await ran;
    expect(outcome.exitCode).toBe(0);
    expect(outcome.stdout).toBe("one\n");
    expect(heard.map((event) => event.type)).toEqual(["ranges", "output", "ranges", "output"]);
    expect(worker.sent.filter((one) => one["type"] === "run")).toHaveLength(3);
    expect(made.running).toBe(false);
  });

  it("makes the run all the same where the datasets do not come, lets it end as the engine stops it, and says why", async () => {
    const lost = new Error("zeff-data.bin: nothing answered");
    const { engine: made, worker, build } = await supplied({ "zeff-data.bin": lost });
    const told: [string[], string, unknown][] = [];
    made.onfetching = (wanted, state, why) => told.push([wanted, state, why]);
    const ran = made.run("scripts/main.zeff", "dataset(wages)\n");
    await settle();
    expect(worker.last).toMatchObject({ type: "run" });
    worker.answer(done({ exit_code: 1, stderr: "error[Z0721]: not yet\n", data: true }));
    const outcome = await ran;
    expect(outcome.exitCode).toBe(1);
    expect(outcome.stderr).toBe("error[Z0721]: not yet\n");
    // Fetched for once in the run, which is made once.
    expect(worker.sent.filter((one) => one["type"] === "run")).toHaveLength(1);
    expect(build.asked).toEqual(["zeff-data.bin"]);
    expect(told).toEqual([
      [["data"], "coming", undefined],
      [["data"], "failed", lost],
    ]);
    // The next run asks again.
    delete build.fail["zeff-data.bin"];
    const next = made.run("scripts/main.zeff", "dataset(wages)\n");
    await settle();
    expect(build.asked).toEqual(["zeff-data.bin", "zeff-data.bin"]);
    taken(worker);
    await settle();
    worker.answer(done());
    expect((await next).exitCode).toBe(0);
  });

  it("fetches what an example of Help names before it is run, and runs it again once where it stopped for a file all the same", async () => {
    const { engine: made, worker, build } = await supplied();
    const named = made.example("print(dataset(wages).n_rows())\n");
    await settle();
    expect(build.asked).toEqual(["zeff-data.bin"]);
    expect(worker.last).toMatchObject({ type: "supply", which: "data" });
    taken(worker);
    await settle();
    expect(worker.last).toMatchObject({ type: "example" });
    const ended = {
      type: "exampleDone",
      exit_code: 0,
      stdout: "18412\n",
      stderr: "",
      statements: [],
      plots: [],
      stopped: null,
    };
    worker.answer(ended);
    expect((await named).stdout).toBe("18412\n");
    expect(worker.sent.filter((one) => one["type"] === "example")).toHaveLength(1);
    // One that prints a page short, which its text did not say: fetched for, and run again.
    const short = made.example("show()\n");
    await settle();
    expect(worker.last).toMatchObject({ type: "example" });
    worker.answer({ ...ended, help: true });
    await settle();
    expect(build.asked).toEqual(["zeff-data.bin", "zeff-help.txt"]);
    taken(worker);
    await settle();
    expect(worker.last).toMatchObject({ type: "example" });
    worker.answer(ended);
    await short;
    expect(worker.sent.filter((one) => one["type"] === "example")).toHaveLength(3);
  });

  it("fetches the readers when a file put into the project wants them, once", async () => {
    const { engine: made, worker, build } = await supplied();
    const told: unknown[][] = [];
    made.onfetching = (...said) => told.push(said);
    const put = made.put("data/firms.parquet", new Uint8Array([1]));
    await settle();
    worker.answer({ type: "filed", path: "data/firms.parquet", readers: true });
    await put;
    await settle();
    expect(build.asked).toEqual(["zeff-readers.wasm"]);
    expect(worker.last).toMatchObject({ type: "supply", which: "readers" });
    const supply = worker.last;
    // A second such file while the readers come asks for nothing more.
    const more = made.put("data/more.parquet", new Uint8Array([2]));
    await settle();
    worker.answer({ type: "filed", path: "data/more.parquet", readers: true });
    await more;
    await settle();
    expect(build.asked).toHaveLength(1);
    // A run asked for meanwhile waits for the readers, so that it is made once.
    const ran = made.run("scripts/main.zeff", "print(1)\n");
    await settle();
    expect(worker.sent.filter((one) => one["type"] === "run")).toHaveLength(0);
    // The run says that it waits for them; the file that began the fetching has said so
    // once, for itself, and the second file said nothing.
    expect(told).toEqual([
      [["readers"], "coming", undefined, "file"],
      [["readers"], "coming"],
    ]);
    worker.say({ type: "supplied", which: "readers", name: "taken", id: supply["id"] });
    await settle();
    expect(told.slice(2)).toEqual([
      [["readers"], "came", undefined, "file"],
      [["readers"], "came"],
    ]);
    expect(worker.last).toMatchObject({ type: "run" });
    worker.answer(done());
    expect((await ran).exitCode).toBe(0);
    // A file that wants nothing fetches nothing.
    const plain = made.put("data/pay.csv", new Uint8Array([3]));
    await settle();
    worker.answer({ type: "filed", path: "data/pay.csv" });
    await plain;
    expect(build.asked).toHaveLength(1);
  });

  it("makes a run again, once, when it stopped for want of the readers", async () => {
    const { engine: made, worker, build } = await supplied();
    const heard: RunEvent[] = [];
    const ran = made.run("scripts/main.zeff", "import()\n", (event) => heard.push(event));
    await settle();
    const first = worker.last;
    expect(first).toMatchObject({ type: "run" });
    worker.say({ type: "ranges", statements: [{ line: 1, end: 1, kind: "statement" }] });
    worker.say({ type: "output", stdout: "", stderr: "error[Z0723]: not yet\n" });
    worker.answer(
      done({ exit_code: 1, stdout: "", stderr: "error[Z0723]: not yet\n", readers: true }),
    );
    await settle();
    // The readers are fetched and given, and the run is not over.
    expect(build.asked.at(-1)).toBe("zeff-readers.wasm");
    expect(worker.last).toMatchObject({ type: "supply", which: "readers" });
    expect(made.running).toBe(true);
    taken(worker);
    await settle();
    // The same run is asked for again, and heard again from its first event.
    expect(worker.last).toMatchObject({
      type: "run",
      script: first["script"],
      text: first["text"],
    });
    expect(worker.last["id"]).not.toBe(first["id"]);
    worker.say({ type: "ranges", statements: [{ line: 1, end: 1, kind: "statement" }] });
    worker.say({ type: "output", stdout: "one\n", stderr: "" });
    worker.answer(done());
    const outcome = await ran;
    expect(outcome.exitCode).toBe(0);
    expect(outcome.stdout).toBe("one\n");
    expect(heard.map((event) => event.type)).toEqual(["ranges", "output", "ranges", "output"]);
    expect(made.running).toBe(false);
    // The next run that says the same is not made again: the readers are there.
    const next = made.run("scripts/main.zeff", "import()\n");
    await settle();
    worker.answer(done({ exit_code: 1, readers: true }));
    expect((await next).exitCode).toBe(1);
    expect(worker.sent.filter((one) => one["type"] === "supply")).toHaveLength(1);
  });

  it("ends the run as it stopped where the readers do not come, and asks again at the next", async () => {
    const {
      engine: made,
      worker,
      build,
    } = await supplied({
      "zeff-readers.wasm": new Error("nothing answered"),
    });
    const stopped = done({ exit_code: 1, stderr: "error[Z0723]: not yet\n", readers: true });
    const ran = made.run("scripts/main.zeff", "import()\n");
    await settle();
    worker.answer(stopped);
    const outcome = await ran;
    expect(outcome.exitCode).toBe(1);
    expect(outcome.stderr).toBe("error[Z0723]: not yet\n");
    expect(worker.sent.filter((one) => one["type"] === "run")).toHaveLength(1);
    expect(build.asked.filter((name) => name === "zeff-readers.wasm")).toHaveLength(1);
    // The next run asks for the readers again.
    const next = made.run("scripts/main.zeff", "import()\n");
    await settle();
    worker.answer(stopped);
    await next;
    expect(build.asked.filter((name) => name === "zeff-readers.wasm")).toHaveLength(2);
  });

  it("does not make a run again in a worker that was ended while the readers came", async () => {
    let arrive: (bytes: Uint8Array) => void = () => {};
    const workers: Stand[] = [];
    const made = new Engine(
      () => {
        const worker = new Stand();
        workers.push(worker);
        return worker;
      },
      {
        fetch: (name) =>
          name === "zeff-readers.wasm"
            ? new Promise<Uint8Array>((resolve) => (arrive = resolve))
            : Promise.resolve(new Uint8Array([1])),
        held: () => null,
      },
    );
    const start = made.start();
    const worker = workers[0]!;
    worker.say({ type: "ready", version: "0.11.0" });
    await settle();
    worker.answer(awaited(false, false, true));
    await start;
    const open = made.open("demo");
    await settle();
    worker.answer({ type: "opened", name: "demo" });
    await open;
    const ran = made.run("scripts/main.zeff", "import()\n");
    await settle();
    worker.answer(done({ exit_code: 1, readers: true }));
    await settle();
    made.stop();
    expect((await ran).stopped).toBe(true);
    const sent = worker.sent.length;
    arrive(new Uint8Array([2]));
    await settle();
    expect(worker.sent).toHaveLength(sent);
    expect(made.running).toBe(false);
  });

  it("asks nothing of the files where it was given no way to them", async () => {
    const { engine: made, worker } = await opened();
    expect(worker.sent.map((one) => one["type"])).toEqual(["open"]);
    const ran = made.run("scripts/main.zeff", "import()\n");
    await settle();
    worker.answer(done({ exit_code: 1, readers: true }));
    expect((await ran).exitCode).toBe(1);
    expect(worker.sent.filter((one) => one["type"] === "run")).toHaveLength(1);
  });
});

describe("a replication package verified", () => {
  // Release 0.5, step 31 (open decision #117).
  const REPORT = {
    verdict: "identical",
    exit_code: 0,
    pinned: "0.11.0",
    engine: "0.11.0",
    scripts: [],
    unrecorded: [],
    external_steps: 0,
    without_words: false,
  };
  const answered = (more: Record<string, unknown> = {}) => ({
    type: "verified",
    ok: true,
    verdict: "identical",
    exit_code: 0,
    text: "identical\n",
    report: REPORT,
    ...more,
  });

  it("is asked of the worker by its name and its author's runs, and answered with the verdict", async () => {
    const { engine: made, worker } = await opened();
    const verified = made.verify("panel.zip", ["2026-12-31T20-30-08"]);
    await settle();
    expect(worker.last).toMatchObject({
      type: "verify",
      shown: "panel.zip",
      runs: ["2026-12-31T20-30-08"],
    });
    worker.answer(answered());
    expect(await verified).toEqual({
      ok: true,
      verdict: "identical",
      exit_code: 0,
      text: "identical\n",
      report: REPORT,
    });
  });

  it("that cannot be verified is answered with why, and with both engines where it pins another", async () => {
    const { engine: made, worker } = await opened();
    const pinned = made.verify("old.zip", []);
    await settle();
    worker.answer({
      type: "verified",
      ok: false,
      message: "`old.zip` is pinned to Zeff 0.10.0, and this is Zeff 0.11.0.",
      pinned: "0.10.0",
      engine: "0.11.0",
    });
    expect(await pinned).toEqual({
      ok: false,
      message: "`old.zip` is pinned to Zeff 0.10.0, and this is Zeff 0.11.0.",
      pinned: "0.10.0",
      engine: "0.11.0",
    });
    const none = made.verify("none.zip", []);
    await settle();
    worker.answer({ type: "verified", ok: false, message: "it holds no record" });
    expect(await none).toEqual({ ok: false, message: "it holds no record" });
  });

  it("is verified again once a file of the engine's build that a script wanted has come", async () => {
    const { engine: made, worker, build } = await supplied();
    const verified = made.verify("panel.zip", ["a"]);
    await settle();
    worker.answer(answered({ verdict: "differs", exit_code: 1, text: "differs\n", data: true }));
    await settle();
    // The sample datasets are fetched and given, and the package is asked of again.
    expect(build.asked).toEqual(["zeff-data.bin"]);
    expect(worker.last).toMatchObject({ type: "supply", which: "data" });
    taken(worker);
    await settle();
    expect(worker.last).toMatchObject({ type: "verify", shown: "panel.zip", runs: ["a"] });
    worker.answer(answered());
    expect((await verified).ok && (await verified)).toMatchObject({ verdict: "identical" });
    expect(worker.sent.filter((one) => one["type"] === "verify")).toHaveLength(2);
  });

  it("has no verdict where that file does not come: the answer says what is missing", async () => {
    const { engine: made, worker } = await supplied({
      "zeff-readers.wasm": new Error("no network"),
    });
    const verified = made.verify("panel.zip", ["a"]);
    await settle();
    worker.answer(answered({ verdict: "differs", exit_code: 1, text: "differs\n", readers: true }));
    expect(await verified).toEqual({
      ok: false,
      message:
        "The package was not verified: a script of it needs the engine's readers of data files, which could not be fetched. Try again with the network there.",
    });
    expect(worker.sent.filter((one) => one["type"] === "verify")).toHaveLength(1);
  });
});
