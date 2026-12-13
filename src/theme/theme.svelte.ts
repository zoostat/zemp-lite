// The theme of this window, for the components: what is chosen, what is shown now, and the
// switch. "As the computer" follows the computer's setting while the window is open (release
// 0.4, step 15; open decision #300, point 2).
import { keepChoice, keptChoice, show, type Kept, type ThemeChoice } from "./theme";
import type { ThemeName } from "./tokens";

/** The browser's storage, or nothing kept where the browser refuses it (a private window). */
export function browserStorage(): Kept {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  }
}

export const theme = $state<{ name: ThemeName; choice: ThemeChoice }>({
  name: "light",
  choice: "computer",
});

let computer: MediaQueryList | null = null;

function shown(): void {
  theme.name =
    theme.choice === "computer" ? (computer?.matches === true ? "dark" : "light") : theme.choice;
  show(document, theme.name);
}

/** Show the theme chosen before, or the system's, and follow the system's while it is chosen. */
export function startTheme(): void {
  computer = window.matchMedia("(prefers-color-scheme: dark)");
  theme.choice = keptChoice(browserStorage());
  shown();
  computer.addEventListener("change", () => {
    if (theme.choice === "computer") shown();
  });
}

/** Choose the theme, or the computer's, and keep the choice. */
export function chooseTheme(choice: ThemeChoice): void {
  theme.choice = choice;
  keepChoice(browserStorage(), choice);
  shown();
}

/** Switch between light and dark, and keep the choice. */
export function switchTheme(): void {
  chooseTheme(theme.name === "dark" ? "light" : "dark");
}
