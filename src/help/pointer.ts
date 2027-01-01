// Whether the pointer has moved (release 0.5, step 14, mended on 31 December 2026). A browser
// tells whatever newly comes to lie under a pointer at rest of a pointer's move: a panel that
// opens there, a list that scrolls there. That is no move of the reader's hand, and nothing
// is to be chosen by it. So the window's last two places of the pointer are kept, from the
// app's start: a move told of at the place the pointer already had is none. Before the
// pointer has ever moved in the window there is nothing to hold a place against, and the
// first word of it is taken as none too: a hand that does move is told of again at once. The
// place is the one in the window, which every browser gives: WebKit on a Linux machine with no
// screen gives one and the same place on the screen for every move.
let before: string | null = null;
let now: string | null = null;

if (typeof window !== "undefined") {
  window.addEventListener(
    "pointermove",
    (event) => {
      before = now;
      now = `${event.clientX} ${event.clientY}`;
    },
    { capture: true, passive: true },
  );
}

/**
 * Whether the pointer came to what now tells that it did (a `pointerenter`, which is told
 * before the move itself), and not that thing to a pointer at rest: a menu opened there from
 * the keyboard (step 40).
 */
export const pointerCame = (event: PointerEvent): boolean =>
  now !== `${event.clientX} ${event.clientY}`;

/** Whether the pointer's move now being told of took it to another place in the window. */
export const pointerMoved = (): boolean => before !== null && before !== now;
