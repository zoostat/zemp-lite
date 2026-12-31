import { describe, expect, it } from "vitest";
import type { Outcome } from "../engine/messages";
import type { Kept } from "../theme/theme";
import { MemoryFolder } from "./folder";
import { Projects } from "./projects";
import { NOT_BEGUN, Session, type Runs } from "./session";

const nothing: Kept = { getItem: () => null, setItem: () => undefined };
const done: Outcome = {
  exitCode: 0,
  stdout: "",
  stderr: "",
  statements: [],
  frames: [],
  written: [],
  stopped: false,
};

/** A stand-in for the engine that writes down what it was asked. */
function engine(): Runs & { asked: string[]; project: string | null } {
  const asked: string[] = [];
  return {
    asked,
    project: null,
    open(name) {
      this.project = name;
      asked.push(`open ${name}`);
      return Promise.resolve();
    },
    put(path, bytes) {
      asked.push(`put ${path} (${bytes.byteLength})`);
      return Promise.resolve();
    },
    remove(path) {
      asked.push(`remove ${path}`);
      return Promise.resolve(true);
    },
    run(script, text, _listener, _width, only, _aside, _record, fresh) {
      asked.push(
        `run ${script}: ${text.trim()}${only === undefined ? "" : ` (only ${only.join(", ")})`}${fresh === true ? " (fresh)" : ""}`,
      );
      return Promise.resolve(done);
    },
    standing(script, text, width) {
      asked.push(`standing ${script} (${text.length}) at ${width}`);
      return Promise.resolve({ checked: true, run: null, statements: [] });
    },
    check(script) {
      asked.push(`check ${script}`);
      return Promise.resolve({
        exitCode: 0,
        said: `checked ${script}: no problems\n`,
        found: "",
        summary: `checked ${script}: no problems`,
        findings: [],
        ranges: [],
      });
    },
    dependencies(script) {
      asked.push(`dependencies ${script}`);
      return Promise.resolve([]);
    },
    runs() {
      asked.push("runs");
      return Promise.resolve({ text: "", list: { runs: [] }, more: [] });
    },
    lastOutput(script, kept) {
      asked.push(`last output ${script} (${kept === null ? "nothing kept" : kept.length})`);
      return Promise.resolve({ last: null, began: {}, script_text: null });
    },
    runShown(run) {
      asked.push(`run shown ${run}`);
      return Promise.resolve({ ok: false, message: "no such run" });
    },
    runsCompared(first, second) {
      asked.push(`runs compared ${first} ${second}`);
      return Promise.resolve({ ok: false, message: "no such run" });
    },
    verify(shown, authors) {
      asked.push(`verify ${shown} ${authors.join(",")}`);
      return Promise.resolve({ ok: false, message: "no package" });
    },
  };
}

async function session() {
  const projects = new Projects(new MemoryFolder(), nothing);
  await projects.create("demo");
  const project = (await projects.open("demo"))!;
  const runs = engine();
  return { project, runs, session: new Session(project, runs) };
}

describe("a session asked whether results still stand (release 0.5, step 27)", () => {
  it("does not ask an engine that has not been given the project, and hands it no file for it", async () => {
    const { runs, session: made } = await session();
    expect(await made.standing("scripts/main.zeff", "print(1)\n", 96)).toBeNull();
    expect(runs.asked).toEqual([]);
    // Nor one that was given the records and the scripts alone, for the runs to be listed.
    await made.runs();
    expect(await made.standing("scripts/main.zeff", "print(1)\n", 96)).toBeNull();
    expect(runs.asked.some((one) => one.startsWith("standing"))).toBe(false);
  });

  it("asks one that has it, first given what changed since, at the width of the run", async () => {
    const { project, runs, session: made } = await session();
    await made.run("scripts/main.zeff", "print(1)\n");
    runs.asked.length = 0;
    await project.writeText("scripts/lib.zeff", "let k = 2\n");
    made.changed("scripts/lib.zeff");
    const told = await made.standing("scripts/main.zeff", "print(2)\n", 96);
    expect(told).toEqual({ checked: true, run: null, statements: [] });
    expect(runs.asked).toEqual([
      "put scripts/lib.zeff (10)",
      "standing scripts/main.zeff (9) at 96",
    ]);
    // After the worker was ended and started again the engine holds nothing: not asked.
    runs.project = null;
    expect(await made.standing("scripts/main.zeff", "print(2)\n", 96)).toBeNull();
  });

  it("counts each change of the project's files, and tells the window of each", async () => {
    const projects = new Projects(new MemoryFolder(), nothing);
    await projects.create("demo");
    const project = (await projects.open("demo"))!;
    let told = 0;
    const made = new Session(project, engine(), () => (told += 1));
    expect(made.version).toBe(0);
    made.changed("data/a.csv");
    made.gone("data/b.csv");
    made.removed();
    expect(made.version).toBe(3);
    expect(told).toBe(3);
  });

  it("keeps a file noted that changed while the files were being given, and gives them one asking at a time", async () => {
    const { project, runs, session: made } = await session();
    await made.run("scripts/main.zeff", "print(1)\n");
    runs.asked.length = 0;
    await project.writeText("data/a.csv", "x\n1\n");
    await project.writeText("data/b.csv", "x\n2\n");
    made.changed("data/a.csv");
    // While the first file is being given, the second changes, and the first changes again.
    const put = runs.put.bind(runs);
    let once = true;
    runs.put = async (path, bytes) => {
      await put(path, bytes);
      if (once) {
        once = false;
        made.changed("data/b.csv");
        made.changed("data/a.csv");
      }
    };
    // Two askings at once: the second waits for the first, and gives what it left.
    await Promise.all([made.sync(), made.sync()]);
    expect(runs.asked).toEqual(["put data/a.csv (4)", "put data/b.csv (4)", "put data/a.csv (4)"]);
    runs.asked.length = 0;
    await made.sync();
    expect(runs.asked).toEqual([]);
  });

  it("asks for a fresh run where the reader does", async () => {
    const { runs, session: made } = await session();
    await made.run(
      "scripts/main.zeff",
      "1\n",
      undefined,
      0,
      undefined,
      undefined,
      false,
      true,
      true,
    );
    expect(runs.asked.at(-1)).toBe("run scripts/main.zeff: 1 (fresh)");
    await made.run("scripts/main.zeff", "1\n");
    expect(runs.asked.at(-1)).toBe("run scripts/main.zeff: 1");
  });
});

