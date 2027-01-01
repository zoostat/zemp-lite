/** Where what the released `zeff fmt` writes is kept. */
export const KEPT: string;
export function digest(text: string): string;
/** Each script by the name it is kept under, in order, with its text. */
export function scripts(): Map<string, string>;
