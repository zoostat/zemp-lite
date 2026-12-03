// Whether the keyboard is a Mac's, whose key for commands is ⌘ where others have Ctrl: by
// what the browser says of the machine.
export const isMac = (): boolean =>
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
