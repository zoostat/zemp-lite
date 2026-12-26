// Where a build finds the spelling dictionaries (release 0.5, step 7; Zemp Desktop's point 5).
// Paper reads the two Hunspell dictionaries and their licences as text, six files in all, and
// names each by its package: `dictionary-en-gb/index.aff?raw`. The packages name no file but
// their own module in their `exports`, so a bundler will not follow such a name by itself;
// until this step the source climbed to the files by a path into its own `node_modules`,
// which names nothing where the source is built as part of another program. This module
// gives the bundler the way: each name led to the file in the package as Node finds that
// package from the build that asks, wherever its `node_modules` is.
import { createRequire } from "node:module";
import path from "node:path";

/** The packages, and the files of each that Paper reads. */
export const DICTIONARIES = ["dictionary-en-gb", "dictionary-en"];
export const DICTIONARY_FILES = ["index.aff", "index.dic", "license"];

/**
 * The entries of a bundler's `resolve.alias` (Vite's, Rollup's) that lead each file of the
 * dictionaries to where it is. `from` is the file that asks, as a path or a `file:` address:
 * the build's own configuration, from which Node looks for the packages.
 */
export function dictionaryAliases(from) {
  const require = createRequire(from);
  return DICTIONARIES.map((name) => {
    // The package's own module is the one file its `exports` names: the others lie beside it.
    const folder = path.dirname(require.resolve(name));
    return {
      find: new RegExp(
        `^${name}/(${DICTIONARY_FILES.map((file) => file.replace(".", "\\.")).join("|")})(?=\\?|$)`,
      ),
      replacement: `${folder.split(path.sep).join("/")}/$1`,
    };
  });
}
