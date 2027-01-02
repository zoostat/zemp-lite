# Past runs

Each run of a whole script leaves a record in its project: read it, see what the run printed, and compare the run with the one before.

## What a run leaves

A run of the whole script leaves a record in the project. The record says when the run began and how it ended, and names the engine. It lists the seeds, the warnings, and each file the run read and wrote, with the hash of the file. It lists each statement too, with the hash of its result. A run of one statement, or of a part of the script, leaves none.

## The list of runs

**Past runs**, in the list that **Projects ▾** opens at the top left, lists the runs of the project, the latest first. Among the commands it is `Past runs`. Each row gives when the run began, its script, how many statements ran, its warnings and errors, how long it took and the engine. An example project and a replication package come with the record of their author's runs, which are listed with yours.

![The window of Past runs over the script, in an example project. The latest two are the reader's own, the first of them chosen, and under them are the four runs of its author. Each row gives when the run began, its statements and warnings, how long it took and the engine. Under the rows stand Open its output, Its record and Compare with the run before.](past-runs)

## A run chosen

Press a row to choose its run, and then:

- **Its record** shows the record, as Zeff words it.
- **Open its output** shows what the run printed, under the statements that printed it. Zeff keeps what the last run of each script printed, so an earlier run has its record and not its output.
- **Compare with the run before** says what differs between the run and the run before it of the same script: the seeds, the files, the results and the warnings.

Nothing is run again, and nothing is changed. **Back to the runs** returns to the list.

## When a project is opened

A project opens with the last output of each script under its statements, as the record of that run has it. Nothing is run. Each output says when it ran, and the bar at the foot gives the day and the time of the run.

A statement you changed after that run is marked `edited, not run`, and each result that rests on it `stale`. A record has no picture of a plot and no frame for Data. Press **Run** to have them again.

## How long they stay

A project keeps the records of its last 200 runs. **Clear past runs**, in Settings, removes the records of every project and no file of yours. The record of an author's runs stays, since Verify compares with it. A project exported leaves its records out.
