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

/** Whether the pointer's move now being told of took it to another place in the window. */
export const pointerMoved = (): boolean => before !== null && before !== now;

/**
 * For the choices of a menu, each of which tells of the pointer's coming (`pointerenter`) and
 * of its moves (`pointermove`): `act` answers the pointer as it comes, or, where the menu
 * opened under a pointer at rest, as soon as it moves. Until then the keys have the menu
 * (step 40). The coming is told before the move itself, so a pointer that came is at another
 * place than the last one kept. One of these to a menu.
 */
export function pointing(): (event: PointerEvent, act: () => void) => void {
  let resting = false;
  return (event, act) => {
    if (event.type === "pointerenter") resting = now === `${event.clientX} ${event.clientY}`;
    else if (!resting || !pointerMoved()) return;
    else resting = false;
    if (!resting) act();
  };
}
