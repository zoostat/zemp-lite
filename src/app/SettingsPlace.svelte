<script lang="ts">
  // The Settings place (release 0.4, step 15; open decision #300, points 1 and 3 to 9, as the
  // mockup kept outside the repositories draws it): a line at the top saying where the
  // settings are kept; at the left the groups, each a link to its part; at the right the
  // groups one under another, each row a name, what it does, and its control at the right.
  // Appearance (the theme, the code's size, a few lines of code shown at them); Editing
  // (brackets, after ⌘↵, a call's usage, when suggestions show, the run key); Keys; This
  // browser; About; and at the foot, in small print, where the settings are kept. A setting
  // with a quick control elsewhere says where under its words, and the two change together:
  // both read the same state. The interface's text size (step 16; #300, point 2) is in
  // Appearance too.
  import { tick } from "svelte";
  import Code from "../editor/Code.svelte";
  import type { Keeping } from "../project/keeping";
  import type { ProjectInfo, Projects } from "../project/projects";
  import { BAR_BUTTONS, asStarted, drawnBar, shownWords, type BarName } from "../theme/bars";
  import { bars, chooseBar, usualBars } from "../theme/bars.svelte";
  import { closing, switchClosing } from "../theme/brackets.svelte";
  import { CODE_SIZES } from "../theme/codesize";
  import { codeLarger, codeSize, codeSmaller } from "../theme/codesize.svelte";
  import { chooseEditing, editing } from "../theme/editing.svelte";
  import type { ThemeChoice } from "../theme/theme";
  import { chooseTheme, theme } from "../theme/theme.svelte";
  import type { TextSize } from "../theme/textsize";
  import { chooseTextSize, textSize } from "../theme/textsize.svelte";
  import { exportedWords, exportedZips } from "./export-all";
  import { isMac } from "./mac";
  import { fetchNotice } from "../paper/words/lists";
  import { keptWords as appWords, withoutTheApp } from "./offline";
  import { keptBytes, lookForNewer, offline } from "./offline.svelte";
  import {
    SPACE_WAIT,
    clearedWords,
    pastRunsWords,
    sizeOf,
    spaceWords,
    usedOf,
    type PastRuns,
  } from "./projects-list";
  import { MOST_BYTES, MOST_RUNS } from "../project/runs-kept";
  import { DAYS } from "../project/deleted";
  import { emptiedWords, settingsWords, type DeletedRoom } from "./deleted-words";
  import {
    clearAsked,
    clearedWords as versionsClearedWords,
    settingsWords as versionsWords,
    type VersionsRoom,
  } from "./versions-words";
  import { ENGINE, VERSION, shown } from "./version";
  import { newestBusy, newestWords } from "./newest";
  import { loadTheNewest, newest } from "./newest.svelte";
  import type { Workspace } from "./workspace-state.svelte";

  let {
    workspace,
    projects = null,
    lasting = true,
    keeping = "may-clear",
    none = false,
  }: {
    workspace: Workspace;
    projects?: Projects | null;
    lasting?: boolean;
    keeping?: Keeping;
    /**
     * Whether no project is open (release 0.4.1, step 20b): a problem is then not reported
     * from here, since the report is built of a project's script and its last run.
     */
    none?: boolean;
  } = $props();

  const mac = isMac();

  // The notice of the word lists Spelling uses (release 0.4, step 23), which their licence
  // asks to be kept with them: fetched when it is asked for, and shown under its row.
  let notice = $state<string | null>(null);
  async function showNotice(): Promise<void> {
    if (notice !== null) {
      notice = null;
      return;
    }
    try {
      notice = await fetchNotice();
    } catch {
      // The file may be one the host no longer has: a newer release is looked for (step 24a).
      void lookForNewer();
      notice = "The notice could not be fetched. It is asked for again when this is pressed.";
    }
  }
  const mod = mac ? "⌘" : "Ctrl ";

  // Bars (release 0.4.1, step 15; open decision #403, point 9): for Script and for Paper the
  // bar as it will look, drawn from the same list the bars are, and a switch for each button.
  const BARS: { bar: BarName; name: string; over: string }[] = [
    { bar: "script", name: "Script's bar", over: "over a script" },
    { bar: "paper", name: "Paper's bar", over: "over a paper's source" },
  ];
  /** The words a button shows in the drawing: the code's size is the size it now is. */
  const drawnAs = (words: string) => (words === "A− 14 A+" ? `A− ${codeSize.px} A+` : words);

  /** The groups, in order, each with the id of its part. */
  const GROUPS = [
    { id: "appearance", name: "Appearance" },
    { id: "editing", name: "Editing" },
    { id: "bars", name: "Bars" },
    { id: "keys", name: "Keys" },
    { id: "browser", name: "This browser" },
    { id: "about", name: "About" },
  ] as const;

  let body = $state<HTMLElement | null>(null);
  let inView = $state<string>("appearance");

  /** Bring a group or a row into view, and give it the keyboard where it is a row. */
  async function reveal(id: string, focus: boolean): Promise<void> {
    await tick();
    const target = body?.querySelector<HTMLElement>(`[data-setting="${id}"]`);
    if (target === null || target === undefined) return;
    target.scrollIntoView({ block: "start" });
    if (focus) {
      const control =
        target.querySelector<HTMLElement>("input:checked") ??
        target.querySelector<HTMLElement>("input, button, a");
      control?.focus({ preventScroll: true });
    }
  }

  // A row asked for from ⌘K: brought into view, its control given the keyboard.
  let revealed = 0;
  $effect(() => {
    const asked = workspace.settingsAt;
    if (asked.count === revealed) return;
    revealed = asked.count;
    void reveal(asked.row ?? "appearance", asked.row !== null);
  });

  /**
   * Which group is at the top of the body, for the mark at the left. At the foot of the page
   * the last groups cannot reach the top: there a group chosen at the left stays marked while
   * its heading is in view.
   */
  function scrolled(): void {
    if (body === null) return;
    const box = body.getBoundingClientRect();
    if (body.scrollTop + body.clientHeight >= body.scrollHeight - 2) {
      const marked = body.querySelector<HTMLElement>(`[data-setting="${inView}"]`);
      const at = marked?.getBoundingClientRect().top ?? -1;
      if (at >= box.top && at < box.bottom) return;
    }
    const top = box.top + 24;
    let current: string = GROUPS[0].id;
    for (const group of GROUPS) {
      const at = body.querySelector<HTMLElement>(`[data-setting="${group.id}"]`);
      if (at !== null && at.getBoundingClientRect().top <= top) current = group.id;
    }
    inView = current;
  }

  const THEMES: { value: ThemeChoice; words: string }[] = [
    { value: "light", words: "Light" },
    { value: "dark", words: "Dark" },
    { value: "computer", words: "As the computer" },
  ];

  const TEXT: { value: TextSize; words: string }[] = [
    { value: "standard", words: "Standard" },
    { value: "large", words: "Large" },
    { value: "larger", words: "Larger" },
  ];

  /** The few lines of code shown at the sizes chosen, with the brackets as chosen. */
  const SAMPLE = "// a sample, at the size chosen\nlet d = dataset(wages)\nd.variables()";

  // This browser: the projects kept, the space they use, whether the browser agreed to keep them.
  let kept = $state<ProjectInfo[] | null>(null);
  // The space is `undefined` until the browser has answered, and `null` where it gives no figure.
  let used = $state<ReturnType<typeof usedOf> | undefined>(undefined);
  let said = $state("");
  let exporting = $state(false);
  async function list(): Promise<void> {
    try {
      kept = projects === null ? null : await projects.list();
    } catch {
      kept = null;
    }
  }
  async function measure(): Promise<void> {
    // A browser may never answer: the row does not say for ever that it is being measured. A
    // figure that comes later still takes the words' place.
    const late = setTimeout(() => (used ??= null), SPACE_WAIT);
    try {
      // What the keeper holds of the app itself is said on a line of its own (step 18).
      const [estimate, app] = await Promise.all([navigator.storage?.estimate?.(), keptBytes()]);
      used = usedOf(withoutTheApp(estimate, app));
    } catch {
      used = null;
    } finally {
      clearTimeout(late);
    }
  }
  // The records of runs the projects keep (release 0.5, step 24): `undefined` until counted,
  // `null` where there is no storage to count in.
  let past = $state<PastRuns | null | undefined>(undefined);
  let clearing = $state(false);
  let cleared = $state("");
  async function count(): Promise<void> {
    try {
      past = projects === null ? null : await projects.pastRuns();
    } catch {
      past = null;
    }
    try {
      binned = projects === null ? null : await projects.recentlyDeleted();
    } catch {
      binned = null;
    }
    try {
      versions = projects === null ? null : await projects.versionsKept();
    } catch {
      versions = null;
    }
  }
  // The earlier versions of files the projects keep (release 0.5, step 36; open decision
  // #400): `undefined` until counted, `null` where there is no storage to count in.
  let versions = $state<VersionsRoom | null | undefined>(undefined);
  let clearingVersions = $state(false);
  /** Whether **Clear versions** has been pressed and is asked once more. */
  let askedVersions = $state(false);
  let versionsCleared = $state("");
  /** **Clear versions**: the earlier versions of files go, in every project. */
  async function clearVersions(): Promise<void> {
    askedVersions = false;
    if (clearingVersions || projects === null) return;
    clearingVersions = true;
    try {
      versionsCleared = versionsClearedWords(await projects.clearVersions());
    } catch (error) {
      versionsCleared = error instanceof Error ? error.message : String(error);
    } finally {
      clearingVersions = false;
      await count();
      void measure();
    }
  }
  /** Why **Clear versions** cannot be pressed, where it cannot. */
  const versionsWhy = $derived.by<string | undefined>(() => {
    if (clearingVersions) return "The versions are being cleared";
    if (versions === undefined) return "The versions are still being counted";
    if (versions === null || versions.versions === 0) return "No earlier version is kept";
    return undefined;
  });
  // What the projects keep in Recently deleted (release 0.5, step 34; open decision #394,
  // point 7): `undefined` until counted, `null` where there is no storage to count in.
  let binned = $state<DeletedRoom | null | undefined>(undefined);
  let emptyingAll = $state(false);
  /** Whether **Empty** has been pressed and is asked once more. */
  let askedEmpty = $state(false);
  let emptied = $state("");
  /** **Empty**: what every project keeps in Recently deleted goes for good. */
  async function emptyDeleted(): Promise<void> {
    askedEmpty = false;
    if (emptyingAll || projects === null) return;
    emptyingAll = true;
    try {
      const went = await projects.emptyDeleted();
      // The open project's list is read again.
      if (!none) await workspace.countDeleted();
      emptied = emptiedWords(went.items);
    } catch (error) {
      emptied = error instanceof Error ? error.message : String(error);
    } finally {
      emptyingAll = false;
      await count();
      void measure();
    }
  }
  /** Why **Empty** cannot be pressed, where it cannot. */
  const emptyWhy = $derived.by<string | undefined>(() => {
    if (emptyingAll) return "Recently deleted is being emptied";
    if (binned === undefined) return "Recently deleted is still being counted";
    if (binned === null || binned.items === 0) return "Nothing is in Recently deleted";
    return undefined;
  });
  /** **Clear past runs**: the records of every project's runs go, and no file of the reader's. */
  async function clearPastRuns(): Promise<void> {
    if (clearing || projects === null || workspace.running) return;
    clearing = true;
    try {
      const went = await projects.clearPastRuns();
      // The engine's copy of the open project lets them go too.
      if (!none) await workspace.pastRunsCleared();
      cleared = clearedWords(went.runs);
    } catch (error) {
      cleared = error instanceof Error ? error.message : String(error);
    } finally {
      clearing = false;
      await count();
      void measure();
    }
  }
  /** Why **Clear past runs** cannot be pressed, where it cannot. */
  const clearWhy = $derived.by<string | undefined>(() => {
    if (clearing) return "The records are being cleared";
    if (workspace.running) return "A run is going, and its record is still to come";
    if (past === undefined) return "The past runs are still being counted";
    if (past === null || past.runs === 0) return "There is no past run to clear";
    return undefined;
  });
  void list();
  void measure();
  void count();

  // Zemp Lite itself: whether the browser keeps it, so that it opens with no network.
  const app = $derived(appWords(offline.kept, offline.newer));
  // Load the newest version: what is said beside the link, once it has been pressed.
  const newestSaid = $derived(newestWords(newest.now, VERSION));

  const keptWords = $derived.by(() => {
    if (kept === null) return "";
    return kept.length === 0 ? "none yet" : String(kept.length);
  });

  /** **Export all projects**: each project of this browser as a zip of its own. */
  async function exportAll(): Promise<void> {
    if (exporting || projects === null || kept === null) return;
    exporting = true;
    try {
      await workspace.settle();
      const names = await exportedZips(projects, kept, (words) => (said = words));
      said = exportedWords([...names.values()]);
    } catch (error) {
      said = error instanceof Error ? error.message : String(error);
    } finally {
      exporting = false;
    }
  }

  const KEYS: { keys: string; words: string }[] = [
    { keys: `${mod}↵`, words: "Run the statement at the cursor, with the statements it needs" },
    { keys: `${mod}⇧↵`, words: "Run the whole script" },
    {
      keys: mac ? "⌥↵" : "Alt ↵",
      words: "Ask the text selected in the console, or what the statement makes",
    },
    {
      keys: mac ? "⌥⇧↵" : "Alt Shift ↵",
      words: "Fold or unfold the output of the statement at the cursor",
    },
    { keys: "F1, ⇧F1", words: "Help beside the script, or its whole page in Help" },
    { keys: `${mod}K`, words: "The list of commands" },
    { keys: `${mod}1 to ${mod}5`, words: "Script, Data, Plots, Paper, Help" },
    { keys: `${mod},`, words: "Settings" },
    { keys: "⌃`", words: "The console, opened, and back again" },
  ];
