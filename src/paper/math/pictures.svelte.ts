// The pictures of the notation, as this window holds them (release 0.4.1, step 16b): none
// until the Paper module's files are fetched, of which the pictures are one (`browser.ts`),
// and the same for every paper of the window afterwards. Until then, and where the file could
// not be read, a piece is shown by the Typst it writes.
import { pictureOf, read, type Picture, type Pictures } from "./pictures";

class Held {
  // Held as it was read: a picture is found by its name, never changed, and compared by none.
  #all = $state.raw<Pictures | null>(null);

  /** Whether the pictures are here. */
  get here(): boolean {
    return this.#all !== null;
  }

  /** The size of the letters the pictures were set in, in points. */
  get size(): number {
    return this.#all?.size ?? 11;
  }

  /** The pictures of the file the build made, from its text. Whether it was that file. */
  take(text: string): boolean {
    const all = read(text);
    if (all !== null) this.#all = all;
    return all !== null;
  }

  /** The picture of a piece in the line of the text, or of one set apart; `null` where there is none. */
  of(apart: boolean, text: string): Picture | null {
    return pictureOf(this.#all, apart, text);
  }

  /** A picture that is no notation, by the name it is kept under (a look of a table's lines). */
  named(key: string): Picture | null {
    return this.#all?.pictures[key] ?? null;
  }
}

/** The pictures of the notation, for the window. */
export const pictures = new Held();
