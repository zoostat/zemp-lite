// Where the interface starts: one window, mounted on the page's one element.
import { mount } from "svelte";
import App from "./app/App.svelte";
import "./theme/fonts.css";
import "./theme/base.css";
import "./theme/controls.css";
import { startCodeSize } from "./theme/codesize.svelte";
import { startTheme } from "./theme/theme.svelte";
import { startClosing } from "./theme/brackets.svelte";
import { startEditing } from "./theme/editing.svelte";
import { startBars } from "./theme/bars.svelte";
import { startTextSize } from "./theme/textsize.svelte";
import { startNetwork } from "./app/offline.svelte";

const target = document.getElementById("app");
if (target === null) {
  throw new Error("the page has no element with the id `app`");
}

startTheme();
startCodeSize();
startClosing();
startEditing();
startBars();
startTextSize();
startNetwork();

export default mount(App, { target });