</script>

<section class="settings" aria-label="Settings">
  <header class="head">
    <h2>Settings</h2>
    <p>
      Kept in this browser on this computer, for every project. Nothing here changes a script or a
      result.
    </p>
  </header>
  <div class="split">
    <nav class="groups" aria-label="Groups of settings">
      {#each GROUPS as group (group.id)}
        <a
          href="#{group.id}"
          data-kind="row"
          class:on={inView === group.id}
          aria-current={inView === group.id ? "true" : undefined}
          onclick={(event) => {
            event.preventDefault();
            inView = group.id;
            void reveal(group.id, false);
          }}>{group.name}</a
        >
      {/each}
    </nav>
    <div class="body" bind:this={body} onscroll={scrolled}>
      <div class="column">
        <!-- Appearance -->
        <section class="group" data-setting="appearance" aria-labelledby="set-appearance">
          <h3 id="set-appearance">Appearance</h3>
          <p class="about">
            How the window looks. Exported tables and plots always use the light print theme,
            whatever is chosen here.
          </p>
          <div class="row" data-setting="theme">
            <div class="words">
              <h4 id="set-theme">Theme</h4>
              <p>
                <i>As the computer</i> follows the computer's own setting, and changes when it does.
              </p>
              <p class="also">Also the switch with a sun and a moon in the top bar.</p>
            </div>
            <div class="segments" role="radiogroup" aria-labelledby="set-theme">
              {#each THEMES as one (one.value)}
                <label
                  data-kind="view"
                  class:on={theme.choice === one.value}
                  data-on={theme.choice === one.value ? "" : undefined}
                >
                  <input
                    type="radio"
                    name="theme"
                    value={one.value}
                    checked={theme.choice === one.value}
                    onchange={() => chooseTheme(one.value)}
                  />{one.words}
                </label>
              {/each}
            </div>
          </div>
          <div class="row" data-setting="code-size">
            <div class="words">
              <h4 id="set-code-size">Code size</h4>
              <p>The script, its outputs, the notes and the console. 12 to 22.</p>
              <p class="also">
                Also <b>A−</b> and <b>A+</b> in Script's row, and in <b>View ▾</b> over a paper.
              </p>
            </div>
            <div class="sizes" role="group" aria-labelledby="set-code-size">
              <button
                data-kind="form"
                aria-label="Smaller code text"
                title={codeSize.px <= CODE_SIZES[0] ? "This is the smallest size" : undefined}
                disabled={codeSize.px <= CODE_SIZES[0]}
                onclick={codeSmaller}>A−</button
              >
              <output class="mono" aria-live="polite" data-testid="settings-code-size"
                >{codeSize.px}</output
              >
              <button
                data-kind="form"
                aria-label="Larger code text"
                title={codeSize.px >= (CODE_SIZES.at(-1) ?? 22)
                  ? "This is the largest size"
                  : undefined}
                disabled={codeSize.px >= (CODE_SIZES.at(-1) ?? 22)}
                onclick={codeLarger}>A+</button
              >
            </div>
          </div>
          <div class="row" data-setting="text-size">
            <div class="words">
              <h4 id="set-text-size">Interface text size</h4>
              <p>
                Menus, rows, labels and Help. Never smaller than the standard size. The code keeps
                its own.
              </p>
            </div>
            <div class="segments" role="radiogroup" aria-labelledby="set-text-size">
              {#each TEXT as one (one.value)}
                <label
                  data-kind="view"
                  class:on={textSize.size === one.value}
                  data-on={textSize.size === one.value ? "" : undefined}
                >
                  <input
                    type="radio"
                    name="text-size"
                    value={one.value}
                    checked={textSize.size === one.value}
                    onchange={() => chooseTextSize(one.value)}
                  />{one.words}
                </label>
              {/each}
            </div>
          </div>
          <div
            class="sample"
            data-testid="settings-sample"
            aria-label="A sample of code, at the size chosen"
          >
            <ol class="mono">
              {#each SAMPLE.split("\n") as line, at (at)}
                <li><Code text={line} inline /></li>
              {/each}
            </ol>
          </div>
        </section>

        <!-- Editing -->
        <section class="group" data-setting="editing" aria-labelledby="set-editing">
          <h3 id="set-editing">Editing</h3>
          <p class="about">How the script and a paper answer as you type and run.</p>
          <div class="row" data-setting="brackets">
            <div class="words">
              <h4 id="set-brackets">Close brackets and quotes</h4>
              <p>
                Typing <code>(</code>, <code>[</code>, <code>{"{"}</code> or <code>"</code> writes its
                closing half, which is stepped over when typed.
              </p>
              <p class="also">
                Also in {mac ? "⌘K" : "Ctrl K"}, as <b>Close brackets and quotes as typed</b>.
              </p>
            </div>
            <button
              class="toggle"
              data-kind="switch"
              role="switch"
              aria-checked={closing.on}
              aria-labelledby="set-brackets"
              onclick={switchClosing}><span></span></button
            >
          </div>
          <div class="row" data-setting="after-run">
            <div class="words">
              <h4 id="set-after-run">After {mod}↵</h4>
              <p>
                Where the cursor goes when a statement has run. On the last statement, <i>Move on</i
                > opens a new empty line under it.
              </p>
              <p class="also">
                Either way, {mac ? "⌘K" : "Ctrl K"} has the other:
                <b
                  >{editing.stay
                    ? "Run the statement and move on"
                    : "Run the statement and stay"}</b
                >.
              </p>
            </div>
            <div class="segments" role="radiogroup" aria-labelledby="set-after-run">
              <label
                data-kind="view"
                class:on={!editing.stay}
                data-on={!editing.stay ? "" : undefined}
                ><input
                  type="radio"
                  name="after-run"
                  checked={!editing.stay}
                  onchange={() => chooseEditing("stay", false)}
                />Move on</label
              >
              <label
                data-kind="view"
                class:on={editing.stay}
                data-on={editing.stay ? "" : undefined}
                ><input
                  type="radio"
                  name="after-run"
                  checked={editing.stay}
                  onchange={() => chooseEditing("stay", true)}
                />Stay</label
              >
            </div>
          </div>
          <div class="row" data-setting="call-usage">
            <div class="words">
              <h4 id="set-call-usage">Usage of a call</h4>
              <p>
                What a function takes, shown while the cursor is inside its brackets. The card marks
                each argument as written or not, and writes one when it is pressed. Where the notes
                are hidden the strip stands in its place.
              </p>
            </div>
            <div class="segments" role="radiogroup" aria-labelledby="set-call-usage">
              <label
                data-kind="view"
                class:on={editing.card}
                data-on={editing.card ? "" : undefined}
                ><input
                  type="radio"
                  name="call-usage"
                  checked={editing.card}
                  onchange={() => chooseEditing("card", true)}
                />A card in the margin</label
              >
              <label
                data-kind="view"
                class:on={!editing.card}
                data-on={!editing.card ? "" : undefined}
                ><input
                  type="radio"
                  name="call-usage"
                  checked={!editing.card}
                  onchange={() => chooseEditing("card", false)}
                />A strip at the foot</label
              >
            </div>
          </div>
          <div class="row" data-setting="completion">
            <div class="words">
              <h4 id="set-completion">Show suggestions</h4>
              <p>When the list of names opens. At once after a dot, whichever is chosen.</p>
            </div>
            <div class="segments" role="radiogroup" aria-labelledby="set-completion">
              <label
                data-kind="view"
                class:on={editing.suggest === "typing"}
                data-on={editing.suggest === "typing" ? "" : undefined}
                ><input
                  type="radio"
                  name="completion"
                  checked={editing.suggest === "typing"}
                  onchange={() => chooseEditing("suggest", "typing")}
                />As I type</label
              >
              <label
                data-kind="view"
                class:on={editing.suggest === "three"}
                data-on={editing.suggest === "three" ? "" : undefined}
                ><input
                  type="radio"
                  name="completion"
                  checked={editing.suggest === "three"}
                  onchange={() => chooseEditing("suggest", "three")}
                />After 3 letters</label
              >
              <label
                data-kind="view"
                class:on={editing.suggest === "key"}
                data-on={editing.suggest === "key" ? "" : undefined}
                ><input
                  type="radio"
                  name="completion"
                  checked={editing.suggest === "key"}
                  onchange={() => chooseEditing("suggest", "key")}
                />Only on ⌃Space</label
              >
            </div>
          </div>
          <div class="row" data-setting="run-key">
            <div class="words">
              <h4 id="set-run-key">The run key on the cursor's line</h4>
              <p>The small {mod}↵ at the right end of the line the cursor is on.</p>
            </div>
            <button
              class="toggle"
              data-kind="switch"
              role="switch"
              aria-checked={editing.runKey}
              aria-labelledby="set-run-key"
              onclick={() => chooseEditing("runKey", !editing.runKey)}><span></span></button
            >
          </div>
          <div class="row" data-setting="paper-wrap">
            <div class="words">
              <h4 id="set-paper-wrap">Wrap a paper's long lines</h4>
              <p>
                In a paper's source, a long line goes on under itself. Off, it runs on to the right
                and the source scrolls sideways, as some write one sentence to a line.
              </p>
              <p class="also">
                Also <b>Wrap long lines</b>, in <b>View ▾</b> over a paper's source.
              </p>
            </div>
            <button
              class="toggle"
              data-kind="switch"
              role="switch"
              aria-checked={editing.wrap}
              aria-labelledby="set-paper-wrap"
              onclick={() => chooseEditing("wrap", !editing.wrap)}><span></span></button
            >
          </div>
          <div class="row" data-setting="paper-spelling">
            <div class="words">
              <h4 id="set-paper-spelling">Check a paper's spelling</h4>
              <p>
                In a paper's source, a misspelt word of the text is underlined: never code, a label,
                a file's name or an equation. The language is the one the paper names, as
                <code>lang: en-US</code> in its settings or
                <code>#set text(lang: "en", region: "us")</code> in its writing, and British English where
                it names none. Zemp Lite has word lists for British and American English.
              </p>
              <p class="also">Also <b>Spelling</b>, in <b>View ▾</b> over a paper's source.</p>
            </div>
            <button
              class="toggle"
              data-kind="switch"
              role="switch"
              aria-checked={editing.spelling}
              aria-labelledby="set-paper-spelling"
              onclick={() => chooseEditing("spelling", !editing.spelling)}><span></span></button
            >
          </div>
        </section>

        <!-- Bars -->
        <section class="group" data-setting="bars" aria-labelledby="set-bars">
          <h3 id="set-bars">Bars</h3>
          <p class="about">
            The buttons of the bar over a script and of the bar over a paper's source. A button
            switched off leaves its bar and nothing else: its key answers as before, and what it did
            is in the list of commands, {mod}K.
          </p>
          {#each BARS as one (one.bar)}
            {@const words = shownWords(bars, one.bar)}
            <div class="bar-of" role="group" aria-labelledby="set-bar-{one.bar}" data-bar={one.bar}>
              <h4 id="set-bar-{one.bar}">{one.name}</h4>
              <!-- The bar as it will look. A drawing: its words are no controls. -->
              <div
                class="drawn"
                role="img"
                aria-label="{one.name} as it will look: {words.length === 0
                  ? 'no button'
                  : words.map(drawnAs).join(', ')}"
                data-testid="bar-drawn-{one.bar}"
              >
                {#each drawnBar(bars, one.bar) as piece, at (at)}
                  {#if piece === "rule"}
                    <span class="rule"></span>
                  {:else if piece === "space"}
                    <span class="space"></span>
                  {:else}
                    <span class="word" class:filled={piece.words === "Run"}
                      >{drawnAs(piece.words)}</span
                    >
                  {/if}
                {/each}
                {#if words.length === 0}
                  <span class="word none">No button is shown {one.over}.</span>
                {/if}
              </div>
              <ul class="switches">
                {#each BAR_BUTTONS[one.bar] as [button, word] (button)}
                  {@const on = (bars[one.bar] as Record<string, boolean>)[button] ?? false}
                  <li>
                    <!-- (A label: a press on the button's words switches it too. The switch is
                         named by the words the button shows in its bar.) -->
                    <label id="set-bar-{one.bar}-{button}" for="set-bar-{one.bar}-{button}-switch"
                      >{drawnAs(word)}</label
                    >
                    <button
                      class="toggle"
                      data-kind="switch"
                      role="switch"
                      id="set-bar-{one.bar}-{button}-switch"
                      aria-checked={on}
                      aria-labelledby="set-bar-{one.bar}-{button}"
                      onclick={() => chooseBar(one.bar, button, !on)}><span></span></button
                    >
                  </li>
                {/each}
              </ul>
            </div>
          {/each}
          <p class="more">
            <button
              data-kind="link"
              disabled={asStarted(bars)}
              title={asStarted(bars)
                ? "The bars are as Zemp Lite starts with them"
                : "Every button but Outline, in both bars"}
              onclick={usualBars}>Put back the buttons Zemp Lite starts with</button
            >
          </p>
        </section>

        <!-- Keys -->
        <section class="group" data-setting="keys" aria-labelledby="set-keys">
          <h3 id="set-keys">Keys</h3>
          <p class="about">
            The keys are fixed, so that a script's instructions read the same for everyone.{mac
              ? " On Windows and Linux, Ctrl takes the place of ⌘."
              : ""}
          </p>
          <dl class="keys">
            {#each KEYS as one (one.keys)}
              <div>
                <dt><kbd class="mono">{one.keys}</kbd></dt>
                <dd>{one.words}</dd>
              </div>
            {/each}
          </dl>
          <p class="more">
            <button
              data-kind="link"
              onclick={() =>
                void workspace.showHelpStop({ kind: "using", page: "keyboard-shortcuts" })}
              >Every key, in Help: Keyboard shortcuts ›</button
            >
          </p>
        </section>

        <!-- This browser -->
        <section class="group" data-setting="browser" aria-labelledby="set-browser">
          <h3 id="set-browser">This browser</h3>
          <p class="about">
            Your projects are kept in this browser on this computer, and nowhere else. Another
            browser, or another computer, does not see them.
          </p>
          <dl class="facts">
            <div>
              <dt>Projects</dt>
              <dd data-testid="settings-projects">{keptWords}</dd>
            </div>
            <!-- Here from the first drawing (release 0.5, step 14a; the owner's ruling of 27
                 December 2026): only its words change when the figure comes. -->
            <div>
              <dt>Space used</dt>
              <dd data-testid="settings-space">{spaceWords(used)}</dd>
            </div>
            <div>
              <dt>Past runs</dt>
              <dd data-testid="settings-past-runs">{pastRunsWords(past)}</dd>
            </div>
            <div>
              <dt>Recently deleted</dt>
              <dd data-testid="settings-deleted">{settingsWords(binned)}</dd>
            </div>
            <div>
              <dt>Versions</dt>
              <dd data-testid="settings-versions">{versionsWords(versions)}</dd>
            </div>
            <div>
              <dt>Kept</dt>
              <dd data-testid="settings-kept">
                {#if !lasting}
                  Not kept: this browser gives a page no private storage, so a project lasts only
                  until this tab is closed
                {:else if keeping === "kept"}
                  The browser has agreed to keep them
                {:else}
                  The browser has not agreed to keep them, and may clear them when the computer runs
                  short of room
                {/if}
              </dd>
            </div>
            <div>
              <dt>Zemp Lite itself</dt>
              <dd data-testid="settings-app" data-kept={offline.kept}>
                {app.words}{offline.kept === "kept" && offline.bytes > 0
                  ? ` (${sizeOf(offline.bytes)})`
                  : ""}
              </dd>
            </div>
          </dl>
          <div class="row">
            <div class="words">
              <h4>Clear past runs</h4>
              <p>
                Each run of a whole script leaves a record in its project, with its seeds, its
                warnings, the files it read and wrote, and what it printed. A project keeps the
                records of its last {MOST_RUNS} runs, up to {sizeOf(MOST_BYTES)}, and lets the
                oldest go first. Clearing removes the records of every project, and no file of
                yours.
              </p>
              {#if cleared !== ""}<p class="said" role="status">{cleared}</p>{/if}
            </div>
            <button
              data-kind="form"
              data-testid="clear-past-runs"
              title={clearWhy}
              disabled={clearWhy !== undefined}
              onclick={() => void clearPastRuns()}>Clear past runs</button
            >
          </div>
          <div class="row">
            <div class="words">
              <h4>Recently deleted</h4>
              <p>
                A file or a folder you delete stays in its project for {DAYS} days, in Recently deleted,
                and takes its room until then. It is put back from the window of the project's files.
                Emptying deletes for good what every project has there.
              </p>
              {#if askedEmpty && binned}
                <p class="said" data-testid="empty-asked">
                  Delete {binned.items === 1
                    ? "the 1 file or folder"
                    : `all ${binned.items} files and folders`} for good? {binned.items === 1
                    ? "It"
                    : "They"} cannot be brought back.
                </p>
              {/if}
              {#if emptied !== ""}<p class="said" aria-live="polite">{emptied}</p>{/if}
            </div>
            {#if askedEmpty}
              <span class="pair">
                <button data-kind="form" data-danger onclick={() => void emptyDeleted()}
                  >Empty</button
                >
                <button data-kind="form" onclick={() => (askedEmpty = false)}>Keep</button>
              </span>
            {:else}
              <button
                data-kind="form"
                data-testid="empty-deleted"
                title={emptyWhy}
                disabled={emptyWhy !== undefined}
                onclick={() => {
                  emptied = "";
                  askedEmpty = true;
                }}>Empty</button
              >
            {/if}
          </div>
          <div class="row">
            <div class="words">
              <h4>Versions</h4>
              <p>
                A script, a paper or another text you change is kept as it was, at most one version
                every five minutes, for {DAYS} days. <b>Versions</b> in the file's menu lists them. Clearing
                lets go the versions of every project, and leaves the files as they are.
              </p>
              {#if askedVersions && versions}
                <p class="said" data-testid="versions-asked">{clearAsked(versions)}</p>
              {/if}
              {#if versionsCleared !== ""}
                <p class="said" aria-live="polite">{versionsCleared}</p>
              {/if}
            </div>
            {#if askedVersions}
              <span class="pair">
                <button data-kind="form" data-danger onclick={() => void clearVersions()}
                  >Clear versions</button
                >
                <button data-kind="form" onclick={() => (askedVersions = false)}>Keep</button>
              </span>
            {:else}
              <button
                data-kind="form"
                data-testid="clear-versions"
                title={versionsWhy}
                disabled={versionsWhy !== undefined}
                onclick={() => {
                  versionsCleared = "";
                  askedVersions = true;
                }}>Clear versions</button
              >
            {/if}
          </div>
          <div class="row last">
            <div class="words">
              <h4>Export all projects</h4>
              <p>A zip of every project, to keep elsewhere or open in another browser.</p>
              {#if said !== ""}<p class="said" role="status">{said}</p>{/if}
            </div>
            <button
              data-kind="form"
              title={exporting
                ? "The zip is being made"
                : kept === null
                  ? "The projects are still being counted"
                  : kept.length === 0
                    ? "There is no project to export"
                    : undefined}
              disabled={exporting || kept === null || kept.length === 0}
              onclick={() => void exportAll()}>Export all projects</button
            >
          </div>
        </section>

        <!-- About -->
        <section class="group" data-setting="about" aria-labelledby="set-about">
          <h3 id="set-about">About</h3>
          <dl class="facts">
            <div>
              <dt>Zemp Lite</dt>
              <dd>
                <span data-testid="settings-version">{shown(VERSION)}</span>
                <!-- Open decision #456, point 2: the host is asked at once, the browser keeps
                     what is newer, and the page loads again. -->
                <button
                  data-kind="form"
                  data-testid="load-newest"
                  disabled={newestBusy(newest.now)}
                  title="Ask the host for the newest version of Zemp Lite and load it. No project, file or setting is touched"
                  onclick={() => void loadTheNewest()}>Load the newest version</button
                >
                <span
                  class="newest"
                  role="status"
                  data-testid="newest-said"
                  data-state={newest.now.state}>{newestSaid.words}</span
                >
              </dd>
            </div>
            <div>
              <dt>Engine</dt>
              <dd>
                Zeff {ENGINE}, which this release runs. A project names its engine in
                <code>zeff.toml</code>
              </dd>
            </div>
            <div>
              <dt>Licence</dt>
              <dd>Apache 2.0</dd>
            </div>
            <div data-setting="word-lists">
              <dt>Word lists</dt>
              <dd>
                British and American English, for <b>Spelling</b> in a paper: the lists of SCOWL, by
                Kevin Atkinson and others, with the words of statistics added.
                <button
                  data-kind="form"
                  aria-expanded={notice !== null}
                  aria-controls="set-word-lists-notice"
                  onclick={() => void showNotice()}>Their notice ›</button
                >
                {#if notice !== null}
                  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                  <pre
                    id="set-word-lists-notice"
                    class="notice mono"
                    tabindex="0"
                    aria-label="The notice of the word lists">{notice}</pre>
                {/if}
              </dd>
            </div>
            <div>
              <dt>Counted</dt>
              <dd>
                <a data-kind="link" href="/counted.html" target="_blank" rel="noopener"
                  >What is counted, and what never is ›</a
                >
              </dd>
            </div>
          </dl>
          <p class="more">
            <button
              data-kind="form"
              disabled={none}
              title={none
                ? "A report is built of a project's script and its last run. Open a project first"
                : undefined}
              onclick={() => void workspace.reportProblem()}>Report a problem</button
            >
          </p>
        </section>

        <!-- Where the settings are kept: every clause true of this build (#300, point 9). -->
        <footer class="kept" data-testid="settings-footer">
          <p>
            <b>Where these settings are kept.</b> In this browser, on this computer, and nowhere
            else: they are not part of any project and are never sent anywhere. Here they stay as
            you left them, also after Zemp Lite is updated. Another browser, another profile of this
            one, or another computer starts with the usual settings, so set them there too. A
            private window forgets them when it is closed. Clearing this site's data in the browser
            resets them and removes your projects. A project opened elsewhere uses the settings of
            the browser it is opened in.
            <button
              data-kind="link"
              onclick={() =>
                void workspace.showHelpStop({ kind: "using", page: "where-the-work-is-kept" })}
              >Where the work is kept ›</button
            >
          </p>
        </footer>
      </div>
    </div>
  </div>
</section>

<style>
  .settings {
    background: var(--window);
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  .head {
    align-items: baseline;
    border-bottom: 1px solid var(--line);
    /* The place's colour, as a line along the top of its row (#425, point 5). */
    box-shadow: inset 0 2px 0 var(--pc);
    display: flex;
    flex: none;
    gap: 12px;
    padding: 10px 16px;
  }
  .head h2 {
    color: var(--ink);
    font-family: var(--serif, inherit);
    font-size: 18px;
    font-weight: 600;
    margin: 0;
  }
  .head p {
    color: var(--ink-3);
    margin: 0;
  }
  .split {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .groups {
    border-right: 1px solid var(--line);
    box-sizing: border-box;
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 2px;
    padding: 12px 8px;
    width: 210px;
  }
  /* A group's name is a row of the sheet of the controls (release 0.4.1, step 2; open
     decision #425): the one in view is marked by the line at its left. */
  .groups a {
    padding: 6px 10px;
  }
  /* The column that scrolls holds whatever is placed inside it (release 0.4, step 22a): a part
     placed absolutely is placed in it, and never makes the page taller than the window. */
  .body {
    flex: 1;
    min-width: 0;
    overflow-y: auto;
    position: relative;
    scroll-padding-top: 12px;
  }
  .column {
    box-sizing: border-box;
    max-width: 860px;
    padding: 18px 28px 28px;
  }
  .group {
    margin-bottom: 26px;
  }
  h3 {
    color: var(--ink);
    font-size: 1.05em;
    margin: 0 0 4px;
  }
  .about {
    border-bottom: 1px solid var(--line);
    color: var(--ink-2);
    margin: 0;
    padding-bottom: 10px;
  }
  .row {
    align-items: flex-start;
    border-bottom: 1px solid var(--line);
    display: flex;
    gap: 24px;
    justify-content: space-between;
    padding: 12px 0;
  }
  .row.last {
    border-bottom: 0;
  }
  /* A question's two answers, side by side at the row's end. */
  .pair {
    display: flex;
    flex: none;
    gap: 6px;
  }
  .words {
    min-width: 0;
  }
  h4 {
    color: var(--ink);
    font-size: 1em;
    margin: 0 0 3px;
  }
  .words p {
    color: var(--ink-2);
    margin: 0 0 3px;
  }
  .words p.also {
    color: var(--ink-3);
  }
  .words p.said {
    color: var(--ink-3);
    margin-top: 4px;
  }
  /* The choices of a setting stand in a row with no frame round them (release 0.4.1, step 2;
     open decision #425, point 3): each is a view of the sheet of the controls, the chosen one
     in ink with the line under it. */
  .segments {
    display: inline-flex;
    flex: none;
    gap: 2px;
  }
  /* Each choice holds its hidden input, which stands over it and goes nowhere else. */
  .segments label {
    cursor: pointer;
    position: relative;
  }
  /* The focus is the input's, which cannot be seen: its choice shows it, on its own edge. */
  .segments label:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  .segments input {
    height: 1px;
    margin: 0;
    opacity: 0;
    outline: none;
    overflow: hidden;
    position: absolute;
    width: 1px;
  }
  .sizes {
    align-items: center;
    display: inline-flex;
    flex: none;
    gap: 8px;
  }
  .sizes output {
    color: var(--ink);
    min-width: 2ch;
    text-align: center;
  }
  .sample {
    background: var(--softer);
    border: 1px solid var(--line);
    border-radius: var(--corner);
    margin: 12px 0 0;
    padding: 10px 0;
  }
  /* Numbered as the editor numbers its lines: a figure, no stop. */
  .sample ol {
    counter-reset: line;
    font-size: var(--code-size, 14px);
    line-height: 1.6;
    list-style: none;
    margin: 0;
    padding: 0 0 0 1em;
  }
  .sample li {
    counter-increment: line;
  }
  .sample li::before {
    color: var(--ink-3);
    content: counter(line);
    display: inline-block;
    margin-right: 1.2em;
    text-align: right;
    width: 1.5em;
  }
  /* A switch keeps its own drawing, with the one corner of the controls. */
  /* Bars: for each bar its drawing, then its switches in two columns. */
  .bar-of {
    border-bottom: 1px solid var(--line);
    padding: 12px 0;
  }
  .drawn {
    align-items: center;
    background: var(--window);
    border: 1px solid var(--line-strong);
    box-sizing: border-box;
    display: flex;
    gap: 14px;
    height: 36px;
    margin: 6px 0 4px;
    overflow: hidden;
    padding: 0 10px;
    white-space: nowrap;
  }
  .drawn .word {
    color: var(--ink);
    flex: none;
    font-size: calc(13px * var(--ui-scale, 1));
  }
  .drawn .word.filled {
    background: var(--button);
    border-radius: var(--corner);
    color: var(--button-ink);
    font-weight: 600;
    padding: 3px 12px;
  }
  .drawn .word.none {
    color: var(--ink-2);
  }
  .drawn .rule {
    background: var(--line);
    flex: none;
    height: 20px;
    width: 1px;
  }
  .drawn .space {
    flex: 1;
  }
  .switches {
    column-gap: 32px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .switches li {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    justify-content: space-between;
    padding: 7px 0;
  }
  .switches li:nth-last-child(-n + 2) {
    border-bottom: 0;
  }
  .toggle {
    background: var(--line-strong);
    border: 0;
    border-radius: var(--corner);
    flex: none;
    height: 22px;
    padding: 0;
    position: relative;
    width: 38px;
  }
  .toggle[aria-checked="true"] {
    background: var(--accent);
  }
  .toggle span {
    background: var(--window);
    border-radius: var(--corner);
    height: 16px;
    left: 3px;
    position: absolute;
    top: 3px;
    transition: left 0.15s;
    width: 16px;
  }
  .toggle[aria-checked="true"] span {
    left: 19px;
  }
  .keys,
  .facts {
    margin: 0;
  }
  .keys div,
  .facts div {
    border-bottom: 1px solid var(--line);
    display: flex;
    gap: 16px;
    padding: 7px 0;
  }
  .keys dt {
    flex: none;
    width: 120px;
  }
  .facts dt {
    color: var(--ink);
    flex: none;
    font-weight: 600;
    width: 120px;
  }
  .keys dd,
  .facts dd {
    color: var(--ink-2);
    margin: 0;
    min-width: 0;
  }
  /* What the loading of the newest version says: a line of its own under the link, so that
     the link does not move as the words change. */
  .newest {
    display: block;
    margin-top: 4px;
  }
  .newest:empty {
    display: none;
  }
  [data-testid="load-newest"] {
    margin-left: 10px;
  }
  .notice {
    background: var(--softer);
    border: 1px solid var(--line);
    border-radius: var(--corner);
    color: var(--ink-2);
    margin: 8px 0 2px;
    max-height: 260px;
    overflow: auto;
    padding: 8px 10px;
    white-space: pre-wrap;
  }
  kbd {
    color: var(--ink);
  }
  .more {
    margin: 10px 0 0;
  }
  .kept {
    border-top: 1px solid var(--line);
    color: var(--ink-3);
    font-size: 0.92em;
    padding-top: 12px;
  }
  .kept p {
    margin: 0;
  }
  .kept b {
    color: var(--ink-2);
  }
  @media (prefers-reduced-motion: reduce) {
    .toggle span {
      transition: none;
    }
  }
</style>
