// The page's side of working with no network (release 0.4, step 18): whether there is a
// network, as the browser says; and the keeper, asked for once the app has started, so that a
// first visit fetches the engine once and not twice.
import type { Asking } from "./again";
import { saidOf, standing, type Kept, type Said } from "./offline";

/** What the screens read: the network, the keeping of the app, and the bytes the keeper holds. */
export const offline = $state<{ network: boolean; kept: Kept; newer: boolean; bytes: number }>({
  network: true,
  kept: "cannot",
  newer: false,
  bytes: 0,
});

/** The release this page is of, as the build told it; `null` where the page is not a built release. */
export function release(): string | null {
  const told = document.querySelector('meta[name="zemp-release"]')?.getAttribute("content");
  return told === null || told === undefined || told === "" ? null : told;
}

/** Follow the browser's word on the network. */
export function startNetwork(): void {
  offline.network = navigator.onLine;
  window.addEventListener("online", () => (offline.network = true));
  window.addEventListener("offline", () => (offline.network = false));
}

/** Ask a keeper something, and wait a while for its answer. */
function ask(keeper: ServiceWorker, what: "state" | "tidy"): Promise<Said | null> {
  return new Promise((done) => {
    const channel = new MessageChannel();
    const late = setTimeout(() => done(null), 4000);
    channel.port1.onmessage = (event: MessageEvent<unknown>) => {
      clearTimeout(late);
      done(saidOf(event.data));
    };
    keeper.postMessage({ zemp: what }, [channel.port2]);
  });
}

let tidied = false;
/** What the keeper last said. */
let last: Said | null = null;

/**
 * The keeper that answers for the site, where it may be asked something now. It is asked
 * nothing while a newer keeper is arriving: Chromium does not let the newer one take over
 * while the older has a message in hand at that moment, and the window would then stay on
 * its release until every window of the site was closed (seen while this was built).
 */
async function asked(): Promise<{ keeper: ServiceWorker | null; arriving: boolean }> {
  const registration = await navigator.serviceWorker.getRegistration("/");
  const arriving = registration?.installing != null || registration?.waiting != null;
  return { keeper: arriving ? null : (registration?.active ?? null), arriving };
}

/** Read how the keeping stands, and say it to the screens. */
async function look(mine: string): Promise<void> {
  const { keeper, arriving } = await asked();
  if (!arriving) {
    last = keeper === null ? null : ((await ask(keeper, "state")) ?? last);
    // The first asking with this window's release kept also asks for the tidying: by then
    // the window holds its release, and a release no window holds any more can go.
    if (keeper !== null && last !== null && last.releases.includes(mine) && !tidied) {
      tidied = true;
      last = (await ask(keeper, "tidy")) ?? last;
    }
  }
  const now = standing(mine, last, arriving);
  offline.kept = now.kept;
  offline.newer = now.newer;
  offline.bytes = last?.bytes ?? 0;
}

/**
 * The bytes the keeper holds of the app itself: asked for now, or as last said while a newer
 * keeper is arriving; 0 where there is no keeper.
 */
export async function keptBytes(): Promise<number> {
  try {
    if (!("serviceWorker" in navigator)) return 0;
    const { keeper } = await asked();
    if (keeper !== null) last = (await ask(keeper, "state")) ?? last;
    return last?.bytes ?? 0;
  } catch {
    return 0;
  }
}

let looking: Promise<void> | null = null;

/**
 * Look at the host now for a newer release (release 0.4, step 24a): asked when a file of this
 * window's release did not come. A browser that has kept the app shows a visitor the release
 * it keeps, and fetches a newer one meanwhile; a file of the old release that was never kept
 * (the Paper module of a release no window had opened a paper in) is then one the host no
 * longer has, and asking again never brings it. The browser is asked to look at the keeper's
 * file afresh; a newer keeper that arrives is followed until it has taken over, and the
 * screens then read `offline.newer`. Nothing is asked where the browser has no keeper.
 */
export function lookForNewer(): Promise<void> {
  looking ??= (async () => {
    try {
      const mine = release();
      if (mine === null || !("serviceWorker" in navigator)) return;
      const registration = await navigator.serviceWorker.getRegistration("/");
      if (registration === undefined) return;
      await registration.update();
      const arriving = registration.installing ?? registration.waiting;
      arriving?.addEventListener("statechange", () => {
        if (arriving.state === "activated" || arriving.state === "redundant") {
          void look(mine).catch(() => {});
        }
      });
      await look(mine);
    } catch {
      // No network, or no keeper to ask: nothing newer is known, and the asking goes on.
    } finally {
      looking = null;
    }
  })();
  return looking;
}

/**
 * How a file of this window's release is asked for again (`again.ts`): the host is looked at
 * for a newer release at the first "not yet", and the asking stops as soon as one is known.
 */
export function askingOfApp(): Asking {
  return {
    stop: () => offline.newer,
    waiting: (is) => {
      if (is) void lookForNewer();
    },
  };
}

let begun = false;

/**
 * Have the browser keep the app: asked for once, when the app has started and the page is at
 * rest. Nothing is asked where the page is not a built release or the browser has no keeper
 * (a private window of some browsers): the app then needs the network to open, as before.
 */
export function keepApp(): void {
  if (begun) return;
  begun = true;
  const mine = release();
  if (mine === null || !("serviceWorker" in navigator)) return;
  offline.kept = "keeping";
  const again = () => void look(mine).catch(() => {});
  const begin = async () => {
    try {
      const keepers = navigator.serviceWorker;
      keepers.addEventListener("controllerchange", again);
      const registration = await keepers.register("/sw.js", { scope: "/" });
      // A keeper that arrives is heard of when it has taken over, or has failed.
      const watch = (keeper: ServiceWorker | null) =>
        keeper?.addEventListener("statechange", () => {
          if (keeper.state === "activated" || keeper.state === "redundant") again();
        });
      registration.addEventListener("updatefound", () => {
        watch(registration.installing);
        again();
      });
      watch(registration.installing);
      again();
    } catch {
      offline.kept = "cannot";
    }
  };
  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(() => void begin(), { timeout: 2000 });
  } else {
    setTimeout(() => void begin(), 600);
  }
}
