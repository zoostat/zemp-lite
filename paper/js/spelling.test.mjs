// The rules by which a word of a paper is judged (`spelling.mjs`), on the two word lists the
// app carries and its own list of the words of statistics.
// Usage: node --test paper/js/spelling.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nspell from "nspell";
import { knowing, misspelt, termsOf } from "./spelling.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const more = fs.readFileSync(path.resolve(here, "..", "words", "statistics.txt"), "utf8");
const list = (name, terms = true) => {
  const folder = path.resolve(here, "..", "..", "node_modules", name);
  const made = nspell(
    fs.readFileSync(path.join(folder, "index.aff"), "utf8"),
    fs.readFileSync(path.join(folder, "index.dic"), "utf8"),
  );
  if (terms) made.personal(termsOf(more));
  return made;
};
const british = knowing(list("dictionary-en-gb"), true);
const american = knowing(list("dictionary-en"), false);

/**
 * The misspelt words of a sentence: each word set apart by spaces, the first beginning a
 * sentence, and so each one after a full stop.
 */
function wrong(sentence, knows = british) {
  const words = [];
  let first = 1;
  for (const found of sentence.matchAll(/[\p{L}\p{M}'’-]+/gu)) {
    words.push([found.index, found.index + found[0].length, first]);
    first = sentence[found.index + found[0].length] === "." ? 1 : 0;
  }
  return misspelt(sentence, words, knows).map(([from, to]) => sentence.slice(from, to));
}

test("a word the list knows is right, and one it does not is misspelt", () => {
  assert.deepEqual(wrong("This page estimtes what a year of schoolng adds to the wage."), [
    "estimtes",
    "schoolng",
  ]);
  assert.deepEqual(wrong("The colour of the centre. It doesn't matter."), []);
  // The capital of a sentence's first word says nothing: the word is judged all the same.
  assert.deepEqual(wrong("Estimtes differ. Estimates agree."), ["Estimtes"]);
});

test("British English has colour and both -ise and -ize; American English has color", () => {
  assert.deepEqual(wrong("We organise and organize; standardized and standardised scores."), []);
  assert.deepEqual(wrong("The color of a center."), ["color", "center"]);
  assert.deepEqual(wrong("The color of a center.", american), []);
  assert.deepEqual(wrong("The colour of a centre.", american), ["colour", "centre"]);
  assert.deepEqual(
    wrong("Decentralization, reorganizing and a parameterized, winsorized mean."),
    [],
  );
  // `-ize` is no licence for any z: not where British English has `-yse`, nor in a word
  // that is in `-ise` in every English, nor in one the list does not know in `-ise` either.
  assert.deepEqual(
    wrong("We analyze and surmize, to our surprize, the advertizing; otherwize we womblize."),
    ["analyze", "surmize", "surprize", "advertizing", "otherwize", "womblize"],
  );
});

test("the words of statistics are known, in both lists", () => {
  const text =
    "The covariates and regressors of a logit or probit: quantile regression, " +
    "heteroskedasticity, heteroscedasticity, multicollinearity and endogeneity; a " +
    "nonparametric estimand, winsorized and studentized residuals, skewness and kurtosis.";
  assert.deepEqual(wrong(text), []);
  assert.deepEqual(wrong(text, american), []);
  // Without the project's list, the lists lack them.
  const plain = knowing(list("dictionary-en-gb", false), true);
  assert.deepEqual(wrong("The covariates of a logit, by quantile.", plain), [
    "covariates",
    "logit",
    "quantile",
  ]);
});

test("a short form, a single letter and a name are not judged", () => {
  assert.deepEqual(wrong("By OLS and GLS the GDP of two RCTs, a t and an F."), []);
  // A name within a sentence; a name with a capital inside it, wherever it stands.
  assert.deepEqual(wrong("As Angrist and Pischke show, with Xyzzyk's test."), []);
  assert.deepEqual(wrong("McFadden wrote. LaTeX set it."), []);
  // At the head of a sentence a name the lists lack is judged; one they hold is right.
  assert.deepEqual(wrong("Xyzzyk shows it. Hausman's test rejects. Wald agreed."), ["Xyzzyk"]);
  // Without a capital, a name is a word like any other.
  assert.deepEqual(wrong("The hausman test."), ["hausman"]);
});

test("words joined by hyphens are judged part by part, a prefix being right before its hyphen", () => {
  assert.deepEqual(
    wrong("A well-known, non-parametric, semi-parametric and quasi-experimental t-test."),
    [],
  );
  assert.deepEqual(wrong("Non-linear terms. A difference-in-diferences design."), ["diferences"]);
  assert.deepEqual(wrong("The Mann-Whitney and Kruskal-Wallis tests."), []);
  // A prefix is right only before a hyphen.
  assert.deepEqual(wrong("It is quasi and intra."), ["intra"]);
});

test("a word written with an accent is right where the list knows it without", () => {
  assert.deepEqual(wrong("A naïve café, and a naive cafe."), []);
  assert.deepEqual(wrong("A nàive cafë? No: a cofé."), ["cofé"]);
});

test("a word is asked of the list once", () => {
  let asked = 0;
  const knows = knowing({ correct: (word) => ((asked += 1), word === "right") }, false);
  assert.deepEqual(
    [knows("right"), knows("right"), knows("wrng"), knows("wrng")],
    [true, true, false, false],
  );
  assert.equal(asked, 2);
});

test("the project's list of more words: its notes left out, and each word one a list lacks, once", () => {
  const terms = termsOf(more).split("\n");
  assert.equal(terms.includes("#"), false);
  assert.equal(terms.length > 400, true);
  assert.deepEqual(
    terms.filter((word, index) => terms.indexOf(word) !== index),
    [],
  );
  const gb = list("dictionary-en-gb", false);
  const us = list("dictionary-en", false);
  assert.deepEqual(
    terms.filter((word) => gb.correct(word) && us.correct(word)),
    [],
  );
});
