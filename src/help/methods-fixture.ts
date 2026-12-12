// For the tests of the methods and the language that write the engine's indexes by hand
// (release 0.4, step 4): a short index of each, in the shape the engine gives (Zeff 0.10.0).
import type { LanguageIndex, MethodsIndex } from "../engine/messages";

export const METHODS_INDEX: MethodsIndex = {
  version: "0.10.0",
  topics: [
    {
      name: "Linear regression",
      slug: "linear-regression",
      methods: [
        {
          name: "Ordinary least squares",
          slug: "ols",
          summary: "A line fitted.",
          call: "d.reg(f)",
        },
        { name: "Robust standard errors", slug: "robust", summary: "Errors.", call: "d.reg(f)" },
      ],
    },
    {
      name: "Causal graphs",
      slug: "causal-graphs",
      methods: [
        { name: "Adjustment sets", slug: "adjustment-sets", summary: "What to hold.", call: "g" },
      ],
    },
  ],
};

export const LANGUAGE_INDEX: LanguageIndex = {
  version: "0.10.0",
  pages: [
    { name: "Missing values", slug: "missing-values", summary: "One value, `NA`.", words: ["NA"] },
    { name: "`for` loops", slug: "for-loops", summary: "One loop.", words: ["for", "in"] },
  ],
};
