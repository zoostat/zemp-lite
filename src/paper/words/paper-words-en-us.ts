// The word list of American English (release 0.4, step 23): the Hunspell dictionary made from
// SCOWL, as the package `dictionary-en` carries it, under SCOWL's own licence (MIT-like, with
// parts under the BSD licence and in the public domain; `paper/words/SOURCE.md`). A file of
// its own in the build, fetched the first time a paper that says it is American is checked.
export { default as aff } from "../../../node_modules/dictionary-en/index.aff?raw";
export { default as dic } from "../../../node_modules/dictionary-en/index.dic?raw";
