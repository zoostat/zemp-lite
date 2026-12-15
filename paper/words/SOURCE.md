# The word lists Spelling judges a paper by

Spelling (Zemp Lite 0.4, step 23; open decision #303, point 5) judges the words of a paper's text against
a word list of the paper's language. The app carries two, for British and for American English, and one
list of its own, of the words of statistics. The rules by which a word is judged are in
`../js/spelling.mjs`; which words of a source are text is Typst's own reading (`../src/spelling.rs`).

## British and American English: SCOWL's Hunspell dictionaries

| List | Package (npm), pinned | Dictionary | Files | Bytes |
| --- | --- | --- | --- | ---: |
| `en-GB` | `dictionary-en-gb` 3.0.0 | `en_GB-ise`, version 2020.12.07 | `index.aff`, `index.dic` | 3,086 and 552,106 |
| `en-US` | `dictionary-en` 4.0.0 | `en_US`, version 2020.12.07 | `index.aff`, `index.dic` | 3,086 and 551,762 |

Both are the Hunspell dictionaries made from SCOWL (Spell Checker Oriented Word Lists, Kevin Atkinson,
`http://wordlist.aspell.net/dicts/`), size 60, as the two packages carry them unchanged. They are not
copied into this repository: the build takes each from its package, pinned to an exact version in
`package.json` and held to its digest by `package-lock.json`, and writes it out as a file of its own
(`src/paper/words/`), which a browser fetches the first time a paper in that language is checked and
never at the app's start. As they travel, packed by the host, each is about 200 kB.

**Licence.** Each package states `(MIT AND BSD)` and carries the dictionary's own notice (its file
`license`). The collective work is under SCOWL's licence, which permits use, copying, modification,
distribution and sale without fee provided the copyright notice and the permission notice are kept (an
MIT-style licence); the affix file and some word lists come from Ispell, under Geoff Kuenning's BSD
licence; the other sources (the Moby word lists, 12Dicts, ENABLE, and others) are in the public domain.
The notice names the UK Advanced Cryptics Dictionary, which asks that its notice be kept where it is
used; SCOWL draws on it from size 80, above the size of these dictionaries, and for accents. All of this
is within the licences this project ships (`docs/decisions.md`, 15 December 2026). The notice travels
with the lists: the build writes each dictionary's `license` file out whole beside them
(`src/paper/words/paper-words-notice.ts`), and Settings, under About, names the lists and shows it.

**The checker.** The lists are read by `nspell` 2.1.5 (MIT; Titus Wormer), which reads Hunspell's two
files and says whether a word is known, with its one dependency `is-buffer` 2.0.5 (MIT).

## The words of statistics: `statistics.txt`

Written for this project and under its licence: the terms of statistics and econometrics, and the names
that tests, estimators and distributions carry, which the two dictionaries lack. It was drawn up by
reading the help pages of Zeff and the specification with the dictionaries, and keeping the words of the
subject that came back as unknown. A test (`../js/spelling.test.mjs`) holds that every word of it is one
that a dictionary lacks, and that none is given twice.

## Other languages

No list is carried for a language other than English: a paper that names one (`#set text(lang: "de")`)
has nothing underlined, and the control says so. The Hunspell dictionaries of most other languages are
under the GPL, the LGPL or the MPL, which this project does not ship; a few are under permissive
licences and could be added in the same way.
