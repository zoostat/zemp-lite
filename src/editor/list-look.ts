// How the list of completions looks, with the panel beside it and the foot under it: the
// script's editor has it, a paper's, and the line of the console (release 0.5, step 32; open
// decision #435, point 2: "the word list ... is the script's"). Until then it stood in the
// editor's own look.
import { EditorView } from "@codemirror/view";

export const listLook = EditorView.theme({
  ".cm-tooltip": {
    background: "var(--window)",
    border: "1px solid var(--line)",
    borderRadius: "var(--corner)",
    color: "var(--ink)",
  },
  // The list of completions (open decision #262, as amended from the mockup): about 300
  // pixels wide, eight rows of 26 pixels in view, each the name in the code's face and one
  // faint word for its kind; under them a foot, for which the list leaves room.
  ".cm-tooltip.cm-tooltip-autocomplete": {
    borderColor: "var(--line-strong)",
    boxShadow: "var(--menu-shadow)",
    boxSizing: "border-box",
    paddingBottom: "27px",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul": {
    fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
    fontSize: "13px",
    maxHeight: "208px",
    maxWidth: "300px",
    minWidth: "300px",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li": {
    alignItems: "center",
    boxShadow: "inset 3px 0 0 transparent",
    boxSizing: "border-box",
    color: "var(--ink)",
    display: "flex",
    gap: "12px",
    height: "26px",
    justifyContent: "space-between",
    lineHeight: "26px",
    padding: "0 10px 0 11px",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]": {
    background: "var(--accent-soft)",
    boxShadow: "inset 3px 0 0 var(--accent)",
    color: "var(--ink)",
  },
  ".cm-tooltip-autocomplete .cm-completionLabel": {
    flex: "0 1 auto",
    minWidth: "0",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  // The letters typed, in the accent.
  ".cm-tooltip-autocomplete .cm-completionMatchedText": {
    color: "var(--accent)",
    fontWeight: "700",
    textDecoration: "none",
  },
  ".cm-tooltip-autocomplete .cm-zemp-kind": {
    color: "var(--ink-3)",
    flex: "0 0 auto",
    fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
    fontSize: "12.5px",
    whiteSpace: "nowrap",
  },
  ".cm-tooltip-autocomplete li[aria-selected] .cm-zemp-kind": { color: "var(--ink-2)" },
  // The foot is one line. Where the count and the keys cannot both stand on it (a long word
  // typed: `1 matches "variance_", 70 methods in all`), the keys go to a second line, which
  // is out of sight: the count is never cut for them, nor drawn over them.
  ".cm-tooltip-autocomplete .cm-zemp-foot": {
    alignContent: "flex-start",
    borderTop: "1px solid var(--line)",
    bottom: "0",
    boxSizing: "border-box",
    color: "var(--ink-3)",
    columnGap: "12px",
    display: "flex",
    flexWrap: "wrap",
    fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
    fontSize: "12.5px",
    height: "27px",
    justifyContent: "space-between",
    left: "0",
    overflow: "hidden",
    padding: "0 10px 0 11px",
    position: "absolute",
    right: "0",
    whiteSpace: "nowrap",
  },
  ".cm-tooltip-autocomplete .cm-zemp-foot > span": {
    flex: "0 0 auto",
    height: "26px",
    lineHeight: "26px",
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  // Of a list of one row the foot says its label, cut where it is long, and the keys stay.
  ".cm-tooltip-autocomplete .cm-zemp-foot.of-one": { flexWrap: "nowrap" },
  ".cm-tooltip-autocomplete .cm-zemp-foot.of-one > .foot-count": {
    color: "var(--ink-2)",
    flex: "0 1 auto",
    minWidth: "0",
  },
  // The panel beside the list, for the row that is marked.
  ".cm-tooltip.cm-completionInfo": {
    borderColor: "var(--line-strong)",
    boxShadow: "var(--menu-shadow)",
    boxSizing: "border-box",
    maxWidth: "360px",
    padding: "10px 13px 11px",
    width: "360px",
  },
  // The list of notation, in an equation of a paper (release 0.4.1, step 16b; open
  // decision #437): wider than a script's, each row the piece as Typst sets it, its name
  // in the words of the interface, the Typst it writes and its LaTeX.
  ".cm-tooltip.cm-tooltip-autocomplete.cm-zemp-notation > ul": {
    fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
    fontSize: "13.5px",
    maxHeight: "214px",
    maxWidth: "min(580px, 92vw)",
    minWidth: "min(580px, 92vw)",
  },
  ".cm-tooltip.cm-tooltip-autocomplete.cm-zemp-notation > ul > li": {
    display: "grid",
    gap: "10px",
    gridTemplateColumns: "64px minmax(0, 168px) minmax(0, 140px) minmax(0, 1fr)",
    height: "30px",
    justifyContent: "start",
    lineHeight: "30px",
  },
  ".cm-zemp-notation .cm-zemp-set": {
    alignItems: "center",
    display: "flex",
    height: "100%",
    justifyContent: "center",
  },
  // A piece as Typst sets it: the picture is the shape the colour of the words shows through.
  ".cm-zemp-shape": {
    "-webkit-mask": "var(--shape) center / 100% 100% no-repeat",
    backgroundColor: "currentColor",
    display: "block",
    flex: "none",
    mask: "var(--shape) center / 100% 100% no-repeat",
  },
  ".cm-zemp-notation code": {
    fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
    fontSize: "12.5px",
    // What is to be typed is shown key by key: the face joins no two signs into one.
    fontVariantLigatures: "none",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  ".cm-zemp-notation .cm-zemp-writes": { color: "var(--ink-2)" },
  ".cm-zemp-notation .cm-zemp-latex": { color: "var(--ink-3)" },
  ".cm-zemp-notation li[aria-selected] .cm-zemp-latex": { color: "var(--ink-2)" },
  ".cm-completionInfo.cm-completionInfo-right": { marginLeft: "6px" },
  ".cm-completionInfo.cm-completionInfo-left": { marginRight: "6px" },
  ".cm-zemp-told": {
    fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
    fontSize: "13px",
    lineHeight: "1.5",
    whiteSpace: "normal",
  },
  ".cm-zemp-told .told-head": {
    color: "var(--ink)",
    fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
    fontSize: "12.5px",
    fontWeight: "500",
    overflowWrap: "anywhere",
  },
  ".cm-zemp-told .told-says": { color: "var(--ink-2)", margin: "5px 0 0" },
  ".cm-zemp-told code": {
    fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
    fontSize: "12.5px",
  },
  ".cm-zemp-told .told-facts": {
    columnGap: "14px",
    display: "grid",
    gridTemplateColumns: "max-content 1fr",
    margin: "6px 0 0",
    rowGap: "1px",
  },
  ".cm-zemp-told .told-facts dt": { color: "var(--ink-3)" },
  ".cm-zemp-told .told-facts dd": { color: "var(--ink)", margin: "0" },
  ".cm-zemp-told .told-code": {
    background: "var(--soft)",
    borderRadius: "var(--corner)",
    fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
    fontSize: "12.5px",
    margin: "7px 0 0",
    overflow: "hidden",
    padding: "6px 8px",
    whiteSpace: "pre-wrap",
  },
});
