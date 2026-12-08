import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Loads a synthetic fixture into jsdom (whose origin is https://ooc.ai, see vite.config.ts). */
export function loadFixture(name: string, path: string, title: string) {
  document.body.innerHTML = readFileSync(resolve(import.meta.dirname, 'fixtures', name), 'utf8');
  document.title = title;
  window.history.replaceState(null, '', path);
}

/** jsdom lacks Element.checkVisibility; approximate it with display:none / hidden on ancestors. */
if (typeof (Element.prototype as { checkVisibility?: unknown }).checkVisibility !== 'function') {
  (Element.prototype as unknown as { checkVisibility: () => boolean }).checkVisibility = function (this: Element) {
    for (let e: Element | null = this; e; e = e.parentElement) {
      if ((e as HTMLElement).hidden || getComputedStyle(e).display === 'none') return false;
    }
    return true;
  };
}
