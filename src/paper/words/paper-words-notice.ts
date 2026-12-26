// The notice the word lists carry (release 0.4, step 23): each dictionary's own `license`
// file, whole, which SCOWL's licence asks to be kept with every copy. A file of its own in
// the build, fetched when Settings is asked to show it.
export { default as british } from "dictionary-en-gb/license?raw";
export { default as american } from "dictionary-en/license?raw";
