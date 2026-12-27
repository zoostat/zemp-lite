// The panes of each place, in words (open decision #203): the word of a pane's link, what the
// link says on resting over it, and the side it stands at. One table, so that the link over a
// pane, the pane's own heading and its command in ⌘K never say it differently.

import type { Snippet } from "svelte";
import type { Command } from "./commands";
import type { Pane } from "./Place.svelte";
import type { PaneName, PlaceName } from "./views";
import type { Workspace } from "./workspace-state.svelte";

interface Words {
  label: string;
  /** What the pane holds, after "Show or hide". */
  holds: string;
}

export const WORDS: { [P in PlaceName]: { [N in PaneName<P>]: Words } } = {
  script: {
    outline: { label: "Outline", holds: "the sections of the script" },
    // (Its word was Notes until release 0.5, step 9: open decision #476, point 2. The name it
    // is kept by is still `notes`, so that a project of an earlier release opens as it was.)
    notes: { label: "Margin", holds: "the notes beside the statements" },
    // The column of Help beside the script (release 0.5, step 13; open decision #387, point 3).
    help: { label: "Help", holds: "Help beside the script, on what the cursor is on" },
  },
  data: {
    variables: { label: "Variables", holds: "the variables of the frame" },
  },
  plots: {
    about: { label: "The plot", holds: "the plot's statement and size, and Save" },
  },
  paper: {
    outline: { label: "Outline", holds: "the headings of the paper" },
    page: { label: "Page", holds: "the page as Typst sets it" },
  },
  help: {},
};

/** The name of each place, as the top bar has it. */
export const PLACE: Record<PlaceName, string> = {
  script: "Script",
  data: "Data",
  plots: "Plots",
  paper: "Paper",
  help: "Help",
};

/** A pane of a place, for the frame: its words, whether it is open, and what it holds. */
export function paneOf<P extends PlaceName>(
  workspace: Workspace,
  place: P,
  name: PaneName<P>,
  content: Snippet | null,
): Pane {
  const words = WORDS[place][name] as Words;
  return {
    key: String(name),
    label: words.label,
    title: `Show or hide ${words.holds}`,
    open: (workspace.views.panes[place] as Record<string, boolean>)[String(name)] ?? false,
    set: (open) => workspace.setPane(place, name, open),
    content,
  };
}

/** The command of ⌘K that opens or closes a pane: "Script: show Outline". */
export function paneCommand<P extends PlaceName>(
  workspace: Workspace,
  place: P,
  name: PaneName<P>,
): Command {
  const words = WORDS[place][name] as Words;
  const open = (workspace.views.panes[place] as Record<string, boolean>)[String(name)] ?? false;
  return {
    name: `${PLACE[place]}: ${open ? "hide" : "show"} ${words.label}`,
    hint: words.holds,
    run: () => workspace.setPane(place, name, !open),
  };
}
