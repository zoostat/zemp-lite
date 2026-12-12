// For the tests that write an index of the help by hand: the words the engine gives a function
// for what it is called on (`called` in the index, from Zeff 0.10.0), by the type of its first
// value. The words are the engine's, not the app's: `forms.node.test.ts` holds that this rule
// gives, for every function of the engine's own index, the very words the engine gives, so
// that an index written by hand reads as the engine's would.
export function calledOn(type: string | null): string {
  const words = (type ?? "").split(/[ |<>,]+/);
  const has = (word: string) => words.includes(word);
  if (has("Frame")) return "of a frame";
  if (has("Plot")) return "of a plot";
  if (has("Dag")) return "of a causal graph";
  // A result: the word `Result` among the types, or one type alone that is a kind of result.
  if (has("Result") || /^[A-Za-z]*(Result|Fit)$/.test(type ?? "")) return "of a result";
  if (has("List")) return "of a list";
  return "of values";
}
