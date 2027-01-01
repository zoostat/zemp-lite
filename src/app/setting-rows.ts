// Each setting found by its name in ⌘K (release 0.4, step 15; open decision #300, point 1):
// its row of Settings, its name, and its group. The list is the same in a project and with
// no project open (release 0.4.1, step 20b).

/** The rows of Settings as ⌘K lists them: `[row, name, group]`. */
export function settingRows(mac: boolean): [string, string, string][] {
  return [
    ["theme", "Theme", "Appearance"],
    ["code-size", "Code size", "Appearance"],
    ["text-size", "Interface text size", "Appearance"],
    ["brackets", "Close brackets and quotes", "Editing"],
    ["after-run", `After ${mac ? "⌘↵" : "Ctrl ↵"}`, "Editing"],
    ["call-usage", "Usage of a call", "Editing"],
    ["completion", "Show suggestions", "Editing"],
    ["run-key", "The run key on the cursor's line", "Editing"],
    ["paper-wrap", "Wrap a paper's long lines", "Editing"],
    ["paper-spelling", "Check a paper's spelling", "Editing"],
    ["bars", "Bars", "the buttons of Script's bar and of Paper's"],
    ["keys", "Keys", "the keys of Zemp Lite"],
    [
      "browser",
      "This browser",
      "projects kept, space used, past runs, Clear past runs, Export all projects",
    ],
    ["about", "About", "the version, the engine, the licence"],
  ];
}
