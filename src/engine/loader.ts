import type { Adapter } from '../adapters/types';

export type LoaderState = {
  href: string;
  running: boolean;
  /** True once scrolling to the top stopped producing new messages. */
  reachedStart: boolean;
  stopped: boolean;
  timedOut: boolean;
  count: number;
  error?: string;
};

export type LoaderCommand = 'status' | 'start' | 'stop';

/**
 * Counts loaded messages and, on 'start', scrolls the chat to its start so the site loads older
 * messages. Injected with chrome.scripting.executeScript, so it must be self-contained. State lives
 * in the extension's isolated world on this page, so loading continues if the popup closes.
 * The only change it makes to the page is the chat's scroll position.
 */
export function runLoader(adapter: Adapter, command: LoaderCommand): LoaderState {
  const KEY = '__storyExporterLoader';
  const TRIES = 3;
  const WAIT_MS = 1500;
  const MAX_MS = 10 * 60 * 1000;
  const g = globalThis as unknown as Record<string, LoaderState | undefined>;

  const roots = Array.from(document.querySelectorAll(adapter.selectors.conversationRoot));
  const root =
    roots.find((r) => {
      const anyEl = r as Element & { checkVisibility?: () => boolean };
      return typeof anyEl.checkVisibility === 'function' ? anyEl.checkVisibility() : true;
    }) ?? roots[0];
  const count = root ? root.querySelectorAll(adapter.selectors.message).length : 0;

  let state = g[KEY];
  if (!state || state.href !== location.href) {
    state = { href: location.href, running: false, reachedStart: false, stopped: false, timedOut: false, count };
    g[KEY] = state;
  }
  state.count = count;

  if (command === 'stop') {
    if (state.running) state.stopped = true;
    return { ...state };
  }
  if (command === 'status' || state.running) return { ...state };
  if (adapter.loadWholeChat === false) {
    state.error = 'Load whole chat is turned off for this site. Scroll up to the first message yourself, then Export.';
    return { ...state };
  }

  if (!root) {
    state.error = "Couldn't find the chat on this page.";
    return { ...state };
  }

  // The scroll area may sit inside the root (Tipsy) or around it (OOC.ai): search up from a message.
  let scroller: Element | null = root.querySelector(adapter.selectors.message) ?? root;
  while (scroller) {
    const s = getComputedStyle(scroller);
    if (/(auto|scroll)/.test(s.overflowY) && scroller.scrollHeight > scroller.clientHeight) break;
    scroller = scroller.parentElement;
  }
  const target = scroller ?? document.scrollingElement ?? document.documentElement;

  const s = state;
  Object.assign(s, { running: true, reachedStart: false, stopped: false, timedOut: false, error: undefined });
  const startHref = location.href;
  const started = Date.now();

  (async () => {
    let idle = 0;
    let last = root.querySelectorAll(adapter.selectors.message).length;
    while (idle < TRIES) {
      if (s.stopped) break;
      if (location.href !== startHref || !root.isConnected) {
        s.error = 'The page changed while loading.';
        break;
      }
      if (Date.now() - started > MAX_MS) {
        s.timedOut = true;
        break;
      }
      target.scrollTop = 0;
      await new Promise((r) => setTimeout(r, WAIT_MS));
      const n = root.querySelectorAll(adapter.selectors.message).length;
      s.count = n;
      if (n > last) idle = 0;
      else idle++;
      last = n;
    }
    s.reachedStart = idle >= TRIES && !s.stopped && !s.error && !s.timedOut;
    s.running = false;
  })();

  return { ...state };
}