describe("a session", () => {
  it("gives the engine every file of the project before the first run", async () => {
    const { runs, session: made } = await session();
    await made.run("scripts/main.zeff", "print(1)\n");
    expect(runs.asked).toEqual([
      "open demo",
      "put scripts/main.zeff (8)",
      "put zeff.toml (177)",
      "run scripts/main.zeff: print(1)",
    ]);
  });

  it("gives only the files changed since, before the runs after it", async () => {
    const { project, runs, session: made } = await session();
    await made.run("scripts/main.zeff", "1\n");
    runs.asked.length = 0;
    await made.run("scripts/main.zeff", "2\n");
    expect(runs.asked).toEqual(["run scripts/main.zeff: 2"]);
    runs.asked.length = 0;
    await project.addData("pay.csv", new TextEncoder().encode("id\n1\n"));
    made.changed("data/pay.csv");
    await made.run("scripts/main.zeff", "3\n");
    expect(runs.asked).toEqual(["put data/pay.csv (5)", "run scripts/main.zeff: 3"]);
  });

  it("has the engine forget what is gone from the project, before what was changed is given, and keeps its project", async () => {
    const { project, runs, session: made } = await session();
    await made.run("scripts/main.zeff", "1\n");
    // A file renamed: gone under one path, changed under the other.
    await project.addData("pay.csv", new TextEncoder().encode("id\n1\n"));
    made.changed("data/pay.csv");
    await made.run("scripts/main.zeff", "1\n");
    await project.move("data/pay.csv", "data/wages.csv");
    made.gone("data/pay.csv");
    made.changed("data/wages.csv");
    runs.asked.length = 0;
    await made.run("scripts/main.zeff", "2\n");
    expect(runs.asked).toEqual([
      "remove data/pay.csv",
      "put data/wages.csv (5)",
      "run scripts/main.zeff: 2",
    ]);
    // Told once: the next run has nothing to bring in step.
    runs.asked.length = 0;
    await made.run("scripts/main.zeff", "3\n");
    expect(runs.asked).toEqual(["run scripts/main.zeff: 3"]);
    // A file changed and then gone, or lying in a folder that is gone, is not given again.
    made.changed("data/wages.csv");
    made.changed("data/old/a.csv");
    made.gone("data/wages.csv");
    made.gone("data/old");
    await made.check("scripts/main.zeff", "3\n");
    expect(runs.asked.slice(1)).toEqual([
      "remove data/wages.csv",
      "remove data/old",
      "check scripts/main.zeff",
    ]);
  });

  it("fills the engine afresh when it is asked to, and after the worker was ended", async () => {
    const { project, runs, session: made } = await session();
    await made.run("scripts/main.zeff", "1\n");
    await project.writeText("scripts/extra.zeff", "2\n");
    await project.remove("scripts/extra.zeff");
    made.removed();
    runs.asked.length = 0;
    await made.run("scripts/main.zeff", "1\n");
    expect(runs.asked[0]).toBe("open demo");
    // The worker ended (a run stopped, or the engine failed): it holds no project.
    runs.project = null;
    runs.asked.length = 0;
    await made.run("scripts/main.zeff", "1\n");
    expect(runs.asked.slice(0, 2)).toEqual(["open demo", "put scripts/main.zeff (8)"]);
  });

  it("brings the engine in step with the project before a check, a graph or a run of chosen statements", async () => {
    const { runs, session: made } = await session();
    await made.check("scripts/main.zeff", "1\n");
    expect(runs.asked.filter((one) => one.startsWith("open"))).toHaveLength(1);
    expect(runs.asked.at(-1)).toBe("check scripts/main.zeff");
    await made.dependencies("scripts/main.zeff", "1\n");
    await made.run("scripts/main.zeff", "1\n2\n", undefined, 0, [2]);
    // The project was given to the engine once, before the first of the three.
    expect(runs.asked.filter((one) => one.startsWith("open"))).toHaveLength(1);
    expect(runs.asked.slice(-2)).toEqual([
      "dependencies scripts/main.zeff",
      "run scripts/main.zeff: 1\n2 (only 2)",
    ]);
  });

  it("gives the engine the whole project before a package is verified", async () => {
    // Release 0.5, step 31: the engine runs every script of the package on the project's
    // files as they stand, the data among them.
    const { project, runs, session: made } = await session();
    await project.addData("pay.csv", new Uint8Array(12));
    expect(await made.verify("pay.zip", ["2026-12-31T14-03-22"])).toEqual({
      ok: false,
      message: "no package",
    });
    expect(runs.asked[0]).toBe("open demo");
    expect(runs.asked).toContain("put data/pay.csv (12)");
    expect(runs.asked.at(-1)).toBe("verify pay.zip 2026-12-31T14-03-22");
    // A file changed since is given before the next verifying, and nothing else is.
    runs.asked.length = 0;
    await project.write("data/pay.csv", new Uint8Array(13));
    made.changed("data/pay.csv");
    await made.verify("pay.zip", []);
    expect(runs.asked).toEqual(["put data/pay.csv (13)", "verify pay.zip "]);
  });

  it("gives the engine the records of runs and the scripts, and no other file, before the runs are listed, shown or compared", async () => {
    // Release 0.5, step 25: in a visit that has run nothing the engine holds no file yet,
    // and the records of earlier visits are files of the project. Step 26: a data file is
    // not given for it, so that the readers a Parquet file or a workbook wants are not
    // fetched by a project being opened.
    const { project, runs, session: made } = await session();
    await project.write(".zeff/runs/2026-12-31T14-03-22/run.json", new Uint8Array(7));
    await project.addData("pay.parquet", new Uint8Array(12));
    await made.runs();
    expect(runs.asked).toEqual([
      "open demo",
      "put .zeff/runs/2026-12-31T14-03-22/run.json (7)",
      "put scripts/main.zeff (8)",
      "runs",
    ]);
    await made.runShown("last");
    await made.runsCompared("a", "b");
    expect(runs.asked.slice(-2)).toEqual(["run shown last", "runs compared a b"]);
    await made.lastOutput("scripts/main.zeff", "print(1)\n");
    expect(runs.asked.at(-1)).toBe("last output scripts/main.zeff (9)");
    expect(runs.asked.filter((one) => one.startsWith("open"))).toHaveLength(1);
    // A script saved meanwhile is given before the next such question, and nothing else is.
    runs.asked.length = 0;
    await project.write("scripts/main.zeff", new TextEncoder().encode("print(22)\n"));
    made.changed("scripts/main.zeff");
    made.changed("data/pay.parquet");
    await made.lastOutput("scripts/main.zeff", null);
    expect(runs.asked).toEqual([
      "put scripts/main.zeff (10)",
      "last output scripts/main.zeff (nothing kept)",
    ]);
    // The first run gives the engine the whole project, the data file with it.
    runs.asked.length = 0;
    await made.run("scripts/main.zeff", "print(22)\n");
    expect(runs.asked).toEqual([
      "open demo",
      "put .zeff/runs/2026-12-31T14-03-22/run.json (7)",
      "put data/pay.parquet (12)",
      "put scripts/main.zeff (10)",
      "put zeff.toml (177)",
      "run scripts/main.zeff: print(22)",
    ]);
    // From there the engine has the project, and such a question brings it in step as a run does.
    runs.asked.length = 0;
    await project.addData("more.csv", new TextEncoder().encode("id\n1\n"));
    made.changed("data/more.csv");
    await made.runs();
    expect(runs.asked).toEqual(["put data/more.csv (5)", "runs"]);
  });

  it("does not begin a run that was stopped while the engine was brought in step, and asks at the last instant", async () => {
    const { runs, session: made } = await session();
    // Whether it was stopped is asked once the engine holds the project, and not before.
    let askedAfter: string[] = [];
    const outcome = await made.run("scripts/main.zeff", "1\n", undefined, 0, undefined, () => {
      askedAfter = [...runs.asked];
      return true;
    });
    expect(outcome).toBe(NOT_BEGUN);
    expect(outcome.stopped).toBe(true);
    expect(askedAfter.some((one) => one.startsWith("open"))).toBe(true);
    expect(runs.asked.some((one) => one.startsWith("run"))).toBe(false);
    // One that was not stopped runs, and the engine is not given the project again for it.
    const ran = await made.run("scripts/main.zeff", "1\n", undefined, 0, undefined, () => false);
    expect(ran.stopped).toBe(false);
    expect(runs.asked.at(-1)).toBe("run scripts/main.zeff: 1");
    expect(runs.asked.filter((one) => one.startsWith("open"))).toHaveLength(1);
  });
});
