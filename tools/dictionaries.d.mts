// The types of `dictionaries.mjs`, for the build's configuration, which is checked.

/** The packages of the spelling dictionaries, and the files of each that Paper reads. */
export const DICTIONARIES: string[];
export const DICTIONARY_FILES: string[];

/**
 * The entries of a bundler's `resolve.alias` that lead each file of the dictionaries to where
 * it is, as Node finds the packages from `from` (a path or a `file:` address).
 */
export function dictionaryAliases(from: string | URL): { find: RegExp; replacement: string }[];
