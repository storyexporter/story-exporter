import type { Adapter } from '../adapters/types';

export type RawRole = 'user' | 'assistant' | 'unknown';
export type RawMessage = { role: RawRole; parts: string[] };
export type ExtractResult =
  | { ok: true; href: string; title: string; messages: RawMessage[]; hiddenSkipped: number }
  | { ok: false; error: string };

/**
 * Reads the conversation from the page. Injected with chrome.scripting.executeScript, so it must be
 * self-contained: no imports or outer variables are available at run time. It never changes the page;
 * exclusions are applied to clones.
 */
export function extractConversation(adapter: Adapter): ExtractResult {
  const url = new URL(location.href);
  if (
    url.protocol !== 'https:' ||
    !adapter.match.hostnames.includes(url.hostname) ||
    !new RegExp(adapter.match.pathPattern).test(url.pathname)
  ) {
    return { ok: false, error: 'This page no longer matches the supported chat address.' };
  }

  const visible = (el: Element): boolean => {
    const anyEl = el as Element & { checkVisibility?: () => boolean };
    return typeof anyEl.checkVisibility === 'function' ? anyEl.checkVisibility() : true;
  };
  const roots = Array.from(document.querySelectorAll(adapter.selectors.conversationRoot));
  const root = roots.find(visible) ?? roots[0];
  if (!root) {
    return { ok: false, error: "Couldn't find the chat on this page. Wait for it to load, or the site layout may have changed." };
  }

  const isHidden = (el: Element): boolean => {
    const anyEl = el as Element & { checkVisibility?: () => boolean };
    if (typeof anyEl.checkVisibility === 'function') return !anyEl.checkVisibility();
    for (let e: Element | null = el; e && e !== root; e = e.parentElement) {
      if ((e as HTMLElement).hidden || getComputedStyle(e).display === 'none') return true;
    }
    return false;
  };

  const candidates = Array.from(root.querySelectorAll(adapter.selectors.message));
  const set = new Set(candidates);
  const messages: RawMessage[] = [];
  let hiddenSkipped = 0;

  for (const el of candidates) {
    // Skip a message container nested inside another one (duplicate wrapper).
    let nested = false;
    for (let p = el.parentElement; p && p !== root; p = p.parentElement) {
      if (set.has(p)) { nested = true; break; }
    }
    if (nested) continue;
    if (isHidden(el)) { hiddenSkipped++; continue; }

    const role: RawRole = el.matches(adapter.selectors.userRole)
      ? 'user'
      : el.matches(adapter.selectors.assistantRole)
        ? 'assistant'
        : 'unknown';

    const contents = Array.from(el.querySelectorAll(adapter.selectors.content));
    const contentSet = new Set(contents);
    const parts: string[] = [];
    for (const c of contents) {
      let inner = false;
      for (let p = c.parentElement; p && p !== el; p = p.parentElement) {
        if (contentSet.has(p)) { inner = true; break; }
      }
      if (inner) continue;
      const clone = c.cloneNode(true) as Element;
      for (const sel of adapter.selectors.exclude) clone.querySelectorAll(sel).forEach((x) => x.remove());
      parts.push(clone.innerHTML);
    }
    // Messages without content elements (e.g. the reply-suggestion bar) are not chat messages.
    if (parts.length === 0) continue;
    messages.push({ role, parts });
  }

  let title = document.title.trim();
  if (adapter.title.from === 'selector') {
    const els = Array.from(document.querySelectorAll(adapter.title.selector));
    title = ((els.find(visible) ?? els[0])?.textContent ?? '').replace(/\s+/g, ' ').trim();
  }
  if (adapter.title.pattern) {
    const m = new RegExp(adapter.title.pattern).exec(title);
    title = (m && m[1] ? m[1] : '').trim();
  }

  return { ok: true, href: location.href, title, messages, hiddenSkipped };
}
